# Haku · Seerr

A Haku extension that shows the movies and shows people asked for in your own [Seerr](https://seerr.dev), and lets you answer them.

![The widgets](docs/widgets-dark.png)

- **Waiting for approval** (2×1, 2×2, 4×2 to 4×8): requests nobody has answered. Turn on **Allow approve and decline** in the widget's settings for the buttons. Decline acts on a second tap.
- **On the way** (2×2, 4×2 to 4×8): approved but not all there yet, with download progress, or the date a movie comes out. Requests Radarr or Sonarr didn't take show here too.
- **Recent requests** (2×2, 4×2, 4×4): the latest ones, and what became of them.
- **Request stats** (2×2, 4×2, 4×4): totals, movies and shows, and who asks most.
- **Reported problems** (2×2, 4×2 to 4×6): what people said is wrong with a title. **Allow marking as fixed** adds a button that closes one, on a second tap.
- **Trending** (2×2, 4×2 to 4×8): what is popular now. **Allow requesting** adds a Request button, which acts on a second tap.

On the way and Recent requests show everyone's requests, or one person's. Trending asks as the person you pick, with their permissions and limits in Seerr. It asks for every season of a show.

The numbers waiting, on the way and reported are sensors, with history.

Full pages can show the request closest to done, and how far it is.

## Set it up

1. In Seerr, open **Settings › General** (`/settings/main`) and copy the API key.
2. In Studio, install the extension from `satorusaka/haku-seerr`, add the integration, and enter Seerr's address and the key.

Seerr has one key, and it can do everything an administrator can. The extension sends it only to that address. It only reads, unless someone taps a button. Anyone at the display can tap, so the buttons are off until you turn them on. Never commit a key to this repository.

For download progress, turn on **Enable Scan** for Radarr and Sonarr in Seerr's settings. The buttons don't work while **Enable CSRF Protection** is on in Seerr's network settings.

Haku reads Seerr every 30 seconds. Names come from Seerr, and posters from The Movie Database (`image.tmdb.org`).

## Develop

Needs Node 24. `npm install` brings [haku-sdk](https://github.com/satorusaka/Haku/blob/main/docs/sdk/getting-started.md), which has everything else.

| Command | What |
| --- | --- |
| `npm run preview` | The widgets with made-up data, at http://127.0.0.1:5181, following your edits |
| `npm run dev -- --settings settings.json` | The module in Haku's sandbox against your own Seerr. Git ignores `settings.json`: `{ "address": "192.168.1.20:5055", "apiKey": "…" }` |
| `npm run build` | Rebuilds `release/` and `haku-extension.json` |
| `npm test` | The module in Haku's sandbox against a made-up Seerr |
| `npm run verify` | Checks the release matches the source, Haku accepts it and every widget fits. Needs Chrome or Chromium |

| Path | What |
| --- | --- |
| `haku.config.ts` | The extension: its version, widgets, settings and what the module may reach |
| `src/module.ts` | The module Haku runs in its sandbox: Seerr's API to reports |
| `src/capabilities.ts` | What the module reports to the six widgets |
| `src/pending.ts`, `src/way.ts`, `src/recent.ts`, `src/stats.ts`, `src/problems.ts`, `src/trending.ts` | The widgets; `src/parts.ts` holds what they share |
| `src/complications.ts` | The small readings for full pages |
| `release/`, `haku-extension.json` | What Haku installs. Generated: run `npm run build` |

Tested with Seerr 3.5.2.

## Release

Bump `version` in `haku.config.ts` (and a widget's own version if it changed), run `npm run build`, `npm test` and `npm run verify`, commit, then publish a GitHub Release whose tag is `v<version>`.

The icon is Seerr’s logo from [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons) (Apache License 2.0), resized. It belongs to its owner, who has no part in this extension. This product uses the TMDB API but is not endorsed or certified by TMDB.
