# Will's Garage improvement loop

## Reusable prompt

Work in the **willsgarage** checkout on a dedicated branch. Confirm the remote is `wyu6609/willsgarage` and that no other iteration is writing to it. Read the backlog and the most recent commit first. Set a one-hour deadline and reassess progress every 15 minutes. Do not extend the session on your own.

Aim for a release-ready mobile and desktop 3D garage. Keep the RAV4's existing functionality intact. Focus on the 2022 Camry TRD's recognizable proportions, accurate assemblies, convincing materials, reversible installations, responsive controls and rendering cost. Research Toyota documentation, real product references and photos before changing geometry. Record where the model uses approximations. Delegate independent components with explicit ownership.

1. Reproduce the most important remaining issue or define a measurable acceptance test. Choose one improvement with visible user value.
2. Make the smallest coherent change. Test the changed behavior. Check stock, modified and reverse transitions. Keep service records and saved configurations separate.
3. Exercise the actual browser at desktop and phone widths. Check light and dark finishes, touch targets, keyboard navigation, camera clearances and reduced motion as applicable. Record what was tested and any unverified assumptions.
4. Run `npm test`, `npm run benchmark` and `npm run build -- --outDir ../work/release` before publishing. Measure geometry and build cost. Keep previous passing behavior and investigate regressions before continuing.
5. Commit passing work to the feature branch. Publish only a verified revision to this repository's GitHub Pages through main. Confirm the deployed revision and required assets. Never push to the source garage.
6. Update the backlog and select the next highest impact refinement without requiring another prompt. Avoid speculative churn. Stop at the deadline, on a blocker requiring user input or once acceptance criteria are satisfied. Give a report of shipped changes, evidence, measurements, limitations and remaining work.

## Acceptance criteria

- Both cars are accessible on phone and desktop. Each opens with its own saved configuration.
- The Camry is an independent sedan with a V6, functional hinged panels, TRD trim and model-specific modifications. Do not attach SUV components to it.
- A selected build and its visible parts agree in Park and Exploded View. Direct visits and returning from inspection work.
- A failed check blocks publication. Keep the original project and browser data isolated.

## Session backlog

- [x] Reproduce the baseline. 600 existing tests passed. Vite production build passed.
- [x] Separate GitHub Pages storage keys and add a CI test gate.
- [x] Integrate the Camry, model picker, garage controls and per-car persistence.
- [x] Verify mechanical alignment, modification swaps, assembly separation and realistic finishes.
- [x] Check responsive behavior and runtime cost. Document reproducible evidence and outstanding issues.
- [x] Publish the last passing build and confirm the live revision.

## Reference follow-up

- [x] Rework the hood, fascia, sides, rear contours and pedestal wing. Add Silver for comparison against the supplied body views.
- [x] Expand V6 internals, rear suspension, wiring and exhaust from the parts references. Preserve separate factory and modified hardware.
- [x] Add section cameras, an assembly picker, red displacement guides and isolation. Check guide anchors at both ride heights.
- [x] Verify 674 tests and a production build. Measure all six presets and record the increase in geometry cost.

## Shared garage and rear profile

- [x] Keep the same header, stage, dock, workshop and service layout for both vehicles. Check desktop and narrow phone geometry.
- [x] Match factory dimensions and axle centers. Add subframes and floor bracing to the chassis inspection.
- [x] Rebuild the rear glass, quarters, lid, lamps and lower fascia. Add Rear ¾, check both presets and test the adjoining seams.
- [x] Pass 690 tests and build the site. Record CPU and mesh results for the six presets.

## Camry lighting and rear trim

- [x] Fit three optional headlight assemblies and two taillight finishes to the stock mounts. Test lights on and off, one-step replacement, mid-swap redirection, restoration, and inspection.
- [x] Reshape wing tips and duckbill ends, add ribbed diffuser trim and verify the muffler removal path with rear extensions fitted.
- [x] Check the desktop and phone workshop, saved builds and both vehicles.

## Next iteration

- [ ] Profile frame times, first render, memory and context recovery on an actual iPhone and a midrange Android device. Start with Show, then repeatedly switch cars and open the V6 inspection.
- [ ] Add screenshot comparisons for stock and modified front, rear and cabin views in CI. Keep the numeric clearance tests.
- [ ] Compare the rear quarter, door seams and lighting with calibrated photos from the same camera angle. Refine the highest visible discrepancy first.
- [ ] Animate connector release and refitting for the front harness and intake. Test clearances across the entire motion and reversal, including interrupted presets.
- [ ] Profile the deferred RAV4 scene and shared Three.js chunk. Investigate finer splitting only where it improves measured load times.
- [ ] Evaluate a separate Camry drivetrain and cockpit for driving modes. Keep RAV4-specific systems confined to Pearl.

The report in [ENGINEERING.md](ENGINEERING.md) records the measurements to compare on the next run.
