# VeriVoice frontend

The React app for VeriVoice. It handles recording, file upload, browser-side
audio decoding, and renders the verdict, acoustic metrics and sample-quality
feedback.

See the [project README](../README.md) for the full setup. In short:

```bash
npm install
npm run dev      # http://localhost:5173
```

The app talks to the backend at `http://localhost:3000` by default. You can
change that under Settings → API base URL.

A few things worth knowing before you dig in:

- `src/lib/audio.ts` does the actual audio work — decoding files, FFT,
  spectrogram, waveform and feature extraction. The backend mirrors this math
  for WAV files, so if you change feature calculations here, change them there
  too or the numbers will drift.
- `src/lib/liveService.ts` is the only place that talks to the API. There is no
  mock backend anymore; the live service is it.
- `src/context/` holds auth, analyses, settings and toasts. Auth tokens are kept
  in local storage and refreshed automatically.
- `src/pages/AnalyzePage.tsx` is the main flow; `AnalysisDetailPage.tsx` is the
  full report.

Useful commands:

```bash
npm run lint     # oxlint
npm run build    # type-check + production build
npm run preview  # serve the build locally
```

Sign in through the single form at `/login`. The account's role decides where you
land: members go to the dashboard, admins to `/admin`. Seeded development
accounts are `admin@verivoice.app` / `Admin123!` and `user@verivoice.app` /
`User123!`.

The admin console manages users (create, edit, delete) and reviews analysis
metadata. It deliberately cannot play or download other users' recordings.

The lint warnings you may see around `setState` inside effects are pre-existing
and mostly cosmetic.

## Environment

Optional, in `frontend/.env`:

```
VITE_API_URL=http://localhost:3000
```

This only sets the default API URL; users can still override it in Settings.
