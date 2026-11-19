import type { ReactNode } from 'react';
import { DeskKeyboard, DeskMug, InTray, MonitorStand, PhishingPoster, StickyNote } from './office/OfficeProps';

export interface AuthLayoutProps {
  children: ReactNode;
  variant?: 'office' | 'badge';
  locationTime?: string;
  stickyNoteText?: ReactNode;
  stickyNoteAuthor?: string;
  badgeSlot?: ReactNode;
}

export function AuthLayout({
  children,
  variant = 'office',
  locationTime = '08:59 AM',
  stickyNoteText,
  stickyNoteAuthor = '— Sam, IT desk',
  badgeSlot,
}: AuthLayoutProps) {
  const isBadge = variant === 'badge';

  return (
    <div
      className="relative flex min-h-(--app-h) flex-col justify-between overflow-x-hidden bg-wall"
      style={{
        backgroundImage:
          'repeating-linear-gradient(to right, #b3e2f5 0px, #b3e2f5 60px, transparent 60px, transparent 130px)',
      }}
    >
      {/* Top Header Bar */}
      <header className="relative z-30 flex items-center justify-between px-4 pt-6 sm:px-12 sm:pt-9">
        {/* Logo */}
        <div className="flex items-center gap-3 sm:gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-11 sm:size-[52px] items-center justify-center rounded-[12px] border-3 border-ink bg-sun font-display text-[26px] sm:text-[30px] leading-none text-ink shadow-[4px_4px_0px_0px_#1b1b2f]"
          >
            G
          </div>
          <span className="font-display text-[24px] sm:text-[34px] leading-none tracking-normal text-ink">
            THE GATEKEEPER
          </span>
        </div>

        {/* Location Chip */}
        {!isBadge && (
          <div className="hidden md:flex items-center rounded-full border-3 border-ink bg-paper px-4 py-2 shadow-[3px_3px_0px_0px_#1b1b2f]">
            <span className="font-body text-[14px] font-extrabold text-ink whitespace-nowrap">
              Ravenmoor · Security Office · {locationTime}
            </span>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      {/* Office screens sit on the monitor stand (md+), so they hug the desk instead of centering */}
      <main
        className={`relative z-20 flex flex-1 items-center justify-center px-4 py-8 sm:py-12 ${
          isBadge ? '' : 'md:items-end md:pb-[44px]'
        }`}
      >
        {isBadge ? (
          /* Register Screen layout with Staff Badge */
          <div className="flex w-full max-w-[1240px] flex-col items-center justify-center gap-8 lg:flex-row lg:items-start lg:gap-10 xl:gap-16">
            <div className="w-full max-w-[560px] shrink-0">{children}</div>
            {badgeSlot && (
              <div className="w-full max-w-[420px] shrink-0">{badgeSlot}</div>
            )}
          </div>
        ) : (
          /* Office Screen layout (Login / Keycode) with Poster & Sticky Note */
          <div className="relative flex w-full max-w-[1360px] items-center justify-center">
            {/* Left Wall Poster */}
            <div className="pointer-events-none absolute left-0 top-1/2 hidden -translate-y-1/2 xl:block">
              <PhishingPoster />
            </div>

            {/* Center Terminal Window */}
            <div className="w-full max-w-[540px] shrink-0">{children}</div>

            {/* Right Wall Sticky Note */}
            {stickyNoteText && (
              <div className="pointer-events-none absolute right-0 top-1/2 hidden -translate-y-1/2 xl:block">
                <StickyNote author={stickyNoteAuthor}>
                  {stickyNoteText}
                </StickyNote>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Bottom Desk Surface */}
      <footer className="relative z-10 h-[140px] sm:h-[180px] md:h-[210px] w-full shrink-0 border-t-3 border-ink bg-desk">
        {/* Dark Desk Lip */}
        <div className="h-[20px] sm:h-[22px] w-full border-b-3 border-ink bg-desk-dark" />

        {/* Props resting on the desk */}
        {!isBadge && (
          <>
            {/* In-Tray (desk left) */}
            <div className="absolute left-6 xl:left-24 -top-[16px] hidden lg:block">
              <InTray />
            </div>

            {/* Monitor Stand (desk center, under terminal) */}
            <div className="absolute left-1/2 -top-[50px] hidden -translate-x-1/2 md:flex">
              <MonitorStand />
            </div>

            {/* Keyboard (desk center) */}
            <div className="absolute left-1/2 top-[24px] sm:top-[30px] hidden -translate-x-1/2 md:flex">
              <DeskKeyboard />
            </div>
          </>
        )}

        {/* Coffee Mug (desk right) */}
        <div className="absolute right-6 sm:right-12 xl:right-28 -top-[65px] hidden sm:block">
          <DeskMug />
        </div>
      </footer>
    </div>
  );
}
