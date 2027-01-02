# LabDesk 3D workshop verification

The local upgrade covers four existing WebGL labs. [Compare the screenshots](index.html) or open the [per-lab checklist](checklist.md), [measurements](performance.md) and [model inventory](../../public/models/manifest.json). The gallery works from disk. All workflows use interactive meshes. The screenshot folders only contain test evidence.

## Inventory and findings

The inventory test instantiates the eleven entries in `src/engine/catalog.js` with `startWorld` and selects worlds with a rig, physical cable or room. The four results reach the same lazy React Three Fiber canvas in `src/physical/Scene.jsx`.

| Lab and engine ID | Baseline finding | Change | Workflow checked locally |
|---|---|---|---|
| Hardware Assembly · hardware | A solid lid concealed the tray, labels covered small parts and eight decorative screws never changed | Transparent inset, keyed components, actual loose fastener stock, alignment previews and a tool selector | Mount six standoffs, fit CPU and cooler, seat DIMMs and drives, fasten, route power, inspect, close, POST and boot |
| PC Disassembly · teardown | A closed case hid all internals. The default readout named the cover when the task was shutdown | Visible hardware and power state, OS-request press, AC interlock, animated fan groups, guided latch and panel motion, exploded groups and inventory | Shutdown, isolate, release cover, remove and account for 19 items, inspect each item |
| LAN Crimping · cable | White conductors used many separate draw calls. The tool geometry and inspection feedback were limited | Continuous striped tubes, tool grip detailing, clear connector, adjustable crimp contact depth, visible open or bridged pins in training, guided pin indicators and tester pad | Pull, cut, strip, untwist, place all 16 conductors, terminate both ends, test and carry a verified lead to installation |
| Network Installation · installation | Cables crossed footprints and a device-wide status could illuminate unrelated ports | Rack ears, rails, numbered ports, separate link tracing, route length and clearance checks, screens tied to power | Position seven fixtures, patch six leads, disconnect and restore a passive path, configure PC01, receive all four replies |

The other catalog entries are network, topology, ad, server, os, security and desk. Those use desktop, diagram, rack or ticket interfaces. The separate office workspace shares device state. Laptop, server, desktop, switch, router and wall equipment are assets in Network Installation. The [device-based lab update](../devices/README.md) adds a PR01 printer view inside the office and Help Desk and replaces the original network configuration workflow. The comparison gallery and performance measurements on this page describe the earlier four-workbench update.

## Operating the bench

- Drag an object with the primary pointer. Keep holding when the contact engages, follow the indicated motion and release at 100%. Escape cancels a grip. R, Shift + R or the wheel rotates a held part. A tool needs the correct contact and stroke.
- Right-drag to orbit. Use the pan tool or middle button to pan. Scroll or pinch to zoom. Double-click to focus. Use 0 for the default camera, 1 for a calibrated overhead view, 2 for front, F to focus, I to inspect and X for the PC exploded view.
- Workbench settings include keyboard-selectable components, a view bookmark for the current session, Smart / Show all / Hide all labels, lighting, a reduced-motion option, snap assistance and guided camera following. The fullscreen control uses browser fullscreen where supported. The existing focus-mode control remains available.
- In the exploded view choose a group, adjust separation and toggle guide lines. Use the component selector and Examine for isolation. This view and inspection suppress physical actions. Only the actual bench inspection gesture satisfies the inspection objective.
- Free exploration starts from a private in-memory copy in Guided or Practice. Step back restores one of the last 24 interactions. Exit returns to the graded session. The temporary copy has no submit control or checkpoint writes. Assessment suppresses guided prompts, fault controls and solution-oriented inspection text.
- With audio enabled after user input, the browser synthesizes short mechanical transients, alerts and filtered noise. The master, effects and ambient controls persist. Mute is the default. Left/right placement follows the event coordinate. No recorded sounds or music are bundled.

## Shared architecture and persistence

1. `Workshop3D` owns local interaction, quality and view state. `Camera` handles orthographic and perspective cameras, view transitions, bounds-based inspection, bookmarks and resize scaling. `Scene` shares the mat, lights, procedural environment reflections, quality adaptation and WebGL recovery.
2. `Objects` caches indexed GLBs, clones scene nodes, turns rotor meshes, creates depth-tested screen-scaled labels, rejects overlapping label rectangles and builds reusable cable tubes. `Equipment` renders current power, fasteners, latch masks, inventory, patch state and the tester. `Inspector` combines equipment definitions with actual session state.
3. `Hands` raycasts the contact, captures the pointer and owns the transient pose until release. `mounts` supplies the calibrated targets. `direct` rechecks the start, path, engagement, angle, stroke and locks before sending the action to the procedure. The guided suggestion is not the authority for grading.
4. `rig` and `wiring` validate compatibility, inventory and network state. Cable routes use an expanded footprint visibility graph with strain-relief points, a direct or duct path and a nominal 0.16 m per bench unit. The world, grade and next task are recomputed from logical state. The existing office handoff shares a verified cable, successful assembly inventory and network state. The customer observation function can describe loss of display or connectivity without naming a hidden cause or changing the world.
5. Session data retains the original IDs and schema. New preferences and the explicit bookmark reside in `w.view.bench` and `w.view.pose`. Browser settings include a fallback for the older Eco, Standard and Fine preferences. `checkpoint.js` projects successful logical gesture summaries alongside the existing history. Camera frames, cursor samples, meshes, sounds and temporary practice history stay outside the event log. No database migration or frontend service configuration change is required.

## Graphics and assets

