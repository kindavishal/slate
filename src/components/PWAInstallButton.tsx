import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'inline';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'header'
            ? 'inline-flex items-center gap-2 rounded-lg bg-[#111315] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#272B30] dark:bg-[#F3F4F6] dark:text-[#0C0D10] dark:hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] whitespace-nowrap shrink-0 min-h-[40px]'
            : 'inline-flex items-center gap-2 rounded-lg border border-[#E2E5EA] bg-white px-4 py-2 text-sm font-medium text-[#111315] transition-colors hover:bg-[#F4F5F7] dark:border-[#2A2F38] dark:bg-[#14161A] dark:text-[#F3F4F6] dark:hover:bg-[#1D2128] whitespace-nowrap shrink-0 min-h-[44px]'
        }
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Install Slate</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'header'
              ? 'inline-flex items-center gap-2 rounded-lg border border-[#DCDFE4] bg-white px-3.5 py-2 text-xs font-medium text-[#111315] transition-colors hover:bg-[#F4F5F7] dark:border-[#2A2F38] dark:bg-[#14161A] dark:text-[#F3F4F6] dark:hover:bg-[#1D2128] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] whitespace-nowrap shrink-0 min-h-[40px]'
              : 'inline-flex items-center gap-2 rounded-lg border border-[#DCDFE4] bg-white px-4 py-2 text-sm font-medium text-[#111315] transition-colors hover:bg-[#F4F5F7] dark:border-[#2A2F38] dark:bg-[#14161A] dark:text-[#F3F4F6] dark:hover:bg-[#1D2128] whitespace-nowrap shrink-0 min-h-[44px]'
          }
        >
          <Share className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#E6E8EB] bg-white p-6 shadow-xl dark:border-[#2A2F38] dark:bg-[#14161A]">
              <div className="flex items-start justify-between gap-4">
                <h3
                  id="ios-install-title"
                  className="text-base font-semibold text-[#111315] dark:text-[#F3F4F6]"
                >
                  Install Slate on iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5F6670] hover:bg-[#F4F5F7] hover:text-[#111315] dark:text-[#9CA3AF] dark:hover:bg-[#1F232B] dark:hover:text-[#F3F4F6]"
                  aria-label="Close installation instructions"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#5F6670] dark:text-[#9CA3AF]">
                <li>
                  1. Tap the{' '}
                  <strong className="font-medium text-[#111315] dark:text-[#F3F4F6]">Share</strong>{' '}
                  icon in Safari&apos;s toolbar.
                </li>
                <li>
                  2. Scroll down and select{' '}
                  <strong className="font-medium text-[#111315] dark:text-[#F3F4F6]">
                    Add to Home Screen
                  </strong>
                  .
                </li>
                <li>
                  3. Tap{' '}
                  <strong className="font-medium text-[#111315] dark:text-[#F3F4F6]">Add</strong> to
                  launch Slate like a native app.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#111315] py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#272B30] dark:bg-[#F3F4F6] dark:text-[#0C0D10] dark:hover:bg-white min-h-[44px]"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
