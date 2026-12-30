// The "Play online" part of the start page: a name, making a room or joining one, and the room's code and players.
import { createRoom, joinRoom, leaveRoom } from './online.js';
import { showNotice } from './notice.js';
import { $, app, options, save } from './state.js';

let open = false;

const cleanCode = (s) =>
  s
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 5);

const name = () => {
  options.name = $('myName').value.trim().slice(0, 16);
  save();
  return options.name || 'Player';
};

const link = () => `${location.origin}/?room=${app.online.room.code}`;

function join() {
  const code = cleanCode($('code').value);
  if (code.length === 5) {
    joinRoom(code, name());
  } else {
    showNotice('A room code has five letters', 4);
    $('code').focus();
  }
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(link());
    $('copyLink').textContent = 'Copied';
  } catch {
    $('copyLink').textContent = link(); // no access to the clipboard: show it instead
  }
  setTimeout(() => ($('copyLink').textContent = 'Copy link'), 4000);
}

export function setUpOnlineMenu() {
  $('myName').value = options.name || '';
  $('onlineOpen').onclick = () => openOnline(!open);
  $('createRoom').onclick = () => createRoom(name());
  $('joinRoom').onclick = join;
  $('leaveRoom').onclick = () => leaveRoom();
  $('copyLink').onclick = copyLink;
  $('code').oninput = () => ($('code').value = cleanCode($('code').value));
  $('code').onkeydown = (e) => e.key === 'Enter' && join();
  const invited = cleanCode(new URLSearchParams(location.search).get('room') || '');
  if (invited) {
    $('code').value = invited;
    openOnline(true);
    history.replaceState(null, '', location.pathname); // a later reload should not ask again
  }
}

export function openOnline(on) {
  open = on;
  showOnlineMenu();
}

export function showOnlineMenu() {
  const { online } = app;
  const inRoom = !!online?.room.code;
  $('onlineOpen').hidden = !!online;
  $('onlineOpen').textContent = open ? 'Play on this screen' : 'Play online';
  $('onlineForm').hidden = !open || !!online;
  $('room').hidden = !inRoom;
  if (inRoom) {
    $('roomCode').textContent = online.room.code;
    const waiting = online.room.members.filter((m) => !m.role).map((m) => m.name);
    $('roomPeople').textContent = waiting.length ? `Choosing a vehicle: ${waiting.join(', ')}` : '';
  }
}
