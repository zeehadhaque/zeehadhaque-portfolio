import React, { useEffect, useRef, useState } from "react";
import {
  subscribeLiquidScroll,
  type LiquidScrollFrame,
} from "./LiquidScrollEngine";

export type LiquidThemeId = "obsidian" | "prism" | "amber";

export type PortfolioChapterId = "top" | "films" | "craft" | "upcoming" | "horizon";

interface LiquidAmbientCanvasProps {
  paused?: boolean;
  onChapterChange?: (chapter: PortfolioChapterId) => void;
  onScrollProgress?: (progress: number) => void;
}

const CHAPTER_IDS: readonly PortfolioChapterId[] = [
  "top",
  "films",
  "craft",
  "upcoming",
  "horizon",
];

interface BokehMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  depth: number;
  baseAlpha: number;
  phase: number;
  phaseSpeed: number;
  warm: boolean;
}

function createBokehSprite(r: number, g: number, b: number): HTMLCanvasElement {
  const sprite = document.createElement("canvas");
  sprite.width = 64;
  sprite.height = 64;
  const sctx = sprite.getContext("2d");
  if (!sctx) return sprite;

  const grad = sctx.createRadialGradient(32, 32, 1.5, 32, 32, 30);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.95)`);
  grad.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, 0.42)`);
  grad.addColorStop(0.7, `rgba(${r}, ${g}, ${b}, 0.10)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

  sctx.fillStyle = grad;
  sctx.beginPath();
  sctx.arc(32, 32, 30, 0, Math.PI * 2);
  sctx.fill();
  return sprite;
}

/**
 * Deep obsidian cinema stage with:
 * 1. Scroll-reactive aurora glows & section-toned warm tungsten / cool moonlight washes
 * 2. Horizontal anamorphic lens flare streaks (GPU translate3d + opacity)
 * 3. Lightweight Canvas2D floating projector dust & bokeh depth particles (auto-paused when hidden)
 * 4. Ultra-lightweight 35mm animated cinema film-grain overlay (pointer-events: none)
 * 5. Thin glowing cinema-scroll progress bar
 */
export const LiquidAmbientCanvas: React.FC<LiquidAmbientCanvasProps> = ({
  paused = false,
  onChapterChange,
  onScrollProgress,
}) => {
  const [stageChapter, setStageChapter] = useState<PortfolioChapterId>("top");
  const orb1Ref = useRef<HTMLDivElement>(null);
  const orb2Ref = useRef<HTMLDivElement>(null);
  const orb3Ref = useRef<HTMLDivElement>(null);
  const orb4Ref = useRef<HTMLDivElement>(null);
  const flareTungstenRef = useRef<HTMLDivElement>(null);
  const flareMoonlightRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const bokehCanvasRef = useRef<HTMLCanvasElement>(null);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const scrollVelocityRef = useRef(0);
  const onChapterChangeRef = useRef(onChapterChange);
  onChapterChangeRef.current = onChapterChange;
  const onScrollProgressRef = useRef(onScrollProgress);
  onScrollProgressRef.current = onScrollProgress;

  // 1. Unified Scroll-Reactive Aurora, Anamorphic Flares, Chapter Tracking & Progress Bar
  useEffect(() => {
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let chapterOffsets: { id: PortfolioChapterId; top: number }[] = [];
    let currentChapter: PortfolioChapterId = "top";

    const measureChapters = () => {
      const scrollTop = window.scrollY;
      chapterOffsets = CHAPTER_IDS.map((id) => {
        const el = document.getElementById(id);
        const top = el ? el.getBoundingClientRect().top + scrollTop : 0;
        return { id, top };
      });
    };

    const handleScrollFrame = (frame: LiquidScrollFrame) => {
      const ratio = frame.progress;
      scrollVelocityRef.current = frame.velocity;

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }

      onScrollProgressRef.current?.(ratio);

      if (chapterOffsets.length > 0) {
        const probe = frame.scrollY + frame.viewportHeight * 0.36;
        let nextChapter: PortfolioChapterId = "top";
        for (let i = 0; i < chapterOffsets.length; i++) {
          if (probe >= chapterOffsets[i].top) {
            nextChapter = chapterOffsets[i].id;
          }
        }
        if (nextChapter !== currentChapter) {
          currentChapter = nextChapter;
          setStageChapter(nextChapter);
          onChapterChangeRef.current?.(nextChapter);
        }
      }

      if (reducedQuery.matches || pausedRef.current || document.hidden) return;

      // GPU-only translate3d parallax across the 4 aurora refraction fields
      const shift1Y = ratio * -155;
      const shift1X = Math.sin(ratio * Math.PI) * 62;
      const shift2Y = ratio * -225;
      const shift2X = Math.cos(ratio * Math.PI) * -54;
      const shift3Y = ratio * 140;
      const shift3X = Math.sin(ratio * Math.PI * 1.5) * -68;
      const shift4Y = Math.sin(ratio * Math.PI * 2) * -92;
      const shift4X = (ratio - 0.5) * 124;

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

      // Scroll-reactive anamorphic horizontal lens flares (Panavision warm tungsten + cool moonlight)
      if (flareTungstenRef.current) {
        const flare1X = (0.5 - ratio) * 150;
        const flare1Y = Math.sin(ratio * Math.PI * 1.4) * 44;
        const flare1Alpha = 0.42 + Math.sin(ratio * Math.PI) * 0.34;
        flareTungstenRef.current.style.transform = `translate3d(${flare1X.toFixed(1)}px, ${flare1Y.toFixed(1)}px, 0) scaleX(${(1 + Math.sin(ratio * Math.PI) * 0.16).toFixed(3)})`;
        flareTungstenRef.current.style.opacity = flare1Alpha.toFixed(3);
      }

      if (flareMoonlightRef.current) {
        const flare2X = (ratio - 0.5) * 170;
        const flare2Y = Math.cos(ratio * Math.PI * 1.2) * -38;
        const flare2Alpha = 0.38 + Math.cos(ratio * Math.PI * 0.9) * 0.28;
        flareMoonlightRef.current.style.transform = `translate3d(${flare2X.toFixed(1)}px, ${flare2Y.toFixed(1)}px, 0) scaleX(${(1.04 + Math.cos(ratio * Math.PI) * 0.12).toFixed(3)})`;
        flareMoonlightRef.current.style.opacity = Math.max(0.14, flare2Alpha).toFixed(3);
      }
    };

    return subscribeLiquidScroll(handleScrollFrame, measureChapters);
  }, []);

  // 2. Lightweight Canvas2D Floating Projector Dust & Bokeh Depth Engine
  useEffect(() => {
    const canvas = bokehCanvasRef.current;
    if (!canvas || typeof window === "undefined") return;

    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedQuery.matches) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const warmSprite = createBokehSprite(243, 200, 134); // Warm 3200K Tungsten
    const coolSprite = createBokehSprite(142, 198, 255); // Cool 5600K Moonlight

    let width = 1;
    let height = 1;
    let dpr = 1;
    let motes: BokehMote[] = [];
    let rafId = 0;
    let running = false;
    let lastTs = 0;

    const initParticles = () => {
      const isMobile = window.innerWidth <= 768;
      dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.2 : 1.5);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = isMobile ? 14 : 34;
      motes = Array.from({ length: targetCount }, (_, i) => {
        // 3 depth planes: far dust (0.35), mid motes (0.65), near soft bokeh (1.0)
        const tier = i % 6 === 0 ? 1.0 : i % 3 === 0 ? 0.65 : 0.35;
        const size =
          tier === 1.0
            ? 24 + (i % 5) * 9
            : tier === 0.65
              ? 8 + (i % 4) * 3.5
              : 3.2 + (i % 3) * 1.6;
        return {
          x: ((i * 137.5) % 100) * 0.01 * width,
          y: ((i * 73.1) % 100) * 0.01 * height,
          vx: ((i % 2 === 0 ? 1 : -1) * (4 + (i % 5) * 1.8)) * tier,
          vy: -(5 + (i % 4) * 2.4) * tier,
          size,
          depth: tier,
          baseAlpha:
            tier === 1.0 ? 0.11 : tier === 0.65 ? 0.20 : 0.28,
          phase: i * 0.9,
          phaseSpeed: 0.45 + (i % 4) * 0.18,
          warm: i % 2 === 0,
        };
      });
    };

    const renderFrame = (now: number) => {
      if (!running || document.hidden || pausedRef.current || reducedQuery.matches) {
        running = false;
        rafId = 0;
        return;
      }

      const dt =
        lastTs > 0 ? Math.min(0.05, Math.max(0.005, (now - lastTs) / 1000)) : 1 / 60;
      lastTs = now;

      ctx.clearRect(0, 0, width, height);

      // Gentle counter-drift from scroll velocity (capped so fast flicks stay silky)
      const scrollDrift = Math.max(-180, Math.min(180, scrollVelocityRef.current * 0.055));

      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.phase += m.phaseSpeed * dt;
        const sway = Math.sin(m.phase) * 7 * m.depth;

        m.x += (m.vx + sway) * dt;
        m.y += (m.vy - scrollDrift * m.depth) * dt;

        const pad = m.size;
        if (m.x < -pad) m.x = width + pad;
        else if (m.x > width + pad) m.x = -pad;

        if (m.y < -pad) m.y = height + pad;
        else if (m.y > height + pad) m.y = -pad;

        const twinkle = 0.74 + 0.26 * Math.sin(m.phase * 1.3);
        ctx.globalAlpha = m.baseAlpha * twinkle;
        ctx.drawImage(
          m.warm ? warmSprite : coolSprite,
          m.x - m.size * 0.5,
          m.y - m.size * 0.5,
          m.size,
          m.size,
        );
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const startLoop = () => {
      if (running || document.hidden || pausedRef.current || reducedQuery.matches) return;
      running = true;
      lastTs = 0;
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const stopLoop = () => {
      running = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        initParticles();
      }, 160);
    };

    initParticles();
    startLoop();

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("resize", onResize, { passive: true });
    reducedQuery.addEventListener("change", onVisibilityChange);

    return () => {
      stopLoop();
      window.clearTimeout(resizeTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", onResize);
      reducedQuery.removeEventListener("change", onVisibilityChange);
    };
  }, [paused]);

  return (
    <>
      <div
        className="lg-ambient-stage"
        data-chapter={stageChapter}
        aria-hidden="true"
      >
        {/* Section-reactive deep atmospheric tone wash (pure GPU opacity crossfades) */}
        <div className="lg-tone-wash lg-tone-wash--tungsten" />
        <div className="lg-tone-wash lg-tone-wash--moonlight" />

        {/* 4 Refractive Aurora Depth Orbs */}
        <div ref={orb1Ref} className="lg-aurora-layer lg-aurora-layer--1" />
        <div ref={orb2Ref} className="lg-aurora-layer lg-aurora-layer--2" />
        <div ref={orb3Ref} className="lg-aurora-layer lg-aurora-layer--3" />
        <div ref={orb4Ref} className="lg-aurora-layer lg-aurora-layer--4" />

        {/* Horizontal Anamorphic Cinema Lens Flares */}
        <div
          ref={flareTungstenRef}
          className="lg-anamorphic-flare lg-anamorphic-flare--tungsten"
        />
        <div
          ref={flareMoonlightRef}
          className="lg-anamorphic-flare lg-anamorphic-flare--moonlight"
        />

        {/* Lightweight Canvas2D Floating Projector Dust & Bokeh Particles */}
        <canvas ref={bokehCanvasRef} className="lg-bokeh-canvas" />

        {/* Ultra-Lightweight 35mm Animated Cinema Film-Grain Overlay */}
        <div className="lg-film-grain" />

        {/* Cinema Horizon Vignette */}
        <div className="lg-ambient-vignette" />
      </div>

      {/* Thin Glowing Cinema-Scroll Progress Bar */}
      <div className="lg-scroll-progress-track" aria-hidden="true">
        <div ref={progressRef} className="lg-scroll-progress" />
      </div>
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
