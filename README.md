# wrapped-skill

Make a Wrapped-style year in review from a JSON file of your stats. One command renders:

- story cards, 1080×1920 PNG (one per stat)
- a share grid at 4:5 (1080×1350) and 16:9 (1600×900)
- a ~20 s vertical video (1080×1920, 30 fps) with a synthesised music bed, cut on the beat

Everything is drawn in code: HTML, SVG and GSAP, captured frame by frame in headless Chrome and encoded with ffmpeg. Nothing is AI-generated, the font is Figtree (SIL OFL) and the music comes from a small Python synth with no samples. It is also a **Claude Code skill**: tell your agent "make my Wrapped" and it gathers your numbers, fills the JSON, renders and checks every number.

> "Wrapped-style" describes the format: story cards with a big number each. This project is not affiliated with or endorsed by Spotify, and it uses none of its logos, names or brand assets.

## Preview

![Wrapped video preview](preview/preview.gif)

![All 13 cards](preview/contact-sheet.jpg)

The preview shows `examples/brian-2026.json`, the original design. [Low-res MP4 with sound](preview/preview.mp4). The generic example (`examples/wrapped.json`) renders like this: [example contact sheet](preview/example-contact-sheet.jpg).

## Install

You need Node 22.12+, ffmpeg, and Python 3 with numpy. `npm install` brings Puppeteer and its pinned headless Chrome.

```sh
# macOS (Homebrew); on Linux use your package manager for node and ffmpeg
brew install node ffmpeg
python3 -m pip install numpy
```

### As a Claude Code skill

```sh
git clone https://github.com/br1anng/wrapped-skill ~/.claude/skills/wrapped
cd ~/.claude/skills/wrapped && npm install
```

Then ask Claude Code: *"make my Wrapped"*. The agent follows [SKILL.md](SKILL.md): it collects your stats, writes `wrapped.json` in your folder, shows you the card plan, renders, and checks every number on the output.

### As a plain CLI

```sh
git clone https://github.com/br1anng/wrapped-skill
cd wrapped-skill
npm install
node scripts/render.mjs examples/wrapped.json --out out
```

## Quick start

```sh
cp examples/wrapped.json my-wrapped.json   # edit the numbers
node scripts/render.mjs my-wrapped.json --out out
```

Output in `out/`:

| File | What |
|---|---|
| `cards/01.png` … | one 1080×1920 still per card, taken when the card has settled |
| `share-4x5.png`, `share-16x9.png` | the share grid for feeds and X |
| `wrapped.mp4` | the video, H.264 + AAC |
| `contact-sheet.jpg` | all cards on one image |
| `check.md` | every number and line each card should show, to tick off against the PNGs |

If npm skipped Puppeteer's install script (npm 11 asks before running install scripts), the first render downloads headless Chrome by itself. You can also run `npx puppeteer browsers install chrome-headless-shell`.

Options:

- `--only cards,share` skips the video. That takes about 7 s instead of about 20 s on an M-series Mac.
- `--gpu software` rasterises with SwiftShader instead of the GPU. It's slower but gives the same pixels on any machine. The default, `hardware`, matches the reference renders made on a Mac.
- `--keep-build` keeps the generated page and the raw video in `out/.build/`, for debugging.

## wrapped.json reference

Top level:

| Field | Default | What |
|---|---|---|
| `name` | required | Used in the default title, brand and share title |
| `year` | required | The giant year on the intro card |
| `role` | | Role tag on the intro and share cards |
| `tagline` | | One line under the intro title |
| `url` | | Footer text on the list and share cards, e.g. `EXAMPLE.COM/WRAPPED` |
| `brand` | `"<name>'s Wrapped"` | Wordmark in the story chrome |
| `title` | `"<name>'s <year> Wrapped"` | Intro title |
| `shareTitle` | `"<name>'s <year>\nWrapped"` | Title on the share grid |
| `logo` | spark mark | Path to a square PNG, relative to the JSON file, shown on the share grid |
| `bpm` | `128` | Tempo of the music and the cuts |
| `cards` | required | The cards, in order |

Text fields accept `\n` for a line break. Values are printed exactly as written, so `"3,912"` keeps its comma.

Every card can also set:

