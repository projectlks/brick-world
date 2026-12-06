# Brick World — 2.0 alpha

An original browser-based modular brick construction sandbox. Next.js App Router, React, Three.js (direct integration), Rapier physics, IndexedDB, and a Node SQLite server. Basic brick models are procedurally generated, with optional static GLB overrides. This is a **development alpha**, not a production release.

## Windows installation

1. Install Node.js 22.13+ (a supported LTS release recommended) from https://nodejs.org/.
2. Extract the ZIP into `D:\Project` so `D:\Project\brick-world\package.json` exists. Do not overwrite an existing project without backing it up.
3. Double-click `Start.cmd`, or open PowerShell and run:

```powershell
cd D:\Project\brick-world
npm install
npm test
npm run dev
```

Open http://localhost:3000/play. The initial npm install requires internet access. The server uses SQLite built into Node 22.13+; no external database setup is necessary. Some Node releases print an experimental SQLite warning.

## Controls

- Select a block in the library; left click the ground or an existing block face to place it. Green preview is valid; red means collision/out-of-bounds. Horizontal grid units are one stud; vertical grid units are one third of a world unit.
- Middle mouse drag orbits, right drag pans, wheel zooms. Touch camera controls are available through OrbitControls; the interface is desktop-first and mobile interaction has not been verified.
- B = build, V = select, X = delete tool, R = rotate 90 degrees, F = fit model, Escape = clear selection. Paint tool uses the active palette color. Inspector can edit selected X/Y/Z, rotate, duplicate, recolor, or delete.
- Ctrl+Z / Ctrl+Y undo / redo; Ctrl+C / Ctrl+V copy/paste selected block; Ctrl+S saves locally. Undo depth 40. Local projects are kept in IndexedDB per browser profile.
- `Load demo vehicle` creates a connected chassis with four wheels and a motor. Press **Simulate**; W/S accelerate/reverse, A/D steer, Space brakes. Stop returns to the unchanged editor model. For your own vehicle, use at least two connected X-axis wheels (rotation 0 or 180 degrees) and a motor in the same face-connected component. A gear adds a simplified power multiplier; gear teeth do not mechanically mesh. Multiple powered groups respond to the same controls.

## Part library

48 procedural part types: 11 bricks, 12 plates, 6 smooth tiles, 4 slopes, 2 curved slopes, 6 round bricks/plates/tiles, a cone, a flower, two windows (including a frame with clear glass), and 3 machine parts. Use category buttons or search by name/size (for example, `1x2`). Existing saved part IDs remain compatible. Smooth tiles have no visible studs; all shapes still use the editor's rectangular grid occupancy and simplified connection rules.

## Features / scope

| Version | Implemented in source |
|---|---|
| 0.1 | 3D camera, grid, scene, procedural blocks |
| 0.2 | Unlimited inventory, face/grid snapping and overlap prevention |
| 0.3 | Rotation, delete, paint, selection and coordinate editing |
| 0.4 | Undo/redo, copy/paste, IndexedDB save/load, world JSON import/export |
| 0.5 | 48 part types, developer-provided GLB overrides, GLB export |
| 1.0 | Local-server registration/login, private server projects, public gallery and remix |
| 2.0 | Gravity, compound rigid bodies, motor-driven raycast vehicle, steering/braking, simplified gear boost |

The editor intentionally caps placed parts at 10,000, physics at 1,500, and GLB export at 2,000; these are protective limits, not benchmarked performance guarantees. Infinite inventory means no inventory quantity is consumed. Blocks use rectangular occupied grid cells, including slopes/windows/wheels. Connection means face adjacency, not a physically accurate stud-and-tube connection system. Simulation uses simplified box colliders (raycast wheels for powered vehicles). There is no true gear-joint/motor torque network, arbitrary user-defined GLB parts, multiplayer, or chunk streaming yet.

## Accounts and storage

- Sign in / Register with an email and password (10+ characters). Email is an identifier only; no messages are sent, no verification or password reset is implemented. Save to account stores the project in the server's SQLite database. Check Publish on cloud save to make it public. Gallery > Remix opens a copy rather than overwriting the original. To unpublish, open your account project, uncheck Publish, and save again.
- `data/brick-world.sqlite` (plus SQLite WAL/SHM files) is created on demand. Back up via SQLite backup or stop the server before copying the data directory. Set `BRICK_DATA_DIR` to an alternate persistent directory. Never commit real user data.
- The app uses scrypt password hashes, hashed random session tokens, HttpOnly same-site cookies, origin checks, request/part validation and ownership checks. Authentication throttling is basic, in-process, and assumes a trusted reverse proxy for IP headers. Public deployment still needs HTTPS, trusted proxy configuration, robust distributed rate limiting, email verification/password reset, abuse moderation, security review, observability and backups. Set `COOKIE_SECURE=true` on HTTPS. Browser crypto APIs require localhost or HTTPS.
- Use a persistent Node.js server/VPS for online hosting (SQLite is unsuitable for ephemeral serverless storage). For a public multi-instance service, migrate to a managed database and production auth. No external cloud is configured by this project.

## Custom models

