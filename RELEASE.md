# PianoLens • GlassLab release review

## Evidence before editing
The web checkout at 0d50766 evolved from the root rectangle experiment. Render serves standalone, generated from player, and a separate library-service API. Do not edit the generated bundle. relay is a third service. The Android workspace at C:/GameDev/PianoLens is separate and has no Git history at that path. Its earlier standalone snapshot and the root README are not the current production player.

| Area | Finding | Release decision |
| --- | --- | --- |
| Standalone | Working MIDI parser, saved library and offline cache, local range planner, two hand colours, hand filtering, loops, count-in and speed. Two overlapping tracks use a pitch split. | Keep these paths. A split near middle C cannot infer crossed hands. Validate audio on real hardware. |
| Android | PhoneAudio uses AudioRecord. web/recognition.ts and detector support mono and polyphonic scoring. App.tsx has Wait and continuous playback, local samples and target matching. | Keep phone capture. Tests with recorded notes are not a real room calibration. |
| Hybrid | web/hybrid/lesson.ts packs notes and groups. relay forwards state to a local canvas. Android owns the clock and recognition. Pairing timeouts documented in HYBRID_PIANO.md. | Experimental. Verify reconnect, stale revisions and freeze at waiting chord on phone and glasses. Never expose the diagnostic LAN transport publicly. |
| Input | Meta documents mono voice processing for getUserMedia. The glasses API gives no piano accuracy or optical latency guarantee. | No ambient recording by default. Keep MIDI keyboard input capability gated. Never count a timed animation as correct playing. |
| Library | Private reader fragment and browser-local storage. Saved offline lists can outlive the connection. Public files are downloadable. | Keep personal songs private. Verify rights to each arrangement including the existing Für Elise file before release. |

Baseline tests on this machine passed 18 web, 14 service, 5 relay and 92 Android workspace TypeScript tests. No new APK or hardware result.

## Priorities
1. Keep the existing renderer and practice controls. Add first lesson, mode choice, local bookmarks, clearer playback and progress. Preserve private library access.
2. Build local import and library management, keyboard Learn and accessible feedback. Keep playback independent of input permission. Test on desktop and glasses separately.
3. Before launch, resolve actual glasses sound, link reliability and Android pairing. Measure key strike to recognition and rendered feedback separately using repeated recorded trials, median and p95. Compare rapid repetitions, chords, noise, high and low notes, battery and missed frames. Do not convert RAF into optical FPS.
4. Stage a separate HTTPS origin, add piano.glasslab.work to the service origin allowlist, configure SPA rewrites, TLS and icon, test cache upgrades and recovery links. Storage does not migrate across origins. Retain the old URL for rollback. No DNS or payment changes here.

## Current preview and handoff
Run npm test at root and in relay and library-service. Run npm --prefix player run build from root, then node scripts/demo.mjs. The loopback demo uses an isolated in-memory API on port 8896 and a preview on 4188 by default. DEMO_PORT=4189 selects 4189 and 8897. Never expose the demo server to a network. The production library still uses Neon and still requires its private setup key to provision an owner. No accounts or credentials were migrated.

The web player and phone studio are separate entry points in one build. The studio uploads through the existing library server. It never saves an independent file library. A connected player caches downloaded songs and list data, and queues profile edits across network outages. Guest progress is device-specific until linked. Legacy read-only credentials cannot write profile changes. New device tokens can read the library and write preferences, not upload or pair other devices. Owners can disconnect all linked devices. Revoking a grant does not erase previously downloaded content on an offline device.

Pairing codes expire in five minutes. Pending codes live on one server instance. Persisted grants are hashed in the database. Restarting the process invalidates unclaimed codes. For multiple replicas, use a shared short-lived store with atomic redemption and per-client rate limits. Protect public sign-up separately before removing the setup requirement. Profile edits merge per field, with last accepted change winning if two devices edit the same field. No billing or purchase validation is enabled. The feature map is a presentation hook, not a licence enforcement system.

## Physical acceptance checklist
1. Deploy an isolated HTTPS staging build and API with the five additional rewrites from standalone/_redirects plus the existing four. Use a test library, not production credentials. Loopback on a PC is not accessible from glasses.
2. On phone or computer open /studio.html with the existing owner profile. Upload a test scale, rename it and mark it as a favourite. On glasses open Settings → Link my glasses. Enter only the code on the owner page. Confirm My songs shows the same titles and order. Disconnect and verify new online requests are denied.
3. On fresh glasses choose Start here → First lesson → Play Along → Play. Verify the three-count, shallow 20-white-key window and alignment of sharp notes and chords. Test directional input, selection, Back and focus at the top and bottom of long lists. Try both audio engines at low volume. Note silence, pitch changes, clip boundaries or delayed starts.
4. Test Practise, both hands and single hands, one-second and ten-second loops, gradual speed changes, range shifts and resume after closing the app. Pause offline after opening a cached piece. Reconnect and verify the phone shows the saved position. Last position is not a mastery score.
5. On a browser exposing Web MIDI, allow keyboard input in Settings → Check keyboard. Test a wrong note, repeated note and a chord in Learn. A keyboard connected to a computer does not remotely control standalone glasses. Test the separate Android acoustic path independently. Confirm no unintended mic prompts in standalone mode.
6. Compare sustained ten-minute frame pacing, heating, battery, sound and comfort on real glasses. Keep existing deployment until this passes. No claim of glasses microphone pitch accuracy or actual acoustic latency follows from the browser tests.

## Validation results
Final automated totals were 21 core and keyboard tests, 16 API and database tests, 5 relay tests and 92 TypeScript tests from the separate companion workspace. The Android Gradle build, emulator and physical tests were not run. No APK was created.

The official Meta gate passed at 600 × 600 and desktop with an authored-colour warning for the piano canvas. Browser checks included playback, hand filtering, loop markers, count-in, offline reopen, access denial, responsive controls, pairing between isolated profiles, shared order, offline bookmark replay, a simulated keyboard and the eight-note first lesson.

The Meta throttled startup workflow targeted the production build on loopback with gzip, separate browser profiles, 10 runs per cache state and the My songs control as readiness criterion. Cold median visible 8.988 s, spread 6.796 s, FCP 9.710 s, 272,812 HTTP bytes. Warm median visible 6.294 s, spread 8.730 s, FCP 6.492 s, 35,852 bytes. Profiles ran concurrently on one host. These noisy results are for diagnosis, not a launch claim. Investigate toolkit startup and font requests, defer optional content and repeat serially on a quiet machine before release. Browser performance is not physical glasses latency.

Preview on this machine: http://127.0.0.1:4189/studio.html . Choose Create temporary demo library. In another browser profile open http://127.0.0.1:4189/link . Enter its code on the first page. The in-memory library is discarded when the preview server stops. Use test files only.
