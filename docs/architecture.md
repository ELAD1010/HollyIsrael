# Runtime and extension points

## Ownership

- `src/main.ts` owns the menu, cinematic, live, paused and result transitions. A restart frees the Rapier world, disposes the mixers and skeletons, and clears per-encounter objects. Shared park geometry and GLBs survive retries. `import.meta.env.DEV` gates the GUI and test handle.
- `core/loop.ts` accumulates frame time with a 100 ms cap and advances in 1/60 s increments. `core/input.ts` separates key edges, held buttons, relative mouse deltas and abstract controls. `core/save.ts` uses the versioned key oseem.save.v1. The settings and score persist even if a later run earns fewer stars.
- `levels/session.ts` creates a fresh deterministic encounter. The combat layer holds attack windows, target filters, stamina, combo, armor and crowd-control rules. Enemies share the same fighter and damage pathways. Invulnerability and guarding are applied at impact. Damage uses a per-swing victim ledger. Hit-stop freezes simulation while the feedback layer keeps drawing.
- `physics/world.ts` owns fixed walls, kinematic fighter capsules and deck boundaries. The controller integrates motion and constrains planar positions. Rapier resolves prop contacts and gravity. `physics/props.ts` manages reservations, disabled carried bodies, projectile release, spin, impacts, floating and durability. The source is cleared on the first collision or timeout.
- `ai/navigation.ts` caches a grid with obstacle clearance, uses sight checks and replans blocked routes. The crowd manager separates pairs and allocates simultaneous melee/throw opportunities. `ai/brain.ts` makes state transitions, including the fallback to hand combat.
- `rendering/stage.ts` syncs models, hand positions, camera, lights, title scene and pooled particles. `rendering/assets.ts` loads the authored GLBs, merges each look, assigns vertices to named bones and binds a Three.js skeleton. `rendering/animation.ts` generates reusable quaternion clips and crossfades AnimationMixer actions. Combat phase drives the contact pose at 45% of the associated clip. After collision resolution, Fighter.trackSteps measures ground travel and advances the step cycle from the stride lengths in combat/fighter.ts. The animation mixer samples the corresponding leg poses while the arms can block, carry or spray independently.
- `levels/park.ts`, `builders.ts` and `rides.ts` generate the environment using instanced repeat geometry, merged custom meshes, generated canvas textures and shaders. World units approximate metres. Y is up, the hero faces local +Z, and the starting camera looks toward world −Z.
- `ui/` renders RTL HTML, SVG and CSS. The overlay ignores pointer input during gameplay. `audio/sound.ts` unlocks Web Audio on a gesture, loops local audio, pans events and routes them to independent gain nodes.

## Add a level

1. Use the contract in `src/levels/definition.ts`. Copy the definition in `src/levels/yamit.ts` and give it a stable ID. Enter Hebrew strings, rewards, weapon IDs, lighting, audio basenames and the optional next ID. Register it in LevelRegistry and point the preceding level's next field to it. Replace its locked marker in `ui/menu.ts` with a selectable button and assign the selected definition before starting.
2. Supply spawn and inward-facing gates in [x,y,z] order. Use enough gates for the largest wave. Set each pool and playable rectangle as [centreX, centreZ, width, depth]. Solids add height. Avoid objects on spawn points. Define pickups, recovery time, role arrays, simultaneous attack slots and friendly fire.
3. For another park, edit landmarks, the prop placements and scenery loops. Landmarks already carry position, yaw in radians and uniform scale. Prop arrays contain kind, x, z, optional yaw and optional tilt. A different environment needs its own renderer that implements root and update, registered under the level environment key in the environments table in `rendering/stage.ts`. Replace the water-specific art and camera occlusion rules there.
4. For a different win condition, extend the finish type and move the new check into Session.step. The shipped condition clears all waves. Check camera clearance in F3, validate paths from each gate and add an encounter pilot test.

## Add a weapon

1. Define an Attack with strike in `weapons/registry.ts`. Tune windup, active time and recovery in seconds. Provide range, total arc in degrees, damage, impulse, stamina cost, clip, sound and particles. Add a registry entry with a distinct ID, category, models, AI flag, cooldown and durability. Reuse a clip or implement its pose in `rendering/animation.ts`.
2. Instantiate with WeaponFactory.create. Invoke `session.weapons.use(owner, item, point, session.stats.time)` for a direct or projectile example. The action system advances shots each fixed tick. The optional area radius and status apply on contact or at the target. The foam pistol, water grenade, stick, toy knife and water bomb demonstrate development behaviors and share proxy models. To ship one, add its own art, selection/input and projectile rendering. These examples are outside the Holon loadouts.
3. For a carryable world object, add its mass, half-height, radius, restitution, damage and durability to propData, load its GLB in Assets and choose a collision shape in Prop. Add a placement. Respect the reservation owner and clear the projectile source after impact. Extend the brain's choice predicate for AI use.

## Add an enemy

Define a Role entry in `combat/fighter.ts`, including speed, scale, health, resistance, reaction delay and aggression. Assign a visual preset in Session.spawn. Add an AI preference or state in decide and a role to a wave. Choose accessories and material remapping in `rendering/assets.ts`. The heavy reuses the same skeleton with wider shoulders. Test its approach through the narrowest gap and its interactions with the shared attack-slot budget.

## Create a cinematic

Each shot has duration, start and end camera positions, two look targets, two fields of view, a Hebrew title and an optional event. The timeline uses smootherstep for camera motion and a continuous orbit for the handoff. The HUD handles bars, fade and title entrance. Bind custom events to the triggers table on the definition. Use `levels/yamitIntro.ts` as the example. The Holon riot handler expects the first thrower, fourth enemy, first chair and first table. Keep changes idempotent or guard them with elapsed time. Finish must clear reservations and leave a valid first wave even when skipped midway. Test Space and Enter at several points.
