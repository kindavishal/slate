import type {
  AspectRatioId,
  CanvasBackdrop,
  FontStyleId,
  PlatformId,
  PlatformMeta,
  SlateDraft,
} from '../types';

export const PLATFORMS: PlatformMeta[] = [
  { id: 'custom', label: 'Custom / Free', shortLabel: 'Custom', accentColor: '#111315' },
  { id: 'x', label: 'X / Tweet', shortLabel: 'X', accentColor: '#111315' },
  { id: 'reddit', label: 'Reddit', shortLabel: 'Reddit', accentColor: '#FF4500' },
  { id: 'instagram', label: 'Instagram', shortLabel: 'Instagram', accentColor: '#E1306C' },
  { id: 'linkedin', label: 'LinkedIn', shortLabel: 'LinkedIn', accentColor: '#0A66C2' },
  { id: 'facebook', label: 'Facebook', shortLabel: 'Facebook', accentColor: '#1877F2' },
  { id: 'threads', label: 'Threads', shortLabel: 'Threads', accentColor: '#111315' },
  { id: 'email', label: 'Email', shortLabel: 'Email', accentColor: '#1A73E8' },
  { id: 'bluesky', label: 'Bluesky', shortLabel: 'Bluesky', accentColor: '#0085FF' },
];

export const PLATFORM_META_MAP: Record<PlatformId, PlatformMeta> = PLATFORMS.reduce(
  (acc, p) => {
    acc[p.id] = p;
    return acc;
  },
  {} as Record<PlatformId, PlatformMeta>,
);

export const CANVAS_BACKDROPS: CanvasBackdrop[] = [
  // Solids
  { id: 'obsidian', label: 'Obsidian', value: '#0C0D10', isDark: true, kind: 'solid' },
  { id: 'slate', label: 'Graphite', value: '#1D2127', isDark: true, kind: 'solid' },
  { id: 'alabaster', label: 'Alabaster', value: '#F2F3F5', isDark: false, kind: 'solid' },
  { id: 'travertine', label: 'Stone', value: '#EAE6DF', isDark: false, kind: 'solid' },

  // Light & Airy Gradients
  {
    id: 'mist',
    label: 'Cool Mist',
    value: 'linear-gradient(135deg, #DFE6EE 0%, #EFF2F6 100%)',
    isDark: false,
    kind: 'gradient',
  },
  {
    id: 'apricot',
    label: 'Soft Apricot',
    value: 'linear-gradient(135deg, #FDE7D9 0%, #F8D5E0 52%, #ECE6F6 100%)',
    isDark: false,
    kind: 'gradient',
  },
  {
    id: 'sage',
    label: 'Sage Linen',
    value: 'linear-gradient(135deg, #DCE7DF 0%, #EEF2EA 55%, #E4E9E5 100%)',
    isDark: false,
    kind: 'gradient',
  },
  {
    id: 'alpine',
    label: 'Alpine Sky',
    value: 'linear-gradient(135deg, #DBEAFE 0%, #E0E7FF 52%, #F3E8FF 100%)',
    isDark: false,
    kind: 'gradient',
  },

  // Vibrant & Atmospheric Gradients
  {
    id: 'dusk',
    label: 'Warm Dusk',
    value: 'linear-gradient(135deg, #F97316 0%, #EC4899 55%, #8B5CF6 100%)',
    isDark: true,
    kind: 'gradient',
  },
  {
    id: 'cobalt',
    label: 'Cobalt',
    value: 'linear-gradient(135deg, #2563EB 0%, #1E40AF 100%)',
    isDark: true,
    kind: 'gradient',
  },
  {
    id: 'aurora',
    label: 'Aurora',
    value: 'linear-gradient(135deg, #0D9488 0%, #0284C7 52%, #4F46E5 100%)',
    isDark: true,
    kind: 'gradient',
  },
  {
    id: 'terracotta',
    label: 'Terracotta',
    value: 'linear-gradient(135deg, #EA580C 0%, #B91C1C 58%, #450A0A 100%)',
    isDark: true,
    kind: 'gradient',
  },

  // Deep Dark Studio Gradients
  {
    id: 'midnight',
    label: 'Midnight',
    value: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
    isDark: true,
    kind: 'gradient',
  },
  {
    id: 'forest',
    label: 'Deep Forest',
    value: 'linear-gradient(135deg, #064E3B 0%, #0D2818 58%, #090D0B 100%)',
    isDark: true,
    kind: 'gradient',
  },
  {
    id: 'nocturne',
    label: 'Indigo Noir',
    value: 'linear-gradient(135deg, #312E81 0%, #1E1B4B 55%, #0B0D14 100%)',
    isDark: true,
    kind: 'gradient',
  },
  {
    id: 'espresso',
    label: 'Espresso',
    value: 'linear-gradient(135deg, #3F3329 0%, #241D18 55%, #110E0C 100%)',
    isDark: true,
    kind: 'gradient',
  },
];

