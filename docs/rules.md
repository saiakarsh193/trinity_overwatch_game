# Trinity Overwatch: full rules

The short version is in the [README](../README.md). Every balance number is set in one file, [`static/js/sim/config.js`](../static/js/sim/config.js). The game lists them all under **Help and settings > All numbers**, read from that same file.

## Winning and losing

- **To win:** capture the flag in every sector (3, 5 or 7), beat the attack wave each one sends to your home base, then destroy Goliath and its whole convoy. You lose if Goliath or a wave captures it, or if no tank is left.
- **Lives:** everyone has one spare life, never more. When destroyed, pick home or a captured base with the bumpers and you are back in 15 seconds. Without a spare life you watch a teammate until your team captures a flag, wins a side job or gets Goliath to half health. Others see where you went down until you return.

## Sectors

- **Sectors:** the map is divided into areas made of hexagon tiles. Each has an enemy base with a flag, a radio tower, jamming stations (2, or 3 with a Ghost), SAM launchers and missile defences.
- **Taking a sector:**
  1. **Find and hack the radio tower:** it only shows on a player's map and screen when that player is close (125 m for the tank and Ghost, 250 m for the helicopter). The Ghost (or the tank when two play) parks beside it, presses A / ✕ (F) and matches six coloured wires within 12 seconds. It gets one try. A wrong wire or running out of time costs every player half of their full health, which can destroy them, but the tower is yours either way. The sector then stays visible on the maps. The numbers are `HACK` in `config.js`.
  2. **Destroy the jammers:** the laser only works in a sector once its tower is yours and all its jammers are gone.
  3. **Capture the flag:** with no enemy left in the sector and every living player in it, the tank holds the ring for 15 seconds. The flag slips back down when the tank leaves.
- **Reward:** everyone is repaired and restocked, and used spare lives come back. The base is marked in blue. It repairs and rearms you at 36% of home base's speed, and you can return there after being destroyed.
- **Bonus objectives:** each sector has one, shown when you enter it. Meet it and everyone picks two upgrades there.
- **Sector twists:** every sector has one: a minefield (a mine costs a tank 3 to 5% health), fuel tanks that blow up what is next to them, a drone nest, or decoy tanks. None of them affects the laser, radar or missiles.

## Players and teamwork

- **Ghost (third player):** enemies cannot detect it unless a ground enemy of any kind is within 25 m (at once) or within 35 m for 2 seconds. When it hits an enemy, or an enemy detects it, that enemy and everyone within 20 m of it go after the Ghost for 10 seconds. All others still do not know it is there, but the guards of a jammer, SAM launcher, tower or missile defence come to search. Aircraft only notice it when it shoots them or an enemy beside them. Rings around the Ghost, on the ground and on its maps, show both distances. With it in play, only the Ghost can hack towers and destroy jammers and SAM launchers, with its machine gun or small missiles, and there is no escort tank. Without it, any gun can. It floats, so it can cross deep water anywhere.
- **Shared sensors:** tank radar gives rough positions, the helicopter's sight gives exact ones. A target sensed by both is *fused* (yellow): the laser settles twice as fast and missiles do 50% more damage.
- **Supply drops:** every minute a crate parachutes down at a random place, shown on every map with a parachute symbol. Drive a tank to it, or hook it with the helicopter. It disappears one minute after landing, unless the helicopter has picked it up.
- **Look after each other:** the helicopter rearms and repairs beside a tank or at a friendly base, carries supply crates from home or any captured base (a tank gets full missiles and half its health back once one lands beside it, more than 70 m from where it came), and can airlift a tank (on the hook, only its guns work).
- **Marks and ping wheel:** tap D-pad down (G) to mark what you are looking at. Hold it, choose with the right stick and let go to send: attack this, help me, meet here or fall back.
- **Upgrades:** after each captured sector, every player picks one of three for their own vehicle. D-pad left or right opens the cards, D-pad down takes one (keyboard: 1, 2 or 3). None of them adds missile or bullet capacity.
- **Escorts:** at most one escort tank and one drone, both from hidden finds. The escort trails behind the tank and holds or follows when you press the right stick (V); with a Ghost, that find adds armour instead. The drone flies beside the helicopter and shoots its target first. Lost ones are replaced (the tank after 120 seconds, the drone after 75).
- **Edge of the map:** a white line marks the end of the land, and every vehicle can go right up to it. Player tanks can climb the outer hills however steep they are.
- **Water:** tanks can drive into the shallows, up to 2.2 m deep, but go slower there. Deep water still stops them, so cross at bridges or by airlift. The Ghost floats and crosses anywhere.

## Weapons

