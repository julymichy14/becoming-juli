import { useCallback, useEffect, useRef, useState, type ReactNode, type TouchEvent, type WheelEvent } from 'react';
import { useLocation } from 'react-router';
import styles from './Page.module.css';

const quietTime = 160; // ms without a new event: then one swipe or one turn is over

/**
 * The right side of the open book. CSS columns cut long content into pages as tall as the book, side by side,
 * and this shows one of them at a time. On a phone there are no columns, so it is one page that scrolls.
 */
export function Leaves({ children }: { children: ReactNode }) {
  const view = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null); // a page is a little taller than the window, and scrolls in here
  const [{ page, count }, setPosition] = useState({ page: 0, count: 1 });
  const { pathname } = useLocation();
  const target = useRef<number>(undefined); // the page we are turning to, while the turn is going on

  // When it is quiet, finish on a whole page. On a slow computer a turn can stop halfway, and the browser also
  // scrolls here by itself, to a field that gets focus. Every new movement starts the wait again.
  const timer = useRef(0);
  const settleSoon = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const box = view.current;
      if (!box) return;
      const page = target.current ?? Math.round(box.scrollLeft / box.clientWidth);
      target.current = undefined;
      if (Math.abs(box.scrollLeft - page * box.clientWidth) > 1) box.scrollLeft = page * box.clientWidth;
    }, quietTime);
  }, []);

  const turn = useCallback(
    (by: number) => {
      const box = view.current;
      if (!box) return;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const last = Math.round(box.scrollWidth / box.clientWidth) - 1;
      const now = target.current ?? Math.round(box.scrollLeft / box.clientWidth);
      const next = Math.min(last, Math.max(0, now + by));
      if (next === now) return;
      target.current = next;
      setPosition({ page: next, count: last + 1 });
      box.scrollTo({ left: next * box.clientWidth, behavior: calm ? 'auto' : 'smooth' });
      scroller.current?.scrollTo({ top: 0 });
      settleSoon();
    },
    [settleSoon],
  );

  // Count again whenever the book or its content changes
  useEffect(() => {
    const box = view.current;
    if (!box) return;
    const measure = () => {
      const width = box.clientWidth || 1;
      const count = Math.max(1, Math.round(box.scrollWidth / width));
      const page = Math.min(count - 1, target.current ?? Math.round(box.scrollLeft / width));
      setPosition((old) => (old.page === page && old.count === count ? old : { page, count }));
      settleSoon();
    };
    // A field that gets focus decides the page, even in the middle of a turn
    const onFocus = () => {
      target.current = undefined;
      measure();
    };
    const size = new ResizeObserver(measure);
    const content = new MutationObserver(measure);
    size.observe(box);
    content.observe(box, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ['open', 'class', 'style', 'hidden'],
    });
    box.addEventListener('scroll', measure);
    box.addEventListener('focusin', onFocus);
    void document.fonts.ready.then(measure);
    return () => {
      window.clearTimeout(timer.current);
      size.disconnect();
      content.disconnect();
      box.removeEventListener('scroll', measure);
      box.removeEventListener('focusin', onFocus);
    };
  }, [settleSoon]);

  // Another address starts at its first page
  useEffect(() => {
    target.current = undefined;
    if (view.current) view.current.scrollLeft = 0;
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [pathname]);

  /** Whether the page itself can still scroll up (-1) or down (1). */
  const canScroll = (way: number) => {
    const box = scroller.current;
    if (!box) return false;
    return way < 0 ? box.scrollTop > 1 : box.scrollTop + box.clientHeight < box.scrollHeight - 1;
  };

  // Arrow keys and Page Up or Down, except while typing or choosing
  useEffect(() => {
    if (count === 1) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select')) return;
      const by = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[event.key];
      if (!by) return;
      event.preventDefault();
      const box = scroller.current;
      if (event.key.startsWith('Page') && box && canScroll(by)) box.scrollBy({ top: by * box.clientHeight });
      else turn(by);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [count, turn]);

  // First the page scrolls. Once it is at its end, a new swipe turns it. A trackpad sends many small events for
  // one swipe, so only the first one counts.
  const lastWheel = useRef(0);
  const lastTurn = useRef(-Infinity);
  const onWheel = (event: WheelEvent) => {
    if (event.ctrlKey || (event.target as Element).closest('textarea')) return;
    const isNew = event.timeStamp - lastWheel.current > quietTime;
    lastWheel.current = event.timeStamp;
    const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    const way = Math.sign(sideways ? event.deltaX : event.deltaY);
    const rested = event.timeStamp - lastTurn.current > 500; // or a swipe that stutters turns two pages
    if (isNew && rested && way !== 0 && (sideways || !canScroll(way))) {
      lastTurn.current = event.timeStamp;
      turn(way);
    }
  };

  const touch = useRef({ x: 0, y: 0 });
  const onTouchStart = ({ touches }: TouchEvent) => {
    const finger = touches.item(0);
    if (finger) touch.current = { x: finger.clientX, y: finger.clientY };
  };
  const onTouchEnd = ({ changedTouches }: TouchEvent) => {
    const finger = changedTouches.item(0);
    if (!finger) return;
    const x = touch.current.x - finger.clientX;
    const y = touch.current.y - finger.clientY;
    if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y)) turn(Math.sign(x));
  };

  const book = count > 1 ? { onWheel, onTouchStart, onTouchEnd } : {};
  return (
    <div className={styles.page} {...book}>
      <div ref={scroller} className={styles.scroller}>
        <div ref={view} className={styles.view}>
          {children}
        </div>
      </div>
      {count > 1 && (
        <nav className={styles.pager} aria-label="Pages of this book">
          <button type="button" aria-disabled={page === 0} onClick={() => turn(-1)}>
            Previous page
          </button>
          <span aria-live="polite">
            {page + 1} of {count}
          </span>
          <button type="button" aria-disabled={page === count - 1} onClick={() => turn(1)}>
            Next page
          </button>
        </nav>
      )}
    </div>
  );
}