The sample `public/models/motor.glb` is an original generated asset. The manifest `public/models/manifest.json` maps existing block types to static `.glb` assets. Export a model from Blender, put it in `public/models/`, and add an override for a key in `src/blocks.mjs`. Imported geometry is centered, fitted to the grid footprint, and recolored by the selected palette; textures, animation, and original materials are not preserved. Use only trusted assets. Add new part definitions in `PARTS` and geometry/physics rules to introduce entirely new types; user-uploaded arbitrary GLB blocks are not yet supported.

## Source map

- `app/`: Next.js pages, CSS, route handler.
- `src/Workshop.jsx`: editor UI and commands; `src/Viewport.jsx`: Three.js renderer, instancing, input, export.
- `src/blocks.mjs`: part catalog, grid collision, validation, snapping, connected components.
- `src/geometry.mjs`: procedural geometry and GLB overrides.
- `src/physics.mjs`: Rapier gravity, compound bodies, vehicle controller.
- `src/server.mjs`: SQLite user/session/project storage; `src/storage.mjs`: IndexedDB.
- `tests/`: dependency-free engine and storage/auth tests.

## Verification / next steps

Seven Node test cases passed when packaged. JavaScript module syntax and TSX/JSX parse checks passed. npm registry DNS was unavailable in the generation environment, so dependencies could not be installed; a full Next build, browser rendering, actual Rapier runtime behavior, GLB rendering and end-to-end integration were not tested. There is intentionally no generated lockfile. Run `npm install`, `npm test`, `npm run build`, then follow the smoke test below on your machine. Keep the generated lockfile after a successful install.

1. Open `/play`. Place and stack several bricks; rotate, paint, select, duplicate, move, delete. Try an overlap (must be rejected). Undo and redo.
2. Save locally, reload browser, open Projects, restore; export JSON and reimport it. Export GLB and open in a model viewer.
3. Register, save privately, sign out, verify the private project is inaccessible. Sign in, publish; open Gallery in a separate browser profile and remix it. Unpublish and verify disappearance.
4. Load demo vehicle, simulate, try steering/acceleration/braking; stop and check original model remains unchanged. Build a disconnected tower and simulate gravity.
5. Run `npm run build` and `npm start` to verify the production bundle. If any check fails, report the terminal error; do not expose the alpha publicly until runtime and security checks are complete.

References: https://nextjs.org/docs/app/getting-started/installation and https://rapier.rs/docs/user_guides/javascript/character_controller/.

## Official-instructions starter house

The library starts with Little house from LEGO Classic 11001, reconstructed from the [official PDF](https://www.lego.com/cdn/product-assets/product.bi.core.pdf/6262053.pdf#page=6), printed pages 6-11. Choose Build step by step, then Place step 1 through 9, or Load complete house. The nine steps use 18 physical pieces represented by 17 editor blocks: the window frame and clear pane are one assembly. Each step uses normal collision/support checks and a single undo entry; progress follows the actual blocks, including undo/redo. The parts list and per-part positions support manual building too. Added cone, flower and glazed-window parts are available throughout the editor, simulation and GLB export. Geometry remains a simplified procedural representation; it is not an official LEGO digital asset or a full mechanical connection simulation.
#   b r i c k - w o r l d  
 
## Add a part by Design ID

In the library, choose **Add by Design ID**, enter a supported numeric Design ID (for example, 6111 for a 1 x 10 brick), and choose **Find brick**. Inspect the interactive 3D preview, choose a color, then **Add to library**. Place the selected part on the ground or connect it above/below another part as usual. Existing parts show **Use this brick**, so importing 3001 selects the existing 2 x 4 brick rather than duplicating it.

Version one supports 56 verified designs across bricks, plates, tiles and ordinary slopes. The dialog lists every supported ID. It adds 24 optional types to the 48 default types (72 total). Element IDs, printed variants, Technic connectors and IDs outside the list are not supported. LEGO Design IDs map to explicit LDraw filenames, including mould variants such as 3068 -> 3068b.dat.

The selected catalog IDs persist in browser local storage. Worlds store stable part types, so JSON import/export, local and account saves, gallery remix, undo/redo, rotation, group movement, gravity, simulation and GLB export use the same catalog on client and server. Imported worlds reveal their parts in the library on another browser. A browser storage failure is reported; it does not prevent placing or saving parts in a world.

Bundled LDraw models in public/models/designs include all dependent files. Runtime imports only fetch assets from this app; no API key or external catalog request is required. The original author and license headers are preserved. See public/models/designs/credits.json for source URLs and CC BY 4.0 attribution. Models are recentered, oriented, and scaled to this editor's units (20 LDraw units per stud; 8 per plate). Geometry is from the LDraw community library, not LEGO-provided CAD assets. Collision and connections remain simplified rectangular grid rules, including slopes and tiles.

Developers can extend src/design-catalog.mjs with a verified mapping, dimensions and supported shape, then run node scripts/bundle-designs.mjs to bundle source dependencies and attribution. The bundler downloads only from the LDraw official library, checks licensing, retries rate limits, and reuses existing packed sources. Run npm test and npm run build after refreshing assets.
