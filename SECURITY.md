# Security Policy

## Supported Versions

Security updates are applied to the latest release on the default branch.

| Version | Supported |
| --- | --- |
| `0.1.x` (latest) | Yes |

---

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.

Instead, report them privately using **GitHub Private Vulnerability Reporting** (under the repository's **Security -> Advisories -> Report a vulnerability** tab), or contact the project maintainer directly via the security contact listed on the repository profile.

Please include:

- A clear description of the issue and its potential impact.
- Steps to reproduce or a minimal proof of concept.
- Any affected endpoint, component, or browser/Node version.

We aim to acknowledge reports within **48 hours** and provide a remediation plan or fix promptly after verification.

---

## Security Architecture Notes

Slate's server endpoints (`POST /api/fetch-url` and `GET /api/proxy-image` in `server.ts`) fetch user-supplied URLs to extract public post metadata and proxy images for CORS-safe client-side exports. Built-in safeguards include:

- **SSRF Protection**: Blocks non-HTTP(S) schemes, embedded credentials, localhost/link-local/private IPv4 and IPv6 ranges, and `.local`/`.internal` hostnames via DNS resolution before every request and redirect hop.
- **Resource Limits**: Caps redirect hops (max 3), enforces strict fetch timeouts, and aborts responses exceeding size limits (2 MB HTML/JSON, 10 MB image).
- **MIME Allowlist**: `/api/proxy-image` only serves verified raster image types (`jpeg`, `png`, `webp`, `gif`, `avif`) with `X-Content-Type-Options: nosniff` — never SVG or HTML.
- **Client Safety**: User-supplied text is rendered through React nodes rather than raw HTML injection.
