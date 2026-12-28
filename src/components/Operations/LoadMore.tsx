import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { quietButton } from './autofillUi.ts';

interface LoadMoreProps {
  /** How much is on screen: asks again when it grows and the end is still in view. */
  loaded: number;
  label: string;
  onMore: () => void;
  busy?: boolean;
  /** The last page failed: wait for a click instead of trying again and again. */
  error?: string;
}

/** The end of an infinite list. Loads by itself when scrolled near; the button does the same for keyboards. */
const LoadMore = ({ loaded, label, onMore, busy = false, error = '' }: LoadMoreProps) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const more = useRef(onMore);
  useEffect(() => {
    more.current = onMore;
  });
  useEffect(() => {
    if (busy || error || !ref.current) return undefined;
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && more.current(), { rootMargin: '200px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [loaded, busy, error]);

  return (
    <div ref={ref} className="border-t border-gray-100 px-5 py-3 text-center">
      {error && (
        <p role="alert" className="mb-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <button type="button" onClick={onMore} disabled={busy} className={quietButton}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {busy ? 'Loading more...' : error ? 'Try again' : label}
      </button>
    </div>
  );
};

export default LoadMore;