- `beats`: how long the card stays on screen. The default is 3 (4 for `intro` and `top-list`, 6 for `share-grid`). One beat is 0.47 s at 128 BPM.
- `transition`: how the card enters. One of `cut`, `wipe-up`, `push-left`, `cover-top`, `iris`, `blinds`, `diagonal`, `doors`, `zoom-swap`, `tiles`. Each type has its own default.
- `colors`: `{ "bg": "lemon", "accent": "pink", "ink": "black" }`. Use palette names (`red`, `lemon`, `pink`, `green`, `violet`, `sky`, `orange`, `black`, `off`, `white`) or hex values. Each colour is optional. When you change `bg` without setting `ink`, the text turns black or white to match.
- `chrome`: `"dark"` or `"light"` for the progress bars and icons. By default it follows the background.
- `footer`: `true` adds the wordmark and URL footer.

Card types:

| Type | Fields | Looks like |
|---|---|---|
| `intro` | `title`, `kicker`, `tag`, `year` (all default to the top level) | op-art rings, giant two-part year, title box, role pill |
| `statement` | `label`, `lines: [..]`, `size` (px, 130) | flat colour, 2–3 big centred lines |
| `big-stat` `style: "dots"` | `label`, `value`, `unit`, `note`, `dots: {on, total}` | big number with one dot per day; days off are drawn hollow |
| `big-stat` `style: "flower"` | `label`, `value`, `unit`, `badge: {value, label}` | big number on a flower, with a starburst badge |
| `big-stat` `style: "rings"` | `label`, `value`, `unit`, `sub: {value, label}`, `pips` | number over op-art rings, a second stat and a row of pips |
| `multi-stat` | `label`, `rows: [{value, unit}]` (up to 4) | stacked numbers over black spikes |
| `clock` | `label`, `sublabel`, `value` ("10 AM"), `hour` (0–23, optional), `day` ("Fri" or 0–6), `note` | clock with the hour marked, week row with the day lit |
| `night` | `label`, `sublabel`, `value` ("4:46 AM"), `ratio: {on, total}`, `note` | moon and stars; a row of dots with the last `on` lit |
| `streak-grid` | `label`, `value`, `unit`, `cells` (defaults to the number in `value`) | checker frame, one dot per day |
| `calendar-day` | `label`, `month`, `day`, `value`, `unit`, `note` | calendar page and a flower |
| `percent-ring` | `label`, `percent`, `note` | op-art disc with an arc for the percent |
| `top-list` | `title`, `items: [{name, icon}]` (up to 5) | spiky frame for item 1, tiles for items 2–4, numbered colour stripes |
| `genre` | `label`, `lines: [..]` | flat colour, big words that snap in |
| `share-grid` | `title`, `tag`, `stats: [{value, label}] × 4` | the closing grid; also used for the share images |

Icons for `top-list`: `plug`, `terminal`, `play`, `nodes`, `leaf`, `star`, `heart`, `music`, `camera`, `book`, `chart`, `cup`.

In the video, the first number in a value counts up (`3,912`, `+1.2M`, `86.4`, `16%`, and the minutes of `4:46 AM`). The rest of the text stays as written. Text that would run off its card shrinks to fit, but short values read better, so prefer `1.2M` over `1,200,000`.

## How it works

`scripts/render.mjs` validates the JSON, works out the beat timing, and writes a page to `out/.build/video/`: `template/index.html`, which `template/assets/wrapped.js` fills from your data (`wrapped.data.js`), with one paused GSAP timeline. It synthesises the music (`scripts/synth.py`, mastered with ffmpeg) to the exact length of the video, so the finale lands on the last card.

`scripts/capture.mjs` opens the page in headless Chrome with Puppeteer, seeks the timeline and screenshots it. For the stills it takes a PNG at each card's settled moment. For the video it takes a JPEG every 1/30 s, using 4 browsers in parallel, and pipes the frames into ffmpeg (x264, CRF 15). ffmpeg then adds the music.

The design is the "Wrapped v2" build. `examples/brian-2026.json` renders the original:

- **Stills:** 12 of the 13 cards and both share images are pixel-identical to the reference (at most 1 level off in a few pixels). The intro card differs only in the antialiasing on the outline of the giant year.
- **Video:** frames match the reference at SSIM 0.992. The leftover difference is JPEG and x264 noise.
- **Audio:** matches byte for byte.

## License

Code: MIT, see [LICENSE](LICENSE). Font: Figtree by Erik Kennedy, SIL Open Font License 1.1 ([template/assets/fonts/OFL.txt](template/assets/fonts/OFL.txt)). The Gavana logo in `examples/brian-2026/` belongs to Gavana and is included only so the reference example renders as designed. Don't reuse it.
