# Trinity Overwatch

A co-op game for two or three players, made for **split screen on one PC**. You can also play **online**, each on your own screen. One flies the helicopter, one drives the tank, and an optional third drives the Ghost, a stealth assault car.

You need each other: only the tank carries long-range missiles, and they only fly to where the helicopter points its laser.

![Three-way split screen: helicopter, tank and Ghost attack a base together](docs/images/battle.jpg)

## Quick start

With [uv](https://docs.astral.sh/uv/) and git installed:

```powershell
git clone https://github.com/saiakarsh193/trinity_overwatch_game.git
cd trinity_overwatch_game
uv run --with-requirements requirements.txt app.py
```

Then open **http://localhost:5050** in Chrome or Edge.

## How to play

| Player | Job |
|---|---|
| **Helicopter** | Finds targets, holds the laser on them, and can airlift the tank |
| **Tank** | Fires guided missiles at the laser, and captures bases |
| **Ghost** (optional) | Sneaks past enemies to hack radio towers and destroy jammers and SAM launchers |

The map is split into 3, 5 or 7 enemy sectors. For each one:

1. **Hack the radio tower.** Find it, park beside it and match six wires in 12 seconds.
2. **Destroy the jammers.** The laser doesn't work until they are gone.
3. **Capture the flag.** Clear the sector, then hold the ring for 15 seconds with everyone in the sector.
4. **Defend home.** Every capture sends an attack wave to your base. If it stays there for 60 seconds, you lose.

After the last sector comes **Goliath**, a giant tank heading for your home base with guards, missile defences and jammers around it. Destroy all of them to win.

![Goliath, a giant tank](docs/images/goliath.jpg)

You also pick upgrades after every capture, find hidden rewards around the map, and can collect supply crates that parachute in every minute. Maps are generated from a seed, every sector has its own biome (snow, highlands, pine woods, marsh, autumn hills, badlands), and weather and time of day change as you play.

![Three sectors: autumn hills, snowy mountains and dry badlands](docs/images/biomes.jpg)

**[Full rules](docs/rules.md)**: every number, range and special case.

| Full map | Night, with and without thermal |
|---|---|
| ![Full map with hexagon sectors](docs/images/map.jpg) | ![Night battle with the thermal camera](docs/images/night.jpg) |
| **Hacking a radio tower** | **Lobby** |
| ![Six-wire puzzle](docs/images/wires.jpg) | ![Lobby with match options](docs/images/lobby.jpg) |

## Setup

You need **Python 3.11 or newer** and a current **Chrome or Edge**. It uses FastAPI and Uvicorn, and there is no build step. First get the code:

```powershell
git clone https://github.com/saiakarsh193/trinity_overwatch_game.git
cd trinity_overwatch_game
```

Then pick **one** of these.

### Option 1: uv

Install it once with `winget install astral-sh.uv`, then open a new terminal. It downloads Python for you if you don't have it.

```powershell
uv venv
uv pip install -r requirements.txt
uv run app.py
```

### Option 2: pip and venv

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe app.py
```

On macOS or Linux, use `python3 -m venv .venv` and `.venv/bin/python` instead.

### Option 3: Miniconda

Run these in the Anaconda Prompt:

```powershell
conda create -n trinity python=3.13 -y
conda activate trinity
pip install -r requirements.txt
python app.py
```

### Start a split-screen match

1. Open http://localhost:5050. Use `localhost`, not your PC's IP address: browsers only share controllers with local or https pages.
2. Connect the controllers by USB or Bluetooth, and press **A / ✕** on each one to join.
3. Press **Menu / Options** to start. `F` in the lobby makes it fullscreen.

## Play online

![Online room with its code and free vehicles](docs/images/online-room.jpg)

1. Press **Play online** in the lobby, then **Create a room**.
2. Send the others the link or the five-letter code. Each player picks a vehicle.
3. The player who made the room starts the match. Everyone gets the full screen.

The match runs in the browser of the player who made the room, so it needs their tab open and ends if they leave. Anyone else can drop out and come back. The game hides normal internet delay, and the line at the top right shows your ping.

**Reaching your friends:** by default only your own PC can open the game. Everyone has to open the same address, and browsers only share controllers with `https` pages or `localhost`. Two ways to do that:

- **A tunnel from your PC:** with the game running, `cloudflared tunnel --url http://localhost:5050` prints an `https` address to share. Install it with `winget install Cloudflare.cloudflared`.
- **A server:** run `app.py` on any host that supports WebSockets, with `HOST=0.0.0.0` and `https` in front of it. Rooms live in memory, so use a single process.

There are no accounts, so anyone with the address can open the game and create rooms. Close the tunnel when you're done.

## If something doesn't work

- **Controller not found:** click the page once, then press any button on the controller.
- **Port 5050 is taken:** choose another with `$env:PORT = 8000` before starting the game.
- **Low frame rate:** turn on hardware acceleration in the browser settings, and close other heavy tabs. The line at the top right shows frame rate and load; turn it off in Settings. Frames are limited to 60 a second to keep the computer cool; Settings has 120 and no limit too.
- **"Different version" when joining a room:** reload the page. Everyone needs the same version of the game.

## Controls

Xbox and PlayStation controllers both work, and so does a keyboard and mouse for one player. This is the tank:

| Xbox | PlayStation |
|---|---|
| ![Xbox controller layout](docs/images/controller-xbox.png) | ![PlayStation controller layout](docs/images/controller-playstation.png) |

Settings shows the layout for every vehicle and for the keyboard, and lights up as you press. Open it with **View / Share** in the lobby.

## Code

`app.py` is a small FastAPI server, and `rooms.py` passes messages between online players. The game is plain JavaScript modules in `static/js`, drawn with [Three.js](https://threejs.org), which is included.

| Folder | What is in it |
|---|---|
| `app/` | Lobby, match start and end, split screen, main loop |
| `sim/` | The rules, with no drawing. Tune the game in [`config.js`](static/js/sim/config.js) |
| `world/` | Generated hills, rivers, roads, bridges, forests and path finding |
| `models/`, `render/` | Vehicles and buildings, and the 3D scene |
| `net/` | Online play: sending the match, hiding delay, rooms |
| `ui/` | On-screen display, maps, settings and help |

More detail is in the [file guide](docs/rules.md#file-guide).
