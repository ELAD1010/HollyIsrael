# Verification

## Automation

Tested locally with Node 22.23.4, Vite 7.3.8, Vitest 4.1.12 and Playwright 1.66.1 using installed Chrome on Windows. A separate empty folder containing only package.json and package-lock.json installed all 62 packages. On the test machine, npm required Node’s system certificate store (`NODE_USE_SYSTEM_CA=1`) for downloads. No global npm configuration was changed.

|Check|Observed result|
|---|---|
|Clean dependency install and audit|Succeeded, no npm advisories reported for the resolved tree|
|TypeScript and production Vite build|Passed. Static output about 9.8 MB before server compression|
|Simulation|74 Vitest cases passed, including foot contact and punch alignment on the skeleton, blocked movement, directional dodge buffering, landing momentum, legal hit frames, combo, dodge immunity, blocking, spray cone and occlusion, object reservation and release, flotation, obstacle routing, AI crowd spacing, idle defeat, melee wear and area projectiles|
|Chrome interface|Hebrew layout, key rebinding/reset, map, all quality values, cinematic shots, Space/Enter skip, pointer lock, mouse-driven facing, lock-on framing and release, parasol visibility, mouse attack, held spray, E/G chair actions, Tab, pause/resume, defeat/retry, result screen, continue and saved stars on reload|
|End-to-end encounter|A controller using only abstract movement, targeting, spray and attack inputs cleared all 20 opponents while the game rendered in real time. Game clock 42.87 s, 21 damage taken, seven chairs avoided, best streak 13 and score 14,180. The controller used normal damage and health rules. Human difficulty remains unmeasured.|
|Six retries|All six snapshots reported 67 renderer geometries, 20 textures and 34 rigid bodies. This check covers resource counts only.|
|Static preview|Production Chrome loaded local assets and reached gameplay, paused and returned to the menu without page errors, console errors or HTTP errors. No window.game, GUI or developer hotkey panel appeared. The title menu fit the viewport at 1024×768, 1280×720, 1920×1080 and 2560×1080.|

All 13 browser cases passed together, including the knife and car impact tests that reproduced the previous crash. The automated suite uses a development-only handle to observe transitions. The mouse and keyboard exercise freezes AI and briefly positions the player beside a known pickup to isolate interactions. Accelerated tests drive fixed steps directly. The separate real-time controller feeds the normal update loop. The browser checks log any console errors. Rapier compatibility initialization emits a deprecation warning inside the installed package. The supported public init signature takes no arguments.

## Parking mission

The Chrome route starts with a locked map, then uses a temporary profile with the first stage cleared. It follows the driving and combat controls at fixed simulation steps through all cutscenes, vehicle attacks, the three boss phases, the ticket reveal and the results save. The final run returned 95% parking accuracy, nine opponents defeated and three stars. The separate keyboard test covers the hood camera, horn, reverse, exit and entry, pause, cinematic skips, mid-confrontation reload and duel restart. The Yamit results test also enters level two through the continue button.

The simulation checks the parking angle, speed and time requirements, a full-throttle approach, seat exclusion, knife disarm and pickup, all four damage tiers, a dodge and repeated contact, a blocked driver, a guarded door, a disabled engine, reinforcement skipping, three serialized combat checkpoints and a complete input-driven run. The production smoke test visits both levels and returns from the street to the water park without the developer handle.

[Parking](screens/parking.jpg) · [Group fight](screens/street-fight.jpg) · [Vehicle warning](screens/vehicle-warning.jpg) · [Results](screens/parking-results.jpg)

### Hebrew speech

The browser decodes all 25 MP3s and checks each duration against its subtitle window, as well as peak levels, actual Web Audio playback, pause and resume, skipping the opening and skipping the confrontation. Simulation tests cover speaker selection, missing clip files, queuing the driver after a friend, cancellation and repeated barks.

### Recovery after losing a knife

The two live Chrome tests start the hero with a knife, let the AI land either a knife strike or a vehicle charge and check that health decreases, the item drops and a left movement input works after recovery. The simulation also checks a 17 HP heavy strike during the group fight, manual drops, weapon switches and picking the knife back up. The Yamit chair test checks that thrown props still work.

### Vehicle routing and street camera

The street simulations check four vehicle obstructions, including a crosswise sedan close to the bumper. Each driver must preserve vehicle health, signal a clear lane for at least 1.85 seconds and reach a stationary target. Other cases cover a lane blocked during the warning, sidewalk cover and a player who sidesteps after the warning starts. The camera tests orbit seven locations and repeat three orbits at the lowest pitch. They check the largest frame-to-frame turn and movement, open-road pitch and reverse camera behavior. Movement tests cover contact with an angled sedan and the boss retreat from seven starting points.

A separate live Chrome check placed the white sedan across the street and started the vehicle encounter. The boss drove around it before signaling. The stationary player took 60 damage and recovered control. A second run with a sideways dodge ended the attack at 100 HP.

## Performance

The design target is 60 FPS. One five-second requestAnimationFrame sample during wave one in headless Chrome at 1440×810, high quality, ANGLE Direct3D 11 on an NVIDIA GeForce RTX 3070 measured **164.96 frames/s**, with a 95th-percentile frame interval of **6.2 ms**. The final sampled render reported 200 calls and 422,534 triangles. This includes the scene as rendered by the development server. The simulation is independently fixed at 60 Hz. These observations are specific to this machine, camera and short interval. Integrated GPUs, phones and other browsers were not benchmarked.

## Limitations

- Two playable encounters in Holon. The other cities are locked map markers. The outlying rides, public facilities and pools are scenery. The enlarged deck is the arena. This is an inferred recreation with simplified geometry and background visitors.
- Artwork is intentionally more detailed than the runtime stylized rigs. The rig blends skin weights around the shoulders, elbows and shirt hem. Hand sockets are approximate. Some pose intersections can still occur. The menu layers animated Three.js elements over original key art.
- Water uses a procedural pool floor, moving caustics and analytic reflection/refraction approximations. Contact shadows and directional shadow maps provide grounding. No screen-space ambient occlusion, cinematic depth of field, full fluid solver or planar reflection pass is used.
- The parking mission uses four synthetic Hebrew voices and subtitles. Water park characters keep the original nonverbal reactions and comic chatter. Movement is built for keyboard and mouse. No touch or gamepad implementation ships.
- The example projectile weapons still use proxy art. The arcade knife has its own model and animations. The game uses simplified prop colliders, a bounded arena and a static obstacle grid. Props can occasionally come to rest beyond the reachable deck.
- The active fleet uses planar steering, kinematic collision hulls and visual suspension. The background parked rows are fixed obstacles. Traffic beyond the playable blocks and fleeing pedestrians are ambient animation. Difficulty has been checked with automated controls.
- No public hosting was performed. The static build was verified locally. Progress stays on the same browser and origin and will be lost if browser data is cleared.

## Screenshots

[Menu](screens/menu.jpg) · [Map](screens/map.jpg) · [Aerial](screens/aerial.jpg) · [Pool](screens/pool.jpg) · [Chair pickup in intro](screens/riot.jpg) · [Hero](screens/hero.jpg) · [Gameplay](screens/game.jpg) · [Carrying a chair](screens/carry.jpg) · [Spray](screens/spray.jpg) · [Final wave](screens/wave-3.jpg) · [Results](screens/win.jpg) · [Defeat](screens/loss.jpg)

