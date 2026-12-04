import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { PLATFORM_META_MAP, SHOWCASE_MASONRY_COLUMNS } from '../data/presets';
import type { SlateDraft } from '../types';
import { PlatformCardPreview } from './PlatformCardPreview';

interface CrossCarouselProps {
  onSelectTemplate: (draft: SlateDraft) => void;
}

export const CrossCarousel: React.FC<CrossCarouselProps> = ({ onSelectTemplate }) => {
  const repeatedColumns = [...SHOWCASE_MASONRY_COLUMNS, ...SHOWCASE_MASONRY_COLUMNS];

  return (
    <section
      aria-label="Framed social posts carousel"
      className="relative w-full overflow-hidden pt-2 pb-12 sm:pt-4 sm:pb-16"
    >
      {/* Edge fade gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-[#FAFAFA] to-transparent sm:w-20 lg:w-28"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-[#FAFAFA] to-transparent sm:w-20 lg:w-28"
      />

      {/* Gliding Pinterest-style staggered masonry stream */}
      <div className="slate-carousel-viewport overflow-hidden py-3">
        <div className="slate-masonry-track items-start gap-4 pr-4 sm:gap-5 sm:pr-5">
          {repeatedColumns.map((col, colIndex) => {
            const isClone = colIndex >= SHOWCASE_MASONRY_COLUMNS.length;
            return (
              <div
                key={`${col.id}-${colIndex}`}
                aria-hidden={isClone || undefined}
                className={`flex w-[272px] shrink-0 flex-col gap-4 sm:w-[300px] sm:gap-5 lg:w-[316px] ${col.offsetClass}`}
              >
                {col.posts.map((post) => {
                  const meta = PLATFORM_META_MAP[post.platform];
                  return (
                    <button
                      key={`${post.id}-${colIndex}`}
                      type="button"
                      tabIndex={isClone ? -1 : 0}
                      onClick={() => onSelectTemplate(post)}
                      className="group block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
                      aria-label={`Customize ${meta.label} framed post`}
                    >
                      <div className="relative w-full overflow-hidden rounded-2xl border border-[#E6E8EB] bg-white transition-transform duration-200 ease-out group-hover:-translate-y-1">
                        <div className="pointer-events-none">
                          <PlatformCardPreview draft={post} compact />
                        </div>

                        <div className="pointer-events-none absolute inset-0 flex items-end justify-end bg-gradient-to-t from-black/25 via-transparent to-transparent p-3 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#111315] px-3 py-1.5 text-xs font-medium text-white shadow-md">
                            <span>Try Frame</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 px-1 text-xs text-[#6B7280]">
                        <span className="truncate font-medium text-[#272B30] transition-colors group-hover:text-[#111315]">
                          {meta.label}
                        </span>
                        <span className="shrink-0 text-[11px] text-[#8B929E]">
                          {post.style.cardTheme === 'dark' ? 'Dark' : 'Light'}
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
