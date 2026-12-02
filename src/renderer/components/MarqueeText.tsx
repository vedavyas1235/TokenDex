import { useEffect, useRef, useState } from 'react';

interface MarqueeTextProps {
  text: string;
  className?: string;
}

/**
 * Displays single-line text normally when it fits, and automatically glides
 * sideways back-and-forth when the text overflows its container.
 */
export function MarqueeText({ text, className = '' }: MarqueeTextProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [overflowPx, setOverflowPx] = useState(0);

  useEffect(() => {
    const measure = () => {
      const container = containerRef.current;
      const span = textRef.current;
      if (!container || !span) return;
      const diff = Math.ceil(span.scrollWidth - container.clientWidth);
      setOverflowPx(diff > 2 ? diff : 0);
    };

    measure();

    const ro = new ResizeObserver(measure);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [text]);

  const durationSec = Math.max(4.5, Math.min(12, 3.5 + overflowPx / 28));

  return (
    <div ref={containerRef} className="min-w-0 flex-1 overflow-hidden">
      <span
        ref={textRef}
        style={
          overflowPx > 0
            ? ({
                '--marquee-shift': `-${overflowPx}px`,
                '--marquee-duration': `${durationSec}s`,
              } as React.CSSProperties)
            : undefined
        }
        className={`inline-block whitespace-nowrap ${
          overflowPx > 0 ? 'animate-marquee-pingpong' : ''
        } ${className}`}
        title={text}
      >
        {text}
      </span>
    </div>
  );
}
