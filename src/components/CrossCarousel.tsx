import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  PLATFORM_META_MAP,
  SHOWCASE_MASONRY_COLUMNS,
  getThemedShowcasePost,
} from '../data/presets';
import type { SlateDraft } from '../types';
import { PlatformCardPreview } from './PlatformCardPreview';

interface CrossCarouselProps {
  isDark: boolean;
  onSelectTemplate: (draft: SlateDraft) => void;
}

export const CrossCarousel: React.FC<CrossCarouselProps> = ({ isDark, onSelectTemplate }) => {
  const repeatedColumns = [...SHOWCASE_MASONRY_COLUMNS, ...SHOWCASE_MASONRY_COLUMNS];
  const scrollRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const draggingRef = useRef(false);
  const draggedDistanceRef = useRef(0);
  const dragStartRef = useRef({ x: 0, scrollLeft: 0 });
  const scrollResumeTimerRef = useRef<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Seamless bidirectional infinite wrap when user scrolls sideways or auto-glides
  const wrapScrollPosition = () => {
    const el = scrollRef.current;
    if (!el) return;
    const halfWidth = el.scrollWidth / 2;
    if (halfWidth <= 0) return;

    if (el.scrollLeft >= halfWidth) {
      el.scrollLeft -= halfWidth;
    } else if (el.scrollLeft <= 1 && draggingRef.current) {
      el.scrollLeft += halfWidth;
    }
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let rafId = 0;
    let lastTime = performance.now();
    let carry = 0;
    const speedPxPerSec = 34;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!pausedRef.current && !draggingRef.current) {
        carry += speedPxPerSec * dt;
        const step = Math.floor(carry);
        if (step >= 1) {
          carry -= step;
          el.scrollLeft += step;
          const halfWidth = el.scrollWidth / 2;
          if (halfWidth > 0 && el.scrollLeft >= halfWidth) {
            el.scrollLeft -= halfWidth;
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (scrollResumeTimerRef.current) {
        window.clearTimeout(scrollResumeTimerRef.current);
      }
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow native touch scrolling on touchscreens; enable click-and-drag for mouse/pen
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const el = scrollRef.current;
    if (!el) return;

    draggingRef.current = true;
    draggedDistanceRef.current = 0;
    dragStartRef.current = { x: e.clientX, scrollLeft: el.scrollLeft };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const el = scrollRef.current;
    if (!el) return;

    const dx = e.clientX - dragStartRef.current.x;
    draggedDistanceRef.current = Math.max(draggedDistanceRef.current, Math.abs(dx));

    const halfWidth = el.scrollWidth / 2;
    let nextScroll = dragStartRef.current.scrollLeft - dx;
    if (halfWidth > 0) {
      if (nextScroll < 0) {
        nextScroll += halfWidth;
        dragStartRef.current.scrollLeft += halfWidth;
      } else if (nextScroll >= halfWidth) {
        nextScroll -= halfWidth;
        dragStartRef.current.scrollLeft -= halfWidth;
      }
    }
    el.scrollLeft = nextScroll;
  };

  const endDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);
    // Reset draggedDistance on next tick so onClick check sees whether a drag occurred
    window.setTimeout(() => {
      draggedDistanceRef.current = 0;
    }, 0);
  };

  const handleScroll = () => {
    wrapScrollPosition();
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el) return;
    // Pause auto-glide briefly while the user actively scrolls sideways with a trackpad
    if (Math.abs(e.deltaX) > 0) {
      pausedRef.current = true;
      if (scrollResumeTimerRef.current) {
        window.clearTimeout(scrollResumeTimerRef.current);
      }
      scrollResumeTimerRef.current = window.setTimeout(() => {
        pausedRef.current = false;
      }, 1200);

      const halfWidth = el.scrollWidth / 2;
      if (halfWidth > 0 && el.scrollLeft <= 2 && e.deltaX < 0) {
        el.scrollLeft += halfWidth;
      }
    }
  };

  return (
    <section
      aria-label="Framed social posts carousel"
      className="relative w-full pt-2 pb-12 sm:pt-4 sm:pb-16"
    >
      {/* Interactive, scrollbar-free gliding Pinterest-style masonry carousel */}
      <div
        ref={scrollRef}
        onMouseEnter={() => {
          pausedRef.current = true;
        }}
        onMouseLeave={() => {
          pausedRef.current = false;
          endDrag();
        }}
        onFocusCapture={() => {
          pausedRef.current = true;
        }}
        onBlurCapture={() => {
          pausedRef.current = false;
        }}
        onTouchStart={() => {
          pausedRef.current = true;
        }}
        onTouchEnd={() => {
          if (scrollResumeTimerRef.current) {
            window.clearTimeout(scrollResumeTimerRef.current);
          }
          scrollResumeTimerRef.current = window.setTimeout(() => {
            pausedRef.current = false;
          }, 1600);
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onScroll={handleScroll}
        onWheel={handleWheel}
        className={`no-scrollbar w-full overflow-x-auto py-3 select-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        <div className="flex w-max items-start gap-4 px-4 sm:gap-5 sm:px-5">
          {repeatedColumns.map((col, colIndex) => {
            const isClone = colIndex >= SHOWCASE_MASONRY_COLUMNS.length;
            return (
              <div
                key={`${col.id}-${colIndex}`}
                aria-hidden={isClone || undefined}
                className={`flex w-[272px] shrink-0 flex-col gap-4 sm:w-[300px] sm:gap-5 lg:w-[316px] ${col.offsetClass}`}
              >
                {col.posts.map((post) => {
                  const themedPost = getThemedShowcasePost(post, isDark);
                  const meta = PLATFORM_META_MAP[themedPost.platform];
                  return (
                    <button
                      key={`${themedPost.id}-${colIndex}`}
                      type="button"
                      tabIndex={isClone ? -1 : 0}
                      draggable={false}
                      onClick={(e) => {
                        if (draggedDistanceRef.current > 6) {
                          e.preventDefault();
                          return;
                        }
                        onSelectTemplate(themedPost);
                      }}
                      className="group block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
                      aria-label={`Customize ${meta.label} framed post`}
                    >
                      <div className="relative w-full overflow-hidden rounded-2xl border border-[#E6E8EB] bg-white transition-transform duration-200 ease-out group-hover:-translate-y-1 dark:border-[#242830] dark:bg-[#14161A]">
                        <div className="pointer-events-none">
                          <PlatformCardPreview draft={themedPost} compact />
                        </div>

                        <div className="pointer-events-none absolute inset-0 flex items-end justify-end bg-gradient-to-t from-black/35 via-transparent to-transparent p-3 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#111315] px-3 py-1.5 text-xs font-medium text-white shadow-md dark:bg-[#F3F4F6] dark:text-[#0C0D10]">
                            <span>Try Frame</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 px-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        <span className="truncate font-medium text-[#272B30] transition-colors group-hover:text-[#111315] dark:text-[#D1D5DB] dark:group-hover:text-[#F3F4F6]">
                          {meta.label}
                        </span>
                        <span className="shrink-0 text-[11px] text-[#8B929E] dark:text-[#7B8390]">
                          {themedPost.style.cardTheme === 'dark' ? 'Dark' : 'Light'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
