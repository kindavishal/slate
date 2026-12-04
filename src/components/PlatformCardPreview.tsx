import React, { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { ASPECT_RATIOS, FONT_STYLE_MAP } from '../data/presets';
import type { ImageCropState, SlateDraft, VerifiedBadgeType } from '../types';

interface PlatformCardPreviewProps {
  draft: SlateDraft;
  exportRef?: React.Ref<HTMLDivElement>;
  interactiveCrop?: boolean;
  onFocalChange?: (focalX: number, focalY: number) => void;
  compact?: boolean;
}

function getInitial(name: string): string {
  const clean = (name || '?').replace(/^[@ru/]+/i, '').trim();
  return clean ? clean[0].toUpperCase() : '?';
}

function renderFormattedText(
  text: string,
  mode: 'plain' | 'social' | 'linkedin' | 'bluesky',
  isDark: boolean,
): React.ReactNode {
  if (!text) return null;
  const tagColor =
    mode === 'linkedin'
      ? isDark
        ? '#70B5F9'
        : '#0A66C2'
      : mode === 'bluesky'
        ? '#0085FF'
        : '#1D9BF0';

  // Split by **bold** first
  const boldParts = text.split(/(\*\*[^*]+\*\*)/g);
  return boldParts.map((segment, segIdx) => {
    if (segment.startsWith('**') && segment.endsWith('**') && segment.length > 4) {
      return (
        <strong key={`b-${segIdx}`} className="font-bold">
          {segment.slice(2, -2)}
        </strong>
      );
    }

    if (mode === 'plain') {
      return <React.Fragment key={`t-${segIdx}`}>{segment}</React.Fragment>;
    }

    const tokenRegex = mode === 'linkedin' ? /(#[a-zA-Z0-9_]+)/g : /([#@][a-zA-Z0-9_.]+)/g;
    const subParts = segment.split(tokenRegex);
    return (
      <React.Fragment key={`s-${segIdx}`}>
        {subParts.map((part, pIdx) => {
          if (
            (mode === 'linkedin' && part.startsWith('#')) ||
            (mode !== 'linkedin' && (part.startsWith('#') || part.startsWith('@')))
          ) {
            return (
              <span
                key={`m-${segIdx}-${pIdx}`}
                style={{ color: tagColor, fontWeight: mode === 'linkedin' ? 600 : 400 }}
              >
                {part}
              </span>
            );
          }
          return <React.Fragment key={`p-${segIdx}-${pIdx}`}>{part}</React.Fragment>;
        })}
      </React.Fragment>
    );
  });
}

const VerifiedBadge: React.FC<{ type: VerifiedBadgeType; color?: string }> = ({
  type,
  color,
}) => {
  if (type === 'none') return null;
  const fill = color || (type === 'gold' ? '#E2B719' : '#1D9BF0');
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill={fill}
      className="shrink-0"
      aria-hidden="true"
    >
      <path d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.71-3.998-3.818-3.998-.47 0-.92.084-1.336.25C14.818 2.415 13.51 1.5 12 1.5s-2.816.917-3.437 2.25c-.415-.165-.866-.25-1.336-.25-2.11 0-3.818 1.79-3.818 4 0 .494.083.964.237 1.4-1.272.65-2.147 2.018-2.147 3.6 0 1.495.782 2.798 1.942 3.486-.02.17-.032.34-.032.514 0 2.21 1.708 4 3.818 4 .47 0 .92-.086 1.335-.25.62 1.334 1.926 2.25 3.437 2.25 1.512 0 2.818-.916 3.437-2.25.415.163.865.248 1.336.248 2.11 0 3.818-1.79 3.818-4 0-.174-.012-.344-.033-.513 1.158-.687 1.943-1.99 1.943-3.484zm-6.616-3.334l-4.334 6.5c-.145.217-.382.334-.625.334-.143 0-.288-.04-.416-.126l-.115-.094-2.415-2.415c-.293-.293-.293-.768 0-1.06s.768-.294 1.06 0l1.77 1.767 3.825-5.74c.23-.345.696-.436 1.04-.207.346.23.44.696.21 1.04z" />
    </svg>
  );
};

const Avatar: React.FC<{
  name: string;
  color: string;
  url: string;
  size?: number;
  shape?: 'circle' | 'square';
}> = ({ name, color, url, size = 40, shape = 'circle' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden font-bold text-white ${
        shape === 'square' ? 'rounded-lg' : 'rounded-full'
      }`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundColor: color,
        fontSize: `${Math.round(size * 0.42)}px`,
      }}
    >
      {url && !failed ? (
        <img
          src={url}
          alt={name}
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{getInitial(name)}</span>
      )}
    </div>
  );
};

const SmartCroppedMedia: React.FC<{
  src: string;
  alt: string;
  crop: ImageCropState;
  aspectRatio?: string;
  className?: string;
  isDark: boolean;
  interactive?: boolean;
  onFocalChange?: (fx: number, fy: number) => void;
}> = ({
  src,
  alt,
  crop,
  aspectRatio = '16 / 10',
  className = '',
  isDark,
  interactive = false,
  onFocalChange,
}) => {
  const [failed, setFailed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{
    clientX: number;
    clientY: number;
    fx: number;
    fy: number;
    w: number;
    h: number;
  } | null>(null);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const effectiveX = crop.mode === 'center' ? 0.5 : crop.mode === 'top' ? 0.5 : crop.focalX;
  const effectiveY = crop.mode === 'center' ? 0.5 : crop.mode === 'top' ? 0.22 : crop.focalY;
  const canDrag = interactive && !failed && crop.mode !== 'contain' && Boolean(onFocalChange);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canDrag) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    setDragging(true);
    dragRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      fx: effectiveX,
      fy: effectiveY,
      w: Math.max(1, rect.width),
      h: Math.max(1, rect.height),
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragRef.current || !onFocalChange) return;
    const { clientX, clientY, fx, fy, w, h } = dragRef.current;
    const dx = (e.clientX - clientX) / w;
    const dy = (e.clientY - clientY) / h;
    const nextX = Math.max(0.05, Math.min(0.95, Math.round((fx - dx * 0.85) * 100) / 100));
    const nextY = Math.max(0.05, Math.min(0.95, Math.round((fy - dy * 0.85) * 100) / 100));
    onFocalChange(nextX, nextY);
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragRef.current = null;
  };

  const isContain = crop.mode === 'contain';

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`group/media relative w-full overflow-hidden select-none ${
        canDrag ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : ''
      } ${className}`}
      style={{
        aspectRatio: isContain ? undefined : aspectRatio,
        backgroundColor: isDark ? '#202327' : '#EFF1F4',
      }}
      title={canDrag ? 'Drag image to pan crop focal point' : undefined}
    >
      {failed ? (
        <div
          className="flex w-full flex-col items-center justify-center gap-1.5 text-xs opacity-60"
          style={{ aspectRatio }}
        >
          <ImageOff className="h-5 w-5" aria-hidden="true" />
          <span>Media preview</span>
        </div>
      ) : isContain ? (
        <img
          src={src}
          alt={alt}
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setFailed(true)}
          className="block max-h-[520px] w-full object-contain"
        />
      ) : (
        <>
          <img
            src={src}
            alt={alt}
            crossOrigin="anonymous"
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setFailed(true)}
            className="h-full w-full"
            style={{
              objectFit: 'cover',
              objectPosition: `${effectiveX * 100}% ${effectiveY * 100}%`,
              transform: `scale(${crop.zoom})`,
              transformOrigin: `${effectiveX * 100}% ${effectiveY * 100}%`,
            }}
          />
          {canDrag && (
            <div
              className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#111315]/60 opacity-0 transition-opacity group-hover/media:opacity-100"
              style={{
                left: `${effectiveX * 100}%`,
                top: `${effectiveY * 100}%`,
              }}
            />
          )}
        </>
      )}
    </div>
  );
};

export const PlatformCardPreview: React.FC<PlatformCardPreviewProps> = ({
  draft,
  exportRef,
  interactiveCrop = false,
  onFocalChange,
  compact = false,
}) => {
  const { style, crop, platform } = draft;
  const isDark = style.cardTheme === 'dark';
  const ratioMeta = ASPECT_RATIOS.find((r) => r.id === style.aspectRatio);
  const fontFamily = FONT_STYLE_MAP[style.fontStyle];

  const cardBg = isDark ? '#16181C' : '#FFFFFF';
  const cardText = isDark ? '#F3F4F6' : '#0F1419';
  const mutedText = isDark ? '#8B949E' : '#536471';
  const dividerColor = isDark ? '#2A2E35' : '#EFF3F4';
  const mediaBorder = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,20,25,0.1)';

  const renderPlatformBody = () => {
    switch (platform) {
      case 'custom': {
        const c = draft.custom;
        const isCenter = c.align === 'center';
        const hasTextContent = Boolean(c.eyebrow || c.title || c.body || c.showAuthor || c.showFooter);
        const mediaBlock = c.mediaUrl ? (
          <div className="w-full overflow-hidden">
            <SmartCroppedMedia
              src={c.mediaUrl}
              alt={c.title || c.author || 'Framed media'}
              crop={crop}
              aspectRatio={c.mediaAspect}
              isDark={isDark}
              interactive={interactiveCrop}
              onFocalChange={onFocalChange}
            />
          </div>
        ) : null;

        return (
          <div>
            {c.mediaPosition === 'top' && mediaBlock}

            {hasTextContent && (
              <div
                style={{
                  paddingTop: '22px',
                  paddingBottom: '22px',
                  paddingLeft: '22px',
                  paddingRight: '22px',
                  textAlign: isCenter ? 'center' : 'left',
                }}
              >
                {c.eyebrow && (
                  <div
                    className="mb-2 text-[11.5px] font-semibold tracking-wide"
                    style={{ color: mutedText }}
                  >
                    {c.eyebrow}
                  </div>
                )}

                {c.title && (
                  <div
                    className="break-words text-[20px] font-bold leading-[1.24] tracking-tight"
                    style={{ textWrap: 'balance' }}
                  >
                    {c.title}
                  </div>
                )}

                {c.body && (
                  <div
                    className="whitespace-pre-wrap break-words text-[14.5px] leading-[1.56]"
                    style={{
                      marginTop: c.title ? '10px' : '0px',
                      opacity: 0.9,
                    }}
                  >
                    {renderFormattedText(c.body, 'plain', isDark)}
                  </div>
                )}

                {c.showAuthor && (
                  <div
                    className={`flex items-center gap-3 ${isCenter ? 'justify-center' : 'justify-start'}`}
                    style={{
                      marginTop: c.title || c.body || c.eyebrow ? '18px' : '0px',
                    }}
                  >
                    <Avatar name={c.author} color={c.avatarColor} url={c.avatarUrl} size={36} />
                    <div className={`min-w-0 leading-tight ${isCenter ? 'text-left' : ''}`}>
                      <div className="truncate text-[13.5px] font-bold">{c.author}</div>
                      {c.subtitle && (
                        <div className="mt-0.5 truncate text-[12px]" style={{ color: mutedText }}>
                          {c.subtitle}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {c.showFooter && (c.footerLeft || c.footerRight) && (
                  <div
                    className={`mt-4 flex items-center gap-3 pt-3 text-[11.5px] ${
                      isCenter ? 'justify-center' : 'justify-between'
                    }`}
                    style={{
                      borderTop: `1px solid ${dividerColor}`,
                      color: mutedText,
                    }}
                  >
                    {c.footerLeft && <span className="truncate">{c.footerLeft}</span>}
                    {isCenter && c.footerLeft && c.footerRight && <span aria-hidden="true">·</span>}
                    {c.footerRight && <span className="shrink-0 tabular-nums">{c.footerRight}</span>}
                  </div>
                )}
              </div>
            )}

            {c.mediaPosition === 'bottom' && mediaBlock}
          </div>
        );
      }

      case 'x': {
        const t = draft.x;
        return (
          <div style={{ padding: '20px' }}>
            <div className="mb-3.5 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar
                  name={t.name}
                  color={t.avatarColor}
                  url={t.avatarUrl}
                  size={40}
                  shape={t.verified === 'gold' ? 'square' : 'circle'}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-[15px] font-bold leading-tight">
                    <span className="truncate">{t.name}</span>
                    <VerifiedBadge type={t.verified} />
                  </div>
                  <div className="truncate text-[13.5px]" style={{ color: mutedText }}>
                    {t.handle}
                  </div>
                </div>
              </div>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="shrink-0 opacity-90"
                aria-hidden="true"
              >
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </div>

            <div className="whitespace-pre-wrap break-words text-[15.5px] leading-[1.46]">
              {renderFormattedText(t.body, 'social', isDark)}
            </div>

            {t.mediaUrl && (
              <div
                className="mt-3 overflow-hidden rounded-2xl"
                style={{ border: `1px solid ${mediaBorder}` }}
              >
                <SmartCroppedMedia
                  src={t.mediaUrl}
                  alt={t.name}
                  crop={crop}
                  aspectRatio="16 / 10"
                  isDark={isDark}
                  interactive={interactiveCrop}
                  onFocalChange={onFocalChange}
                />
              </div>
            )}

            {t.timestamp && (
              <div className="mt-3 text-[13px]" style={{ color: mutedText }}>
                {t.timestamp}
              </div>
            )}

            {t.showMetrics && (t.replies || t.reposts || t.likes || t.views) && (
              <div
                className="mt-3 flex flex-wrap gap-x-4 gap-y-1 pt-3 text-[13px]"
                style={{ borderTop: `1px solid ${dividerColor}` }}
              >
                {t.replies && (
                  <span>
                    <strong className="font-bold tabular-nums">{t.replies}</strong>{' '}
                    <span style={{ color: mutedText }}>Replies</span>
                  </span>
                )}
                {t.reposts && (
                  <span>
                    <strong className="font-bold tabular-nums">{t.reposts}</strong>{' '}
                    <span style={{ color: mutedText }}>Reposts</span>
                  </span>
                )}
                {t.likes && (
                  <span>
                    <strong className="font-bold tabular-nums">{t.likes}</strong>{' '}
                    <span style={{ color: mutedText }}>Likes</span>
                  </span>
                )}
                {t.views && (
                  <span>
                    <strong className="font-bold tabular-nums">{t.views}</strong>{' '}
                    <span style={{ color: mutedText }}>Views</span>
                  </span>
                )}
              </div>
            )}
          </div>
        );
      }

      case 'reddit': {
        const rd = draft.reddit;
        return (
          <div style={{ padding: '18px' }}>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FF4500] text-[12px] font-extrabold text-white">
                  r/
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="flex items-center gap-1 text-[12.5px]">
                    <span className="truncate font-bold">{rd.subreddit}</span>
                    <span style={{ color: mutedText }}>· {rd.time}</span>
                  </div>
                  <div className="truncate text-[11.5px]" style={{ color: mutedText }}>
                    {rd.author}
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-[#0045AC] px-3 py-1 text-[11.5px] font-bold text-white">
                Join
              </span>
            </div>

            {rd.flair && (
              <div className="mb-2 inline-block rounded-full bg-[#FF4500]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FF4500]">
                {rd.flair}
              </div>
            )}

            <div className="mb-2 break-words text-[16.5px] font-bold leading-[1.32]">
              {rd.title}
            </div>

            {rd.body && (
              <div
                className="whitespace-pre-wrap break-words text-[13.5px] leading-[1.48]"
                style={{ opacity: 0.9 }}
              >
                {renderFormattedText(rd.body, 'plain', isDark)}
              </div>
            )}

            {rd.mediaUrl && (
              <div
                className="mt-3 overflow-hidden rounded-xl"
                style={{ border: `1px solid ${mediaBorder}` }}
              >
                <SmartCroppedMedia
                  src={rd.mediaUrl}
                  alt={rd.title}
                  crop={crop}
                  aspectRatio="16 / 10"
                  isDark={isDark}
                  interactive={interactiveCrop}
                  onFocalChange={onFocalChange}
                />
              </div>
            )}

            <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[12px] font-bold">
              <div
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5"
                style={{ backgroundColor: isDark ? '#272729' : '#F2F4F5' }}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  aria-hidden="true"
                >
                  <path d="M12 19V5M5 12l7-7 7 7" />
                </svg>
                <span className="tabular-nums">{rd.upvotes}</span>
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  aria-hidden="true"
                >
                  <path d="M12 5v14M19 12l-7 7-7-7" />
                </svg>
              </div>
              <div
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5"
                style={{ backgroundColor: isDark ? '#272729' : '#F2F4F5' }}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
                <span className="tabular-nums">{rd.comments}</span>
              </div>
              <div
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5"
                style={{ backgroundColor: isDark ? '#272729' : '#F2F4F5' }}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  aria-hidden="true"
                >
                  <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                  <polyline points="16 6 12 2 8 6" />
                  <line x1="12" y1="2" x2="12" y2="15" />
                </svg>
                <span>Share</span>
              </div>
            </div>
          </div>
        );
      }

      case 'instagram': {
        const ig = draft.instagram;
        return (
          <div>
            <div className="flex items-center justify-between px-3.5 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar name={ig.username} color={ig.avatarColor} url={ig.avatarUrl} size={34} />
                <div className="min-w-0 leading-tight">
                  <div className="flex items-center gap-1 text-[13.5px] font-bold">
                    <span className="truncate">{ig.username}</span>
                    {ig.verified && <VerifiedBadge type="blue" />}
                  </div>
                  {ig.location && (
                    <div className="truncate text-[11px]" style={{ color: mutedText }}>
                      {ig.location}
                    </div>
                  )}
                </div>
              </div>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="5" cy="12" r="1.8" />
                <circle cx="12" cy="12" r="1.8" />
                <circle cx="19" cy="12" r="1.8" />
              </svg>
            </div>

            <div className="w-full overflow-hidden">
              {ig.mediaMode === 'photo' && ig.mediaUrl ? (
                <SmartCroppedMedia
                  src={ig.mediaUrl}
                  alt={ig.username}
                  crop={crop}
                  aspectRatio="4 / 3"
                  isDark={isDark}
                  interactive={interactiveCrop}
                  onFocalChange={onFocalChange}
                />
              ) : (
                <div
                  className="flex aspect-[4/3] w-full items-center justify-center px-7 text-center text-[19px] font-bold leading-[1.35] text-white"
                  style={{ background: ig.slideBg }}
                >
                  <div className="whitespace-pre-wrap break-words">
                    {renderFormattedText(ig.slideText, 'plain', true)}
                  </div>
                </div>
              )}
            </div>

            <div className="px-3.5 pt-3 pb-4">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-3.5">
                  <svg
                    width="21"
                    height="21"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                  <svg
                    width="21"
                    height="21"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  </svg>
                  <svg
                    width="21"
                    height="21"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <line x1="22" y1="2" x2="11" y2="13" />
                    <polygon points="22 2 15 22 11 13 2 9 22 2" />
                  </svg>
                </div>
                <svg
                  width="21"
                  height="21"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              {ig.likes && <div className="mb-1 text-[13px] font-bold">{ig.likes}</div>}
              {ig.caption && (
                <div className="whitespace-pre-wrap break-words text-[13px] leading-[1.4]">
                  {ig.username && <strong className="font-bold">{ig.username} </strong>}
                  {renderFormattedText(ig.caption, 'social', isDark)}
                </div>
              )}
              {ig.time && (
                <div
                  className="mt-1.5 text-[10px] tracking-wide uppercase"
                  style={{ color: mutedText }}
                >
                  {ig.time}
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'linkedin': {
        const li = draft.linkedin;
        const liAccent = isDark ? '#70B5F9' : '#0A66C2';
        return (
          <div style={{ paddingTop: '18px', paddingLeft: '18px', paddingRight: '18px', paddingBottom: '12px' }}>
            <div className="mb-3 flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-start gap-2.5">
                <Avatar name={li.name} color={li.avatarColor} url={li.avatarUrl} size={44} />
                <div className="min-w-0 leading-snug">
                  <div className="text-[14.5px] font-bold leading-tight">
                    {li.name}{' '}
                    <span className="text-[12.5px] font-normal" style={{ color: mutedText }}>
                      {li.degree}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[12px]" style={{ color: mutedText }}>
                    {li.headline}
                  </div>
                  <div
                    className="mt-0.5 flex items-center gap-1 text-[11.5px]"
                    style={{ color: mutedText }}
                  >
                    <span>{li.time} ·</span>
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="2" y1="12" x2="22" y2="12" />
                      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                    </svg>
                  </div>
                </div>
              </div>
              <span
                className="shrink-0 pt-0.5 text-[13px] font-bold whitespace-nowrap"
                style={{ color: liAccent }}
              >
                + Follow
              </span>
            </div>

            <div className="whitespace-pre-wrap break-words text-[14px] leading-[1.48]">
              {renderFormattedText(li.body, 'linkedin', isDark)}
            </div>

            {li.mediaUrl && (
              <div
                className="mt-3 overflow-hidden rounded-xl"
                style={{ border: `1px solid ${mediaBorder}` }}
              >
                <SmartCroppedMedia
                  src={li.mediaUrl}
                  alt={li.name}
                  crop={crop}
                  aspectRatio="16 / 10"
                  isDark={isDark}
                  interactive={interactiveCrop}
                  onFocalChange={onFocalChange}
                />
              </div>
            )}

            <div
              className="mt-3.5 flex items-center justify-between pb-2.5 text-[12px]"
              style={{ borderBottom: `1px solid ${dividerColor}`, color: mutedText }}
            >
              <div className="flex items-center gap-1.5">
                <div className="flex items-center">
                  <span
                    className="flex h-4 w-4 items-center justify-center rounded-full bg-[#378FE9] text-[8px] font-bold text-white"
                    style={{ border: `1.5px solid ${cardBg}` }}
                  >
                    +
                  </span>
                  <span
                    className="-ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#DF704D] text-[8px] font-bold text-white"
                    style={{ border: `1.5px solid ${cardBg}` }}
                  >
                    ♥
                  </span>
                  <span
                    className="-ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#6DAE4F] text-[8px] font-bold text-white"
                    style={{ border: `1.5px solid ${cardBg}` }}
                  >
                    ★
                  </span>
                </div>
                <span className="tabular-nums">{li.reactions}</span>
              </div>
              <div className="truncate">
                {li.comments} · {li.reposts}
              </div>
            </div>

            <div
              className="grid grid-cols-4 gap-1 pt-2 text-center text-[11.5px] font-semibold"
              style={{ color: mutedText }}
            >
              <span className="py-1">Like</span>
              <span className="py-1">Comment</span>
              <span className="py-1">Repost</span>
              <span className="py-1">Send</span>
            </div>
          </div>
        );
      }

      case 'facebook': {
        const fb = draft.facebook;
        return (
          <div>
            <div style={{ paddingTop: '16px', paddingLeft: '16px', paddingRight: '16px', paddingBottom: '12px' }}>
              <div className="mb-3 flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={fb.name} color={fb.avatarColor} url={fb.avatarUrl} size={40} />
                  <div className="min-w-0 leading-tight">
                    <div className="flex items-center gap-1 text-[14.5px] font-bold">
                      <span className="truncate">{fb.name}</span>
                      {fb.verified && <VerifiedBadge type="blue" color="#1877F2" />}
                    </div>
                    <div
                      className="mt-0.5 flex items-center gap-1 text-[12px]"
                      style={{ color: mutedText }}
                    >
                      <span>{fb.time} ·</span>
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <line x1="2" y1="12" x2="22" y2="12" />
                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                      </svg>
                    </div>
                  </div>
                </div>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  style={{ color: mutedText }}
                  aria-hidden="true"
                >
                  <circle cx="5" cy="12" r="1.8" />
                  <circle cx="12" cy="12" r="1.8" />
                  <circle cx="19" cy="12" r="1.8" />
                </svg>
              </div>

              <div className="whitespace-pre-wrap break-words text-[14.5px] leading-[1.45]">
                {renderFormattedText(fb.body, 'social', isDark)}
              </div>
            </div>

            {fb.mediaUrl && (
              <div
                style={{
                  borderTop: `1px solid ${dividerColor}`,
                  borderBottom: `1px solid ${dividerColor}`,
                }}
              >
                <SmartCroppedMedia
                  src={fb.mediaUrl}
                  alt={fb.linkTitle || fb.name}
                  crop={crop}
                  aspectRatio="16 / 10"
                  isDark={isDark}
                  interactive={interactiveCrop}
                  onFocalChange={onFocalChange}
                />
                {(fb.linkDomain || fb.linkTitle) && (
                  <div
                    className="px-4 py-2.5"
                    style={{ backgroundColor: isDark ? '#242526' : '#F0F2F5' }}
                  >
                    {fb.linkDomain && (
                      <div className="text-[11px] uppercase tracking-wide" style={{ color: mutedText }}>
                        {fb.linkDomain}
                      </div>
                    )}
                    {fb.linkTitle && (
                      <div className="mt-0.5 text-[14px] font-bold leading-snug">{fb.linkTitle}</div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="px-4 pt-2.5 pb-2">
              <div
                className="flex items-center justify-between pb-2.5 text-[12.5px]"
                style={{ borderBottom: `1px solid ${dividerColor}`, color: mutedText }}
              >
                <div className="flex items-center gap-1.5">
                  <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#1877F2] text-[9px] font-bold text-white">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
                    </svg>
                  </span>
                  <span className="tabular-nums">{fb.reactions}</span>
                </div>
                <div className="truncate">
                  {fb.comments} · {fb.shares}
                </div>
              </div>

              <div
                className="grid grid-cols-3 gap-1 pt-1.5 text-center text-[12.5px] font-semibold"
                style={{ color: mutedText }}
              >
                <span className="py-1">Like</span>
                <span className="py-1">Comment</span>
                <span className="py-1">Share</span>
              </div>
            </div>
          </div>
        );
      }

      case 'threads': {
        const th = draft.threads;
        return (
          <div style={{ padding: '18px' }}>
            <div className="grid grid-cols-[38px_1fr] gap-3">
              <div className="flex flex-col items-center">
                <Avatar name={th.username} color={th.avatarColor} url={th.avatarUrl} size={38} />
                <div
                  className="mt-2 min-h-[24px] w-0.5 flex-1 rounded-full"
                  style={{ backgroundColor: dividerColor }}
                />
              </div>

              <div className="min-w-0">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1 text-[14.5px] font-bold">
                    <span className="truncate">{th.username}</span>
                    {th.verified && <VerifiedBadge type="blue" />}
                  </div>
                  <div
                    className="flex shrink-0 items-center gap-2 text-[12.5px]"
                    style={{ color: mutedText }}
                  >
                    <span>{th.time}</span>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <circle cx="5" cy="12" r="1.8" />
                      <circle cx="12" cy="12" r="1.8" />
                      <circle cx="19" cy="12" r="1.8" />
                    </svg>
                  </div>
                </div>

                <div className="whitespace-pre-wrap break-words text-[14.5px] leading-[1.46]">
                  {renderFormattedText(th.body, 'social', isDark)}
                </div>

                {th.mediaUrl && (
                  <div
                    className="mt-3 overflow-hidden rounded-xl"
                    style={{ border: `1px solid ${mediaBorder}` }}
                  >
                    <SmartCroppedMedia
                      src={th.mediaUrl}
                      alt={th.username}
                      crop={crop}
                      aspectRatio="4 / 3"
                      isDark={isDark}
                      interactive={interactiveCrop}
                      onFocalChange={onFocalChange}
                    />
                  </div>
                )}

                <div className="mt-3 flex items-center gap-4">
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  </svg>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <polyline points="17 1 21 5 17 9" />
                    <path d="M3 11V9a4 4 0 0 1 4-4h14" />
                    <polyline points="7 23 3 19 7 15" />
                    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
                  </svg>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <line x1="22" y1="2" x2="11" y2="13" />
                    <polygon points="22 2 15 22 11 13 2 9 22 2" />
                  </svg>
                </div>

                <div className="mt-2.5 text-[12.5px]" style={{ color: mutedText }}>
                  {th.replies} · {th.likes}
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'email': {
        return (
          <div style={{ paddingTop: '22px', paddingBottom: '22px', paddingLeft: '20px', paddingRight: '20px' }}>
            {draft.email.messages.map((m, idx) => (
              <div
                key={m.id}
                style={{
                  marginTop: idx > 0 ? '20px' : 0,
                  paddingTop: idx > 0 ? '20px' : 0,
                  borderTop: idx > 0 ? `1px solid ${dividerColor}` : 'none',
                }}
              >
                <div className="mb-3.5 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={m.sender} color={m.avatarColor} url={m.avatarUrl} size={38} />
                    <div className="min-w-0 leading-tight">
                      <div className="flex flex-wrap items-baseline gap-1.5 text-[14.5px]">
                        <span className="font-bold">{m.sender}</span>
                        <span className="text-[12.5px]" style={{ color: mutedText }}>
                          · {m.time}
                        </span>
                      </div>
                      <div
                        className="mt-0.5 flex items-center gap-0.5 text-[12.5px]"
                        style={{ color: mutedText }}
                      >
                        <span>{m.recipient}</span>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5 opacity-80">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
                      <polyline points="9 14 4 9 9 4" />
                      <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
                    </svg>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <circle cx="12" cy="5" r="2" />
                      <circle cx="12" cy="12" r="2" />
                      <circle cx="12" cy="19" r="2" />
                    </svg>
                  </div>
                </div>
                <div className="whitespace-pre-wrap break-words text-[14.5px] leading-[1.5]">
                  {renderFormattedText(m.body, 'plain', isDark)}
                </div>
              </div>
            ))}
          </div>
        );
      }

      case 'bluesky': {
        const bs = draft.bluesky;
        return (
          <div style={{ padding: '20px' }}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={bs.name} color={bs.avatarColor} url={bs.avatarUrl} size={40} />
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-[15px] font-bold">{bs.name}</div>
                  <div className="truncate text-[13px]" style={{ color: mutedText }}>
                    {bs.handle}
                  </div>
                </div>
              </div>
              {/* Bluesky butterfly mark */}
              <svg width="20" height="20" viewBox="0 0 600 530" fill="#0085FF" className="shrink-0" aria-hidden="true">
                <path d="m135.72 44.03c66.496 49.921 138.02 151.14 164.28 205.46 26.262-54.316 97.782-155.54 164.28-205.46 47.98-36.021 125.72-63.892 125.72 24.795 0 17.712-10.155 148.79-16.111 170.07-20.703 73.984-96.144 92.854-163.25 81.433 117.3 19.964 147.14 86.092 82.697 152.22-122.39 125.59-175.91-31.511-189.63-71.766-2.514-7.3797-3.6904-10.832-3.7077-7.8964-0.0174-2.9357-1.1937 0.51669-3.7077 7.8964-13.714 40.255-67.233 197.36-189.63 71.766-64.444-66.128-34.605-132.26 82.697-152.22-67.108 11.421-142.55-7.4491-163.25-81.433-5.9562-21.282-16.111-152.36-16.111-170.07 0-88.687 77.742-60.816 125.72-24.795z" />
              </svg>
            </div>

            <div className="whitespace-pre-wrap break-words text-[15px] leading-[1.46]">
              {renderFormattedText(bs.body, 'bluesky', isDark)}
            </div>

            {bs.mediaUrl && (
              <div
                className="mt-3 overflow-hidden rounded-xl"
                style={{ border: `1px solid ${mediaBorder}` }}
              >
                <SmartCroppedMedia
                  src={bs.mediaUrl}
                  alt={bs.name}
                  crop={crop}
                  aspectRatio="16 / 10"
                  isDark={isDark}
                  interactive={interactiveCrop}
                  onFocalChange={onFocalChange}
                />
              </div>
            )}

            {bs.timestamp && (
              <div className="mt-3 text-[12.5px]" style={{ color: mutedText }}>
                {bs.timestamp}
              </div>
            )}

            {bs.showMetrics && (bs.reposts || bs.quotes || bs.likes || bs.replies) && (
              <div
                className="mt-3 flex flex-wrap gap-x-4 gap-y-1 pt-3 text-[12.5px]"
                style={{ borderTop: `1px solid ${dividerColor}` }}
              >
                {bs.reposts && (
                  <span>
                    <strong className="font-bold tabular-nums">{bs.reposts}</strong>{' '}
                    <span style={{ color: mutedText }}>reposts</span>
                  </span>
                )}
                {bs.quotes && (
                  <span>
                    <strong className="font-bold tabular-nums">{bs.quotes}</strong>{' '}
                    <span style={{ color: mutedText }}>quotes</span>
                  </span>
                )}
                {bs.likes && (
                  <span>
                    <strong className="font-bold tabular-nums">{bs.likes}</strong>{' '}
                    <span style={{ color: mutedText }}>likes</span>
                  </span>
                )}
                {bs.replies && (
                  <span>
                    <strong className="font-bold tabular-nums">{bs.replies}</strong>{' '}
                    <span style={{ color: mutedText }}>replies</span>
                  </span>
                )}
              </div>
            )}
          </div>
        );
      }
    }
  };

  return (
    <div
      ref={exportRef}
      className="flex w-full items-center justify-center"
      style={{
        background: style.background,
        paddingTop: `${compact ? Math.min(18, style.padding) : style.padding}px`,
        paddingBottom: `${compact ? Math.min(18, style.padding) : style.padding}px`,
        paddingLeft: `${compact ? Math.min(18, style.padding) : style.padding}px`,
        paddingRight: `${compact ? Math.min(18, style.padding) : style.padding}px`,
        aspectRatio: ratioMeta?.ratioValue,
        fontFamily,
      }}
    >
      <div
        className="w-full max-w-full overflow-hidden transition-[background-color,color,border-radius] duration-150"
        style={{
          backgroundColor: cardBg,
          color: cardText,
          borderRadius: `${style.cornerRadius}px`,
          border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(15,20,25,0.06)',
          boxShadow: style.shadow ? '0 22px 48px -12px rgba(0, 0, 0, 0.34)' : 'none',
        }}
      >
        {renderPlatformBody()}
      </div>
    </div>
  );
};
