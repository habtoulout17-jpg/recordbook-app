# BKTeach Noise Meter v2

One self-contained file: `index.html`. No libraries. Any AI can edit it.

Rules (Bilal, 26 Nov 2026):
- No face, clean bar.
- Only continuous class noise counts: level = median of the last 2 s, and it must stay over a line for 4 s (setting). Shouts/spikes are ignored.
- Yellow line = spoken warning (20 s cooldown). Red line = strike (25 s cooldown).
- Each strike lasts 5 min, then disappears.
- 3 active strikes = COMPLETE SILENCE. The mic is switched OFF during it (no counting). Lengths per session: 3, 5, 10, 15 min (last repeats). "New session" resets.
- Teacher-talking pause, Calibrate, Settings (saved in localStorage `bk_noise_v2`).

To embed in Blogger: `<iframe src="URL/noise-meter/" allow="microphone; fullscreen" style="width:100%;height:600px;border:0"></iframe>`
