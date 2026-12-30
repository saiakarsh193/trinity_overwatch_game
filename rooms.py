"""Online rooms. The server only passes messages on: the browser of whoever made the room (the host) runs the match.

Text messages are JSON and manage the room. Binary messages carry the match and are passed on unread:
- from the host: one byte saying who it is for (0 = every guest), then the data
- from a guest:  the data, which reaches the host with the guest's number in front
"""
import asyncio
import json
import secrets
import time

from fastapi import WebSocket, WebSocketDisconnect

LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ"  # no I, L or O: they look like 1 and 0
CODE_LENGTH = 5
MOST_ROOMS = 300
MOST_PLAYERS = 3
AWAY_FOR = 60  # seconds a lost player's place is kept
QUEUE = 400  # messages waiting for one slow browser before it is cut off and has to reconnect
ROLES = ("hawk", "hammer", "ghost")


class Member:
    def __init__(self, number, name):
        self.number = number
        self.name = name
        self.token = secrets.token_urlsafe(16)  # proves who it is when it reconnects
        self.role = None
        self.ping = None
        self.link = None
        self.lost_at = None

    def public(self):
        return {
            "id": self.number,
            "name": self.name,
            "role": self.role,
            "ping": self.ping,
            "away": self.link is None,
        }


class Link:
    """One open connection, with a queue so a slow browser never holds up the others."""

    def __init__(self, socket: WebSocket):
        self.socket = socket
        self.queue = asyncio.Queue(QUEUE)
        self.open = True

    def send(self, message):
        """message: a dict for JSON, bytes for match data, or None to close."""
        if not self.open:
            return
        try:
            self.queue.put_nowait(message)
        except asyncio.QueueFull:
            self.open = False
            asyncio.ensure_future(self.close())

    async def close(self):
        self.open = False
        try:
            await self.socket.close()
        except RuntimeError:
            pass  # already closed

    async def pump(self):
        """Send whatever is queued until the connection ends."""
        try:
            while True:
                message = await self.queue.get()
                if message is None:
                    return await self.close()
                if isinstance(message, bytes):
                    await self.socket.send_bytes(message)
                else:
                    await self.socket.send_text(json.dumps(message, separators=(",", ":")))
        except (RuntimeError, WebSocketDisconnect):
            self.open = False


class Room:
    def __init__(self, code, build):
        self.code = code
        self.build = build
        self.members = {}
        self.host = None

    def add(self, name):
        number = next(n for n in range(1, 256) if n not in self.members)
        member = Member(number, name)
        self.members[number] = member
        self.host = self.host or member
        return member

    def guests(self):
        return [m for m in self.members.values() if m is not self.host]

    def tell(self, message, members=None):
        for member in members if members is not None else self.members.values():
            if member.link:
                member.link.send(message)

    def announce(self):
        """Everyone gets the current list of players."""
        members = [m.public() for m in self.members.values()]
        self.tell({"t": "room", "code": self.code, "host": self.host.number, "members": members})


def clean_name(name):
    name = "".join(c for c in str(name or "") if c.isprintable()).strip()
    return name[:16] or "Player"


class Rooms:
    def __init__(self):
        self.rooms = {}

    def new_code(self):
        while True:
            code = "".join(secrets.choice(LETTERS) for _ in range(CODE_LENGTH))
            if code not in self.rooms:
                return code

    def enter(self, hello):
        """Work out which room and place a new connection gets. Returns (room, member) or a reason why not."""
        name = clean_name(hello.get("name"))
        build = str(hello.get("build"))[:40]
        if hello.get("t") == "create":
            if len(self.rooms) >= MOST_ROOMS:
                return "The server is full. Try again later"
            code = self.new_code()
            room = self.rooms[code] = Room(code, build)
            return room, room.add(name)
        room = self.rooms.get(str(hello.get("code", "")).upper()[:CODE_LENGTH])
        if not room:
            return "There is no room with that code"
        if room.build != build:
            return "This page is a different version from the host's. Reload it and try again"
        token = str(hello.get("token") or "")
        for member in room.members.values():
            if token and secrets.compare_digest(member.token.encode(), token.encode()):
                return room, member
        if len(room.members) >= MOST_PLAYERS:
            return "That room is full"
        return room, room.add(name)

    async def serve(self, socket: WebSocket):
        await socket.accept()
        link = Link(socket)
        pump = asyncio.ensure_future(link.pump())
        room = member = None
        try:
            hello = json.loads(await asyncio.wait_for(socket.receive_text(), 15))
            place = self.enter(hello) if isinstance(hello, dict) else "Unexpected message"
            if isinstance(place, str):
                link.send({"t": "refused", "why": place})
                link.send(None)
                return await asyncio.wait_for(pump, 5)
            room, member = place
            if member.link:  # the same player came back before the old connection was noticed as lost
                await member.link.close()
            member.link, member.lost_at = link, None
            link.send({"t": "welcome", "code": room.code, "id": member.number, "token": member.token})
            room.announce()
            while link.open:
                message = await socket.receive()
                if message["type"] == "websocket.disconnect":
                    break
                if message.get("bytes") is not None:
                    self.pass_on(room, member, message["bytes"])
                elif message.get("text") and not self.handle(room, member, json.loads(message["text"])):
                    break
        except (WebSocketDisconnect, RuntimeError, ValueError, KeyError, TypeError, asyncio.TimeoutError):
            pass  # a lost connection or a message that makes no sense: either way this link ends
        finally:
            link.open = False
            pump.cancel()
            await link.close()
            if member and member.link is link:
                self.lose(room, member)

    def pass_on(self, room, member, data):
        if member is not room.host:
            room.tell(bytes([member.number]) + data, [room.host])
        elif data:
            to = data[0]
            room.tell(data[1:], room.guests() if to == 0 else [m for m in room.guests() if m.number == to])

    def handle(self, room, member, message):
        """One JSON message. Returns False when the player leaves."""
        if not isinstance(message, dict):
            return False
        kind = message.get("t")
        if kind == "ping":
            ping = message.get("ms")
            member.ping = int(ping) if isinstance(ping, (int, float)) and 0 <= ping < 1e5 else None
            member.link.send({"t": "pong", "at": message.get("at")})
            room.announce()
        elif kind == "role":
            role = message.get("role")
            free = role in ROLES and all(m.role != role for m in room.members.values())
            if free or role is None:
                member.role = role
            room.announce()
        elif kind == "name":
            member.name = clean_name(message.get("name"))
            room.announce()
        elif kind == "say":  # from the host to the guests, or from a guest to the host
            note = {"t": "say", "from": member.number, "data": message.get("data")}
            if member is not room.host:
                room.tell(note, [room.host])
            else:
                to = message.get("to")
                room.tell(note, [m for m in room.guests() if to in (None, m.number)])
        elif kind == "leave":
            self.remove(room, member)
            return False
        return True

    def lose(self, room, member):
        """The connection broke. Keep the place for a while, so a reload or a short drop does not end the match."""
        member.link, member.lost_at = None, time.monotonic()
        if room.members.get(member.number) is not member:
            return
        room.announce()
        asyncio.get_running_loop().call_later(AWAY_FOR, self.give_up, room, member, member.lost_at)

    def give_up(self, room, member, lost_at):
        if member.lost_at == lost_at and room.members.get(member.number) is member:
            self.remove(room, member)

    def remove(self, room, member):
        room.members.pop(member.number, None)
        if member is not room.host:
            room.announce()
            return
        self.rooms.pop(room.code, None)
        room.tell({"t": "closed", "why": f"{member.name} closed the room"})
        room.tell(None)
        room.members.clear()