export const AVATAR_COLORS = [
  '#111315',
  '#1A73E8',
  '#0A66C2',
  '#FF4500',
  '#059669',
  '#7C3AED',
];

export const ASPECT_RATIOS: Array<{
  id: AspectRatioId;
  label: string;
  hint: string;
  ratioValue?: string;
}> = [
  { id: 'auto', label: 'Auto Fit', hint: 'Natural frame' },
  { id: '1-1', label: '1:1 Square', hint: '1080 × 1080', ratioValue: '1 / 1' },
  { id: '4-5', label: '4:5 Portrait', hint: '1080 × 1350', ratioValue: '4 / 5' },
  { id: '9-16', label: '9:16 Story', hint: '1080 × 1920', ratioValue: '9 / 16' },
  { id: '16-9', label: '16:9 Wide', hint: '1200 × 675', ratioValue: '16 / 9' },
];

export const FONT_STYLES: Array<{
  id: FontStyleId;
  label: string;
  family: string;
}> = [
  {
    id: 'native',
    label: 'Platform Native',
    family: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  },
  {
    id: 'grotesk',
    label: 'Modern Sans',
    family: '"Plus Jakarta Sans", -apple-system, sans-serif',
  },
  {
    id: 'editorial',
    label: 'Editorial Serif',
    family: '"Fraunces", Georgia, serif',
  },
  {
    id: 'mono',
    label: 'Monospace',
    family: '"JetBrains Mono", ui-monospace, monospace',
  },
];

export const FONT_STYLE_MAP: Record<FontStyleId, string> = FONT_STYLES.reduce(
  (acc, item) => {
    acc[item.id] = item.family;
    return acc;
  },
  {} as Record<FontStyleId, string>,
);

