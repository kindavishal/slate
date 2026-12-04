import dns from 'node:dns/promises';
import net from 'node:net';
import * as cheerio from 'cheerio';

export const MAX_HTML_BYTES = 2 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 8500;

export const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export function sniffRasterImageMime(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38
  ) {
    return 'image/gif';
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIPv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().split('%')[0];
  if (ip === '::1' || ip === '::') return true;
  if (ip.startsWith('fc') || ip.startsWith('fd')) return true;
  if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
    return true;
  }
  if (ip.startsWith('ff')) return true;
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice(7);
    if (net.isIPv4(mapped)) {
      return isPrivateIPv4(mapped);
    }
  }
  return false;
}

function isBlockedIp(ip: string): boolean {
  const kind = net.isIP(ip);
  if (kind === 4) return isPrivateIPv4(ip);
  if (kind === 6) return isPrivateIPv6(ip);
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/\.$/, '');
  return (
    lower === 'localhost' ||
    lower === 'ip6-localhost' ||
    lower === 'metadata.google.internal' ||
    lower === 'metadata' ||
    lower.endsWith('.local') ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.internal')
  );
}

export async function validatePublicUrl(rawUrl: string): Promise<URL> {
  const trimmed = rawUrl.trim();
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error('Please enter a valid web address.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS links are supported.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not supported.');
  }

  const host = parsed.hostname;
  if (!host || isBlockedHostname(host)) {
    throw new Error('This address cannot be accessed.');
  }

  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      throw new Error('Private network addresses are not allowed.');
    }
    return parsed;
  }

  let records: Array<{ address: string }>;
  try {
    records = await dns.lookup(host, { all: true });
  } catch {
    throw new Error('Could not resolve that domain. Check the URL and try again.');
  }

  if (!records.length || records.some((r) => isBlockedIp(r.address))) {
    throw new Error('Private or restricted network destinations are not allowed.');
  }

  return parsed;
}

export async function safeFetchWithRedirects(
  initialUrl: string,
  acceptHeader: string,
  maxBytes: number,
): Promise<{ finalUrl: URL; contentType: string; buffer: Buffer }> {
  let currentUrl = await validatePublicUrl(initialUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; SlateBot/1.0; +https://slate.app) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: acceptHeader,
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new Error('Received an incomplete redirect response.');
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = await validatePublicUrl(nextUrl);
      continue;
    }

    if (!response.ok) {
      throw new Error(`The site returned status ${response.status}.`);
    }

    const contentLengthHeader = response.headers.get('content-length');
    if (contentLengthHeader) {
      const declaredSize = Number.parseInt(contentLengthHeader, 10);
      if (!Number.isNaN(declaredSize) && declaredSize > maxBytes) {
        throw new Error('Remote content exceeds the maximum allowed size.');
      }
    }

    const reader = response.body?.getReader();
    if (!reader) {
      return {
        finalUrl: currentUrl,
        contentType: response.headers.get('content-type') || '',
        buffer: Buffer.alloc(0),
      };
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel();
          throw new Error('Remote content exceeds the maximum allowed size.');
        }
        chunks.push(Buffer.from(value));
      }
    }

    return {
      finalUrl: currentUrl,
      contentType: response.headers.get('content-type') || '',
      buffer: Buffer.concat(chunks),
    };
  }

  throw new Error('Too many redirects while fetching that URL.');
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim().slice(0, maxLen);
}

function formatCompactCount(num: unknown): string {
  const n = Number(num);
  if (!Number.isFinite(n) || n < 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(n));
}

