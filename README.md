# ZONE RUSH.IO 🔥
**CLAIM YOUR ZONE. RULE THE WORLD.**

Online multiplayer territory capture with free 360° movement, upgraded from TERRITORY X.

## Run it on your computer
1. Install Node.js 18 or newer from https://nodejs.org
2. Unzip, open a terminal in the `zone-rush` folder and run:

       node server.js

3. Open http://localhost:3000. There is nothing else to install.

Friends on the same Wi-Fi can open the "Same Wi-Fi friends" address printed in the terminal
(allow Node through the firewall if asked).

## Put it on the internet (example: Render)
1. Create a GitHub repository and upload the contents of this folder.
2. On https://render.com choose **New > Web Service** and pick the repository.
3. Runtime: Node. Build command: `npm run build`. Start command: `node server.js`.
4. Open the https address Render gives you and share it.

Render's free plan sleeps after 15 minutes without traffic (about a minute to wake) and
**erases local files on restart or redeploy, so player profiles and IDs are lost**
(https://render.com/docs/free). For permanent IDs use a host with a persistent disk and
set `DATA_DIR` to a folder on it, or replace the profile functions in `server.js` with a database.

## Settings (environment variables)
| Name | Default | Meaning |
|---|---|---|
| PORT | 3000 | Web port |
| DATA_DIR | ./data | Where profiles.json is saved (back it up) |
| MATCH_SECONDS | 180 | Match length |
| BREAK_SECONDS | 10 | Pause between public rounds |

## Files
| File | What it does |
|---|---|
| server.js | Web server, WebSocket, profiles, rooms, matches, chat |
| shared/engine.js | Movement, trails, capture, knockouts, practice AI (used by browser and server) |
| client/core.js | Settings, sound, engine setup |
| client/art.js | Seven maps and player skins |
| client/render.js | Camera, drawing, effects, minimap, leaderboard |
| client/main.js | Menus, practice mode, game loop |
| client/input.js | Mouse, keyboard, touch |
| client/net.js | Online play, lobby, chat, player search |
| client/page.html, style.css | Interface |
| build.js | Joins everything into public/index.html |
| test/multiplayer.js | End-to-end test (needs Playwright) |

After editing anything in `client/` or `shared/`, run `npm run build` and restart the server.

## How online play works
The server simulates every match. Browsers send only a steering angle, so players cannot fake
speed or territory. The server sends changes 20 times a second. Rooms hold up to 10 players,
and online matches have no bots. "Practice vs AI" works offline.

## Limits to know about
- Your own steering waits for the server, so a distant server will feel laggy. Pick a nearby region.
- A profile lives in the browser that made it. There are no passwords or account recovery.
- Chat has length and rate limits but no word filter, report or block tools. Add them before opening it to strangers.
- One server process, no database. Suited to friends and small groups.
