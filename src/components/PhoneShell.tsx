import { useRef, type ReactNode, type WheelEvent } from 'react';

interface PhoneShellProps {
  children: ReactNode;
  bottomNav?: ReactNode;
  toast?: string | null;
  modalOpen?: boolean;
}

/**
 * Mobile-only app container:
 * - On phones (<= 480px): fills viewport edge-to-edge cleanly.
 * - On laptops/desktops (> 480px): renders centered inside a sleek phone frame
 *   over #050706 with ambient top glow, matching SKG Round 2 requirements.
 * - Forwards mouse-wheel events from the desktop gutter/chrome to the active
 *   inner scroll container so scrolling feels effortless anywhere on screen.
 */
export function PhoneShell({ children, bottomNav, toast, modalOpen = false }: PhoneShellProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);

  function handleWheelForward(e: WheelEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement | null;
    if (!target || !frameRef.current) return;

    // Never scroll the background screen while a modal/dialog is open
    if (modalOpen || document.querySelector('[role="dialog"]')) return;

    // If the cursor is already inside the active scroll container, let native scroll handle it
    if (target.closest('[data-pace-scroll="true"]')) return;

    const scroller = frameRef.current.querySelector<HTMLElement>('[data-pace-scroll="true"]');
    if (!scroller || scroller.scrollHeight <= scroller.clientHeight + 1) return;

    const multiplier = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? scroller.clientHeight : 1;
    scroller.scrollTop += e.deltaY * multiplier;
  }

  return (
    <div
      onWheel={handleWheelForward}
      className="min-h-dvh w-full bg-[#050706] flex items-center justify-center sm:py-4 sm:px-4 relative overflow-x-clip"
    >
      {/* Subtle outer desktop ambiance */}
      <div
        aria-hidden="true"
        className="hidden sm:block pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 46% 38% at 50% 10%, rgba(16, 26, 16, 0.9) 0%, rgba(5, 7, 6, 0) 75%)',
        }}
      />

      {/* Phone viewport frame — fits cleanly on 720p+ laptops without clipping */}
      <div
        ref={frameRef}
        data-modal-open={modalOpen ? 'true' : undefined}
        className="relative w-full h-dvh sm:h-[min(844px,calc(100dvh-32px))] sm:max-w-[412px] pace-ambient-bg sm:rounded-[38px] sm:border sm:border-white/[0.11] sm:shadow-[0_32px_90px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden"
      >
        {/* Subtle top notch hairline on desktop only */}
        <div
          aria-hidden="true"
          className="hidden sm:flex items-center justify-center pt-2.5 pb-0.5 shrink-0"
        >
          <div className="h-[4px] w-16 rounded-full bg-white/[0.14]" />
        </div>

        {/* Main scrollable content area */}
        <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
          {children}
        </div>

        {/* Floating glass bottom bar slot with soft bottom scrim */}
        {bottomNav && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-3 pt-7 flex justify-center z-30"
            style={{
              background:
                'linear-gradient(180deg, rgba(5,7,6,0) 0%, rgba(5,7,6,0.78) 55%, rgba(5,7,6,0.95) 100%)',
            }}
          >
            <div className="pointer-events-auto w-full">{bottomNav}</div>
          </div>
        )}

        {/* Transient status toast — positioned above bottom nav so it never covers headers */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`pointer-events-none absolute inset-x-4 z-50 flex justify-center ${
              bottomNav ? 'bottom-[104px]' : 'bottom-6'
            }`}
          >
            <div className="px-4 py-2 rounded-full bg-[#151F16]/95 border border-[#B7FF00]/50 text-[#F4F7F2] text-[12px] font-semibold shadow-[0_10px_30px_rgba(0,0,0,0.65)] backdrop-blur-md text-center">
              {toast}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
