# עושים פה סדר

A Hebrew, right-to-left arcade brawler for desktop browsers. Survive **מהומת הכיסאות** on the pool deck at ימית 2000 to unlock **מלחמת החניות**, a driving and combat mission in Holon. Both events, the parking ticket and the adult characters are fictional. The park is a stylized reconstruction based on the supplied references.

![Main menu](docs/screens/menu.jpg)

## Run locally

Use Node.js 22.12 or newer, npm and a WebGL 2 browser. The GLBs, font dependency, cover art and music ship with the project. Asset creation tools are optional.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Choose **התחלת משחק** or open **בחירת שלב** and select **חולון**. Space or Enter skips the flyover. The first user gesture enables sound. If the browser declines pointer lock, click inside the canvas. Esc opens the pause menu. Settings, bindings, best score and stars are stored locally per browser origin.

## Hebrew voice acting

The parking mission ships with 25 pre-rendered Hebrew lines across four speaking roles. The **קולות דמויות** setting controls dialogue. Pausing holds the current line, and skipping a film clears it. Playback uses bundled audio and requires no speech service or API key.

This is a noncommercial development build. Three voices were generated on [elevenlabs.io](https://elevenlabs.io) without signing in. For publication see [ElevenLabs attribution and commercial use](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform) and [voice credits](docs/art.md). Check the necessary rights before distribution.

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

## Level 2 · מלחמת החניות

Choose **המשך** after winning the first encounter. You can also open **בחירת שלב** and choose **2 · מלחמת החניות**. The save is tied to the browser and origin. Use **המשך מנקודת השמירה** on the second level's card to resume a saved checkpoint.

|Driving input|Action|
|---|---|
|W, S|Accelerate, brake and reverse|
|A, D|Steer left or right|
|Space|Handbrake|
|Mouse, C, left Shift|Orbit the car, switch chase and hood cameras, look behind|
|E, H|Get out when stopped or get back in at the driver’s door, honk|
|Escape|Pause|
|Space or Enter during a cinematic|Skip ahead|

Follow the yellow arrow and slow down as the hatchback pulls out. Turn right toward the green bay and straighten out in the direction of the chevrons. Hold the handbrake for a second with the whole sedan inside. Combat uses your usual bindings. Watch for the knife warning and use Q with A or D to dodge across a red vehicle lane. A sidewalk or parked car can provide cover. Beside a dropped knife, press E to pick it up and use either mouse button to attack.

The mission saves at parking, the reinforcement call and the start of the boss fight. A retry restores the latest checkpoint. Winning saves results and stars and clears the checkpoint.

![The Holon commercial street](docs/screens/parking.jpg)

## Build and verify

```sh
npm run typecheck
npm test
npm run test:e2e
npm run build
node tools/verify-static.mjs
npm run preview
```

The browser tests use installed Chrome by default. To use Playwright Chromium, install it with `npx playwright install chromium` and set the environment variable `PW_CHANNEL` to `chromium`. The suite starts its own development server on port 5173 or reuses an existing one there. It writes the pool screenshots under docs/screens and the parking mission under test-results/holon. The full-speed rendering test takes about a minute.

For static hosting on Vercel or Netlify use the Vite preset, build with `npm run build`, and serve the contents of `dist/` over HTTP(S). No database, API, environment secrets or remote asset service is needed. Only public assets are copied into the build. Keep the reference photographs outside the web root.

## Project notes

- [Architecture and extension guides](docs/architecture.md)
- [Photographs and inferred layout](docs/yamit2000-reference-analysis.md)
- [QA results and limitations](docs/testing.md)
- [Asset creation and credits](docs/art.md)
- [Yamit 2000 encounter data](src/levels/yamit.ts)
- [Commercial street layout](src/levels/parking.ts) and [mission phases](src/missions/parkingMission.ts)

![Gameplay](docs/screens/game.jpg)

