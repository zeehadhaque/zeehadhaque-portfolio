import React, { useCallback, useEffect, useRef, useState } from "react";

/* =========================================================================
   1. UNIFIED RAF SCROLL BUS & DESKTOP INERTIA SMOOTH SCROLL CONTROLLER
   - Zero layout thrashing: caches document maxScroll via ResizeObserver.
   - Desktop fine pointers: frame-rate-independent exponential wheel inertia.
   - Touch / coarse pointers & reduced-motion: 100% native momentum scroll.
   ========================================================================= */

export interface LiquidScrollFrame {
  scrollY: number;
  maxScroll: number;
  progress: number;
  velocity: number;
  viewportHeight: number;
}

type ScrollFrameListener = (frame: LiquidScrollFrame) => void;
type LayoutMeasureListener = () => void;

const frameListeners = new Set<ScrollFrameListener>();
const measureListeners = new Set<LayoutMeasureListener>();

let busInitialized = false;
let cachedMaxScroll = 1;
let cachedViewportHeight = 800;
let lastKnownScrollY = 0;
let lastFrameTime = 0;
let currentVelocity = 0;
let passiveRafId = 0;
let busResizeTimer = 0;

// Shared state between wheel inertia controller & programmatic anchor glide
let inertiaActive = false;
let inertiaTargetY = 0;
let inertiaCurrentY = 0;
let inertiaRafId = 0;
let inertiaLastTs = 0;
let glideCancelFn: (() => void) | null = null;

function recomputeScrollBounds(): void {
  if (typeof window === "undefined") return;
  cachedViewportHeight = Math.max(1, window.innerHeight);
  cachedMaxScroll = Math.max(
    1,
    document.documentElement.scrollHeight - cachedViewportHeight,
  );
  measureListeners.forEach((fn) => fn());
}

function broadcastScrollFrame(y: number, now: number): void {
  const dt = lastFrameTime > 0 ? Math.max(0.001, (now - lastFrameTime) / 1000) : 0.016;
  const rawVel = (y - lastKnownScrollY) / dt;
  currentVelocity = currentVelocity * 0.72 + rawVel * 0.28;
  if (Math.abs(currentVelocity) < 0.5) currentVelocity = 0;

  lastKnownScrollY = y;
  lastFrameTime = now;

  const progress = Math.min(1, Math.max(0, y / cachedMaxScroll));
  const payload: LiquidScrollFrame = {
    scrollY: y,
    maxScroll: cachedMaxScroll,
    progress,
    velocity: currentVelocity,
    viewportHeight: cachedViewportHeight,
  };

  frameListeners.forEach((listener) => listener(payload));
}

function ensureScrollBus(): void {
  if (busInitialized || typeof window === "undefined") return;
  busInitialized = true;

  recomputeScrollBounds();
  lastKnownScrollY = window.scrollY;
  inertiaTargetY = lastKnownScrollY;
  inertiaCurrentY = lastKnownScrollY;

  const onPassiveScroll = () => {
    if (!inertiaActive) {
      inertiaTargetY = window.scrollY;
      inertiaCurrentY = inertiaTargetY;
    }
    if (passiveRafId) return;
    passiveRafId = window.requestAnimationFrame((now) => {
      passiveRafId = 0;
      broadcastScrollFrame(window.scrollY, now);
    });
  };

  const onDebouncedResize = () => {
    window.clearTimeout(busResizeTimer);
    busResizeTimer = window.setTimeout(() => {
      recomputeScrollBounds();
      inertiaTargetY = Math.min(cachedMaxScroll, Math.max(0, window.scrollY));
      inertiaCurrentY = inertiaTargetY;
      broadcastScrollFrame(window.scrollY, performance.now());
    }, 100);
  };

  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(onDebouncedResize);
    ro.observe(document.body);
  }

  window.addEventListener("scroll", onPassiveScroll, { passive: true });
  window.addEventListener("resize", onDebouncedResize, { passive: true });
}

export function subscribeLiquidScroll(
  onFrame: ScrollFrameListener,
  onMeasure?: LayoutMeasureListener,
): () => void {
  ensureScrollBus();
  frameListeners.add(onFrame);
  if (onMeasure) {
    measureListeners.add(onMeasure);
    onMeasure();
  }
  onFrame({
    scrollY: typeof window !== "undefined" ? window.scrollY : 0,
    maxScroll: cachedMaxScroll,
    progress:
      typeof window !== "undefined"
        ? Math.min(1, Math.max(0, window.scrollY / cachedMaxScroll))
        : 0,
    velocity: 0,
    viewportHeight: cachedViewportHeight,
  });

  return () => {
    frameListeners.delete(onFrame);
    if (onMeasure) measureListeners.delete(onMeasure);
  };
}

