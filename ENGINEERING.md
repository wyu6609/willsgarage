# Will's Garage | Camry TRD MVP engineering report

December 21, 2026 · One-hour iteration · [Live showroom](https://wyu6609.github.io/willsgarage/?car=camry) · [Inspection](https://wyu6609.github.io/willsgarage/explodedview/?car=camry)

The garage now supports a second vehicle. A new visitor sees a Wind Chill Pearl Camry with the lighting and rear treatment from the supplied examples. **Blackout** shows the dark alternative. Select **Factory** for the stock TRD comparison. The owner can mix parts, save a build, inspect its assemblies and return to Pearl without mixing the two configurations.

## Camry lighting and rear trim revision

Choose **Show** for the white car with three blue-edged projectors behind each continuous running light. A shared 128 by 48 emission map reproduces blue light inside the lens without a post-processing pass. **Pearl TRD** combines the same lights with a pedestal wing and dual exhaust. **Crystal** pairs the four-hook front lights with clear rear lenses. **Blackout** keeps amber running lights. A saved custom car with the original amber projectors retains them. The default Show car updates to the new headlights.

Each end accepts a single lamp set. Swaps move the fitted set straight to the requested replacement, including with an interrupted installation. During front service the lower pods stay with the bumper when both kits use them. During trunk motion the inner lenses ride on the deck, and the outer lenses stay on the quarter panels. The quad exhaust uses a dark diffuser with the clear lamps and satin silver otherwise.

The supplied reference photos informed the wing tips, tapered duckbill ends, lower corner duct shape, LED outlines and rear extensions. [Triple-beam housing](https://www.partrequest.com/auto-parts-detail/lexus-style-headlights-pair-for-2018-2023-toyota-374812402817), [quad kit](https://www.kravenmotorsports.com/products/2018-2024-camry-8-lens-quad-beam-led-headlights), [smoked lights](https://tt-abc.com/products/2018-2022-toyota-camry-led-tail-lights-lexus-style) and [clear lights](https://invokeconcepts.com/shop/headlights-lighting/tail-lights/2018-24-toyota-camry-clear-led-tail-lights/) provide additional visual reference. Lens curvature, projector optics, output and mount details are approximations.

All 702 tests passed. Verification covered mirrored projector visibility, emission on both lenses, the wire plug locations, changes of direction during a swap, clearances during muffler removal, and saved configurations. Browser checks covered mobile and desktop widths and the Lights inspection.

| Preset | Assemblies | Visible triangles | Parked meshes | Visible geometry MB |
| --- | ---: | ---: | ---: | ---: |
| Factory | 209 | 283,510 | 188 | 9.71 |
| Show | 213 | 286,006 | 185 | 9.79 |
| Pearl TRD | 209 | 279,818 | 179 | 9.62 |
| Crystal | 213 | 287,982 | 179 | 9.85 |

Local CPU setup took 712 ms on the first run and a median 464 ms over seven warm runs. These counts exclude texture memory and studio rendering. Frame rates on physical phones remain unmeasured. The production build retains size warnings for shared Three.js and the deferred scene.

## Shared garage and TRD body revision

**Using the update.** Use the header switch on Overview. Both cars now use the same header, model heading, camera tools, workshop, navigation, mileage and service layout. The Camry has Rev V6 in the position of Pearl's Drive control. Logs, readings and saved builds stay separate. For the new rear, choose **Exterior > Rear ¾** or **Rear**. Compare **Accessories > Presets > Factory** with **Show**. Choose **Exploded view > Chassis** for the underbody.

**Geometry.** The opening of the grille, swept lamp pockets, splitter, roof crown, glass, beltline, skirt and wheel tracks changed together. The longer rear glass runs into the trunk lid between wider pillars. The lid carries its inner lamps, badge and fitted spoiler. The outer lamps wrap around fixed quarters. The curved rear bumper and diffuser clear both exhaust options. Three floor braces, the No. 5 crossmember, rear-seat V-bracing, formed subframes and a pressed tunnel are part of the inspection model.

**Scale.** In the Factory pose the assembled vertices match the [2022 owner's manual, printed page 574](https://www.manuals.co.uk/toyota/camry-2022/manual?p=575) to the nearest millimeter. Length is 4,944 mm, body width excluding mirrors is 1,856 mm and height is 1,430 mm. The axle center distances are 2,825 mm longitudinally and 1,590 / 1,595 mm across the front and rear. These dimensions apply to stock wheels and ride height. The [Toyota TRD brochure](https://www.toyota.com/content/dam/toyota/brochures/pdf/2022/camry_ebrochure.pdf), [floor sheet-metal diagrams](https://www.toyotapartsdeal.com/parts-list/2022-toyota-camry-nap/body/floor_pan_lower_back_panel.html), [side profile](https://www.groovecar.com/inventory/2022-toyota-camry-trd-6071347.html), [rear photographs](https://www.fontanamotorsdirect.com/pre-owned-cars/detail/2022-Toyota-Camry/1373393) and supplied examples guided the surfaces. Curvature, hardpoints and installation paths are visual estimates. This is not OEM CAD.

**Verification.** 690 tests passed. Vite production build passed. New regression checks measure the assembled envelope, wheel centers and 30 rear seam positions. The stock and quad tip clearance tests include the moving mufflers. In-browser switching at 375 × 667 and 1280 × 800 kept the same header, stage, dock and summary coordinates. Inspection tabs now scroll on narrow displays. Both final rear treatments were checked with software renders after browser access was interrupted. Final WebGL lighting and physical-phone performance still need a check.

| Preset | Assemblies | Triangles | Full meshes | Parked meshes | Visible buffers (MB) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Factory | 209 | 282,768 | 484 | 187 | 9.70 |
| Show | 213 | 287,342 | 477 | 180 | 9.83 |
| Street | 213 | 285,176 | 496 | 199 | 9.81 |
| Track | 215 | 289,796 | 496 | 199 | 9.91 |
| Blackout | 219 | 291,650 | 493 | 196 | 9.94 |
| Silver | 209 | 282,768 | 484 | 187 | 9.70 |

Node v22.23.5 took 927 ms on the first model setup and a median 621 ms across seven warm builds while other checks were running. The benchmark excludes environment, textures and GPU work. These results measure CPU setup and geometry only. The sections below describe earlier iterations.

## Earlier reference follow-up

The owner supplied five additional body views and ten parts diagrams after the timed session. This separate pass updates the surfaces and the inspection model. The drawings illustrate several configurations. The Factory build keeps the 3.5 L V6 and dual outlets, with a quad system available separately. Part groups are selectable units in the visualization. They do not represent individual orderable Toyota parts.

**Exterior.** The hood has deeper stamped lines, the grille a more pronounced V and bright upper edge, and the side panels a revised shoulder, window profile and recessed pulls. The trunk edge, rear ducts and slimmer pedestal wing follow the rear three-quarter reference. **Silver** pairs Titanium paint with stock equipment and a black roof as a visual comparison. It is a custom finish.

**Inspection.** Scroll the section strip to explore 12 views including Overview. Choose an assembly on the model or from the list. A dashed red guide connects the displaced assembly to its installed center at the current ride height. The guide shows displacement only. **Isolate** frames the original finish of a single assembly. **Show all** restores the section. The filter counts below overlap.

| View | Installed groups | Detail added or refined |
| --- | ---: | --- |
| V6 | 40 stock, 42 with intake kit | Six piston and ring sets, connecting rods, crank, two banks, four camshafts, valvetrain, timing hardware and intake routing |
| Suspension | 33 | Rear carriers, separate springs and dampers, control arms, bushings, fasteners and stabilizer links |
| Wiring | 12 | Engine bay and cowl routes, lamp branches, clips, front sensors and bumper harness that travels with the fascia |
| Exhaust | 25 dual, 26 quad | Oxygen sensors, pipe joints, seals, heat shields, hangers, mufflers and interchangeable outlets |
| Engine bay | 61 stock | Wider view showing the engine alongside its wiring and surrounding hardware |

### Follow-up measurements

**674 tests passed** with zero failures or skips in 26.01 s on Windows, Node 22.23.5. Vite completed in 17.75 s. The tests cover assembly membership and isolation, piston and rod alignment, spring seating, harness endpoints, moving mounts, exhaust clearances and installed guide positions at both ride heights. Browser checks included desktop and portrait and landscape phone layouts, section changes, the assembly picker, guides and isolation.

| Preset | Assembly groups | Triangles | Detailed meshes | Parked meshes | Visible geometry MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Factory | 200 | 271,500 | 480 | 184 | 9.47 |
| Show | 204 | 276,070 | 475 | 179 | 9.60 |
| Street | 204 | 273,908 | 492 | 196 | 9.58 |
| Track | 206 | 278,528 | 492 | 196 | 9.68 |
| Blackout | 210 | 280,378 | 491 | 195 | 9.71 |
| Silver | 200 | 271,500 | 480 | 184 | 9.47 |

Show gains 69 selectable groups over the first-hour version. Visible geometry grows from 7.99 to 9.60 MB and parked meshes from 158 to 179. Batching reduces visible mesh count by 62.3% versus the unbatched current Show model. The final benchmark recorded 574.7 ms for the first CPU build and 357.7 ms median across seven warm builds. These measurements exclude browser rendering and GPU work. Physical phone frame rates remain unmeasured.

| Current delivery | Raw kB | Gzip kB |
| --- | ---: | ---: |
| Entry JS | 312.82 | 98.25 |
| Entry CSS | 39.38 | 9.79 |
| Camry scene | 134.94 | 57.09 |
| Workshop tools | 13.20 | 5.25 |
| Three.js | 544.01 | 138.38 |
| Deferred RAV4 scene | 790.06 | 340.00 |

The two largest JS chunks still trigger Vite's 500 kB warning. The Camry scene increased by 9.62 kB compressed. Model cost and delivery size are separate measurements.

### Additional references

- [Toyota photo gallery](https://pressroom.toyota.com/album/2022-toyota-camry/) and [2022 brochure](https://www.toyota.com/content/dam/toyota/brochures/pdf/2022/camry_ebrochure.pdf) informed the TRD silhouette and factory specification.
- [2GR-FKS overview](https://www.australiancar.reviews/2gr-fks-toyota-engine/) and [wiring and clamp catalog](https://www.toyotapartsdeal.com/parts-list/2022-toyota-camry-nap/electrical/wiring_clamp.html) informed engine layout and loom routing.
- [Rear suspension catalog](https://parts.olathetoyota.com/v/2022/toyota/camry/suspension--rear-suspension?assembly=2), [repair illustration](https://estimate.mymitchell.com/t3Portal/document/rm/RM3390U/xhtml/RM1000000014ZZ9.html) and [TRD exhaust diagram](https://parts.olathetoyota.com/v-2022-toyota-camry--trd--3-5l-v6-gas/exhaust--exhaust-components) informed the underbody assemblies.

## First-hour scope and delivery

The final one-hour stop instruction determined the time box. Work started around 8:38 p.m. Eastern. The improvement checklist and reusable prompt are in [MVP.md](MVP.md). No continuing schedule is required to use this release.

| Checkpoint | Engineering decision and evidence |
| --- | --- |
| Start | Cloned the existing Pearl Garage history at [64d8eba](https://github.com/wyu6609/pearl-garage/commit/64d8ebaba590a8d01c828b29588fe2c5960d55db). Baseline tests passed 600/600. Original checkout remained clean. |
| First quarter | Isolated browser keys and established a test gate on Pages. Split the model into shell, cabin, front, rear, wheels and powertrain work so each assembly could be researched and validated separately. |
| Halfway | Integrated the independent sedan with the model picker, garage, reversible modifications, V6 sound and inspection controls. The first full release passed 643 tests. [Deployment](https://github.com/wyu6609/willsgarage/actions/runs/50951916629) |
| Third quarter | Separated vehicle bundles, combined static finishes, corrected service paths and changed framing to follow visible parts. 649 tests passed. [Deployment](https://github.com/wyu6609/willsgarage/actions/runs/50953611013) |
| Final quarter | Added Blackout, one-time Skip, operation labels, named-save protection and a five-lug socket pass. 654 tests passed. [Application revision](https://github.com/wyu6609/willsgarage/commit/da967a2a0158505c9999955cce342159a8e91d9d) · [Deployment](https://github.com/wyu6609/willsgarage/actions/runs/50954998705) |

Development commits are on [mvp/camry-trd](https://github.com/wyu6609/willsgarage/tree/mvp/camry-trd). Passing revisions advance main by fast-forward. The Pages workflow installs locked dependencies, runs tests, builds from source and writes the deployed commit to [revision.txt](https://wyu6609.github.io/willsgarage/revision.txt). A documentation-only commit can change the deployed SHA without changing the model.

## First-hour features

- **Vehicle separation.** Each car has its own renderer, animation state and build data. Accessible links include the car ID. The RAV4 keeps its existing drive, crash, vehicle record and service features. Those modes are currently exclusive to Pearl.
- **Showroom.** Body surfaces carry clearcoat, smoked glass and studio reflections. All four doors, hood and trunk pivot. The inner rear lamps and wing or lip follow the decklid. The upper glass spoiler remains on the body. Orbit, preset cameras, lights, zoom, spin, cabin and inspection share the same model.
- **Builds.** Factory, Show, Street, Track and Blackout are starting points. Six swatches and custom RGB paint are separate from the 13 switches. Named saves are local. The last requested configuration survives reload, even during a transition. A second tab refreshes the named list and reads it again before a save. Blocked writes fall back to memory across vehicle switches until reload. Simultaneous conflicting writes lack transactional locking.
- **Motion.** The renderer reconciles differences with the latest target. A second tap reverses the active part. Presets accelerate intermediate steps and skip unchanged equipment. Manual camera movement overrides the current close-up. Skip finishes the queued selection once. Instant installs persists and starts off. System reduced motion also bypasses installations.
- **Inspection.** Seven sections plus Overview show only installed components. A selected assembly highlights and displays its name. Separation is adjustable with the slider. Hinged parts come back to their assembly positions for inspection.
- **Audio.** A user gesture starts a synthesized 3.1-second throttle blip. The tachometer follows the same 740 to 4,780 rpm envelope. The quad exhaust changes resonance. Optional burbles appear on throttle lift. Repeated taps crossfade and switching cars releases audio resources.

## Modification catalog

| Choices | Simulated sequence |
| --- | --- |
| Projector headlights, LED taillights | Hood rises, fascia and grille move away, front lamp assemblies swap, then the bumper and hood return. Smoked triple projectors, amber guides, lower markers and three-bar rear optics follow the supplied images. |
| Bronze wheels, coilovers | Portable lift frames move under the sills. Sockets visit the five studs at each corner in a star. Wheels move outward before the 19-inch alloy swap or damper and spring exchange. Seating runs in reverse. The coilover option settles 22 mm lower. |
| Quad exhaust, overrun burbles, cold air intake | Rear flange hardware releases before the mufflers move down and out. The diffuser insert changes with the tips. The intake follows a separate hood-open removal and fitting path. Burbles change the sound preview. |
| Duckbill spoiler, rear window spoiler, front canards, rear spats, rain guards, tint | A painted lip replaces the pedestal wing. The gloss glass spoiler is independent. Other pieces approach their own mounting surfaces. Visors follow door motion and tint interpolates glass opacity. |

## First-hour measurements

Local Windows run with Node 22.23.5. CI uses Node 24. Reproduce with `npm ci`, `npm test`, `npm run benchmark` and `npm run build -- --outDir ../work/release`. Tests and the release build ran concurrently. Wall times vary with load.

| Metric | Reference | Release |
| --- | ---: | ---: |
| Passing tests | 600 in 26.71 s before the fork changes | 654 in 25.23 s, zero skipped |
| Vite build | 17.74 s at baseline | 15.75 s |
| Entry JS, gzip | 239.86 kB in first two-car candidate | 97.94 kB |
| Entry CSS, gzip | 24.39 kB in first two-car candidate | 9.55 kB |
| Show meshes visible before frustum culling | 379 with independent assemblies | 158 parked |

Entry JS fell **59.2%**. The browser also needs Three.js (137.79 kB gzip), the Camry scene (47.47 kB) and shared workshop utilities (5.25 kB) for a first Camry render. The larger Pearl viewer and scene load separately. Vite still warns about the 540.92 kB Three.js and 790.06 kB RAV4 scene chunks before gzip.

| Preset | Assembly groups | Triangles | Detailed meshes | Parked meshes | Visible geometry MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Factory | 131 | 233,400 | 384 | 163 | 7.87 |
| Show | 135 | 237,830 | 379 | 158 | 7.99 |
| Street | 135 | 235,808 | 396 | 175 | 7.98 |
| Track | 137 | 240,428 | 396 | 175 | 8.08 |
| Blackout | 141 | 242,342 | 395 | 174 | 8.12 |

The five-preset benchmark recorded 490.0 ms for initial CPU model and batch construction and 347.9 ms median for seven warm constructions. The Show mesh count dropped **58.3%**. Parking combines static geometry by material and retains the originals for selection, moving parts and disassembly. Tests compare world bounds and triangle totals by material. This trades extra retained geometry for fewer submission candidates. Rendering stops after the scene settles and resumes on input. Render resolution is capped at two device pixels per CSS pixel and about 2.6 million pixels overall.

The benchmark counts visible mesh buffers, excluding hidden variants, retained source buffers, tools, textures, studio, upload, GPU work and culling. It does not establish frame rate, full memory use or end-to-end page load time.

## Verification and limits

- The automated suite checks all 13 forward and reverse endpoints, retargeting and skip, preset/section filtering, lower ride height, 40 stud rays across both wheel styles, socket alignment, lift contact and 123 support poses, 101 intake poses, 51 exhaust poses, instrument motion, audio behavior, routing and storage.
- Browser checks across the iteration included 1280 × 720, 390 × 844, 375 × 667, 320 × 568 and 844 × 390 layouts. Checked light and dark finishes, drawer scroll and swipe dismissal, camera angles, panel movement, Rev, wheel and suspension sequences, named save and reload, preset changes, Skip, inspection and car switching. The last local preview showed no console errors during the wheel checks.
- No physical iPhone or Android GPU was benchmarked. The browser viewports simulate sizes. WebGL context-loss retry was hardened by review. Forced context loss on physical devices remains untested.
- The hand-built surfaces and mechanisms interpret photos, published dimensions and representative parts. There is no manufacturer CAD validation or full collision solver. Fasteners and installation paths are condensed. Four wheel tools run concurrently and demonstrate initial seating. Final torque, wiring, tuning and safety procedures are outside the simulation. Sound is synthesized. Use this as an interactive visualization only.
- Next priorities are real-device frame and memory tracing, browser screenshot regression checks, calibrated body comparisons and more detailed connection paths. The [backlog](MVP.md) includes acceptance checks.

## Reference trail

The owner's photos set the custom styling direction. The pearl rear photo depicts a modified car. The model keeps its treatments optional. Product examples establish visual and installation cues, with no claim of verified fitment, road legality or relative market share.

- [Toyota 2022 Camry brochure](https://www.toyota.com/content/dam/toyota/brochures/pdf/2022/camry_ebrochure.pdf) and [Toyota press material](https://pressroom.toyota.com/athletic-style-for-any-road-camry-adds-hybrid-nightshade-new-colors-for-2022/) cover factory TRD proportions and equipment.
- [Camry TRD owner discussion](https://www.reddit.com/r/CamryTRD/comments/1ez6tfo), [triple-projector example](https://kuerled.com/products/2018-2024-toyota-camry-led-headlights-assembly-with-demon-eyes-and-triple-projectors), [rear lights](https://tt-abc.com/products/new-accessories-for-2018-2021-toyota-camry-8th-gen-led-tail-light-assembly-se-xse-le-lexus-style) and [rear glass spoiler](https://spoilerking.com/products/toyota-camry-2018-present-rear-window-roof-spoiler-284r) informed the options.
- [Borla instructions](https://www.borla.com/media/installation_instructions/A-36105.pdf), [AEM intake guide](https://media.knfilters.com/prod/media/instructions/AEM-21-827_inst.pdf) and [headlamp installation example](https://www.youtube.com/watch?v=t5-EATY65uM) informed the removal order and service poses.
- [RAYS wheel catalog](https://www.rayswheels.co.jp/assets/pdf/pages/media/archive/2024_RAYS_Summer_Catalog_EN_L.pdf#page=13), [BC Racing suspension example](https://shop.redline360.com/products/bc-racing-coilovers-toyota-camry-xse-2018-2019-c-154), [QuickJack frame manual](https://www.quickjack.com/media/wysiwyg/Manuals/QuickJack_-_Rev._B5_-_5900263_-_Nov_2022_-_EN_-_Final.pdf#page=11) and [Tire Rack wheel sequence](https://www.tirerack.com/images/pdf/TW_OwnersManual.pdf#page=8) informed wheel fit and tool motion.
