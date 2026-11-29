# LyricLume · 译光

[中文](README.md) · [English](README.en.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Русский](README.ru.md) · [Español](README.es.md) · [Français](README.fr.md) · [العربية](README.ar.md)

<img src="docs/demo.gif" width="620" alt="LyricLume demo">

**Word-level karaoke lyrics for Spotify, translated into your language.**

Originals come straight from Spotify's own lyrics API — no scraping, no mismatched songs. Translations are generated into **中文 · English · 日本語 · 한국어 · Русский · Español · Français · العربية**, defaulting to your Spotify UI language and switchable at any time.

---

## Where are the buttons?

| Location | Button | What it does |
|---|---|---|
| ![player bar](docs/btn-playerbar.png) | `LL` | Open the full-screen lyrics panel (or `Ctrl+Shift+L`) |
| ![playlist](docs/btn-playlist.png) | `↑` / `◉` | Back to the top of the list / jump to the playing track |
| ![overlay](docs/btn-overlay.png) | `译` / `中` | Show or hide the translation / switch translation language |

---

## Features

- **Per-character highlighting** — a single edge sweeps continuously across the line, driven by Spotify's word timing
- **8 translation languages** — 中文 · English · 日本語 · 한국어 · Русский · Español · Français · العربية, defaulting to your UI language and switchable from the palette area
- **Translation toggle** — the 译 / TR / 訳 / 번역 / ПЕР / TRAD button on the right; it greys out automatically when the target language equals the original
- **Player-bar entry** — open the overlay with the LL pill in the player bar (or Ctrl+Shift+L)
- **Playlist floating buttons** — "back to top" and "jump to the playing track" in the top-right of any playlist view
- **Synchronized translation** — the translated line fills at the same pace as the original
- **Readable on any cover art** — all lyrics are white; the current line is enlarged
- **Hover to seek** — hovering a line reveals ▶ 0'47''; click to jump there
- **Scroll & drag** — wheel or drag to browse; snaps back to the current line after 4s
- **Cover expansion** — click the album art to enlarge it
- **9 color schemes** — 3×3 palette
- **Local cache** — each track and language is only translated once
- **No account, no API key** — originals from Spotify, translations from free web endpoints

### Known issues

| Symptom | Why / what to do |
|---|---|
| Some songs show no translation | The free endpoints (Google / Bing / Yandex) rate-limit by IP. Caching and a three-provider fallback are in place; it usually recovers within minutes |
| Translation quality is below human level | It is machine translation. Imagery, rhyme and wordplay are often lost |
| "Jump to the playing track" does nothing on the first song after a restart | Spotify has no playback position until playback actually starts, so only rendered rows can be found. Press play for a second (even pause right away) and it works |
| Chinese translations no longer come from QQ / NetEase | Originals now come from Spotify; QQ / NetEase are only used when Spotify has no lyrics for the track |

---

## Installation

### Requirements

