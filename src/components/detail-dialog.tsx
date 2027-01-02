import {
  useId,
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
} from "react";

type DetailDialogProps = {
  title: string;
  /** Wide for tables and charts, narrow for a short text. */
  size?: "wide" | "narrow";
  /** Called once the pop-up has closed, however it was closed. */
  onClose: () => void;
  children: ReactNode;
};

/**
 * One pop-up window. Render it only while it is open. It is the browser's own
 * <dialog>, which keeps focus inside, closes on Esc and gives focus back to
 * the button that opened it (ARCHITECTURE AD-18).
 */
export function DetailDialog({
  title,
  size = "wide",
  onClose,
  children,
}: DetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const titleId = useId();

  // A layout effect, so the pop-up has its real width before charts measure it.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();

    // The page behind must not scroll, or shift when its scrollbar goes.
    const { style, clientWidth } = document.documentElement;
    const { overflow, scrollbarGutter } = style;
    if (window.innerWidth > clientWidth) style.scrollbarGutter = "stable";
    style.overflow = "hidden";
    return () => {
      style.overflow = overflow;
      style.scrollbarGutter = scrollbarGutter;
    };
  }, []);

  // The content covers the whole <dialog>, so only the area outside the
  // pop-up reports the <dialog> itself as the target.
  const isOutside = (event: MouseEvent) => event.target === event.currentTarget;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      // Both the press and the release must be outside, so selecting text and
      // letting go outside does not close the pop-up.
      onMouseDown={(event) => {
        pressedOutside.current = isOutside(event);
      }}
      onMouseUp={(event) => {
        pressedOutside.current &&= isOutside(event);
      }}
      onClick={(event) => {
        if (pressedOutside.current && isOutside(event)) {
          event.currentTarget.close();
        }
      }}
      className={`h-dvh max-h-none w-full max-w-none bg-white text-stone-900 backdrop:bg-stone-900/60 sm:m-auto sm:h-fit sm:max-h-[88dvh] sm:w-[calc(100%-4rem)] sm:rounded-lg sm:shadow-xl ${
        size === "wide" ? "sm:max-w-7xl" : "sm:max-w-2xl"
      }`}
    >
      <div className="flex h-dvh flex-col sm:h-auto sm:max-h-[88dvh]">
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 px-4 py-3 sm:px-6">
          <h2
            id={titleId}
            className="min-w-0 py-1.5 text-lg font-bold text-forest-800"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="shrink-0 cursor-pointer rounded-md border border-stone-500 bg-white px-4 py-2 text-sm font-semibold text-stone-900 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
          >
            Close
          </button>
        </div>
        {/* Focusable, so the arrow keys can scroll it. */}
        <div
          role="region"
          aria-labelledby={titleId}
          tabIndex={0}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-forest-800 sm:px-6"
        >
          {children}
        </div>
      </div>
    </dialog>
  );
}
