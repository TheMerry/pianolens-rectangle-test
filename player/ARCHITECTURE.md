# PianoLens player

Editable React/TypeScript source for the standalone deployment. MIDI parsing remains shared with the existing library service; existing reader credentials and IndexedDB cache names are preserved. Approved public MIDI songs are embedded in src/songs.json. Library access keys are never committed.

Route ledger:

| Route | Surface | Vertical owner | Content/action | Focus | Empty/error |
| --- | --- | --- | --- | --- | --- |
| / | Page | VerticalList | My songs, starter songs and upload destinations | My songs; retained by router on return | Starter songs remain available without a private library |
| /songs, /starter | Page | VerticalList | Song ListItems; private library has a refresh row | First song; retained on return | Refresh retries private library, including saved songs offline |
| /play | Page | None (canvas fits available region) | Intrinsic piano canvas; bottom ButtonRail for Play/Pause, Restart, Settings | Play/Pause; retained on return | Redirect to library if no song |
| /settings | Page | VerticalList | Integrated switch/choice ListItems | First setting; router restores player control on Back | Preferences fall back if storage is unavailable |

Toolkit owns control sizing, materials and focus. CSS only establishes flexible geometry using toolkit spacing/color tokens. Canvas colors, dimensions and animation are intrinsic musical visualisation data; canvas backing size follows ResizeObserver. No head tracking, microphone or acoustic confirmation.

Range planning uses grouped note onsets, sustains and a lookahead window. It retains a range while upcoming notes fit, seeks a silent gap before an unavoidable shift, and warns before the move. Very wide chords cannot fit every selected zoom: offscreen indicators are honest about omitted notes. Lock freezes the current range; lower/higher actions provide manual control. Reduced motion snaps between ranges. Playback and drawing stop while hidden.