| Preset | DPR ceiling | Directional shadow map | Rendering choices |
|---|---:|---:|---|
| Low | 0.85 | Off | Half-sized mat texture, reduced tube segments and optional markings, retained grips |
| Medium | 1 | 512 | Standard PBR with reflections and contact shading |
| High | 1.35 | 1024 | Full mat, filtered shadows and stronger environment lighting |
| Ultra | 2 | 2048 | Highest available sampling and shadow resolution |
| Auto | Device dependent | Follows active tier | Uses texture size, sample capability and CPU concurrency as starting hints. Sustained slow active frames can reduce the tier. |

The actual ratio is capped at device pixel ratio. Auto steps downward on sustained slow frames, with a 1.5 second sampling window. Demand rendering pauses still scenes. A running fan, continuity scan or active motion can request more frames.

The library contains **40 original procedural binary glTF assets**, 2,912,520 bytes and 62,664 indexed triangles across the files. A second DDR5 instance reuses the first mesh. Nominal dimensions describe the training equipment. The scene enlarges small contacts and uses reduced tray representations. Neither the mat nor the geometry is a dimensioned manufacturing reference.

| Group | File stems under public/models |
|---|---|
| Enclosure and board | case, panel, studs, screw, board |
| Processing, memory and cooling | cpu, wrongCPU, ram1, ddr4, cooler, fan, paste, gpu |
| Storage and supply | nvme, ssd, hdd, psu |
| Harness plugs | atx, eps, drive, front, pcie, sata |
| Tools and terminations | driver, tweezers, cutter, stripper, crimper, tester, plug, Cat5e, Cat6 |
| Network and endpoints | SW01, PP, WA, R01, jack, DC01, PC01, LT01 |

The source of the meshes, materials and animation pivots is `scripts/equipment.js`, extending the repository's original procedural designs. There are no downloaded models, HDR images, texture packs, sound samples or brand assets in this change. The workshop uses the existing Three.js and addon code under its [MIT license](../../node_modules/three/LICENSE). Descriptions and nominal sizes are illustrative. No third-party model license or permission to redistribute proprietary assets is implied. Repository licensing continues to govern the project work.

## File inventory

- Modified application files include `src/Workspace.jsx`, `src/checkpoint.js`, `src/engine/{customer,direct,mounts,rig,wiring}.js`, `src/physical/{Controls,Equipment,Hands,Objects,Scene,Workshop3D}.jsx`, `src/physical/bench3d.css` and `src/physical/procedure.js`.
- New runtime files include `src/engine/equipment.js`, `src/physical/Camera.jsx`, `src/physical/Inspector.jsx`, `src/physical/audio.js` and generated `src/physical/bounds.js`.
- Modified build and test files include `package.json`, `scripts/equipment.js`, `test/physical-browser.js` and the 39 existing GLBs listed above. New outputs include `public/models/tweezers.glb` and `public/models/manifest.json`.
- New tests are `test/bench.test.js`, `test/workbench-browser.js` and `test/gallery-browser.js`. This directory contains the report, checklist, performance table, local gallery, 18 baseline and 23 upgraded JPEGs, and eight JSON measurements.

## Registering equipment and future labs

1. Reuse a stable equipment ID. Add nominal dimensions, interface and inspection facts in `src/engine/equipment.js`. Build geometry in the same rest orientation in `scripts/equipment.js`. Define a local rotation origin for moving pieces. Run `npm run models` to regenerate the files and bounds. All output is staged in memory and checked for finite vertices, glTF header and length, valid bounds, materials, size and successful parsing by GLTFLoader before file replacement.
2. Define mount locations, keyed slots, grip zones and fasteners in the engine. Add any new power, clearance, occupancy and removal constraints before implementing visual movement. Keep all scoring decisions in the engine. Add at least one legal path, an illegal action and a checkpoint round trip to the tests.
3. Register the lab in `catalog.js` and initialize the logical world. Existing rig, cable and room variants automatically use the common workshop. For a new family, extend the physical predicate in Workspace, the selector in Scene, the equipment choices in Inspector, and the anchor, contacts, action and task resolvers. Register its goals with the existing grading and persistence contracts.
4. Exercise the module in a browser using physical coordinates. Update the expected inventory in `test/bench.test.js` and the checklist. Capture default, inspection, active and completed states. Verify resumed state, grading, interaction locks, labels, low quality and responsive layouts.

## Verification scope and limitations

See [measurements and validation](performance.md) for the test runs. This is a local revision. There was no production deployment, live account write, migration or remote AI request during this upgrade.

- **Verified locally** — All four direct workflows, the rendered scenes, controls, generated model structure, local checkpoint reconstruction, a resumed physical session, label hover, tool handling, integration with the office simulator and a simulated missing-model retry.
- **Implemented with limited verification** — Spatial sound synthesis and gain controls, follow-camera behavior, the full range of preset combinations, and visual open/short defects. Sound controls were exercised. No listening panel, physical touchscreen or cross-browser GPU matrix was available. The customer observation mapping was tested locally, independently of any hosted model.
- **Partial** — Kinematic constraints and padded footprint routing cover these training tasks. Cable-to-cable self-collision, rigid-body dynamics and continuous collision checks for every viewpoint are outside this implementation. Some close-ups and steep angles may show overlapping guides or occlusion. A parked panel is a scaled rack representation. The strap and mat illustrate the bench's automatic ESD state. An independent wrist-strap continuity exercise is still missing.
- **Partial** — Reflections use a procedural room and contact shading uses baked mat gradients plus real shadows. Dedicated mesh LODs, screen-space ambient occlusion, photogrammetry, complete component wear and material maps, and an interactive laptop hinge are remaining refinements. The simulation has a service-view camera, without a walkable first-person controller.
- **Unverified externally** — No live Supabase round trip, hosted AI conversation, production performance or long-duration GPU memory soak was performed. Browser context retirement checks cover cleanup during the tested switches only. The repository contains no new external-service dependency.
