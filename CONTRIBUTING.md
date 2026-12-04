# Contributing to Slate

Thank you for your interest in contributing to **Slate**! We welcome bug reports, design refinements, accessibility improvements, metadata extractors, and new platform frames.

## Ways to Contribute

- **Report a bug**: Open an issue using the Bug Report template with reproduction steps, browser/device info, and screenshots if applicable.
- **Suggest a feature or platform frame**: Use the Feature Request template to propose new platform templates, framing presets, or export workflows.
- **Submit a pull request**: Fix an open issue or build an approved enhancement.

---

## Development Setup

1. Fork the repository and clone your fork locally:

   ```bash
   git clone https://github.com/<your-username>/slate.git
   cd slate
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Start the local dev server:

   ```bash
   npm run dev
   ```

   Slate will run at `http://localhost:3000`.

---

## Adding a New Platform Frame

Slate is designed to make adding new platform windows straightforward:

1. **Types (`src/types.ts`)**: Add the new platform ID to `PlatformId`, define its `<Platform>PostData` interface, and attach it to `SlateDraft`.
2. **Presets (`src/data/presets.ts`)**:
   - Register metadata in `PLATFORMS`.
   - Provide sensible default values inside `createBaseDraft`.
   - Map imported content inside `syncDraftAcrossPlatforms` so users can switch platforms without losing text or media.
3. **Preview (`src/components/PlatformCardPreview.tsx`)**: Add a rendering branch for the platform supporting both Light and Dark screen themes and `SmartCroppedMedia` for attached imagery.
4. **Editor (`src/components/StudioView.tsx`)**: Add the platform's editable content fields in `renderPlatformContentEditor`, plus media/avatar helpers if supported.
5. **URL Detection (`server.ts`, optional)**: Add host detection in `detectPlatformFromHost` and a live extractor if the platform exposes a public metadata endpoint.

---

## Guidelines & Conventions

- **TypeScript**: Keep strict typing with zero `any` escapes.
- **Styling**: Use Tailwind CSS utility classes and keep Slate's minimal aesthetic intact. Avoid animating layout geometry (`width`/`height`/`margin`); stick to compositor-friendly transitions (`transform`, `opacity`, color).
- **Responsiveness & Accessibility**: Test changes on mobile (`375px`), tablet (`768px`), and desktop (`1440px`) viewports. Ensure touch targets are at least `40px–44px`, maintain WCAG AA contrast, and respect `prefers-reduced-motion`.
- **Backend Security**: Any new outbound fetch logic in `server.ts` must pass through `validatePublicUrl` and `safeFetchWithRedirects` to preserve SSRF, size, timeout, and MIME protections.
- **No Unnecessary Dependencies**: Prefer lightweight browser APIs and existing packages before introducing new libraries.

---

## Pull Request Checklist

Before opening a pull request, please verify:

- [ ] `npm run lint` passes with zero TypeScript errors.
- [ ] `npm run build` succeeds cleanly.
- [ ] Light and Dark card themes look balanced and readable.
- [ ] Mobile and desktop layouts have no overflow, clipping, or flickering.
- [ ] Screenshots or a short screen recording are attached for UI changes.

## Code of Conduct

All contributors are expected to uphold our [Code of Conduct](./CODE_OF_CONDUCT.md).