function canElementScrollNaturally(
  target: EventTarget | null,
  deltaY: number,
): boolean {
  if (!(target instanceof HTMLElement)) return false;
  let node: HTMLElement | null = target;

  while (node && node !== document.body && node !== document.documentElement) {
    if (
      node.dataset.nativeScroll === "true" ||
      node.tagName === "TEXTAREA" ||
      node.tagName === "SELECT" ||
      node.tagName === "IFRAME"
    ) {
      return true;
    }

    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if (
      (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") &&
      node.scrollHeight > node.clientHeight + 1
    ) {
      if (deltaY < 0 && node.scrollTop > 0) return true;
      if (
        deltaY > 0 &&
        node.scrollTop + node.clientHeight < node.scrollHeight - 1
      ) {
        return true;
      }
    }
    node = node.parentElement;
  }

  return false;
}

function stopInertiaLoop(): void {
  if (inertiaRafId) {
    window.cancelAnimationFrame(inertiaRafId);
    inertiaRafId = 0;
  }
  inertiaActive = false;
  inertiaLastTs = 0;
}

/**
 * Desktop-only smooth wheel inertia scroll controller.
 * Cleanly skips touch/coarse devices and prefers-reduced-motion so mobile
 * momentum scrolling stays 100% native and silky.
 */
export function useLiquidInertiaScroll(paused = false): void {
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    if (typeof window === "undefined") return;
    ensureScrollBus();

    const coarseQuery = window.matchMedia("(pointer: coarse)");
    const fineQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    if (coarseQuery.matches || !fineQuery.matches || reducedQuery.matches) {
      return;
    }

    const stepInertia = (now: number) => {
      if (pausedRef.current || document.hidden || reducedQuery.matches) {
        stopInertiaLoop();
        return;
      }

      const dt =
        inertiaLastTs > 0
          ? Math.min(0.05, Math.max(0.004, (now - inertiaLastTs) / 1000))
          : 1 / 60;
      inertiaLastTs = now;

      const diff = inertiaTargetY - inertiaCurrentY;
      if (Math.abs(diff) < 0.4) {
        inertiaCurrentY = inertiaTargetY;
        window.scrollTo(0, Math.round(inertiaCurrentY));
        broadcastScrollFrame(inertiaCurrentY, now);
        stopInertiaLoop();
        return;
      }

      // Frame-rate-independent exponential smoothing (~60-144Hz adaptive)
      const alpha = 1 - Math.exp(-12.5 * dt);
      inertiaCurrentY += diff * alpha;
      window.scrollTo(0, inertiaCurrentY);
      broadcastScrollFrame(inertiaCurrentY, now);
      inertiaRafId = window.requestAnimationFrame(stepInertia);
    };

    const onWheel = (e: WheelEvent) => {
      if (
        pausedRef.current ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        coarseQuery.matches ||
        reducedQuery.matches
      ) {
        return;
      }

      // Allow horizontal trackpad gestures or nested scrollable containers
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaY) < 4) {
        return;
      }
      if (canElementScrollNaturally(e.target, e.deltaY)) {
        return;
      }

      // Cancel any programmatic anchor glide if user takes over with wheel
      if (glideCancelFn) {
        glideCancelFn();
        glideCancelFn = null;
      }

      e.preventDefault();

      if (!inertiaActive) {
        recomputeScrollBounds();
        inertiaCurrentY = window.scrollY;
        inertiaTargetY = inertiaCurrentY;
      }

      let delta = e.deltaY;
      if (e.deltaMode === 1) {
        delta *= 38;
      } else if (e.deltaMode === 2) {
        delta *= cachedViewportHeight * 0.85;
      }

      // Cap extreme single-tick wheel spikes for composed cinematic pacing
      const clampedDelta = Math.max(-360, Math.min(360, delta));
      inertiaTargetY = Math.max(
        0,
        Math.min(cachedMaxScroll, inertiaTargetY + clampedDelta),
      );

      if (!inertiaActive) {
        inertiaActive = true;
        inertiaLastTs = 0;
        inertiaRafId = window.requestAnimationFrame(stepInertia);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "PageDown" ||
        e.key === "PageUp" ||
        e.key === "Home" ||
        e.key === "End" ||
        e.key === " "
      ) {
        stopInertiaLoop();
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown, { passive: true });

    return () => {
      stopInertiaLoop();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);
}