export function createBaseDraft(overrides: Partial<SlateDraft> = {}): SlateDraft {
  return {
    id: overrides.id || `slate-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    platform: overrides.platform || 'x',
    sourceUrl: overrides.sourceUrl || '',
    style: {
      cardTheme: 'light',
      background: '#0C0D10',
      cornerRadius: 20,
      padding: 28,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'native',
      exportScale: 3,
      ...(overrides.style || {}),
    },
    crop: {
      mode: 'smart',
      focalX: 0.5,
      focalY: 0.45,
      zoom: 1,
      ...(overrides.crop || {}),
    },
    custom: {
      eyebrow: 'Editorial Note',
      title: 'Frame your story without platform clutter',
      body: 'Use Custom mode for clean typographic quotes, photography cards, or link previews with full control over alignment, media position, and metadata.',
      mediaUrl: '',
      mediaPosition: 'top',
      mediaAspect: '16 / 10',
      align: 'left',
      showAuthor: true,
      author: 'Clara Lindqvist',
      subtitle: 'Design Notes',
      avatarColor: '#111315',
      avatarUrl: '',
      showFooter: true,
      footerLeft: 'slate.app',
      footerRight: 'Dec 2026',
      ...(overrides.custom || {}),
    },
    x: {
      name: 'Clara Lindqvist',
      handle: '@claralindqvist',
      verified: 'blue',
      avatarColor: '#111315',
      avatarUrl: '',
      body: 'Shipping a focused product people open every morning beats polishing a sprawling one nobody remembers.\n\nKeep the surface calm. #design #buildinpublic',
      mediaUrl: '',
      timestamp: '9:42 AM · Dec 4, 2026',
      showMetrics: true,
      replies: '64',
      reposts: '418',
      likes: '3.2K',
      views: '142K',
      ...(overrides.x || {}),
    },
    reddit: {
      subreddit: 'r/industrialdesign',
      author: 'u/analog_atelier',
      time: '4h ago',
      flair: 'Craft Study',
      title: 'Machined anodized aluminum field recorder we prototyped over six months',
      body: 'Swapped every capacitive touch slider back to knurled rotary encoders. Zero screen latency and you can operate the entire device without looking down.',
      mediaUrl: '',
      upvotes: '4.8k',
      comments: '312',
      ...(overrides.reddit || {}),
    },
    instagram: {
      username: 'kilnandform',
      location: 'Copenhagen, Denmark',
      verified: true,
      avatarColor: '#111315',
      avatarUrl: '',
      mediaMode: 'photo',
      mediaUrl: '',
      slideText: 'Restraint is not emptiness — it is room for one clear idea.',
      slideBg: 'linear-gradient(135deg, #171A1F 0%, #2D333B 100%)',
      likes: '2,840 likes',
      caption: 'Morning light across raw travertine and matte iron-glazed stoneware. #ceramics #minimal',
      time: '2 HOURS AGO',
      ...(overrides.instagram || {}),
    },
    linkedin: {
      name: 'Alex Rivera',
      degree: '• 1st',
      headline: 'Staff Product Designer · Systems & Typography',
      time: '3h',
      avatarColor: '#0A66C2',
      avatarUrl: '',
      body: 'Most teams don’t have a velocity problem — they have a **clarity** problem.\n\nWhen everyone can describe the release in a single sentence, review cycles shrink in half.\n\n#productdesign #leadership',
      mediaUrl: '',
      reactions: '1,640',
      comments: '112 comments',
      reposts: '84 reposts',
      ...(overrides.linkedin || {}),
    },
    facebook: {
      name: 'Arch Journal',
      verified: true,
      time: '5h',
      privacy: 'public',
      avatarColor: '#1877F2',
      avatarUrl: '',
      body: 'Inside the Kyoto Water Pavilion: cantilevered board-formed concrete balanced above a still reflecting basin so morning light doubles every structural line.',
      mediaUrl: '',
      linkDomain: 'archjournal.org',
      linkTitle: 'Quiet concrete: How light shapes the Kyoto Water Pavilion',
      reactions: '2.1K',
      comments: '184 comments',
      shares: '412 shares',
      ...(overrides.facebook || {}),
    },
    threads: {
      username: 'soren.field',
      verified: true,
      time: '2h',
      avatarColor: '#111315',
      avatarUrl: '',
      body: 'Shot at 05:14 before the Atlantic fog lifted off the Faroe basalt ridge. Five minutes later the entire coastline disappeared into silver mist.',
      mediaUrl: '',
      replies: '96 replies',
      likes: '2.4K likes',
      ...(overrides.threads || {}),
    },
    email: {
      messages: overrides.email?.messages || [
        {
          id: 'm1',
          sender: 'Ethan',
          time: '10:24 AM',
          recipient: 'to me',
          avatarColor: '#1A73E8',
          avatarUrl: '',
          body: 'Hi Mark,\n\nThanks for your interest in the **Software Engineer** position.\n\nAfter reviewing your profile, we’ve decided not to proceed with your application at this time.\n\nRegards,\nEthan',
        },
        {
          id: 'm2',
          sender: 'Mark',
          time: '1:47 PM',
          recipient: 'to Ethan',
          avatarColor: '#7C3AED',
          avatarUrl: '',
          body: 'Hi Ethan,\n\nThanks for the update. Just to clarify, I’m currently working as a **Software Engineer** with the company for the past two months.',
        },
      ],
    },
    bluesky: {
      name: 'Elena Rostova',
      handle: '@elena.monograph.press',
      avatarColor: '#0085FF',
      avatarUrl: '',
      body: 'Re-reading Josef Müller-Brockmann’s 1961 grid systems monograph this weekend. Every proportional rule still maps cleanly onto modern responsive software. #typography #design',
      mediaUrl: '',
      timestamp: '8:15 AM · Dec 4, 2026',
      showMetrics: true,
      replies: '42',
      reposts: '219',
      likes: '1.5K',
      quotes: '38',
      ...(overrides.bluesky || {}),
    },
    savedAt: overrides.savedAt || Date.now(),
  };
}

/**
 * Syncs a piece of drafted content across all 8 platform templates so switching
 * platforms in the studio seamlessly adapts the post into each native window.
 */
export function syncDraftAcrossPlatforms(
  base: SlateDraft,
  payload: {
    author?: string;
    handle?: string;
    title?: string;
    body?: string;
    imageUrl?: string;
    avatarUrl?: string;
    domain?: string;
    subreddit?: string;
    flair?: string;
    timestamp?: string;
    metrics?: {
      replies?: string;
      reposts?: string;
      likes?: string;
      views?: string;
      upvotes?: string;
      comments?: string;
      quotes?: string;
    };
  },
): SlateDraft {
  const cleanAuthor = (payload.author || 'Alex Morgan').trim();
  const rawHandle = (payload.handle || cleanAuthor.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 18) || 'creator')
    .replace(/^@/, '');
  const handle = `@${rawHandle}`;
  const title = (payload.title || '').trim();
  const body = (payload.body || '').trim();
  const combined = title && body && !body.includes(title) ? `${title}\n\n${body}` : body || title;
  const img = payload.imageUrl || '';
  const avatar = payload.avatarUrl || '';

  return {
    ...base,
    custom: {
      ...base.custom,
      eyebrow: payload.domain || base.custom.eyebrow,
      title: title || (combined.length <= 90 ? combined : ''),
      body: title ? body : combined.length > 90 ? combined : '',
      mediaUrl: img,
      author: cleanAuthor,
      subtitle: payload.timestamp || handle,
      avatarUrl: avatar || base.custom.avatarUrl,
      footerLeft: payload.domain || handle,
      footerRight: payload.timestamp || 'Just now',
    },
    x: {
      ...base.x,
      name: cleanAuthor,
      handle,
      avatarUrl: avatar || base.x.avatarUrl,
      body: combined || base.x.body,
      mediaUrl: img,
      timestamp: payload.timestamp || base.x.timestamp,
      replies: payload.metrics?.replies ?? base.x.replies,
      reposts: payload.metrics?.reposts ?? base.x.reposts,
      likes: payload.metrics?.likes ?? base.x.likes,
      views: payload.metrics?.views ?? base.x.views,
    },
    reddit: {
      ...base.reddit,
      subreddit: payload.subreddit || base.reddit.subreddit,
      author: `u/${rawHandle}`,
      flair: payload.flair ?? base.reddit.flair,
      time: payload.timestamp || base.reddit.time,
      title: title || combined.split('\n')[0].slice(0, 140) || base.reddit.title,
      body: title ? body : combined.split('\n').slice(1).join('\n').trim(),
      mediaUrl: img,
      upvotes: payload.metrics?.upvotes ?? base.reddit.upvotes,
      comments: payload.metrics?.comments ?? base.reddit.comments,
    },
    instagram: {
      ...base.instagram,
      username: rawHandle,
      avatarUrl: avatar || base.instagram.avatarUrl,
      mediaMode: img ? 'photo' : 'text',
      mediaUrl: img,
      slideText: (title || body || base.instagram.slideText).slice(0, 160),
      caption: combined || base.instagram.caption,
      likes: payload.metrics?.likes ? `${payload.metrics.likes} likes` : base.instagram.likes,
    },
    linkedin: {
      ...base.linkedin,
      name: cleanAuthor,
      avatarUrl: avatar || base.linkedin.avatarUrl,
      headline: payload.domain ? `Shared from ${payload.domain}` : base.linkedin.headline,
      body: title && body && !body.includes(title) ? `**${title}**\n\n${body}` : combined || base.linkedin.body,
      mediaUrl: img,
      reactions: payload.metrics?.likes ?? base.linkedin.reactions,
      comments: payload.metrics?.comments ?? base.linkedin.comments,
    },
    facebook: {
      ...base.facebook,
      name: cleanAuthor,
      avatarUrl: avatar || base.facebook.avatarUrl,
      body: combined || base.facebook.body,
      mediaUrl: img,
      linkDomain: payload.domain || '',
      linkTitle: title || '',
      reactions: payload.metrics?.likes ?? base.facebook.reactions,
    },
    threads: {
      ...base.threads,
      username: rawHandle,
      avatarUrl: avatar || base.threads.avatarUrl,
      body: combined || base.threads.body,
      mediaUrl: img,
      replies: payload.metrics?.replies ? `${payload.metrics.replies} replies` : base.threads.replies,
      likes: payload.metrics?.likes ? `${payload.metrics.likes} likes` : base.threads.likes,
    },
    bluesky: {
      ...base.bluesky,
      name: cleanAuthor,
      handle: rawHandle.includes('.') ? `@${rawHandle}` : `@${rawHandle}.bsky.social`,
      avatarUrl: avatar || base.bluesky.avatarUrl,
      body: combined || base.bluesky.body,
      mediaUrl: img,
      timestamp: payload.timestamp || base.bluesky.timestamp,
      replies: payload.metrics?.replies ?? base.bluesky.replies,
      reposts: payload.metrics?.reposts ?? base.bluesky.reposts,
      likes: payload.metrics?.likes ?? base.bluesky.likes,
      quotes: payload.metrics?.quotes ?? base.bluesky.quotes,
    },
  };
}

// Curated authentic platform-window cards for the Landing Cross-Carousel
// Row 1 glides left; Row 2 glides right. Clicking any card opens it live in Slate Studio!
export const SHOWCASE_ROW_ONE: SlateDraft[] = [
  createBaseDraft({
    id: 'show-x-1',
    platform: 'x',
    style: {
      cardTheme: 'light',
      background: '#0C0D10',
      cornerRadius: 20,
      padding: 20,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'native',
      exportScale: 3,
    },
    x: {
      name: 'Clara Lindqvist',
      handle: '@claralindqvist',
      verified: 'blue',
      avatarColor: '#111315',
      avatarUrl: '',
      body: 'Shipping a small tool people open every day beats polishing a massive one nobody ever sees.\n\nKeep the surface calm. #design',
      mediaUrl: '',
      timestamp: '9:42 AM · Dec 4, 2026',
      showMetrics: true,
      replies: '64',
      reposts: '418',
      likes: '3.2K',
      views: '142K',
    },
  }),
  createBaseDraft({
    id: 'show-reddit-1',
    platform: 'reddit',
    style: {
      cardTheme: 'dark',
      background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
      cornerRadius: 20,
      padding: 20,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'native',
      exportScale: 3,
    },
    reddit: {
      subreddit: 'r/industrialdesign',
      author: 'u/analog_atelier',
      time: '4h ago',
      flair: 'Hardware',
      title: 'Machined aluminum field recorder we prototyped over six months',
      body: 'Swapped touch sliders back to knurled rotary encoders. Zero latency and tactile feedback.',
      mediaUrl: '/src/assets/images/carousel_audio_hardware_1796394079141.jpg',
      upvotes: '4.8k',
      comments: '312',
    },
  }),
  createBaseDraft({
    id: 'show-email-1',
    platform: 'email',
    style: {
      cardTheme: 'light',
      background: '#0C0D10',
      cornerRadius: 20,
      padding: 20,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'native',
      exportScale: 3,
    },
  }),
  createBaseDraft({
    id: 'show-facebook-1',
    platform: 'facebook',
    style: {
      cardTheme: 'light',
      background: '#EAE6DF',
      cornerRadius: 18,
      padding: 20,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'native',
      exportScale: 3,
    },
    facebook: {
      name: 'Arch Journal',
      verified: true,
      time: '5h',
      privacy: 'public',
      avatarColor: '#1877F2',
      avatarUrl: '',
      body: 'Quiet concrete: Inside the Kyoto Water Pavilion where morning light doubles every structural line.',
      mediaUrl: '/src/assets/images/carousel_arch_pavilion_1796394075069.jpg',
      linkDomain: 'archjournal.org',
      linkTitle: 'How light shapes the Kyoto Water Pavilion',
      reactions: '2.1K',
      comments: '184 comments',
      shares: '412 shares',
    },
  }),
];

export const SHOWCASE_ROW_TWO: SlateDraft[] = [
  createBaseDraft({
    id: 'show-instagram-1',
    platform: 'instagram',
    style: {
      cardTheme: 'light',
      background: '#F2F3F5',
      cornerRadius: 20,
      padding: 20,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'native',
      exportScale: 3,
    },
    instagram: {
      username: 'kilnandform',
      location: 'Copenhagen, Denmark',
      verified: true,
      avatarColor: '#111315',
      avatarUrl: '',
      mediaMode: 'photo',
      mediaUrl: '/src/assets/images/carousel_ceramic_studio_1796394077460.jpg',
      slideText: '',
      slideBg: '#171A1F',
      likes: '2,840 likes',
      caption: 'Morning light across raw travertine and hand-thrown stoneware. #ceramics',
      time: '2 HOURS AGO',
    },
  }),
  createBaseDraft({
    id: 'show-linkedin-1',
    platform: 'linkedin',
    style: {
      cardTheme: 'light',
      background: 'linear-gradient(135deg, #DFE6EE 0%, #EFF2F6 100%)',
      cornerRadius: 18,
      padding: 20,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'native',
      exportScale: 3,
    },
    linkedin: {
      name: 'Alex Rivera',
      degree: '• 1st',
      headline: 'Staff Product Designer · Systems & Typography',
      time: '3h',
      avatarColor: '#0A66C2',
      avatarUrl: '',
      body: 'Most teams don’t have a strategy problem — they have a **clarity** problem.\n\nWhen everyone explains the goal in one sentence, execution accelerates overnight.\n\n#product #design',
      mediaUrl: '',
      reactions: '1,640',
      comments: '112 comments',
      reposts: '84 reposts',
    },
  }),
  createBaseDraft({
    id: 'show-threads-1',
    platform: 'threads',
    style: {
      cardTheme: 'dark',
      background: '#1D2127',
      cornerRadius: 20,
      padding: 20,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'native',
      exportScale: 3,
    },
    threads: {
      username: 'soren.field',
      verified: true,
      time: '2h',
      avatarColor: '#059669',
      avatarUrl: '',
      body: 'Shot at 05:14 before Atlantic fog lifted off the Faroe basalt ridge. Five minutes later the entire coastline vanished.',
      mediaUrl: '/src/assets/images/carousel_editorial_coast_1796394078876.jpg',
      replies: '96 replies',
      likes: '2.4K likes',
    },
  }),
  createBaseDraft({
    id: 'show-bluesky-1',
    platform: 'bluesky',
    style: {
      cardTheme: 'light',
      background: 'linear-gradient(135deg, #2563EB 0%, #1E40AF 100%)',
      cornerRadius: 20,
      padding: 20,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'native',
      exportScale: 3,
    },
    bluesky: {
      name: 'Elena Rostova',
      handle: '@elena.monograph.press',
      avatarColor: '#0085FF',
      avatarUrl: '',
      body: 'Re-reading the 1961 Swiss grid monograph this weekend. Every proportional rule still translates cleanly to modern software. #typography',
      mediaUrl: '/src/assets/images/carousel_typography_desk_1796394079289.jpg',
      timestamp: '8:15 AM · Dec 4, 2026',
      showMetrics: true,
      replies: '42',
      reposts: '219',
      likes: '1.5K',
      quotes: '38',
    },
  }),
];

export const SHOWCASE_MASONRY_POSTS: SlateDraft[] = [
  SHOWCASE_ROW_TWO[0], // Instagram Ceramic Photo (Tall)
  SHOWCASE_ROW_ONE[0], // X Light Post (Compact)
  SHOWCASE_ROW_ONE[1], // Reddit Dark Hardware Post (Tall)
  SHOWCASE_ROW_TWO[1], // LinkedIn Clarity Insight (Medium)
  SHOWCASE_ROW_ONE[3], // Facebook Kyoto Architecture + Link Bar (Tall)
  createBaseDraft({
    id: 'show-ig-botanical',
    platform: 'instagram',
    style: {
      cardTheme: 'dark',
      background: '#171A1F',
      cornerRadius: 20,
      padding: 18,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'editorial',
      exportScale: 3,
    },
    instagram: {
      username: 'atelier.luz',
      location: 'Lisbon, Portugal',
      verified: true,
      avatarColor: '#059669',
      avatarUrl: '',
      mediaMode: 'photo',
      mediaUrl: '/src/assets/images/carousel_botanical_glass_1796394079385.jpg',
      slideText: '',
      slideBg: '#171A1F',
      likes: '4,120 likes',
      caption: 'Afternoon olive shadows across pale lime plaster and raw travertine.',
      time: '4 HOURS AGO',
    },
  }),
  SHOWCASE_ROW_ONE[2], // Email Thread (Tall multi-message)
  SHOWCASE_ROW_TWO[2], // Threads Nordic Coast (Tall)
  createBaseDraft({
    id: 'show-x-dark',
    platform: 'x',
    style: {
      cardTheme: 'dark',
      background: '#EAE6DF',
      cornerRadius: 20,
      padding: 18,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'mono',
      exportScale: 3,
    },
    x: {
      name: 'David Park',
      handle: '@dpark_eng',
      verified: 'gold',
      avatarColor: '#1A73E8',
      avatarUrl: '',
      body: 'Speed is a design material.\n\nAnything under 100ms feels physical; anything over 300ms feels like waiting in line.',
      mediaUrl: '',
      timestamp: '11:08 PM · Dec 3, 2026',
      showMetrics: true,
      replies: '112',
      reposts: '890',
      likes: '6.4K',
      views: '310K',
    },
  }),
  SHOWCASE_ROW_TWO[3], // Bluesky Swiss Typography (Tall)
  createBaseDraft({
    id: 'show-reddit-story',
    platform: 'reddit',
    style: {
      cardTheme: 'light',
      background: '#F2F3F5',
      cornerRadius: 18,
      padding: 18,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'native',
      exportScale: 3,
    },
    reddit: {
      subreddit: 'r/programming',
      author: 'u/dev_curious',
      time: '6h ago',
      flair: 'Discussion',
      title: 'What is the funniest production bug you have ever fixed?',
      body: 'Ours was a cron job scheduled for February 30th that ran fine in staging because the test mock always returned a valid date.\n\nTook three years before anyone noticed.',
      mediaUrl: '',
      upvotes: '8.9k',
      comments: '642',
    },
  }),
  createBaseDraft({
    id: 'show-custom-1',
    platform: 'custom',
    style: {
      cardTheme: 'light',
      background: 'linear-gradient(135deg, #DFE6EE 0%, #EFF2F6 100%)',
      cornerRadius: 20,
      padding: 18,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'editorial',
      exportScale: 3,
    },
    custom: {
      eyebrow: 'Monograph · Issue 14',
      title: 'Publish fewer things, and frame each one like print.',
      body: 'Quiet typography and measured whitespace outlast every feed algorithm.',
      mediaUrl: '',
      mediaPosition: 'top',
      mediaAspect: '16 / 10',
      align: 'left',
      showAuthor: true,
      author: 'Sunday Notes',
      subtitle: 'Zurich, Switzerland',
      avatarColor: '#111315',
      avatarUrl: '',
      showFooter: true,
      footerLeft: 'sundaynotes.ch',
      footerRight: '2 min read',
    },
  }),
];

// Staggered Pinterest-style masonry columns for the gliding horizontal carousel.
// Each column pairs complementary heights (tall + compact, medium + tall, etc.)
// with subtle vertical stagger offsets so the stream feels naturally woven.
export const SHOWCASE_MASONRY_COLUMNS: Array<{
  id: string;
  offsetClass: string;
  posts: SlateDraft[];
}> = [
  {
    id: 'col-1',
    offsetClass: 'pt-0',
    posts: [SHOWCASE_MASONRY_POSTS[0], SHOWCASE_MASONRY_POSTS[1]], // IG Ceramic (tall) + X Light (compact)
  },
  {
    id: 'col-2',
    offsetClass: 'pt-7',
    posts: [SHOWCASE_MASONRY_POSTS[3], SHOWCASE_MASONRY_POSTS[2]], // LinkedIn (medium) + Reddit Hardware (tall)
  },
  {
    id: 'col-3',
    offsetClass: 'pt-2',
    posts: [SHOWCASE_MASONRY_POSTS[4], SHOWCASE_MASONRY_POSTS[8]], // Facebook Kyoto (tall) + X Dark (compact)
  },
  {
    id: 'col-4',
    offsetClass: 'pt-9',
    posts: [SHOWCASE_MASONRY_POSTS[11], SHOWCASE_MASONRY_POSTS[5]], // Custom Editorial (compact) + IG Botanical (tall)
  },
  {
    id: 'col-5',
    offsetClass: 'pt-1',
    posts: [SHOWCASE_MASONRY_POSTS[6], SHOWCASE_MASONRY_POSTS[10]], // Email Thread (tall) + Reddit Story (medium)
  },
  {
    id: 'col-6',
    offsetClass: 'pt-6',
    posts: [SHOWCASE_MASONRY_POSTS[7], SHOWCASE_MASONRY_POSTS[9]], // Threads Nordic (tall) + Bluesky Swiss (tall)
  },
];

// Curated dark-mode card & backdrop pairings for the landing carousel so every
// pin harmonizes with Slate's dark canvas and showcases matching studio gradients.
const DARK_MODE_CAROUSEL_THEMES: Record<
  string,
  { cardTheme: 'light' | 'dark'; background: string }
> = {
  'show-instagram-1': {
    cardTheme: 'dark',
    background: 'linear-gradient(135deg, #3F3329 0%, #241D18 55%, #110E0C 100%)',
  },
  'show-x-1': {
    cardTheme: 'dark',
    background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
  },
  'show-reddit-1': {
    cardTheme: 'dark',
    background: 'linear-gradient(135deg, #EA580C 0%, #B91C1C 58%, #450A0A 100%)',
  },
  'show-linkedin-1': {
    cardTheme: 'dark',
    background: 'linear-gradient(135deg, #0D9488 0%, #0284C7 52%, #4F46E5 100%)',
  },
  'show-facebook-1': {
    cardTheme: 'dark',
    background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
  },
  'show-ig-botanical': {
    cardTheme: 'dark',
    background: 'linear-gradient(135deg, #064E3B 0%, #0D2818 58%, #090D0B 100%)',
  },
  'show-email-1': {
    cardTheme: 'dark',
    background: 'linear-gradient(135deg, #312E81 0%, #1E1B4B 55%, #0B0D14 100%)',
  },
  'show-threads-1': {
    cardTheme: 'dark',
    background: 'linear-gradient(135deg, #0D9488 0%, #0284C7 52%, #4F46E5 100%)',
  },
  'show-x-dark': {
    cardTheme: 'dark',
    background: 'linear-gradient(135deg, #F97316 0%, #EC4899 55%, #8B5CF6 100%)',
  },
  'show-bluesky-1': {
    cardTheme: 'dark',
    background: 'linear-gradient(135deg, #2563EB 0%, #1E40AF 100%)',
  },
  'show-reddit-story': {
    cardTheme: 'dark',
    background: 'linear-gradient(135deg, #312E81 0%, #1E1B4B 55%, #0B0D14 100%)',
  },
  'show-custom-1': {
    cardTheme: 'dark',
    background: 'linear-gradient(135deg, #3F3329 0%, #241D18 55%, #110E0C 100%)',
  },
};

export function getThemedShowcasePost(post: SlateDraft, isDark: boolean): SlateDraft {
  if (!isDark) return post;
  const override = DARK_MODE_CAROUSEL_THEMES[post.id];
  if (!override) return post;
  return {
    ...post,
    style: {
      ...post.style,
      cardTheme: override.cardTheme,
      background: override.background,
    },
  };
}

function formatUnitMetric(val: string, unit: string): string {
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (new RegExp(unit, 'i').test(trimmed)) return trimmed;
  return `${trimmed} ${unit}`;
}

export function buildDraftFromAnalyzedImage(
  analysis: import('../types').AnalyzedImageResponse,
  assets: {
    avatarUrl: string;
    mediaUrl: string;
    crop: import('../types').ImageCropState;
  },
): SlateDraft {
  const platform = analysis.platform || 'custom';
  const isDarkCard = analysis.cardTheme === 'dark';
  const base = createBaseDraft({
    platform,
    style: {
      cardTheme: analysis.cardTheme,
      background: isDarkCard
        ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
        : 'linear-gradient(135deg, #DFE6EE 0%, #EFF2F6 100%)',
      cornerRadius: 20,
      padding: 28,
      shadow: true,
      aspectRatio: 'auto',
      fontStyle: 'native',
      exportScale: 3,
    },
    crop: assets.crop,
  });

  const author = analysis.author.trim();
  const rawHandle = analysis.handle
    .trim()
    .replace(/^@/, '')
    .replace(/^u\//i, '');
  const handleWithAt = rawHandle
    ? `@${rawHandle}`
    : author
      ? `@${author.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 20) || 'user'}`
      : '';
  const body = analysis.body.trim();
  const title = analysis.title.trim();
  const timestamp = analysis.timestamp.trim();
  const m = analysis.metrics;
  const avatarUrl = assets.avatarUrl || '';
  const mediaUrl = assets.mediaUrl || '';

  const normalizedSubreddit = analysis.subreddit.trim()
    ? /^r\//i.test(analysis.subreddit.trim())
      ? analysis.subreddit.trim()
      : `r/${analysis.subreddit.trim()}`
    : '';
  const normalizedRedditAuthor = rawHandle
    ? `u/${rawHandle}`
    : author
      ? `u/${author.replace(/^u\//i, '')}`
      : '';

  const emailMessages =
    analysis.emailMessages.length > 0
      ? analysis.emailMessages.map((item, idx) => ({
          id: `img-m-${Date.now()}-${idx}`,
          sender: item.sender || author || 'Sender',
          time: item.time || timestamp || '',
          recipient: item.recipient || 'to me',
          avatarColor: AVATAR_COLORS[idx % AVATAR_COLORS.length],
          avatarUrl: idx === 0 ? avatarUrl : '',
          body: item.body,
        }))
      : [
          {
            id: `img-m-${Date.now()}-0`,
            sender: author || rawHandle || 'Sender',
            time: timestamp || '',
            recipient: 'to me',
            avatarColor: AVATAR_COLORS[0],
            avatarUrl,
            body,
          },
        ];

  const hasXMetrics = Boolean(m.replies || m.reposts || m.likes || m.views);
  const hasBskyMetrics = Boolean(m.replies || m.reposts || m.likes || m.quotes);

  return {
    ...base,
    platform,
    sourceUrl: '',
    crop: assets.crop,
    custom: {
      ...base.custom,
      eyebrow: analysis.linkDomain || (analysis.isSocialScreenshot ? '' : ''),
      title,
      body,
      mediaUrl,
      mediaPosition: 'top',
      mediaAspect: '16 / 10',
      align: 'left',
      showAuthor: Boolean(author || rawHandle),
      author: author || rawHandle,
      subtitle: analysis.headline || handleWithAt,
      avatarUrl,
      showFooter: Boolean(analysis.linkDomain || timestamp),
      footerLeft: analysis.linkDomain || handleWithAt,
      footerRight: timestamp,
    },
    x: {
      ...base.x,
      name: author || rawHandle || 'Account',
      handle: handleWithAt || '@account',
      verified: analysis.verified,
      avatarUrl,
      body,
      mediaUrl,
      timestamp,
      showMetrics: hasXMetrics,
      replies: m.replies,
      reposts: m.reposts,
      likes: m.likes,
      views: m.views,
    },
    reddit: {
      ...base.reddit,
      subreddit: normalizedSubreddit || 'r/discussion',
      author: normalizedRedditAuthor || 'u/author',
      time: timestamp,
      flair: analysis.flair,
      title: title || body.split('\n')[0]?.slice(0, 160) || '',
      body: title ? body : body.split('\n').slice(1).join('\n').trim(),
      mediaUrl,
      upvotes: m.upvotes || m.likes,
      comments: m.comments || m.replies,
    },
    instagram: {
      ...base.instagram,
      username: rawHandle || author.toLowerCase().replace(/[^a-z0-9_.]/g, '') || 'creator',
      location: analysis.location,
      verified: analysis.verified !== 'none',
      avatarUrl,
      mediaMode: mediaUrl ? 'photo' : 'text',
      mediaUrl,
      slideText: mediaUrl ? '' : body.slice(0, 180),
      likes: formatUnitMetric(m.likes, 'likes'),
      caption: body,
      time: timestamp,
    },
    linkedin: {
      ...base.linkedin,
      name: author || rawHandle || 'Author',
      degree: analysis.degree || '',
      headline: analysis.headline,
      time: timestamp,
      avatarUrl,
      body: title && body && !body.includes(title) ? `**${title}**\n\n${body}` : body || title,
      mediaUrl,
      reactions: m.likes,
      comments: formatUnitMetric(m.comments || m.replies, 'comments'),
      reposts: formatUnitMetric(m.reposts || m.shares, 'reposts'),
    },
    facebook: {
      ...base.facebook,
      name: author || rawHandle || 'Page',
      verified: analysis.verified !== 'none',
      time: timestamp,
      avatarUrl,
      body,
      mediaUrl,
      linkDomain: analysis.linkDomain,
      linkTitle: analysis.linkTitle || title,
      reactions: m.likes,
      comments: formatUnitMetric(m.comments || m.replies, 'comments'),
      shares: formatUnitMetric(m.shares || m.reposts, 'shares'),
    },
    threads: {
      ...base.threads,
      username: rawHandle || author.toLowerCase().replace(/[^a-z0-9_.]/g, '') || 'creator',
      verified: analysis.verified !== 'none',
      time: timestamp,
      avatarUrl,
      body,
      mediaUrl,
      replies: formatUnitMetric(m.replies || m.comments, 'replies'),
      likes: formatUnitMetric(m.likes, 'likes'),
    },
    email: {
      messages: emailMessages,
    },
    bluesky: {
      ...base.bluesky,
      name: author || rawHandle || 'Account',
      handle: rawHandle
        ? rawHandle.includes('.')
          ? `@${rawHandle}`
          : `@${rawHandle}.bsky.social`
        : '@account.bsky.social',
      avatarUrl,
      body,
      mediaUrl,
      timestamp,
      showMetrics: hasBskyMetrics,
      replies: m.replies,
      reposts: m.reposts,
      likes: m.likes,
      quotes: m.quotes,
    },
  };
}




