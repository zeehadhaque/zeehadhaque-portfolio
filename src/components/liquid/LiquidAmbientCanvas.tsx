import React, { useEffect, useRef } from "react";

export type LiquidThemeId = "obsidian" | "prism" | "amber";

export type PortfolioChapterId = "top" | "films" | "craft" | "upcoming" | "horizon";

interface LiquidAmbientCanvasProps {
  paused?: boolean;
  onChapterChange?: (chapter: PortfolioChapterId) => void;
}

const CHAPTER_IDS: readonly PortfolioChapterId[] = [
  "top",
  "films",
  "craft",
  "upcoming",
  "horizon",
];

/**
 * Deep atmospheric dark canvas with slow GPU-composited ambient aurora layers.
 * Moves strictly via `transform: translate3d(...)` and `scaleX(...)` with cached
 * scroll metrics so glass cards visibly refract color and depth at 60/120fps
 * with zero layout reflows.
 */
export const LiquidAmbientCanvas: React.FC<LiquidAmbientCanvasProps> = ({
  paused = false,
  onChapterChange,
}) => {
  const orb1Ref = useRef<HTMLDivElement>(null);
  const orb2Ref = useRef<HTMLDivElement>(null);
  const orb3Ref = useRef<HTMLDivElement>(null);
  const orb4Ref = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    let chapterOffsets: { id: PortfolioChapterId; top: number }[] = [];
    let currentChapter: PortfolioChapterId = "top";
    let targetY = window.scrollY;
    let smoothY = targetY;
    let rafId = 0;
    let isAnimating = false;

    const measureAnchors = () => {
      maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const scrollTop = window.scrollY;
      chapterOffsets = CHAPTER_IDS.map((id) => {
        const el = document.getElementById(id);
        const top = el ? el.getBoundingClientRect().top + scrollTop : 0;
        return { id, top };
      });
    };

    const applyTransforms = (y: number) => {
      const ratio = Math.min(1, Math.max(0, y / maxScroll));

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }

      // Resolve active navigation chapter without querying layout during scroll
      if (onChapterChange && chapterOffsets.length > 0) {
        const probe = y + window.innerHeight * 0.34;
        let nextChapter: PortfolioChapterId = "top";
        for (let i = 0; i < chapterOffsets.length; i++) {
          if (probe >= chapterOffsets[i].top) {
            nextChapter = chapterOffsets[i].id;
          }
        }
        if (nextChapter !== currentChapter) {
          currentChapter = nextChapter;
          onChapterChange(nextChapter);
        }
      }

      if (reducedQuery.matches) return;

      // GPU-composited translate3d parallax across the 4 refraction aurora layers
      const shift1Y = ratio * -140;
      const shift1X = Math.sin(ratio * Math.PI) * 56;
      const shift2Y = ratio * -210;
      const shift2X = Math.cos(ratio * Math.PI) * -48;
      const shift3Y = ratio * 130;
      const shift3X = Math.sin(ratio * Math.PI * 1.5) * -60;
      const shift4Y = Math.sin(ratio * Math.PI * 2) * -85;
      const shift4X = (ratio - 0.5) * 110;

      if (orb1Ref.current) {
        orb1Ref.current.style.transform = `translate3d(${shift1X.toFixed(1)}px, ${shift1Y.toFixed(1)}px, 0)`;
      }
      if (orb2Ref.current) {
        orb2Ref.current.style.transform = `translate3d(${shift2X.toFixed(1)}px, ${shift2Y.toFixed(1)}px, 0)`;
      }
      if (orb3Ref.current) {
        orb3Ref.current.style.transform = `translate3d(${shift3X.toFixed(1)}px, ${shift3Y.toFixed(1)}px, 0)`;
      }
      if (orb4Ref.current) {
        orb4Ref.current.style.transform = `translate3d(${shift4X.toFixed(1)}px, ${shift4Y.toFixed(1)}px, 0)`;
      }
    };

    const step = () => {
      if (pausedRef.current || document.hidden) {
        isAnimating = false;
        return;
      }

      if (reducedQuery.matches) {
        smoothY = targetY;
        applyTransforms(smoothY);
        isAnimating = false;
        return;
      }

      const delta = targetY - smoothY;
      if (Math.abs(delta) < 0.35) {
        smoothY = targetY;
        applyTransforms(smoothY);
        isAnimating = false;
        return;
      }

      smoothY += delta * 0.16;
      applyTransforms(smoothY);
      rafId = window.requestAnimationFrame(step);
    };

    const scheduleStep = () => {
      targetY = window.scrollY;
      if (!isAnimating && !pausedRef.current && !document.hidden) {
        isAnimating = true;
        rafId = window.requestAnimationFrame(step);
      }
    };

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        measureAnchors();
        applyTransforms(window.scrollY);
      }, 120);
    };

    measureAnchors();
    applyTransforms(window.scrollY);

    let ro: ResizeObserver | null = null;
    if ("ResizeObserver" in window) {
      ro = new ResizeObserver(onResize);
      ro.observe(document.body);
    }

    window.addEventListener("scroll", scheduleStep, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      if (ro) ro.disconnect();
      window.removeEventListener("scroll", scheduleStep);
      window.removeEventListener("resize", onResize);
    };
  }, [onChapterChange]);

  return (
    <>
      <div className="lg-ambient-stage" aria-hidden="true">
        <div ref={orb1Ref} className="lg-aurora-layer lg-aurora-layer--1" />
        <div ref={orb2Ref} className="lg-aurora-layer lg-aurora-layer--2" />
        <div ref={orb3Ref} className="lg-aurora-layer lg-aurora-layer--3" />
        <div ref={orb4Ref} className="lg-aurora-layer lg-aurora-layer--4" />
        <div className="lg-ambient-vignette" />
      </div>
      <div ref={progressRef} className="lg-scroll-progress" aria-hidden="true" />
    </>
  );
};

export function transitionLiquidTheme(
  nextTheme: LiquidThemeId,
  clientX: number,
  clientY: number,
  onApply: (theme: LiquidThemeId) => void,
): void {
  const xPct = ((clientX / Math.max(1, window.innerWidth)) * 100).toFixed(1);
  const yPct = ((clientY / Math.max(1, window.innerHeight)) * 100).toFixed(1);
  document.documentElement.style.setProperty("--lg-ripple-x", `${xPct}%`);
  document.documentElement.style.setProperty("--lg-ripple-y", `${yPct}%`);

  const commit = () => {
    document.documentElement.setAttribute("data-lg-theme", nextTheme);
    onApply(nextTheme);
  };

  const doc = document as Document & {
    startViewTransition?: (callback: () => void) => void;
  };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (typeof doc.startViewTransition === "function" && !reduced) {
    doc.startViewTransition(commit);
  } else {
    commit();
  }
}
