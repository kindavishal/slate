import type { FetchedUrlResponse, PlatformId } from '../types';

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

function detectPlatform(host: string): PlatformId {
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

async function fetchJsonSafe<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const text = await res.text();
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/**
 * Browser-side fallback used when the app is deployed to a static host without
 * the Express/serverless `/api/fetch-url` backend. Uses CORS-enabled public APIs.
 */
export async function fetchUrlClientFallback(rawUrl: string): Promise<FetchedUrlResponse> {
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

  const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

  // 1. Direct image URL
  if (/\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(parsed.pathname)) {
    const fileLabel = decodeURIComponent(parsed.pathname.split('/').pop() || host)
      .replace(/\.[^.]+$/, '')
      .replace(/[-_]+/g, ' ')
      .trim();
    return {
      detectedPlatform: 'instagram',
      url: parsed.toString(),
      domain: host,
      siteName: host,
      author: host.split('.')[0] || 'Creator',
      handle: `@${(host.split('.')[0] || 'creator').replace(/[^a-z0-9_]/gi, '').toLowerCase()}`,
      title: fileLabel || host,
      body: '',
      image: parsed.toString(),
      avatar: null,
      timestamp: 'Just now',
      isDirectImage: true,
    };
  }

  // 2. X / Twitter via CORS-enabled VxTwitter API
  if (host === 'x.com' || host === 'twitter.com' || host === 'mobile.twitter.com') {
    const match = parsed.pathname.match(/^\/([^/]+)\/status\/(\d+)/);
    if (match) {
      const [, rawUser, rawId] = match;
      const tw = await fetchJsonSafe<{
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
      }>(`https://api.vxtwitter.com/${encodeURIComponent(rawUser)}/status/${encodeURIComponent(rawId)}`);

      if (tw && (tw.text || tw.user_screen_name)) {
        let timestamp = 'Just now';
        if (tw.date_epoch) {
          const d = new Date(tw.date_epoch * 1000);
          timestamp = `${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} · ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
        }
        const bestImg =
          tw.media_extended?.[0]?.thumbnail_url ||
          tw.media_extended?.[0]?.url ||
          tw.mediaURLs?.[0] ||
          null;
        const hdAvatar = tw.user_profile_image_url
          ? tw.user_profile_image_url.replace('_normal.', '_400x400.')
          : null;

        return {
          detectedPlatform: 'x',
          url: parsed.toString(),
          domain: 'x.com',
          siteName: 'X',
          author: (tw.user_name || rawUser).slice(0, 80),
          handle: `@${(tw.user_screen_name || rawUser).replace(/^@/, '').slice(0, 40)}`,
          title: '',
          body: (tw.text || '').slice(0, 900),
          image: bestImg,
          avatar: hdAvatar,
          timestamp,
          metrics: {
            replies: formatCompactCount(tw.replies ?? 0),
            reposts: formatCompactCount(tw.retweets ?? 0),
            likes: formatCompactCount(tw.likes ?? 0),
            views: '—',
          },
          isDirectImage: false,
        };
      }
    }
  }

  // 3. Bluesky via public CORS-enabled ATProto API
  if (host.includes('bsky.app')) {
    const match = parsed.pathname.match(/^\/profile\/([^/]+)\/post\/([^/]+)/);
    if (match) {
      const [, actor, rkey] = match;
      let did = actor;
      if (!actor.startsWith('did:')) {
        const resolved = await fetchJsonSafe<{ did?: string }>(
          `https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle?handle=${encodeURIComponent(actor)}`,
        );
        if (resolved?.did) did = resolved.did;
      }
      const uri = `at://${did}/app.bsky.feed.post/${rkey}`;
      const thread = await fetchJsonSafe<{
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
      }>(
        `https://public.api.bsky.app/xrpc/app.bsky.feed.getPostThread?uri=${encodeURIComponent(uri)}&depth=0`,
      );
      const post = thread?.thread?.post;
      if (post) {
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
          author: (post.author?.displayName || post.author?.handle || actor).slice(0, 80),
          handle: `@${(post.author?.handle || actor).replace(/^@/, '').slice(0, 60)}`,
          title: '',
          body: (post.record?.text || '').slice(0, 900),
          image: post.embed?.images?.[0]?.fullsize || post.embed?.images?.[0]?.thumb || null,
          avatar: post.author?.avatar || null,
          timestamp,
          metrics: {
            replies: formatCompactCount(post.replyCount ?? 0),
            reposts: formatCompactCount(post.repostCount ?? 0),
            likes: formatCompactCount(post.likeCount ?? 0),
            quotes: formatCompactCount(post.quoteCount ?? 0),
          },
          isDirectImage: false,
        };
      }
    }
  }

  // 4. Reddit public JSON
  if (host.endsWith('reddit.com') && parsed.pathname.includes('/comments/')) {
    const cleanPath = parsed.pathname.replace(/\/$/, '');
    const rd = await fetchJsonSafe<
      Array<{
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
      }>
    >(`https://www.reddit.com${cleanPath}.json?raw_json=1`);

    const post = Array.isArray(rd) ? rd[0]?.data?.children?.[0]?.data : null;
    if (post) {
      let img: string | null = null;
      if (post.post_hint === 'image' && post.url_overridden_by_dest) {
        img = post.url_overridden_by_dest;
      } else if (post.preview?.images?.[0]?.source?.url) {
        img = post.preview.images[0].source.url.replace(/&amp;/g, '&');
      }
      return {
        detectedPlatform: 'reddit',
        url: parsed.toString(),
        domain: 'reddit.com',
        siteName: 'Reddit',
        subreddit: (post.subreddit_name_prefixed || 'r/reddit').slice(0, 60),
        author: `u/${(post.author || 'redditor').replace(/^u\//, '').slice(0, 50)}`,
        handle: `@${(post.author || 'redditor').slice(0, 40)}`,
        flair: (post.link_flair_text || '').slice(0, 40),
        title: (post.title || '').slice(0, 260),
        body: (post.selftext || '').slice(0, 1200),
        image: img,
        avatar: null,
        timestamp: formatRelativeTime(post.created_utc),
        metrics: {
          upvotes: formatCompactCount(post.score ?? 0),
          comments: formatCompactCount(post.num_comments ?? 0),
        },
        isDirectImage: false,
      };
    }
  }

  // 5. General OpenGraph metadata via CORS-enabled Microlink public API
  const ml = await fetchJsonSafe<{
    status?: string;
    data?: {
      title?: string;
      description?: string;
      author?: string;
      publisher?: string;
      url?: string;
      image?: { url?: string } | null;
      logo?: { url?: string } | null;
    };
  }>(`https://api.microlink.io/?url=${encodeURIComponent(parsed.toString())}`);

  if (ml?.status === 'success' && ml.data) {
    const resolvedUrl = ml.data.url || parsed.toString();
    let resolvedHost = host;
    try {
      resolvedHost = new URL(resolvedUrl).hostname.replace(/^www\./i, '').toLowerCase();
    } catch {
      // Keep original host
    }
    const detected = detectPlatform(resolvedHost);
    let author = (ml.data.author || ml.data.publisher || resolvedHost).trim().slice(0, 60);
    let title = (ml.data.title || resolvedHost).slice(0, 200);
    let body = (ml.data.description || '').slice(0, 600);
    let imageUrl = ml.data.image?.url || null;
    let metrics: FetchedUrlResponse['metrics'];

    if (detected === 'linkedin') {
      const commentMatch = body.match(/\|\s*(\d[\d,.kKmM]*\s+comments?)\s+on\s+LinkedIn$/i);
      if (commentMatch) {
        metrics = { comments: commentMatch[1] };
      }
      body = body
        .replace(/\s*\|\s*\d[\d,.kKmM]*\s+comments?\s+on\s+LinkedIn$/i, '')
        .replace(/\s+on\s+LinkedIn$/i, '')
        .trim();
      title = '';
      if (imageUrl && /static\.licdn\.com\/(aero-v1\/sc\/h\/|scds\/)/i.test(imageUrl)) {
        imageUrl = null;
      }
    }

    const handle = `@${author
      .toLowerCase()
      .replace(/[^a-z0-9_.]/g, '')
      .slice(0, 20) || 'author'}`;
    return {
      detectedPlatform: detected,
      url: resolvedUrl,
      domain: resolvedHost,
      siteName: (ml.data.publisher || resolvedHost).slice(0, 60),
      author,
      handle,
      title,
      body,
      image: imageUrl,
      avatar: ml.data.logo?.url || null,
      timestamp: 'Just now',
      ...(metrics ? { metrics } : {}),
      isDirectImage: false,
    };
  }

  throw new Error('Could not load post data from that link. Try pasting the post text directly.');
}
