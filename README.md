# Slate

**Minimal social framing for links, media, and text.**

Slate is an open-source Progressive Web App (PWA) that turns any URL, uploaded image, or piece of text into a clean, platform-native cropped screen ready to share. Paste a link to fetch live metadata and imagery automatically, fine-tune the crop with smart focal detection, switch seamlessly across 9 platform frames (including a freeform **Custom** mode), and export crisp 2× or 3× images.

---

## Features

- **Ultra-Minimal Composer**: Start from a pasted URL, an uploaded image, or plain text (with smart detection for multi-reply email threads, Reddit posts, and social updates).
- **Live URL Metadata & Snapshot Extraction**:
  - Native extractors for **X / Twitter**, **Reddit**, and **Bluesky** (author, handle, timestamps, engagement counts, avatars, and media).
  - Automatic Open Graph and meta-tag extraction for **LinkedIn**, **Facebook**, **Instagram**, **Threads**, and general web articles.
- **9 Authentic Platform Windows**:
  - **Custom / Free** — Platform-free editorial frame with optional eyebrow, headline, alignment, top/bottom media slot, crop shape, author credit, and footer metadata.
  - **X / Tweet**, **Reddit**, **Instagram** (Photo & Text Slide), **LinkedIn**, **Facebook**, **Threads**, **Email Threads** (multi-message), and **Bluesky**.
- **Automated Smart Cropping**: Computes a visual focal point on attached media, supports drag-to-pan directly inside the preview card, plus zoom and aspect-ratio controls (`Auto Fit`, `1:1`, `4:5`, `9:16`, `16:9`).
- **Full Visual Customization**: Toggle Light/Dark platform screens, pick solid or gradient backdrops (or a custom color), adjust typography (`Platform Native`, `Modern Sans`, `Editorial Serif`, `Monospace`), corner radius, padding, and window shadow.
- **High-Resolution Export & Sharing**: Export 2× or 3× PNG/JPEG, copy directly to clipboard, or trigger native OS sharing.
- **Installable PWA**: Works offline for local media and saved drafts, supports home-screen installation, and registers as a Web Share Target.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Build & PWA**: Vite 8, `vite-plugin-pwa` (Workbox)
- **Server & Metadata Extraction**: Express, Cheerio (with SSRF-hardened URL & image proxy endpoints)
- **Image Export**: `html-to-image`

---

## Getting Started

### Prerequisites

- **Node.js** 20 or later (Node 22+ recommended)
- **npm** (or `bun` / `pnpm`)

### Installation

```bash
git clone https://github.com/<your-username>/slate.git
cd slate
npm install
```

### Local Development

Start the Express server with Vite middleware on port `3000`:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment Variables

Copy `.env.example` to `.env` if you need to customize runtime settings:

| Variable | Description | Default |
| --- | --- | --- |
| `PORT` | Port the HTTP server listens on | `3000` |
| `NODE_ENV` | Set to `production` to serve the built `dist/` bundle | `development` |

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run the development server (`tsx server.ts`) |
| `npm run lint` | Type-check the codebase with `tsc --noEmit` |
| `npm run build` | Build the production frontend bundle into `dist/` |
| `npm start` | Start the production server (`node server.ts`) |
| `npm run clean` | Remove generated `dist/` artifacts |

### Production Deployment

```bash
npm run build
NODE_ENV=production npm start
```

---

## Project Structure

```text
slate/
├── public/                     # Static PWA icons and manifest assets
├── src/
│   ├── assets/images/          # Curated showcase media assets
│   ├── components/
│   │   ├── CrossCarousel.tsx   # Gliding Pinterest-style masonry carousel
│   │   ├── LandingView.tsx     # Minimal URL/Media and Text landing composer
│   │   ├── OfflineIndicator.tsx
│   │   ├── PWAInstallButton.tsx
│   │   ├── PlatformCardPreview.tsx  # Native platform window renderers + drag crop
│   │   └── StudioView.tsx      # Interactive studio editor & export controls
│   ├── data/presets.ts         # Platform defaults, backdrops, and showcase pins
│   ├── hooks/                  # PWA install & online status hooks
│   ├── utils/
│   │   ├── exportNode.ts       # High-DPI PNG/JPEG export helper
│   │   └── smartCrop.ts        # Edge/saliency focal point analyzer
│   ├── App.tsx                 # Top-level routing, drafts persistence, share target
│   ├── index.css               # Tailwind v4 theme tokens & carousel keyframes
│   └── types.ts                # Core TypeScript data models
├── server.ts                   # Express server + SSRF-safe /api/fetch-url & /api/proxy-image
├── vite.config.ts              # Vite + VitePWA configuration
└── index.html                  # App entry HTML & PWA meta tags
```

---

## Server API & Security

Slate includes two lightweight server endpoints in `server.ts`:

- `POST /api/fetch-url` — Accepts `{ "url": "https://..." }` and returns structured post metadata, detected platform, and proxied image URLs.
- `GET /api/proxy-image?url=...` — Proxies remote raster images (`jpeg`, `png`, `webp`, `gif`, `avif`) so canvas smart-cropping and client-side image exports work cleanly without CORS failures.

Both endpoints enforce SSRF protections by default:
- Rejects non-HTTP(S) protocols, embedded credentials, `localhost`, `.local`/`.internal` hostnames, and private/link-local/loopback IPv4 & IPv6 ranges (including DNS resolution checks across redirect hops).
- Enforces strict redirect limits, request timeouts, response size ceilings, and raster-image MIME allowlists.

See [SECURITY.md](./SECURITY.md) for vulnerability reporting guidelines.

---

## Contributing

Contributions are welcome — from bug fixes and responsive polish to adding new platform frame templates! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) and our [Code of Conduct](./CODE_OF_CONDUCT.md) before opening a pull request.

---

## License

Slate is open-source software licensed under the [MIT License](./LICENSE).