/* =========================================================================
   2. SHARED SINGLETON INTERSECTION OBSERVER (ZERO PER-CARD OBSERVER BLOAT)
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
        threshold: 0.05,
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

    const fallbackTimer = window.setTimeout(() => {
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 1.1 && rect.bottom >= 0) {
        setVisible(true);
        listenerMap.delete(ref.current);
        observer.unobserve(ref.current);
      }
    }, 700);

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
   3. MASKED CINEMATIC TITLE REVEAL (LINE-BY-LINE GPU CLIP & TRANSLATE3D)
   ========================================================================= */
export interface MaskedTitleLine {
  text: string;
  accent?: boolean;
  italic?: boolean;
}

interface LiquidMaskedTitleProps {
  lines: readonly MaskedTitleLine[];
  id?: string;
  as?: "h1" | "h2";
  className?: string;
  baseDelayMs?: number;
}

export const LiquidMaskedTitle: React.FC<LiquidMaskedTitleProps> = ({
  lines,
  id,
  as: Tag = "h1",
  className = "",
  baseDelayMs = 0,
}) => {
  const ref = useRef<HTMLHeadingElement>(null);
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

    const timer = window.setTimeout(() => {
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 1.12 && rect.bottom >= 0) {
        setVisible(true);
        listenerMap.delete(ref.current);
        observer.unobserve(ref.current);
      }
    }, 320);

    return () => {
      window.clearTimeout(timer);
      listenerMap.delete(el);
      observer.unobserve(el);
    };
  }, [visible]);

  return (
    <Tag
      ref={ref}
      id={id}
      className={`lg-masked-heading ${className}`.trim()}
      data-visible={visible}
    >
      {lines.map((line, index) => (
        <span key={`${line.text}-${index}`} className="lg-mask-row">
          <span
            className={[
              "lg-mask-inner",
              line.accent ? "lg-mask-inner--accent" : "",
              line.italic ? "lg-mask-inner--italic" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            style={
              {
                "--lg-line-delay": `${baseDelayMs + index * 95}ms`,
              } as React.CSSProperties
            }
          >
            {line.text}
          </span>
        </span>
      ))}
    </Tag>
  );
};

/* =========================================================================
   4. ZERO-REFLOW GPU PARALLAX LAYER (SYNCED WITH SHARED RAF SCROLL BUS)
   ========================================================================= */
interface LiquidParallaxLayerProps {
  children: React.ReactNode;
  offsetPx?: number;
  scaleFrom?: number;
  scaleTo?: number;
  className?: string;
}

export const LiquidParallaxLayer: React.FC<LiquidParallaxLayerProps> = ({
  children,
  offsetPx = 28,
  scaleFrom = 1,
  scaleTo = 1,
  className = "",
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<{ top: number; height: number }>({ top: 0, height: 400 });

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const isMobile = window.matchMedia("(max-width: 768px)").matches;
    const effectiveOffset = isMobile ? offsetPx * 0.42 : offsetPx;

    const measure = () => {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      anchorRef.current = {
        top: rect.top + window.scrollY,
        height: Math.max(1, rect.height),
      };
    };

    const onFrame = (frame: LiquidScrollFrame) => {
      const inner = innerRef.current;
      if (!inner) return;
      const { top, height } = anchorRef.current;
      const viewTop = frame.scrollY;
      const viewBottom = viewTop + frame.viewportHeight;

      // Skip offscreen elements with generous preload margin
      if (top + height < viewTop - 280 || top > viewBottom + 280) return;

      const centerOffset =
        (top + height * 0.5 - (viewTop + frame.viewportHeight * 0.5)) /
        Math.max(1, frame.viewportHeight);
      const clamped = Math.max(-1, Math.min(1, centerOffset));

      const translateY = clamped * effectiveOffset;
      const tNorm = (1 - clamped) * 0.5; // 0 entering bottom -> 1 exiting top
      const scale = scaleFrom + (scaleTo - scaleFrom) * Math.max(0, Math.min(1, tNorm));

      if (scaleFrom !== 1 || scaleTo !== 1) {
        inner.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0) scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`;
      } else {
        inner.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0)`;
      }
    };

    return subscribeLiquidScroll(onFrame, measure);
  }, [offsetPx, scaleFrom, scaleTo]);

  return (
    <div ref={wrapRef} className={`lg-parallax-wrap ${className}`.trim()}>
      <div ref={innerRef} className="lg-parallax-inner">
        {children}
      </div>
    </div>
  );
};

