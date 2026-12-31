# עושים פה סדר

A Hebrew, right-to-left arcade brawler for desktop browsers. Survive **מהומת הכיסאות** on the pool deck at ימית 2000 in Holon. The event and adult characters are fictional. The park is a stylized reconstruction based on the supplied references.

![Main menu](docs/screens/menu.jpg)

## Run locally

Use Node.js 22.12 or newer, npm and a WebGL 2 browser. The GLBs, font dependency, cover art and music ship with the project. Asset creation tools are optional.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Choose **התחלת משחק** or open **בחירת שלב** and select **חולון**. Space or Enter skips the flyover. The first user gesture enables sound. If the browser declines pointer lock, click inside the canvas. Esc opens the pause menu. Settings, bindings, best score and stars are stored locally per browser origin.

## Play

|Input|Action|
|---|---|
|Mouse, wheel|Turn the hero and camera together, look up or down, zoom with the wheel|
|W, S, A, D|Move forward, backpedal or strafe left and right while maintaining aim|
|Left Shift, Space|Sprint, jump|
|Left click|Chain up to three punches, swing a carried object or use selected spray|
|Right click, F|Heavy attack, kick|
|Q, left Ctrl|Dodge in the movement direction or backwards, hold to block in front|
|E, G|Pick up or set down a nearby item, throw it toward a target|
|Hold R|Spray a short cone in front of the hero|
|1, 2, 3|Fists, pepper spray, held item|
|Tab, Esc|Toggle between free aim and facing a locked enemy, pause|
|F3|Developer panel in the Vite dev build|

A warning marks a throw windup. Move sideways once a thrower has aimed. Spray several opponents together and follow up before they recover. Stand near a chair and use E before a thrower claims it. A held prop can break. Each wave ends after all attackers are knocked out. Collect the red kit and orange can during the six-second break. Pressing continue after the last available stage returns to the menu.

## Build and verify

```sh
npm run typecheck
npm test
npm run test:e2e
npm run build
node tools/verify-static.mjs
npm run preview
```

The browser tests use installed Chrome by default. To use Playwright Chromium, install it with `npx playwright install chromium` and set the environment variable `PW_CHANNEL` to `chromium`. The suite starts its own development server on port 5173 or reuses an existing one there. It writes screenshots under docs/screens. The full-speed rendering test takes about a minute.

For static hosting on Vercel or Netlify use the Vite preset, build with `npm run build`, and serve the contents of `dist/` over HTTP(S). No database, API, environment secrets or remote asset service is needed. Only public assets are copied into the build. Keep the reference photographs outside the web root.

## Project notes

- [Architecture and extension guides](docs/architecture.md)
- [Photographs and inferred layout](docs/yamit2000-reference-analysis.md)
- [QA results and limitations](docs/testing.md)
- [Asset creation and credits](docs/art.md)
- [Editable encounter data](src/levels/yamit.ts)

![Gameplay](docs/screens/game.jpg)