- **Missiles:** there is no minimum distance, and they reach 450 m from the tank, shown as a circle on the tank player's own maps. Keep the laser on until impact. The laser needs a hacked tower and no jammers in the target's sector. Jammers also block shared sightings within 300 m, only inside their own sector.
- **Small missiles:** the helicopter carries four and the Ghost three. They are fired by pressing the right stick (V). They fly straight to the crosshair, reach 450 m and need no laser.
- **Anti-air:** the tank locks aircraft near its crosshair, then the missile button fires an anti-air missile from a separate rack.
- **Gun ranges:** helicopter gun 400 m, tank cannon 480 m, Ghost machine gun 85 m, every other machine gun on the ground 120 m (tank, enemy gun trucks and armoured cars), Ghost missile 450 m. Guns correct for gravity, so aim straight at the target.
- **Auto-lock:** A / ✕ (F) holds any player's sight on the enemy nearest the crosshair, and the guns lead it. Press again or push the right stick hard to let go.

## Enemies

- **Attack waves:** the enemy only attacks home base in waves, one for each captured sector and stronger each time. A wave is made of fresh troops and comes in three or four pushes, from different sides if the roads allow it. The first ones start about 900 m from home by road, the later ones about 650 m, and those set off early if everything before them is destroyed. Gun trucks and armoured cars leave the road to attack players within 280 m, while the tanks and flak tanks go for home. With a Ghost in play, each push is about a quarter bigger. Wave vehicles have 20% more health than others and fire 25% faster. While any of them is at home base, it cannot repair anyone, and after 60 seconds they capture it and the match is lost. The countdown runs back once they are cleared out. The numbers are `WAVE` and `WAVES` in `config.js`.
- **Difficulty:** Easy, Medium (the default), Hard, Brutal and You ain’t winning. Each step up gives enemies more health, damage and numbers, and they aim, react and fire faster.
- **Troops outside the flags:** bases without a flag have a small garrison, and small posts stand in open country between the bases. Those inside a sector have to be cleared too before its flag moves.
- **Goliath** drives 2 m/s faster on Hard, 4 m/s faster on Brutal and 6 m/s faster on You ain’t winning. It appears 45 seconds after the last wave is beaten, or 375 seconds after the last flag at the latest. It sets out 400 m or more outside the home sector, about 1,300 m away by road, which takes it about 5 minutes on Easy and Medium. Its convoy has guards, two missile defences and two jammers, and the laser fails around the jammers until they are destroyed. With a Ghost in the match, only the Ghost can destroy them. You win when Goliath and everything that came with it, including its reinforcements, is destroyed. Once Goliath is gone, the maps show what is left and it drives on to home base. After 10 seconds in the ring around it, the match is lost, whoever else is there. It calls reinforcements at half health, and with a Ghost also at 75% and 25%. At half health it speeds up and stops three missiles instead of two, and used spare lives come back.
- **Guard groups:** every jammer, radio tower and missile defence in the field has a group of guards that patrols around it, and a sector's SAM launcher usually stands with one of them. About half of them search where a shot came from, even if the Ghost is hidden. The rest stay. While a guard is within 120 m of the jammer or launcher, small missiles fired at it from more than 150 m away are shot down. The numbers are `GUARDS` in `config.js`.
- **SAM launchers:** every sector has at least one. They only see and reach the helicopter inside their own sector, and their missiles give up at the border. Known ones show as a dashed red border on the maps. Flares only work from 1.3 to 0.5 seconds before a missile hits (the screen says "Flares now"), and then in 75% of cases. Each missile gets one such chance. Hills still shake them off.
- **Missile defences** shoot down one missile every 7 seconds within 150 m. Each sector has one or two out in the field with their own guards, and bases after the first have some too. Kill them with guns or fire two missiles together.
- **Supply trucks** drive to the sector you are attacking. Each run you stop makes its enemies fire 4% slower, up to 12%.

## The world

- **Weather:** changes during a match with 20 seconds of warning, or stays fixed if you pick one in the lobby. Fog shortens sight and cuts the laser to 600 m. Rain slows tanks off the road. Storms push the helicopter around, and lightning hits it if it stays above 120 m.
- **Day and night:** a match starts in daylight and cycles through dusk, night and dawn, unless you pick a fixed time instead of Dynamic in the lobby. In the dark, players spot enemies at about a third of the normal distance without the thermal camera (Y / △ or R, the same for all three). It also sees better through fog and trees. Enemies see about 30% less far at night.
- **Biomes:** home lies in green meadows, and each sector has its own kind of land: snowy mountains, rocky highlands, pine woods, marsh with shallow pools, golden autumn hills, dry badlands or more meadows. They differ in ground, plants, trees and rocks, and in how hilly they are. The seed decides which goes where. The numbers are in `world/biomes.js` and the colours in `render/biome-looks.js`.
- **Landscape:** paved roads between bases and villages, and a dirt track from every building outside them to a paved road (both faster than grass). Trenches, craters and quarries lie on or beside the roads and tracks, and you can drive through them. There are also farms with windmills, water mills, boats, jetties, wind turbines, ruins and wrecks as scenery.
- **Hidden finds:** seven places around the map, given away by thin blue smoke, or by a ? on the map after a radar pulse. They give an escort tank, a drone that flies with the helicopter, instant full health, guns that fire 25% faster, a weapons cache, or a map of the other finds. The cache adds one missile for the tank and the helicopter and 300 rounds for the helicopter, and lets the Ghost's machine gun fire for about 5.2 seconds before it overheats instead of 4.5. One of them is a secret.
- **Side jobs:** rescuing scouts or stopping a convoy gives the same repairs, ammo and spare lives.