/* =========================================================================
   5. SUBTLE SVG OPTICAL REFRACTION & SPECULAR CAUSTIC DEFINITIONS
   ========================================================================= */
export const LiquidRefractionDefs: React.FC = () => (
  <svg
    className="lg-svg-defs"
    width="0"
    height="0"
    viewBox="0 0 0 0"
    aria-hidden="true"
    focusable="false"
  >
    <defs>
      <linearGradient id="lg-specular-bevel" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.46" />
        <stop offset="28%" stopColor="#f3c98b" stopOpacity="0.22" />
        <stop offset="64%" stopColor="#8ec5ff" stopOpacity="0.18" />
        <stop offset="100%" stopColor="#ffffff" stopOpacity="0.03" />
      </linearGradient>
      <filter id="lg-caustic-refraction" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.018 0.032"
          numOctaves="2"
          seed="7"
          result="causticNoise"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="causticNoise"
          scale="5"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </defs>
  </svg>
);

export const LiquidRefractionRim: React.FC = () => (
  <svg
    className="lg-refraction-svg"
    viewBox="0 0 400 180"
    preserveAspectRatio="none"
    aria-hidden="true"
    focusable="false"
  >
    <path
      d="M 2 92 Q 86 6 248 4 T 398 54"
      fill="none"
      stroke="url(#lg-specular-bevel)"
      strokeWidth="1.6"
      filter="url(#lg-caustic-refraction)"
    />
  </svg>
);

/* =========================================================================
   6. MULTI-LAYERED LIQUID GLASS SURFACE + CURSOR SHEEN (--mouse-x/--mouse-y)
      & OPTIONAL DESKTOP 3D PERSPECTIVE TILT
   ========================================================================= */
interface LiquidGlassSurfaceProps extends React.HTMLAttributes<HTMLElement> {
  as?: "div" | "article" | "section" | "footer" | "button" | "header" | "nav" | "aside";
  interactive?: boolean;
  flat?: boolean;
  elevated?: boolean;
  tilt?: boolean;
  maxTiltDeg?: number;
  refractionRim?: boolean;
  type?: "button" | "submit" | "reset";
}

export const LiquidGlassSurface: React.FC<LiquidGlassSurfaceProps> = ({
  as: Tag = "div",
  interactive = false,
  flat = false,
  elevated = false,
  tilt = false,
  maxTiltDeg = 4.2,
  refractionRim = false,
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
      if (tilt) {
        node.dataset.tilting = "true";
      }
    },
    [onPointerEnter, tilt],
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
        const width = Math.max(1, rect.width);
        const height = Math.max(1, rect.height);
        const localX = coordsRef.current.x - rect.left;
        const localY = coordsRef.current.y - rect.top;

        const pxX = `${localX.toFixed(0)}px`;
        const pxY = `${localY.toFixed(0)}px`;
        node.style.setProperty("--mouse-x", pxX);
        node.style.setProperty("--mouse-y", pxY);
        node.style.setProperty("--sheen-x", pxX);
        node.style.setProperty("--sheen-y", pxY);

        if (tilt && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          const normX = Math.max(-0.5, Math.min(0.5, localX / width - 0.5));
          const normY = Math.max(-0.5, Math.min(0.5, localY / height - 0.5));
          const rotateY = normX * maxTiltDeg * 2;
          const rotateX = -normY * maxTiltDeg * 2;
          node.style.setProperty("--tilt-rx", `${rotateX.toFixed(2)}deg`);
          node.style.setProperty("--tilt-ry", `${rotateY.toFixed(2)}deg`);
        }
      });
    },
    [onPointerMove, tilt, maxTiltDeg],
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
      const node = elRef.current;
      if (node) {
        node.style.setProperty("--sheen-alpha", "0");
        if (tilt) {
          delete node.dataset.tilting;
          node.style.setProperty("--tilt-rx", "0deg");
          node.style.setProperty("--tilt-ry", "0deg");
        }
      }
    },
    [onPointerLeave, tilt],
  );

  const combinedClassName = [
    "lg-surface",
    "lg-sheen",
    flat ? "lg-surface--flat" : "",
    elevated ? "lg-surface--elevated" : "",
    interactive ? "lg-surface--interactive" : "",
    tilt ? "lg-surface--tilt" : "",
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
      {refractionRim && <LiquidRefractionRim />}
      {children}
    </Component>
  );
};