| Need | Notes |
|---|---|
| Windows | Desktop only |
| [Spotify (official installer)](https://www.spotify.com/download/windows/) | **Microsoft Store version is not supported** |
| [Node.js](https://nodejs.org/) | LTS is fine |
| [Spicetify](https://spicetify.app/) | Installed automatically by the script |

### One-click install

```powershell
# After downloading this repository, right-click install.ps1 → Run with PowerShell
.\install.ps1
```

The script will:

1. Check Node.js / Spotify / Spicetify
2. Install app files to `%LOCALAPPDATA%\LyricLume`
3. Install the extension to `%APPDATA%\spicetify\Extensions\lyriclume.js`
4. Register it in the Spicetify config and apply the patch
5. Create a startup entry that launches the local proxy **only when Spotify starts**

After installing, **fully quit Spotify** (including the tray icon) and reopen it.

### Manual install

<details>
<summary>Expand</summary>

```powershell
# 1. Install Spicetify
iwr -useb https://raw.githubusercontent.com/spicetify/cli/main/install.ps1 | iex
spicetify backup apply

# 2. Copy files
New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\LyricLume\server"
Copy-Item .\server\*.mjs "$env:LOCALAPPDATA\LyricLume\server"
Copy-Item .\extension\lyriclume.js "$env:APPDATA\spicetify\Extensions\"

# 3. In %APPDATA%\spicetify\config-xpui.ini set
#    extensions = lyriclume.js

# 4. Re-apply
spicetify apply

# 5. Start the proxy
node "$env:LOCALAPPDATA\LyricLume\server\proxy.mjs"
```

</details>

---

## Usage

1. Play any track
2. Click the **Lyrics** button in the player bar to open Spotify's lyrics panel
3. A green **译光** button appears in the panel header — click it
4. The full-screen view expands from that button

| Action | Effect |
|---|---|
| `Ctrl + Shift + L` | Open / close the lyrics view |
| `Esc` | Close |
| ⌄ (top-left) | Close |
| 译 button | Show / hide translation |
| Click album art | Enlarge cover, shift lyrics right |
| Wheel / drag | Scroll lyrics manually |
| Hover a line | Shows `▶ time`; click ▶ to seek |

---

## How it works

```
Spotify client
   │  extension injected by Spicetify
   ├─ reads the current track (title / artist / duration)
   │
   ├─→ http://127.0.0.1:8787  (local proxy, Node)
   │        ├─ searches QQ Music, scores candidates by duration + artist + title
   │        ├─ fetches QRC word-level lyrics + translation LRC
   │        ├─ 3DES decrypt + zlib inflate
   │        └─ returns normalized JSON
   │
   └─ renders: per-word sweep + synced translation
```

**Why a local proxy?** Spotify's renderer has no Node access and is subject to CORS, so it cannot call QQ Music directly. The proxy listens on `127.0.0.1:8787` only.

**Why not Spotify's own lyrics?** They come from Musixmatch and almost never include Chinese translations for Japanese songs. QQ Music's translations are user-contributed and much better.

---

## Known limitations

- **Windows desktop only** — no mobile or web player
- Depends on Spotify's client structure; a major update may require re-running `spicetify apply`
- QQ Music's endpoints are unofficial and may change
- Some tracks have no lyrics or no translation on QQ Music
- Covers / live versions / instrumentals may match the wrong track

### The button disappeared after a Spotify update

Every Spotify auto-update overwrites Spicetify's patch, so the extension stops loading. Symptoms: no 「译光」 button in the lyrics panel, or the UI shows “Something went wrong”.

```powershell
spicetify backup apply   # required after a major Spotify update
spicetify apply          # usually enough for a minor update
```

Then fully quit Spotify (tray included) and reopen. If the UI still errors, press `Ctrl + Shift + R` inside Spotify to force a refresh.

> This also applies after editing the extension: Spicetify *copies* extensions into the app directory, and the script is cached — change the source, run `apply`, then hard-refresh.

### Stop Spotify from auto-updating (set it and forget it)

```powershell
spicetify spotify-updates block     # disable Spotify auto-update
spicetify spotify-updates unblock   # re-enable when you want to update
```

With updates blocked the patch is never overwritten. When you do want to update:

```powershell
spicetify spotify-updates unblock
# let Spotify update, then fully quit it
spicetify backup apply
spicetify spotify-updates block
```

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| No 「译光」 button in the lyrics panel | Spotify update wiped the patch | `spicetify backup apply` |
| Button is greyed out / “no lyrics for this song” | Spotify has no lyrics for this track, so the panel is not rendered | Press `Ctrl + Shift + L` to open the overlay directly |
| UI shows “Something went wrong” | Patch incompatible with the new build | `spicetify apply`, then `Ctrl + Shift + R` |
| Button works but no lyrics appear | Local proxy is not running | Reopen Spotify, or run `node server\proxy.mjs` |

---

## Development

```
lyriclume/
├─ src/
│  ├─ lyriclume.src.js     extension source (CSS placeholder __QQL_CSS__)
│  └─ style.css            styles
├─ tools/build.mjs         build: inlines CSS into the source
├─ extension/lyriclume.js  build output (what Spicetify loads)
├─ server/
│  ├─ proxy.mjs            local HTTP proxy
│  ├─ qq.mjs               QQ Music search / lyrics / matching
│  └─ qrc-des.mjs          QRC decryption (3DES + zlib)
├─ install.ps1
├─ uninstall.ps1
└─ docs/
```

**Build + install:**

```powershell
node tools/build.mjs
Copy-Item .\extension\lyriclume.js "$env:APPDATA\spicetify\Extensions\"
spicetify apply
```

Edit `src/style.css` for styles and `src/lyriclume.src.js` for logic. **Do not edit `extension/lyriclume.js` directly** — it is overwritten on every build.

---

## Credits

- [Spicetify](https://github.com/spicetify/cli) — makes all of this possible
- [LDDC](https://github.com/chenmozhijin/LDDC) — reference implementation for QRC decryption
- [applemusic-like-lyrics](https://github.com/amll-dev/applemusic-like-lyrics) — lyric format references

---

## License

[GPL-3.0](LICENSE). The QRC decryption part is ported from GPL-3.0 licensed LDDC, so this project is GPL-3.0 as well.

Not affiliated with Spotify or Tencent Music. Lyrics copyright belongs to their respective owners; this tool only fetches and displays them in real time, without storing or redistributing the content.
