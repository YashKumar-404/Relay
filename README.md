# Relay

**[Open the live demo on Vercel](https://relay-demo-liart.vercel.app/)** · Requires the workspace password.

A shared Kanban workspace built with React, TypeScript, Socket.IO and Yjs. Move a task, edit the same description together or leave a comment. Other people on the project see changes, named cursors and editing indicators in real time.

## Deploy to Vercel

1. Extract the archive and keep the folder containing `package.json` and `vercel.json` together. Do not upload an old installation with personal data or secrets.
2. Sign in at [Vercel Drop](https://vercel.com/drop) and choose the clean extracted `Relay` folder. Use the Vite preset and keep the build settings from `vercel.json`. Use a project with Fluid compute enabled.
3. With no environment variables you get **Browser demo**. It saves boards in the current browser and shares edits, presence and cursors between tabs of that browser on the same origin. An invite opened on a different computer will have independent data.
4. For collaboration across devices, configure the three production variables below in the project's **Settings → Environment Variables**, then **redeploy** from source. Do not prefix secrets with `VITE_`. Do not put passwords in invitation links. Configure all three together.
5. After redeploying, visit the production URL. A shared workspace prompts for the workspace password. Open **Invite**, share the link with a trusted teammate, and share the password separately. Use different display names and verify that both cursors appear. Reload to check saved edits.

| Production variable | What to enter |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string for an empty database with table creation privileges. A managed pooled URL with TLS is recommended. |
| `REDIS_URL` | Redis connection URI supporting TCP and Pub/Sub, typically `rediss://...`. An HTTP REST endpoint will not work. |
| `RELAY_PASSWORD` | A unique random workspace password of at least 16 characters. Everyone with this password has editing access to all projects. |

Relay also accepts the Marketplace names `NEON_DB_DATABASE_URL` and `REDIS_DB_REDIS_URL` when the corresponding standard variables are unset.

You can connect a PostgreSQL and Redis provider through the Vercel Marketplace or use existing services. Check provider quotas and prices before creating resources. Use separate services and credentials for Preview or leave all three unset there. Local board files and browser demo data are never migrated automatically. Cloud data starts with the sample boards.

### PowerShell deployment alternative

Run the following in a clean project folder. A GitHub repository is optional.

```powershell
Set-Location C:\Github\Relay
npx.cmd --yes vercel@latest login
npx.cmd --yes vercel@latest deploy --prod
```

Run the deploy command again after changing the project's production variables. The `deploy.cmd` shortcut runs the interactive deployment for you. Check the team and project before accepting the prompts.

### Cloud implementation and access

- The Vercel build command is `npm run build:vercel`. The normal `npm run build` is for the local Node server. Cloud builds inject only the selected mode into the frontend. Missing or partial configuration cannot open an unprotected shared workspace.
- `api/relay.ts` exports a Node HTTP server for Vercel Functions. Socket.IO connects to `/api/relay/socket.io` using WebSockets. `server/realtime.ts` initializes Redis before assigning sockets to rooms. The client reconnects and requests fresh state when a function connection expires.
- The password is checked on the server. It stays in the tab's session storage for reconnects. Close the tab after use on a shared computer. This is a shared password for trusted groups, without individual accounts, roles or per-board permissions. Rotate it and redeploy if exposed. Existing connections can remain active until they disconnect.
- Demo mode needs a modern browser with site storage, Web Locks and BroadcastChannel enabled. It can be tested by opening the invite link in a second tab. Do not enter sensitive data into sample projects.
- For the optional live test on a deployed shared workspace, set `RELAY_A` to the HTTPS project URL and `RELAY_PASSWORD` in the test process environment, then run `npm run test:live`. Use a disposable database for tests.
- [Vercel WebSockets](https://vercel.com/docs/functions/websockets) · [Vercel deployments](https://vercel.com/docs/deployments)

## Windows setup

Install Node.js 22.14 or newer with npm. Extract the ZIP before running any commands.

- Double-click `install.cmd` in the extracted Relay folder to copy the project to `C:\Github\Relay` and start it. The installer refuses to overwrite an existing installation.
- If you extracted the Relay folder directly into `C:\Github`, just double-click `run.cmd`. The launcher installs packages from the lockfile and builds the website on its first run. The first run needs internet access.
- Open [Relay](http://127.0.0.1:4200/) and keep the terminal open. Press Ctrl+C to stop. Double-click `run.cmd` to start again. Run `npm.cmd run build` after changing frontend files.

To install and start manually from PowerShell, use the following commands in place of the launcher.

```powershell
Set-Location C:\Github\Relay
npm.cmd ci
npm.cmd run build
npm.cmd start
```

On macOS and Linux, run `npm ci`, `npm run build` and `npm start` in the project directory. For frontend development use `npm run dev` after installing packages. Restart that process after server changes.

## Try it together

1. Open **Product launch** and choose **Invite → Open in a new tab**. Join with another display name. The original tab keeps its own name.
2. Put the windows side by side and move a pointer over a card. Named cursors fade when idle. Open the same task twice, then type at different positions in its description.
3. Drag a card to another column, or edit its status from the task dialog. Hold briefly before dragging on touch screens. Use the column menu to rename a column.
4. Press **N** to create a task, **Ctrl K** to search this project or **Esc** to close a dialog. Click your profile to change your display name. **My tasks** filters the current project by that name.
5. Use **+** beside Projects for a blank project. Share its link using **Invite**. The three starter projects contain sample tasks and fictional assignees. Only connected sessions appear in the online roster.

## Share on a trusted LAN

The default server only accepts connections from your own computer. For a second computer, stop the local server, open PowerShell in the built project directory, and bind to your computer's private network address. Substitute your actual Wi-Fi or Ethernet IPv4 address from `ipconfig` for the example.

```powershell
$env:HOST = "192.168.1.20"
npm.cmd start
```

Open `http://192.168.1.20:4200/` with the same substitution, then copy the invite link. Both devices must be able to reach that host. No external hosting or tunneling is required.

**Local and Docker trust boundary** — The standalone server is a development workspace for trusted participants. Display names are editable. There is no authentication, role enforcement, link expiration or transport encryption in this setup. Participants with access can change or remove tasks. Keep it off the public internet and avoid sensitive data.

## Storage and collaboration

| Mode | Start | State |
| --- | --- | --- |
| Local | `npm start` after build | One Node process, one binary Yjs snapshot per project under `data/` |
| PostgreSQL + Redis | `docker compose up --build` | PostgreSQL stores board snapshots in a named volume. Redis distributes events across servers. |

Docker Compose uses the same [local URL](http://127.0.0.1:4200/). Stop the standalone server first. The two modes have independent datasets. Run `docker compose down` to stop the stack while preserving its volume. Compose uses development credentials and publishes only the app on loopback.

To run separate app processes outside Docker, set `DATABASE_URL` to a PostgreSQL connection string and `REDIS_URL` to a Redis connection string on each instance. Set a distinct `PORT` for each process on the same host. Use shared services. The server creates the `relay_boards` table at startup. Redis requires PostgreSQL in this configuration. `DATA_DIR` changes the local storage folder.

- **Shared data** — Each project has one Yjs document. Task titles and descriptions use Y.Text, checklist items use Y.Map and comments use Y.Array. Moves change rank and stage on an existing card. Concurrent text changes merge. Concurrent assignments to the same scalar field resolve to one value under Yjs conflict resolution.
- **Delivery** — Socket.IO uses WebSockets. A server acknowledges an update after storing it. PostgreSQL row locks serialize writes to the same project, and the Redis adapter fans out updates. Rejoining and periodic snapshots reconcile missed changes. Pointer positions use volatile messages relative to the card or column and are never stored in the database.
- **Offline behavior** — Unsaved edits stay in memory while the tab remains open. Wait for **Live** before closing. The browser stores display names, starred projects and recent project links locally. It does not keep an offline copy of the full board.
- **Scope** — Intended for small teams and experiments. The server reads and rewrites a whole project snapshot per write batch. Large boards and high write rates need benchmarking and a different persistence strategy.

## Verification

- `npm test` covers concurrent edits, moves, deletion, out-of-order updates, duplicate delivery and storage isolation. Set `TEST_DATABASE_URL` to a disposable PostgreSQL database to include the database test.
- With the server running, `npm run test:live` opens two clients in a fresh project and checks cursor events, update delivery and persistence after reconnecting. Set `RELAY_A` and `RELAY_B` to two server URLs to exercise Redis fan-out. This writes a test project.
- `npm run build` type-checks the project and builds the production frontend.

## Project structure

- `src/model.ts` defines the shared schema, initial data and task ordering.
- `src/sync.tsx` handles WebSocket state, collaborative text, selections and remote cursors.
- `src/main.tsx`, `Board.tsx` and `Editor.tsx` implement the project and task interfaces.
- `server/index.ts` serves assets, presence and project updates.
- `server/store.ts` implements local and PostgreSQL storage.

The interface uses Lucide icons and Inter. See `licenses/Inter.txt` for the font license.