function formatRelativeTime(unixSec: unknown): string {
  const ts = Number(unixSec);
  if (!Number.isFinite(ts) || ts <= 0) return 'just now';
  const diff = Math.max(1, Math.floor(Date.now() / 1000 - ts));
  if (diff < 3600) return `${Math.max(1, Math.floor(diff / 60))}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 2592000) return `${Math.floor(diff / 86400)}d ago`;
  return `${Math.floor(diff / 2592000)}mo ago`;
}

function toProxiedUrl(raw: string | null | undefined, base?: URL): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) {
    return null;
  }
  try {
    const resolved = base ? new URL(trimmed, base) : new URL(trimmed);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return null;
    }
    return `/api/proxy-image?url=${encodeURIComponent(resolved.toString())}`;
  } catch {
    return null;
  }
}

function detectPlatformFromHost(host: string): string {
  const h = host.replace(/^www\./, '').toLowerCase();
  if (h === 'x.com' || h === 'twitter.com' || h === 'mobile.twitter.com') return 'x';
  if (h.endsWith('reddit.com') || h === 'redd.it') return 'reddit';
  if (h.includes('instagram.com')) return 'instagram';
  if (h.includes('linkedin.com') || h === 'lnkd.in' || h.endsWith('.lnkd.in')) return 'linkedin';
  if (h.includes('facebook.com') || h === 'fb.com' || h === 'fb.watch') return 'facebook';
  if (h.includes('threads.net') || h.includes('threads.com')) return 'threads';
  if (h.includes('bsky.app')) return 'bluesky';
  return 'custom';
}

async function tryFetchTwitter(parsed: URL) {
  const match = parsed.pathname.match(/^\/([^/]+)\/status\/(\d+)/);
  if (!match) return null;
  const [, rawUser, rawId] = match;

  // 1. Primary: FxTwitter API (includes views + rich media cards)
  const fxUrl = `https://api.fxtwitter.com/${encodeURIComponent(rawUser)}/status/${encodeURIComponent(rawId)}`;
  try {
    const { buffer } = await safeFetchWithRedirects(fxUrl, 'application/json', MAX_HTML_BYTES);
    const data = JSON.parse(buffer.toString('utf8')) as {
      tweet?: {
        text?: string;
        replies?: number;
        retweets?: number;
        likes?: number;
        views?: number;
        created_timestamp?: number;
        author?: {
          name?: string;
          screen_name?: string;
          avatar_url?: string;
        };
        media?: {
          photos?: Array<{ url?: string }>;
          videos?: Array<{ thumbnail_url?: string }>;
          external?: { thumbnail_url?: string };
          mosaic?: { formats?: { jpeg?: string } };
        };
        quote?: {
          media?: {
            photos?: Array<{ url?: string }>;
            videos?: Array<{ thumbnail_url?: string }>;
          };
        };
      };
    };
    const tw = data.tweet;
    if (tw) {
      let timestamp = '10:24 AM · Today';
      if (tw.created_timestamp) {
        const d = new Date(tw.created_timestamp * 1000);
        timestamp = `${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} · ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
      }

      const bestTwImage =
        tw.media?.photos?.[0]?.url ||
        tw.media?.videos?.[0]?.thumbnail_url ||
        tw.media?.mosaic?.formats?.jpeg ||
        tw.media?.external?.thumbnail_url ||
        tw.quote?.media?.photos?.[0]?.url ||
        tw.quote?.media?.videos?.[0]?.thumbnail_url;

      return {
        detectedPlatform: 'x',
        url: parsed.toString(),
        domain: 'x.com',
        siteName: 'X',
        author: cleanText(tw.author?.name || rawUser, 80),
        handle: `@${cleanText(tw.author?.screen_name || rawUser, 40).replace(/^@/, '')}`,
        title: '',
        body: cleanText(tw.text || '', 900),
        image: toProxiedUrl(bestTwImage),
        avatar: toProxiedUrl(tw.author?.avatar_url),
        timestamp,
        metrics: {
          replies: formatCompactCount(tw.replies ?? 0),
          reposts: formatCompactCount(tw.retweets ?? 0),
          likes: formatCompactCount(tw.likes ?? 0),
          views: formatCompactCount(tw.views ?? 0),
        },
        isDirectImage: false,
      };
    }
  } catch {
    // Fall through to VxTwitter
  }

  // 2. Fallback: VxTwitter API
  const vxUrl = `https://api.vxtwitter.com/${encodeURIComponent(rawUser)}/status/${encodeURIComponent(rawId)}`;
  try {
    const { buffer } = await safeFetchWithRedirects(vxUrl, 'application/json', MAX_HTML_BYTES);
    const tw = JSON.parse(buffer.toString('utf8')) as {
      text?: string;
      replies?: number;
      retweets?: number;
      likes?: number;
      date_epoch?: number;
      user_name?: string;
      user_screen_name?: string;
      user_profile_image_url?: string;
      mediaURLs?: string[];
      media_extended?: Array<{ url?: string; thumbnail_url?: string }>;
    };
    if (!tw.text && !tw.user_screen_name) return null;

    let timestamp = '10:24 AM · Today';
    if (tw.date_epoch) {
      const d = new Date(tw.date_epoch * 1000);
      timestamp = `${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} · ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }

    const bestImg =
      tw.media_extended?.[0]?.thumbnail_url ||
      tw.media_extended?.[0]?.url ||
      tw.mediaURLs?.[0];
    const hdAvatar = tw.user_profile_image_url?.replace('_normal.', '_400x400.');

    return {
      detectedPlatform: 'x',
      url: parsed.toString(),
      domain: 'x.com',
      siteName: 'X',
      author: cleanText(tw.user_name || rawUser, 80),
      handle: `@${cleanText(tw.user_screen_name || rawUser, 40).replace(/^@/, '')}`,
      title: '',
      body: cleanText(tw.text || '', 900),
      image: toProxiedUrl(bestImg),
      avatar: toProxiedUrl(hdAvatar),
      timestamp,
      metrics: {
        replies: formatCompactCount(tw.replies ?? 0),
        reposts: formatCompactCount(tw.retweets ?? 0),
        likes: formatCompactCount(tw.likes ?? 0),
        views: '—',
      },
      isDirectImage: false,
    };
  } catch {
    return null;
  }
}

async function tryFetchReddit(parsed: URL) {
  const cleanPath = parsed.pathname.replace(/\/$/, '');
  if (!cleanPath.includes('/comments/')) return null;
  const jsonUrl = `https://www.reddit.com${cleanPath}.json?raw_json=1`;
  try {
    const { buffer } = await safeFetchWithRedirects(jsonUrl, 'application/json', MAX_HTML_BYTES);
    const json = JSON.parse(buffer.toString('utf8')) as Array<{
      data?: {
        children?: Array<{
          data?: {
            subreddit_name_prefixed?: string;
            author?: string;
            title?: string;
            selftext?: string;
            link_flair_text?: string;
            score?: number;
            num_comments?: number;
            created_utc?: number;
            post_hint?: string;
            url_overridden_by_dest?: string;
            preview?: { images?: Array<{ source?: { url?: string } }> };
          };
        }>;
      };
    }>;
    const post = Array.isArray(json) ? json[0]?.data?.children?.[0]?.data : null;
    if (!post) return null;

    let rawImg = '';
    if (post.post_hint === 'image' && post.url_overridden_by_dest) {
      rawImg = post.url_overridden_by_dest;
    } else if (post.preview?.images?.[0]?.source?.url) {
      rawImg = post.preview.images[0].source.url.replace(/&amp;/g, '&');
    }

    return {
      detectedPlatform: 'reddit',
      url: parsed.toString(),
      domain: 'reddit.com',
      siteName: 'Reddit',
      subreddit: cleanText(post.subreddit_name_prefixed || 'r/reddit', 60),
      author: `u/${cleanText(post.author || 'redditor', 50).replace(/^u\//, '')}`,
      handle: `@${cleanText(post.author || 'redditor', 40)}`,
      flair: cleanText(post.link_flair_text || '', 40),
      title: cleanText(post.title || '', 260),
      body: cleanText(post.selftext || '', 1200),
      image: toProxiedUrl(rawImg),
      avatar: null,
      timestamp: formatRelativeTime(post.created_utc),
      metrics: {
        upvotes: formatCompactCount(post.score ?? 0),
        comments: formatCompactCount(post.num_comments ?? 0),
      },
      isDirectImage: false,
    };
  } catch {
    return null;
  }
}

async function tryFetchBluesky(parsed: URL) {
  const match = parsed.pathname.match(/^\/profile\/([^/]+)\/post\/([^/]+)/);
  if (!match) return null;
  const [, actor, rkey] = match;
  try {
    let did = actor;
    if (!actor.startsWith('did:')) {
      const resolveUrl = `https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle?handle=${encodeURIComponent(actor)}`;
      const { buffer: didBuf } = await safeFetchWithRedirects(resolveUrl, 'application/json', 64 * 1024);
      const didJson = JSON.parse(didBuf.toString('utf8')) as { did?: string };
      if (!didJson.did) return null;
      did = didJson.did;
    }
    const uri = `at://${did}/app.bsky.feed.post/${rkey}`;
    const threadUrl = `https://public.api.bsky.app/xrpc/app.bsky.feed.getPostThread?uri=${encodeURIComponent(uri)}&depth=0`;
    const { buffer } = await safeFetchWithRedirects(threadUrl, 'application/json', MAX_HTML_BYTES);
    const data = JSON.parse(buffer.toString('utf8')) as {
      thread?: {
        post?: {
          author?: { displayName?: string; handle?: string; avatar?: string };
          record?: { text?: string; createdAt?: string };
          embed?: { images?: Array<{ fullsize?: string; thumb?: string }> };
          replyCount?: number;
          repostCount?: number;
          likeCount?: number;
          quoteCount?: number;
        };
      };
    };
    const post = data.thread?.post;
    if (!post) return null;

    let timestamp = 'Just now';
    if (post.record?.createdAt) {
      const d = new Date(post.record.createdAt);
      if (!Number.isNaN(d.getTime())) {
        timestamp = `${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} · ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
      }
    }

    return {
      detectedPlatform: 'bluesky',
      url: parsed.toString(),
      domain: 'bsky.app',
      siteName: 'Bluesky',
      author: cleanText(post.author?.displayName || post.author?.handle || actor, 80),
      handle: `@${cleanText(post.author?.handle || actor, 60).replace(/^@/, '')}`,
      title: '',
      body: cleanText(post.record?.text || '', 900),
      image: toProxiedUrl(post.embed?.images?.[0]?.fullsize || post.embed?.images?.[0]?.thumb),
      avatar: toProxiedUrl(post.author?.avatar),
      timestamp,
      metrics: {
        replies: formatCompactCount(post.replyCount ?? 0),
        reposts: formatCompactCount(post.repostCount ?? 0),
        likes: formatCompactCount(post.likeCount ?? 0),
        quotes: formatCompactCount(post.quoteCount ?? 0),
      },
      isDirectImage: false,
    };
  } catch {
    return null;
  }
}

export async function fetchUrlMetadata(rawUrl: string) {
  const parsed = await validatePublicUrl(rawUrl);
  const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

  // 1. Platform-native live JSON extractors first
  if (host === 'x.com' || host === 'twitter.com' || host === 'mobile.twitter.com') {
    const tw = await tryFetchTwitter(parsed);
    if (tw) return tw;
  }

  if (host.endsWith('reddit.com')) {
    const rd = await tryFetchReddit(parsed);
    if (rd) return rd;
  }

  if (host.includes('bsky.app')) {
    const bs = await tryFetchBluesky(parsed);
    if (bs) return bs;
  }

  // 2. General HTML / Open Graph / Direct Image fetch
  const { finalUrl, contentType, buffer } = await safeFetchWithRedirects(
    parsed.toString(),
    'text/html,application/xhtml+xml,image/jpeg,image/png,image/webp,image/gif;q=0.9,*/*;q=0.8',
    MAX_HTML_BYTES,
  );

  const mime = contentType.split(';')[0].trim().toLowerCase();
  const domain = finalUrl.hostname.replace(/^www\./i, '');
  const detectedPlatform = detectPlatformFromHost(domain);

  if (ALLOWED_IMAGE_TYPES.has(mime)) {
    return {
      detectedPlatform: 'instagram',
      url: finalUrl.toString(),
      domain,
      siteName: domain,
      author: domain.split('.')[0] || 'Creator',
      handle: `@${(domain.split('.')[0] || 'creator').replace(/[^a-z0-9_]/gi, '').toLowerCase()}`,
      title: cleanText(
        decodeURIComponent(finalUrl.pathname.split('/').pop() || domain)
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' '),
        140,
      ),
      body: '',
      image: `/api/proxy-image?url=${encodeURIComponent(finalUrl.toString())}`,
      avatar: null,
      timestamp: 'Just now',
      isDirectImage: true,
    };
  }

  const html = buffer.toString('utf8');
  const $ = cheerio.load(html);

  const getMeta = (selectors: string[]): string => {
    for (const selector of selectors) {
      const val = $(selector).attr('content');
      if (val && val.trim()) return val.trim();
    }
    return '';
  };

  const rawTitle =
    getMeta([
      'meta[property="og:title"]',
      'meta[name="twitter:title"]',
      'meta[name="title"]',
    ]) ||
    $('title').first().text() ||
    $('h1').first().text() ||
    domain;

  const rawDescription =
    getMeta([
      'meta[property="og:description"]',
      'meta[name="twitter:description"]',
      'meta[name="description"]',
    ]) ||
    $('article p, main p, p')
      .toArray()
      .map((el) => $(el).text().trim())
      .find((txt) => txt.length > 48) ||
    '';

  const rawSiteName =
    getMeta(['meta[property="og:site_name"]', 'meta[name="application-name"]']) || domain;

  const rawAuthor =
    getMeta([
      'meta[name="author"]',
      'meta[property="article:author"]',
      'meta[name="twitter:creator"]',
    ]) ||
    rawTitle.split(' on ')[0] ||
    rawSiteName;

  const candidateImage =
    getMeta([
      'meta[property="og:image:secure_url"]',
      'meta[property="og:image:url"]',
      'meta[property="og:image"]',
      'meta[name="og:image"]',
      'meta[name="twitter:image:src"]',
      'meta[name="twitter:image"]',
      'meta[property="twitter:image"]',
      'meta[itemprop="image"]',
    ]) ||
    $('link[rel="image_src"]').attr('href') ||
    $('article img, main img, figure img').first().attr('src') ||
    $('article img, main img, figure img').first().attr('data-src') ||
    '';

  const rawFavicon =
    $('link[rel="apple-touch-icon"]').attr('href') ||
    $('link[rel="icon"]').attr('href') ||
    $('link[rel="shortcut icon"]').attr('href') ||
    '';

  let cleanAuthor = cleanText(rawAuthor, 60) || domain;
  let cleanTitle = cleanText(rawTitle, 200) || domain;
  let cleanBody = cleanText(rawDescription, 600);
  let filteredImage = candidateImage;
  let extractedMetrics: { comments?: string } | undefined;

  if (detectedPlatform === 'linkedin') {
    // LinkedIn post OG titles typically look like:
    // "Post text... | Author Name | 79 comments" or "Author Name on LinkedIn: Post text..."
    const onLinkedinMatch = rawTitle.match(/^(.+?)\s+on\s+LinkedIn:\s*(.+)$/i);
    if (onLinkedinMatch) {
      cleanAuthor = cleanText(onLinkedinMatch[1], 60);
      cleanTitle = '';
      if (!cleanBody || cleanBody.endsWith('on LinkedIn')) {
        cleanBody = cleanText(onLinkedinMatch[2].replace(/^["“]|["”]$/g, ''), 600);
      }
    } else if (rawTitle.includes(' | ')) {
      const segments = rawTitle.split(' | ').map((s) => s.trim()).filter(Boolean);
      const commentSeg = segments.find((s) => /^\d[\d,.kKmM]*\s+comments?$/i.test(s));
      if (commentSeg) {
        extractedMetrics = { comments: commentSeg };
      }
      const nonCommentSegments = segments.filter(
        (s) => !/^\d[\d,.kKmM]*\s+comments?$/i.test(s) && s.toLowerCase() !== 'linkedin',
      );
      if (nonCommentSegments.length >= 2) {
        cleanAuthor = cleanText(nonCommentSegments[nonCommentSegments.length - 1], 60);
        const postSnippet = nonCommentSegments.slice(0, -1).join(' | ');
        cleanTitle = '';
        cleanBody = cleanText(
          cleanBody
            .replace(/\s*\|\s*\d[\d,.kKmM]*\s+comments?\s+on\s+LinkedIn$/i, '')
            .replace(/\s+on\s+LinkedIn$/i, '') || postSnippet,
          600,
        );
      }
    }

    // Strip LinkedIn's generic static logo banner when a text-only post has no real photo
    if (
      filteredImage &&
      /static\.licdn\.com\/(aero-v1\/sc\/h\/|scds\/)/i.test(filteredImage)
    ) {
      filteredImage = '';
    }
  }

  const cleanHandle = `@${cleanAuthor
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .slice(0, 20) || 'author'}`;

  return {
    detectedPlatform,
    url: finalUrl.toString(),
    domain,
    siteName: cleanText(rawSiteName, 60) || domain,
    author: cleanAuthor,
    handle: cleanHandle,
    title: cleanTitle,
    body: cleanBody,
    image: toProxiedUrl(filteredImage, finalUrl),
    avatar: toProxiedUrl(rawFavicon, finalUrl),
    timestamp: '2h',
    ...(extractedMetrics ? { metrics: extractedMetrics } : {}),
    isDirectImage: false,
  };
}

export async function fetchProxiedImage(rawUrl: string): Promise<{ mime: string; buffer: Buffer }> {
  const { contentType, buffer } = await safeFetchWithRedirects(
    rawUrl,
    'image/avif,image/webp,image/png,image/jpeg,image/gif;q=0.9,*/*;q=0.5',
    MAX_IMAGE_BYTES,
  );

  const rawMime = contentType.split(';')[0].trim().toLowerCase();
  const mime = ALLOWED_IMAGE_TYPES.has(rawMime) ? rawMime : sniffRasterImageMime(buffer);
  if (!mime || !ALLOWED_IMAGE_TYPES.has(mime)) {
    throw new Error('UNSUPPORTED_IMAGE');
  }

  return { mime, buffer };
}
