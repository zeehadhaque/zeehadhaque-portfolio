import React, { useCallback, useEffect, useRef, useState } from "react";

/* =========================================================================
   1. SHARED SINGLETON INTERSECTION OBSERVER (ZERO PER-CARD OBSERVER BLOAT)
   ========================================================================= */
type RevealListener = () => void;

let sharedObserver: IntersectionObserver | null = null;
const listenerMap = new WeakMap<Element, RevealListener>();

function getSharedRevealObserver(): IntersectionObserver | null {
  if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
    return null;
  }
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i];
          if (!entry.isIntersecting) continue;
          const cb = listenerMap.get(entry.target);
          if (cb) {
            cb();
            listenerMap.delete(entry.target);
          }
          sharedObserver?.unobserve(entry.target);
        }
      },
      {
        rootMargin: "0px 0px -6% 0px",
        threshold: 0.06,
      },
    );
  }
  return sharedObserver;
}

interface LiquidRevealProps {
  children: React.ReactNode;
  variant?: "rise" | "scale" | "clip";
  delayMs?: number;
  className?: string;
}

export const LiquidReveal: React.FC<LiquidRevealProps> = ({
  children,
  variant = "rise",
  delayMs = 0,
  className = "",
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }

    const observer = getSharedRevealObserver();
    if (!observer) {
      setVisible(true);
      return;
    }

    const revealNow = () => setVisible(true);
    listenerMap.set(el, revealNow);
    observer.observe(el);

    // Fail-safe for initial viewport elements in case observer callback is delayed
    const fallbackTimer = window.setTimeout(() => {
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 1.08 && rect.bottom >= 0) {
        setVisible(true);
        listenerMap.delete(ref.current);
        observer.unobserve(ref.current);
      }
    }, 750);

    return () => {
      window.clearTimeout(fallbackTimer);
      listenerMap.delete(el);
      observer.unobserve(el);
    };
  }, [visible]);

  const variantClass =
    variant === "scale"
      ? "lg-reveal--scale"
      : variant === "clip"
        ? "lg-reveal--clip"
        : "";

  return (
    <div
      ref={ref}
      className={`lg-reveal ${variantClass} ${className}`.trim()}
      data-visible={visible}
      style={
        delayMs > 0
          ? ({ "--lg-delay": `${delayMs}ms` } as React.CSSProperties)
          : undefined
      }
    >
      {children}
    </div>
  );
};

/* =========================================================================
   2. RAF-THROTTLED CURSOR SPECULAR SHEEN SURFACE (ZERO LAYOUT THRASHING)
   Caches bounding box once on pointerenter and updates CSS custom properties
   inside a single requestAnimationFrame per display frame on desktop mice.
   ========================================================================= */
interface LiquidGlassSurfaceProps extends React.HTMLAttributes<HTMLElement> {
  as?: "div" | "article" | "section" | "footer" | "button";
  interactive?: boolean;
  flat?: boolean;
  type?: "button" | "submit" | "reset";
}

export const LiquidGlassSurface: React.FC<LiquidGlassSurfaceProps> = ({
  as: Tag = "div",
  interactive = false,
  flat = false,
  className = "",
  children,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  ...rest
}) => {
  const elRef = useRef<HTMLElement | null>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const rafRef = useRef<number>(0);
  const coordsRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const clearCachedRect = () => {
      rectRef.current = null;
    };
    window.addEventListener("scroll", clearCachedRect, { passive: true });
    window.addEventListener("resize", clearCachedRect, { passive: true });
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      window.removeEventListener("scroll", clearCachedRect);
      window.removeEventListener("resize", clearCachedRect);
    };
  }, []);

  const handlePointerEnter = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      onPointerEnter?.(e);
      if (e.pointerType !== "mouse") return;
      const node = elRef.current;
      if (!node) return;
      rectRef.current = node.getBoundingClientRect();
      node.style.setProperty("--sheen-alpha", "1");
    },
    [onPointerEnter],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      onPointerMove?.(e);
      if (e.pointerType !== "mouse") return;
      coordsRef.current.x = e.clientX;
      coordsRef.current.y = e.clientY;

      if (rafRef.current) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = 0;
        const node = elRef.current;
        if (!node) return;
        if (!rectRef.current) {
          rectRef.current = node.getBoundingClientRect();
        }
        const rect = rectRef.current;
        const localX = coordsRef.current.x - rect.left;
        const localY = coordsRef.current.y - rect.top;
        node.style.setProperty("--sheen-x", `${localX.toFixed(0)}px`);
        node.style.setProperty("--sheen-y", `${localY.toFixed(0)}px`);
      });
    },
    [onPointerMove],
  );

  const handlePointerLeave = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      onPointerLeave?.(e);
      if (e.pointerType !== "mouse") return;
      rectRef.current = null;
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      elRef.current?.style.setProperty("--sheen-alpha", "0");
    },
    [onPointerLeave],
  );

  const combinedClassName = [
    "lg-surface",
    "lg-sheen",
    flat ? "lg-surface--flat" : "",
    interactive ? "lg-surface--interactive" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const Component = Tag as React.ElementType;

  return (
    <Component
      ref={elRef}
      className={combinedClassName}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      {...rest}
    >
      {children}
    </Component>
  );
};

/* =========================================================================
   3. SMOOTH RAF ANCHOR NAVIGATION (DISABLED ON REDUCED MOTION)
   ========================================================================= */
export function scrollToSectionSmooth(sectionId: string): void {
  if (typeof window === "undefined") return;
  const target = document.getElementById(sectionId);
  if (!target) return;

  const headerOffset = sectionId === "top" ? 0 : 84;
  const targetY = Math.max(
    0,
    target.getBoundingClientRect().top + window.scrollY - headerOffset,
  );

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = window.matchMedia("(pointer: coarse)").matches;

  if (reduced) {
    window.scrollTo(0, targetY);
    return;
  }

  if (coarse) {
    window.scrollTo({ top: targetY, behavior: "smooth" });
    return;
  }

  // Silky 60/120fps exponential-out RAF glide on desktop
  const startY = window.scrollY;
  const distance = targetY - startY;
  if (Math.abs(distance) < 4) return;

  const duration = Math.min(720, Math.max(380, Math.abs(distance) * 0.28));
  const startTime = performance.now();

  const easeOutQuint = (t: number) => 1 - Math.pow(1 - t, 5);

  const tick = (now: number) => {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / duration);
    const eased = easeOutQuint(progress);
    window.scrollTo(0, startY + distance * eased);
    if (progress < 1) {
      window.requestAnimationFrame(tick);
    }
  };

  window.requestAnimationFrame(tick);
}