## Screen and controls

- **Screen:** two players side by side or stacked. With three, the helicopter is on top and the tanks are below.
- **Map and marks:** the maps only show 250 m around the helicopter and 125 m around each tank (`MAP_SIGHT` in `config.js`), enemies caught by a radar pulse for 26 seconds, plus home and every sector whose radio tower is hacked. D-pad up (M) opens the full map. The left stick moves around it, the right stick zooms, and A / ✕ sets the target base or marks a spot. The cursor settles on nearby icons and shows their name, or press Y / △ (R) for the legend. The map in the pause menu is one big map for everyone.
- **Ranges on the maps:** your own weapon, plus enemy guns, artillery, SAM sectors, jammers and missile defence once your team has seen them. The legend on the full map explains each line.
- **On-screen messages:** only what you need to act on pops up (attack waves, Goliath, a teammate down or calling for help). Everything else is a small, faint line at the left edge that fades by itself.
- **Taking damage:** the screen edge flashes red on the side the hit came from, an arrow points at the shooter, and the lost part of the health bar drains away. Below 35% health the edge stays red and pulses (`ui/damage.js`).
- **Shared buttons:** every player has lock on (A / ✕), mark (D-pad down), thermal camera (Y / △) and defence (B / ○: flares or smoke), shown in that order on screen, plus the map (D-pad up). X / □ is each vehicle's own: hook, radar or finding jammers.

## Playing alone

With one player, View / Share (or Tab) swaps between the vehicles.

## File guide

`app.py` is the FastAPI server and `rooms.py` handles online rooms. The game is in `static/js`, with no build step:

| Folder or file | What is in it |
|---|---|
| `main.js`, `input.js`, `audio.js` | Start-up, controllers and keyboard, sound |
| `app/` | Lobby, options, starting and ending a match, split screen, main loop. `online.js` and `online-menu.js` run online rooms, `stats.js` the performance line |
| `net/` | Online play. `host.js` runs the match and `guest.js` follows it; `schema.js` lists what is sent, `predict.js` makes your own vehicle react at once, `timeline.js` smooths everything else |
| `sim/` | The rules, with no drawing. `game.js` runs a match and `config.js` holds the numbers to tune (difficulty, ranges, enemies, bases) |
| `sim/sectors.js`, `honeycomb.js`, `flags.js`, `towers.js`, `wires.js` | Hexagon sectors, capturing flags, radio towers and the wire puzzle (`CAPTURE` and `HACK` in `config.js`) |
| `sim/helicopter.js`, `tank.js`, `ghost.js` | The players' vehicles |
| `sim/respawn.js` | Spare lives and coming back at a base |
| `sim/finds.js`, `escorts.js`, `drones.js` | Hidden finds, and the escorts they unlock |
| `sim/enemies.js`, `guards.js`, `waves.js`, `side-jobs.js`, `goliath.js`, `attacks.js` | Enemy behaviour, attack waves on home, side jobs, the boss and its reinforcements |
| `sim/weather.js`, `daylight.js` | Weather, day and night, and how far everyone sees |
| `sim/upgrades.js`, `bonus.js`, `pings.js` | Upgrades, bonus objectives and the ping wheel |
| `sim/supply.js`, `twists.js` | Supply trucks, and what makes each sector special |
| `world/` | The generated map: hills, river, roads, forests, sight lines, path finding. `bridges.js` keeps vehicles on bridges, `tracks.js` connects every building to the roads, `biomes.js` gives each sector its own kind of land, `features.js` places trenches, craters, farms and other scenery |
| `models/` | Vehicles, buildings, flags, and scenery such as mills and boats (`scenery.js`) |
| `render/` | The 3D scene: landscape, cameras, light, weather, effects. `atmosphere.js` is the haze, `plants.js` the trees, `grass.js` the grass and crops, `rocks.js` the boulders, `ground.js` and the `ground-*.js` files the ground and roads, `water.js` the rivers, `surfaces.js` the wear on vehicles and buildings. `biome-looks.js` has the colours and plants of each biome. `map-photo.js` photographs the finished battlefield from above for the maps |
| `ui/` | In-game display, maps, settings screen, help text, and the page with all numbers (`numbers.js`). `icons.js` draws every icon, `legend.js` the map legend, `messages.js` the messages |
