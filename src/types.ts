export type PlatformId =
  | 'custom'
  | 'x'
  | 'reddit'
  | 'instagram'
  | 'linkedin'
  | 'facebook'
  | 'threads'
  | 'email'
  | 'bluesky';

export type CardTheme = 'light' | 'dark';

export type AspectRatioId = 'auto' | '1-1' | '4-5' | '9-16' | '16-9';

export type FontStyleId = 'native' | 'grotesk' | 'editorial' | 'mono';

export type CropMode = 'smart' | 'center' | 'top' | 'contain';

export type VerifiedBadgeType = 'none' | 'blue' | 'gold';

export interface PlatformMeta {
  id: PlatformId;
  label: string;
  shortLabel: string;
  accentColor: string;
}

export interface CanvasBackdrop {
  id: string;
  label: string;
  value: string;
  isDark: boolean;
  kind: 'solid' | 'gradient';
}

export interface XPostData {
  name: string;
  handle: string;
  verified: VerifiedBadgeType;
  avatarColor: string;
  avatarUrl: string;
  body: string;
  mediaUrl: string;
  timestamp: string;
  showMetrics: boolean;
  replies: string;
  reposts: string;
  likes: string;
  views: string;
}

export interface RedditPostData {
  subreddit: string;
  author: string;
  time: string;
  flair: string;
  title: string;
  body: string;
  mediaUrl: string;
  upvotes: string;
  comments: string;
}

export interface InstagramPostData {
  username: string;
  location: string;
  verified: boolean;
  avatarColor: string;
  avatarUrl: string;
  mediaMode: 'photo' | 'text';
  mediaUrl: string;
  slideText: string;
  slideBg: string;
  likes: string;
  caption: string;
  time: string;
}

export interface LinkedInPostData {
  name: string;
  degree: string;
  headline: string;
  time: string;
  avatarColor: string;
  avatarUrl: string;
  body: string;
  mediaUrl: string;
  reactions: string;
  comments: string;
  reposts: string;
}

export interface FacebookPostData {
  name: string;
  verified: boolean;
  time: string;
  privacy: 'public' | 'friends';
  avatarColor: string;
  avatarUrl: string;
  body: string;
  mediaUrl: string;
  linkDomain: string;
  linkTitle: string;
  reactions: string;
  comments: string;
  shares: string;
}

export interface ThreadsPostData {
  username: string;
  verified: boolean;
  time: string;
  avatarColor: string;
  avatarUrl: string;
  body: string;
  mediaUrl: string;
  replies: string;
  likes: string;
}

export interface EmailMessageItem {
  id: string;
  sender: string;
  time: string;
  recipient: string;
  avatarColor: string;
  avatarUrl: string;
  body: string;
}

export interface EmailPostData {
  messages: EmailMessageItem[];
}

export interface BlueskyPostData {
  name: string;
  handle: string;
  avatarColor: string;
  avatarUrl: string;
  body: string;
  mediaUrl: string;
  timestamp: string;
  showMetrics: boolean;
  replies: string;
  reposts: string;
  likes: string;
  quotes: string;
}

export interface CustomPostData {
  eyebrow: string;
  title: string;
  body: string;
  mediaUrl: string;
  mediaPosition: 'top' | 'bottom';
  mediaAspect: '16 / 10' | '4 / 3' | '1 / 1' | '4 / 5';
  align: 'left' | 'center';
  showAuthor: boolean;
  author: string;
  subtitle: string;
  avatarColor: string;
  avatarUrl: string;
  showFooter: boolean;
  footerLeft: string;
  footerRight: string;
}

export interface CanvasStyleState {
  cardTheme: CardTheme;
  background: string;
  cornerRadius: number;
  padding: number;
  shadow: boolean;
  aspectRatio: AspectRatioId;
  fontStyle: FontStyleId;
  exportScale: 2 | 3;
}

export interface ImageCropState {
  mode: CropMode;
  focalX: number;
  focalY: number;
  zoom: number;
}

export interface SlateDraft {
  id: string;
  platform: PlatformId;
  sourceUrl: string;
  style: CanvasStyleState;
  crop: ImageCropState;
  custom: CustomPostData;
  x: XPostData;
  reddit: RedditPostData;
  instagram: InstagramPostData;
  linkedin: LinkedInPostData;
  facebook: FacebookPostData;
  threads: ThreadsPostData;
  email: EmailPostData;
  bluesky: BlueskyPostData;
  savedAt: number;
}

export interface FetchedUrlResponse {
  detectedPlatform: PlatformId;
  url: string;
  domain: string;
  siteName: string;
  author: string;
  handle: string;
  subreddit?: string;
  flair?: string;
  title: string;
  body: string;
  image: string | null;
  avatar: string | null;
  timestamp: string;
  metrics?: {
    replies?: string;
    reposts?: string;
    likes?: string;
    views?: string;
    upvotes?: string;
    comments?: string;
    quotes?: string;
  };
  isDirectImage?: boolean;
  error?: string;
}

export type NormalizedBox = [number, number, number, number];

export interface AnalyzedEmailMessage {
  sender: string;
  recipient: string;
  time: string;
  body: string;
}

export interface AnalyzedImageResponse {
  isSocialScreenshot: boolean;
  platform: PlatformId;
  cardTheme: CardTheme;
  author: string;
  handle: string;
  verified: VerifiedBadgeType;
  headline: string;
  degree: string;
  location: string;
  subreddit: string;
  flair: string;
  title: string;
  body: string;
  timestamp: string;
  linkDomain: string;
  linkTitle: string;
  metrics: {
    replies: string;
    reposts: string;
    likes: string;
    views: string;
    upvotes: string;
    comments: string;
    shares: string;
    quotes: string;
  };
  emailMessages: AnalyzedEmailMessage[];
  avatarBox: NormalizedBox | null;
  hasEmbeddedMedia: boolean;
  embeddedMediaBox: NormalizedBox | null;
  error?: string;
}

