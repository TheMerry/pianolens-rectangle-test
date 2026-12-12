# PianoLens player source

`npm ci`, then `npm run build`. The production build is exported into `../standalone/`, which remains the existing Render static site's publish directory. `npm run preview -- --host 127.0.0.1 --port 4173` serves the production build locally.

The home menu opens My songs, Starter songs or the existing MIDI uploader. My songs includes Für Elise and the test scale directly in the app, with no account, library link or pairing. The player has Play/Pause, Restart and Settings in a bottom control rail. System Back returns from Settings to the paused song, or from the player to its originating song list.

Follow notes starts enabled. The display keeps a steady range while notes fit, gives advance lower/higher cues, then shifts smoothly. Very wide passages show arrows when notes lie outside the visible range. Settings can lock the current range, move it by an octave, change visible white-key count (15/22/29), choose 3/4/6 seconds of note lookahead, select 25–150% speed, or repeat the song. Key highlights show scheduled MIDI notes; this version does not listen to the piano or produce piano sound.

Practice settings also select both/left/right hands. Hand selection uses the MIDI parser's existing hand assignments; files without separate hand tracks use a middle-C split. The visible notes, key highlights and automatic range follow the selected hand. A three-second visual count-in runs before Play/resume and each repeat, independently of playback speed. Pause keeps the exact song position. To loop a passage, pause at its beginning, open Settings and choose Set loop start; repeat at the ending with Set loop end, then enable Passage loop. Five-second forward/backward controls in Settings help locate the endpoints. The default loop is the first ten seconds. Loop bounds reset on song selection; the hand preference is remembered on the device.

Existing library links, owner links, localStorage and IndexedDB formats are retained for optional private uploads. Built-in songs are intentionally public and committed in `src/songs.json`; access credentials are never committed. Same-origin service-worker caching keeps the shell and included songs available offline after a successful load. Private songs must first be loaded on the device; storage availability and persistence depend on the browser/glasses.

To add another built-in MIDI, run `node scripts/embed-midi.mjs <path> <title>` from the repository root, rebuild the player, and publish the resulting source and standalone assets. Only embed files approved for inclusion in the public app. Uploading to a private library alone does not publish a song into the built-in catalogue.

Tests: `npm test` at repository root checks timing and range planning. `node scripts/test-player.mjs [local-midi-path]` checks playback, navigation and library responses against a running preview and an isolated Chrome debugging endpoint on port 9337. The optional local MIDI stays outside Git.

Render: retain the existing service and publish directory `standalone`. Generated production files are committed, so the existing static deployment does not need a new build toolchain. To rebuild on Render instead, use `npm run build:player` from the repository root. Add rewrite rules for `/play`, `/settings`, `/songs` and `/starter` to `/index.html` if direct route reloads are needed; ordinary navigation starts from `/`.

Desktop tests cannot establish physical-glasses timing, additive-display visibility, offline persistence or native Back behaviour. Check those on the device before relying on them during practice.