/* =========================================================================
   7. REUSABLE LIQUID GLASS SECTION PILL, SPRING MODAL & STUDIO DRAWER
   ========================================================================= */
interface LiquidSectionPillProps {
  chapterCode?: string;
  label: string;
  tone?: "emerald" | "tungsten" | "moonlight";
  className?: string;
}

export const LiquidSectionPill: React.FC<LiquidSectionPillProps> = ({
  chapterCode,
  label,
  tone = "tungsten",
  className = "",
}) => (
  <div className={`lg-eyebrow lg-eyebrow--${tone} ${className}`.trim()}>
    <span className={`lg-status-dot lg-status-dot--${tone}`} aria-hidden="true" />
    {chapterCode && <span className="lg-eyebrow-code">{chapterCode}</span>}
    <span>{label}</span>
  </div>
);

interface LiquidGlassModalProps {
  open: boolean;
  onClose: () => void;
  ariaLabel?: string;
  children: React.ReactNode;
  wide?: boolean;
}

export const LiquidGlassModal: React.FC<LiquidGlassModalProps> = ({
  open,
  onClose,
  ariaLabel,
  children,
  wide = false,
}) => {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return;
    }
    if (mounted) {
      setClosing(true);
      const timer = window.setTimeout(() => {
        setMounted(false);
        setClosing(false);
      }, 240);
      return () => window.clearTimeout(timer);
    }
  }, [open, mounted]);

  if (!mounted) return null;

  return (
    <div
      className={`lg-modal-backdrop${closing ? " is-closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`lg-modal-sheet${wide ? " lg-modal-sheet--wide" : ""}${
          closing ? " is-closing" : ""
        }`}
        data-native-scroll="true"
      >
        <LiquidRefractionRim />
        {children}
      </div>
    </div>
  );
};

interface LiquidGlassDrawerProps {
  open: boolean;
  onClose: () => void;
  ariaLabel?: string;
  children: React.ReactNode;
}

export const LiquidGlassDrawer: React.FC<LiquidGlassDrawerProps> = ({
  open,
  onClose,
  ariaLabel = "Studio navigation drawer",
  children,
}) => {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return;
    }
    if (mounted) {
      setClosing(true);
      const timer = window.setTimeout(() => {
        setMounted(false);
        setClosing(false);
      }, 250);
      return () => window.clearTimeout(timer);
    }
  }, [open, mounted]);

  if (!mounted) return null;

  return (
    <div
      className={`lg-drawer-backdrop${closing ? " is-closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className={`lg-drawer-sheet${closing ? " is-closing" : ""}`}
        data-native-scroll="true"
      >
        <div className="lg-drawer-grabber" aria-hidden="true" />
        {children}
      </aside>
    </div>
  );
};

/* =========================================================================
   8. SMOOTH RAF ANCHOR NAVIGATION (SYNCED WITH INERTIA CONTROLLER)
   ========================================================================= */
export function scrollToSectionSmooth(sectionId: string): void {
  if (typeof window === "undefined") return;
  const target = document.getElementById(sectionId);
  if (!target) return;

  stopInertiaLoop();
  if (glideCancelFn) {
    glideCancelFn();
    glideCancelFn = null;
  }

  const headerOffset = sectionId === "top" ? 0 : 88;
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

  const startY = window.scrollY;
  const distance = targetY - startY;
  if (Math.abs(distance) < 4) return;

  const duration = Math.min(780, Math.max(400, Math.abs(distance) * 0.28));
  const startTime = performance.now();
  let glideRaf = 0;
  let cancelled = false;

  glideCancelFn = () => {
    cancelled = true;
    if (glideRaf) window.cancelAnimationFrame(glideRaf);
  };

  const easeOutQuint = (t: number) => 1 - Math.pow(1 - t, 5);

  const tick = (now: number) => {
    if (cancelled) return;
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / duration);
    const eased = easeOutQuint(progress);
    const nextY = startY + distance * eased;
    inertiaCurrentY = nextY;
    inertiaTargetY = nextY;
    window.scrollTo(0, nextY);
    broadcastScrollFrame(nextY, now);
    if (progress < 1) {
      glideRaf = window.requestAnimationFrame(tick);
    } else {
      glideCancelFn = null;
    }
  };

  glideRaf = window.requestAnimationFrame(tick);
}
