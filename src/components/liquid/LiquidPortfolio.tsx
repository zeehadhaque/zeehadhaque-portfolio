import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { VideoRecord } from "../../data/videoArchive";
import type { SiteIdentity } from "../../types/content";
import {
  LiquidAmbientCanvas,
  transitionLiquidTheme,
  type LiquidThemeId,
  type PortfolioChapterId,
} from "./LiquidAmbientCanvas";
import {
  LiquidGlassSurface,
  LiquidReveal,
  scrollToSectionSmooth,
} from "./LiquidScrollEngine";

export interface PortfolioUpcomingItem {
  number: string;
  title: string;
  genre: string;
  status?: string;
  logline?: string;
  teaserVideoId?: string;
}

export interface PortfolioChannelLink {
  id: string;
  label: string;
  handle: string;
  url: string;
}

export interface CraftMonolith {
  id: string;
  title: string;
  numeral: string;
  quote: string;
  description: string;
  techniques: readonly string[];
}

interface LiquidPortfolioProps {
  portraitSrc: string;
  locationPortraitSrc: string;
  identity: SiteIdentity;
  films: readonly VideoRecord[];
  monoliths: readonly CraftMonolith[];
  upcoming: readonly PortfolioUpcomingItem[];
  links: readonly PortfolioChannelLink[];
  renderAcademy: (onClose: () => void) => React.ReactNode;
  renderZeeAI: (onClose: () => void) => React.ReactNode;
  renderContact: (onClose: () => void) => React.ReactNode;
  onToggleAudio?: () => boolean | void;
}

type FilmFilterId = "all" | "shorts" | "teasers" | "vertical";
type ActivePortalId = "academy" | "zeeai" | "contact" | null;

const THEMES: readonly LiquidThemeId[] = ["obsidian", "prism", "amber"];
const THEME_LABELS: Record<LiquidThemeId, string> = {
  obsidian: "Obsidian",
  prism: "Prism",
  amber: "Amber",
};

const OPENING_VIDEO_URL =
  "https://d2ol7oe51mr4n9.cloudfront.net/user_3Imlk1fsuAR1ZpLu8sONWfKfXWQ/ce9fe320-661e-4c11-ba00-9581c49fa088.mp4";

/* Crisp 1.75px Apple-style inline icons (zero icon-bundle drift) */
function IconPlay({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5.5v13l11-6.5-11-6.5z" />
    </svg>
  );
}

function IconFilm({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2.5" y="4" width="19" height="16" rx="3" />
      <path d="M7 4v16M17 4v16M2.5 9h4.5M17 9h4.5M2.5 15h4.5M17 15h4.5" />
    </svg>
  );
}

function IconAperture({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.5" />
      <path d="m14.31 8 5.74 9.94M9.69 8h11.48M7.38 12l5.74-9.94M9.69 16 3.95 6.06M14.31 16H2.83m13.79-4-5.74 9.94" />
    </svg>
  );
}

function IconLayers({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m12 3 9 5-9 5-9-5 9-5z" />
      <path d="m3 12 9 5 9-5" />
      <path d="m3 16.5 9 5 9-5" />
    </svg>
  );
}

function IconAcademy({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m22 10-10-5-10 5 10 5 10-5z" />
      <path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
    </svg>
  );
}

function IconSpark({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6-5.6-1.9 5.6-1.9L12 3z" />
      <path d="M19 16l.8 2.2 2.2.8-2.2.8L19 22l-.8-2.2-2.2-.8 2.2-.8L19 16z" />
    </svg>
  );
}

function IconMail({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
    </svg>
  );
}

function IconSound({ on, size = 15 }: { on: boolean; size?: number }) {
  return on ? (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M11 5 6 9H3v6h3l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  ) : (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M11 5 6 9H3v6h3l5 4V5z" />
      <path d="m22 9-6 6M16 9l6 6" />
    </svg>
  );
}

function IconArrowUpRight({ size = 13 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  );
}

export const LiquidPortfolio: React.FC<LiquidPortfolioProps> = ({
  portraitSrc,
  locationPortraitSrc,
  identity,
  films,
  monoliths,
  upcoming,
  links,
  renderAcademy,
  renderZeeAI,
  renderContact,
  onToggleAudio,
}) => {
  const [theme, setTheme] = useState<LiquidThemeId>("obsidian");
  const [activeChapter, setActiveChapter] = useState<PortfolioChapterId>("top");
  const [filmFilter, setFilmFilter] = useState<FilmFilterId>("all");
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [activeFilm, setActiveFilm] = useState<VideoRecord | null>(null);
  const [activePortal, setActivePortal] = useState<ActivePortalId>(null);

  const [introOpen, setIntroOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return false;
    }
    try {
      if (window.sessionStorage.getItem("zee-intro-seen") === "1") return false;
      window.sessionStorage.setItem("zee-intro-seen", "1");
    } catch {
      /* sessionStorage unavailable */
    }
    return true;
  });
  const [introClosing, setIntroClosing] = useState(false);
  const [introMuted, setIntroMuted] = useState(true);
  const introVideoRef = useRef<HTMLVideoElement>(null);

  const overlayOpen = Boolean(activeFilm || activePortal || introOpen);

  const closeIntro = useCallback(() => {
    setIntroClosing(true);
    window.setTimeout(() => {
      setIntroOpen(false);
      setIntroClosing(false);
    }, 560);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-lg-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!overlayOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (introOpen) {
          closeIntro();
        } else {
          setActiveFilm(null);
          setActivePortal(null);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [overlayOpen, introOpen, closeIntro]);

  const replayIntro = useCallback(() => {
    setIntroClosing(false);
    setIntroMuted(true);
    setIntroOpen(true);
  }, []);

  const toggleIntroSound = async () => {
    const vid = introVideoRef.current;
    if (!vid) return;
    const nextMuted = !vid.muted;
    vid.muted = nextMuted;
    setIntroMuted(nextMuted);
    if (!nextMuted) {
      try {
        await vid.play();
      } catch {
        vid.muted = true;
        setIntroMuted(true);
      }
    }
  };

  const handleCycleTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    transitionLiquidTheme(next, e.clientX, e.clientY, setTheme);
  };

  const handleToggleAudio = () => {
    const result = onToggleAudio?.();
    if (typeof result === "boolean") {
      setAudioEnabled(result);
    } else {
      setAudioEnabled((prev) => !prev);
    }
  };

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    sectionId: PortfolioChapterId,
  ) => {
    e.preventDefault();
    setActiveChapter(sectionId);
    scrollToSectionSmooth(sectionId);
  };

  const filteredFilms = useMemo(() => {
    if (filmFilter === "all") return films;
    if (filmFilter === "vertical") {
      return films.filter((f) => Boolean(f.isShort));
    }
    if (filmFilter === "shorts") {
      return films.filter(
        (f) =>
          f.contentType === "Released Short Film" ||
          f.contentType === "Part 1" ||
          f.contentType === "Part 2" ||
          f.contentType === "Full Film",
      );
    }
    return films.filter(
      (f) =>
        f.contentType === "Trailer" ||
        f.contentType === "Teaser" ||
        f.contentType === "Announcement" ||
        f.contentType === "Title Teaser",
    );
  }, [films, filmFilter]);

  const openTeaserById = useCallback(
    (videoId: string) => {
      const match = films.find((f) => f.videoId === videoId || f.id === videoId);
      if (match) setActiveFilm(match);
    },
    [films],
  );

  return (
    <>
      {/* Deep Atmospheric Dark Canvas + Slow GPU translate3d Aurora Refraction */}
      <LiquidAmbientCanvas
        paused={overlayOpen}
        onChapterChange={setActiveChapter}
      />

      {/* Original 15-Second Director's Entrance Film */}
      {introOpen && (
        <div
          className={`lg-intro-overlay${introClosing ? " is-closing" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label="Zeehad Haque opening film sequence"
        >
          <div className="lg-intro-grid">
            <div className="lg-intro-left">
              <span className="lg-intro-kicker">THE DIRECTOR&apos;S ENTRANCE</span>
              <h2 className="lg-intro-title">
                ZEEHAD
                <em>HAQUE.</em>
              </h2>
              <p className="lg-hero-roles" style={{ margin: "10px 0 8px" }}>
                {identity.roles}
              </p>
              <span className="lg-intro-kicker">INDEPENDENT FILMMAKER · BANGLADESH</span>
            </div>

            <div className="lg-intro-video-vessel">
              <video
                ref={introVideoRef}
                src={OPENING_VIDEO_URL}
                autoPlay
                playsInline
                preload="auto"
                muted={introMuted}
                onEnded={closeIntro}
              />
              <span className="lg-intro-caption">ORIGINAL OPENING FILM · 15 SEC</span>
            </div>

            <div className="lg-intro-right">
              <span className="lg-intro-kicker">A NEW FRAME BEGINS</span>
              <p className="lg-intro-note">
                A filmmaker&apos;s entrance.
                <br />
                Then, the world behind the frame.
              </p>
              <div className="lg-intro-actions">
                <button
                  type="button"
                  className="lg-btn lg-btn--mono"
                  onClick={toggleIntroSound}
                >
                  <IconSound on={!introMuted} />
                  <span>{introMuted ? "Enable Audio" : "Mute Audio"}</span>
                </button>
                <button
                  type="button"
                  className="lg-btn lg-btn--primary lg-btn--mono"
                  onClick={closeIntro}
                >
                  <span>Enter Portfolio</span>
                  <IconArrowUpRight />
                </button>
              </div>
              <span className="lg-intro-kicker">GAZIPUR · DHAKA · BANGLADESH</span>
            </div>
          </div>

          <div className="lg-intro-footer">
            <span>ZEEHAD HAQUE</span>
            <span>THE FILMMAKER BEHIND THE FRAME</span>
            <span>24 FPS · ORIGINAL FILE</span>
          </div>
        </div>
      )}

      {/* Floating Liquid Glass Top Pill Navbar */}
      <header className="lg-header-shell">
        <nav className="lg-nav-pill" aria-label="Primary Navigation">
          <a
            href="#top"
            className="lg-brand"
            onClick={(e) => handleNavClick(e, "top")}
          >
            <span className="lg-brand-monogram" aria-hidden="true">
              ZH
            </span>
            <span className="lg-brand-text">
              <span className="lg-brand-name">ZEEHAD HAQUE</span>
              <span className="lg-brand-role">{identity.roles}</span>
            </span>
          </a>

          <div className="lg-nav-center">
            <a
              href="#films"
              className="lg-nav-link"
              data-active={activeChapter === "films"}
              onClick={(e) => handleNavClick(e, "films")}
            >
              Films ({films.length})
            </a>
            <a
              href="#craft"
              className="lg-nav-link"
              data-active={activeChapter === "craft"}
              onClick={(e) => handleNavClick(e, "craft")}
            >
              Craft
            </a>
            <a
              href="#upcoming"
              className="lg-nav-link"
              data-active={activeChapter === "upcoming"}
              onClick={(e) => handleNavClick(e, "upcoming")}
            >
              Upcoming ({upcoming.length})
            </a>
            <a
              href="#horizon"
              className="lg-nav-link"
              data-active={activeChapter === "horizon"}
              onClick={(e) => handleNavClick(e, "horizon")}
            >
              Channels
            </a>
            <a href="/about/" className="lg-nav-link">
              About
            </a>
            <a
              href="/epk/"
              className="lg-nav-link"
              target="_blank"
              rel="noopener noreferrer"
            >
              Press Kit
            </a>
          </div>

          <div className="lg-nav-right">
            <a href="/about/" className="lg-btn lg-btn--compact lg-show-mobile-only">
              About
            </a>
            <button
              type="button"
              className="lg-btn lg-btn--compact lg-hide-mobile"
              onClick={() => setActivePortal("academy")}
            >
              <IconAcademy size={15} />
              <span>Institute</span>
            </button>
            <button
              type="button"
              className="lg-btn lg-btn--compact lg-hide-mobile"
              onClick={() => setActivePortal("zeeai")}
            >
              <IconSpark size={15} />
              <span>ZEE AI</span>
            </button>
            <button
              type="button"
              className="lg-btn lg-btn--compact lg-btn--primary lg-hide-mobile"
              onClick={() => setActivePortal("contact")}
            >
              <span>Contact</span>
            </button>
            <button
              type="button"
              className="lg-btn lg-btn--compact"
              onClick={handleCycleTheme}
              title={`Atmosphere: ${THEME_LABELS[theme]} (click to shift)`}
              aria-label={`Shift atmosphere theme, current: ${THEME_LABELS[theme]}`}
            >
              <span className="lg-theme-dot" aria-hidden="true" />
              <span>{THEME_LABELS[theme]}</span>
            </button>
            <button
              type="button"
              className="lg-btn lg-btn--compact lg-icon-btn"
              onClick={handleToggleAudio}
              title={audioEnabled ? "Mute ambient audio" : "Enable ambient audio"}
              aria-label={audioEnabled ? "Mute ambient audio" : "Enable ambient audio"}
            >
              <IconSound on={audioEnabled} />
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile Floating Liquid Glass Bottom Pill Dock */}
      <div className="lg-mobile-dock-wrap">
        <nav className="lg-mobile-dock" aria-label="Mobile Quick Dock">
          <a
            href="#films"
            className="lg-dock-item"
            data-active={activeChapter === "films"}
            onClick={(e) => handleNavClick(e, "films")}
          >
            <IconFilm size={16} />
            <span>Films</span>
          </a>
          <a
            href="#craft"
            className="lg-dock-item"
            data-active={activeChapter === "craft"}
            onClick={(e) => handleNavClick(e, "craft")}
          >
            <IconAperture size={16} />
            <span>Craft</span>
          </a>
          <a
            href="#upcoming"
            className="lg-dock-item"
            data-active={activeChapter === "upcoming"}
            onClick={(e) => handleNavClick(e, "upcoming")}
          >
            <IconLayers size={16} />
            <span>Slate</span>
          </a>
          <button
            type="button"
            className="lg-dock-item"
            data-active={activePortal === "academy"}
            onClick={() => setActivePortal("academy")}
          >
            <IconAcademy size={16} />
            <span>Academy</span>
          </button>
          <button
            type="button"
            className="lg-dock-item"
            data-active={activePortal === "zeeai"}
            onClick={() => setActivePortal("zeeai")}
          >
            <IconSpark size={16} />
            <span>ZEE AI</span>
          </button>
          <button
            type="button"
            className="lg-dock-item"
            data-active={activePortal === "contact"}
            onClick={() => setActivePortal("contact")}
          >
            <IconMail size={16} />
            <span>Contact</span>
          </button>
        </nav>
      </div>

      <main id="top" className="lg-main">
        {/* =================================================================
            SECTION 01 // HERO & FILMMAKER IDENTITY
            ================================================================= */}
        <section className="lg-section lg-hero" aria-labelledby="hero-name">
          <div>
            <LiquidReveal variant="rise">
              <div className="lg-eyebrow">
                <span className="lg-status-dot" aria-hidden="true" />
                <span>Independent Filmmaker · {identity.location}</span>
              </div>
              <h1 id="hero-name" className="lg-hero-title">
                {identity.name.toUpperCase()}
              </h1>
              <p className="lg-hero-roles">{identity.roles}</p>
              <p className="lg-hero-quote">&ldquo;{identity.statement}&rdquo;</p>
              <p className="lg-lead">{identity.biography}</p>
              <p className="lg-birthline">{identity.birthIdentity}</p>
            </LiquidReveal>

            <LiquidReveal variant="rise" delayMs={80}>
              <div className="lg-cta-cluster">
                <a
                  href="#films"
                  className="lg-btn lg-btn--primary"
                  onClick={(e) => handleNavClick(e, "films")}
                >
                  <IconPlay size={14} />
                  <span>Explore Film Vault ({films.length})</span>
                </a>
                <button
                  type="button"
                  className="lg-btn"
                  onClick={replayIntro}
                >
                  <IconFilm size={15} />
                  <span>Opening Reel (15s)</span>
                </button>
                <button
                  type="button"
                  className="lg-btn"
                  onClick={() => setActivePortal("academy")}
                >
                  <IconAcademy size={15} />
                  <span>Filmmaking Institute</span>
                </button>
                <button
                  type="button"
                  className="lg-btn"
                  onClick={() => setActivePortal("zeeai")}
                >
                  <IconSpark size={15} />
                  <span>Talk to ZEE AI</span>
                </button>
                <button
                  type="button"
                  className="lg-btn"
                  onClick={() => setActivePortal("contact")}
                >
                  <IconMail size={15} />
                  <span>Direct Contact</span>
                </button>
              </div>

              <div className="lg-credential-strip" style={{ marginTop: 18 }}>
                <a href="/about/" className="lg-cred-badge">
                  <span>About Profile</span>
                  <IconArrowUpRight size={11} />
                </a>
                <a
                  href="/epk/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lg-cred-badge"
                >
                  <span>Electronic Press Kit</span>
                  <IconArrowUpRight size={11} />
                </a>
                <a
                  href="https://www.imdb.com/name/nm19082308/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lg-cred-badge"
                >
                  <span>IMDb · nm19082308</span>
                  <IconArrowUpRight size={11} />
                </a>
                <a
                  href="https://www.themoviedb.org/person/6603477-zeehad-haque"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lg-cred-badge"
                >
                  <span>TMDb · 6603477</span>
                  <IconArrowUpRight size={11} />
                </a>
                <a
                  href="https://www.wikidata.org/wiki/Q142020060"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lg-cred-badge"
                >
                  <span>Wikidata · Q142020060</span>
                  <IconArrowUpRight size={11} />
                </a>
              </div>
            </LiquidReveal>
          </div>

          <LiquidReveal variant="clip" delayMs={110}>
            <LiquidGlassSurface className="lg-portrait-card">
              <div className="lg-portrait-media">
                <img
                  src={portraitSrc}
                  alt="Zeehad Haque — Independent Filmmaker from Bangladesh"
                  width={800}
                  height={1000}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                />
              </div>
              <div className="lg-portrait-meta">
                <span>AUTEUR // ZEEHAD HAQUE</span>
                <span>24 FPS · SILENCE &amp; LIGHT</span>
              </div>
            </LiquidGlassSurface>
          </LiquidReveal>
        </section>

        {/* =================================================================
            SECTION 02 // THE SCREENING VAULT (ALL 8 VERIFIED FILMS)
            ================================================================= */}
        <section
          id="films"
          className="lg-section"
          aria-labelledby="films-heading"
        >
          <LiquidReveal variant="rise">
            <div className="lg-section-head">
              <div>
                <div className="lg-eyebrow">
                  <span className="lg-status-dot" aria-hidden="true" />
                  <span>Complete Filmography · {films.length} Verified Works</span>
                </div>
                <h2 id="films-heading" className="lg-section-title">
                  THE SCREENING VAULT
                </h2>
                <p className="lg-section-sub">
                  Original psychological short films, atmospheric trailers, and mobile-first
                  cinema studies directed, written, shot, and edited by Zeehad Haque.
                </p>
              </div>

              <div className="lg-filter-pills" role="tablist" aria-label="Filter filmography">
                {(
                  [
                    { id: "all", label: `All (${films.length})` },
                    { id: "shorts", label: "Short Films" },
                    { id: "teasers", label: "Trailers & Teasers" },
                    { id: "vertical", label: "Vertical Short" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={filmFilter === tab.id}
                    className="lg-filter-pill"
                    data-active={filmFilter === tab.id}
                    onClick={() => setFilmFilter(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </LiquidReveal>

          <div className="lg-film-grid">
            {filteredFilms.map((film, idx) => (
              <LiquidReveal key={film.id} variant="rise" delayMs={(idx % 3) * 55}>
                <LiquidGlassSurface
                  as="article"
                  flat
                  interactive
                  className="lg-film-card"
                  onClick={() => setActiveFilm(film)}
                >
                  <button
                    type="button"
                    className="lg-film-thumb"
                    aria-label={`Screen ${film.displayTitle}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveFilm(film);
                    }}
                  >
                    <img
                      src={film.thumbnail}
                      alt={film.displayTitle}
                      width={640}
                      height={360}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (film.officialThumbUrl && img.src !== film.officialThumbUrl) {
                          img.src = film.officialThumbUrl;
                        }
                      }}
                    />
                    <span className="lg-film-badge-top">{film.contentType}</span>
                    <span className="lg-film-runtime">{film.runtime}</span>
                    <span className="lg-play-trigger" aria-hidden="true">
                      <IconPlay size={17} />
                    </span>
                  </button>

                  <div className="lg-meta-row">
                    <span>{film.genre}</span>
                    <span>{film.year}</span>
                  </div>

                  <h3 className="lg-card-title">{film.displayTitle}</h3>
                  <p className="lg-card-copy">{film.description}</p>

                  <div className="lg-film-footer">
                    <span>{film.projectStatus}</span>
                    <span style={{ color: "var(--lg-accent)" }}>SCREEN NOW ▶</span>
                  </div>
                </LiquidGlassSurface>
              </LiquidReveal>
            ))}
          </div>
        </section>

        {/* =================================================================
            SECTION 03 // AUTEUR CRAFT, MONOLITHS & DIRECTOR'S SUITE
            ================================================================= */}
        <section
          id="craft"
          className="lg-section"
          aria-labelledby="craft-heading"
        >
          <LiquidReveal variant="rise">
            <div className="lg-section-head">
              <div>
                <div className="lg-eyebrow">
                  <span className="lg-status-dot" aria-hidden="true" />
                  <span>Visual Language · Mobile-First Cinema Discipline</span>
                </div>
                <h2 id="craft-heading" className="lg-section-title">
                  THE DIRECTOR&apos;S CRAFT &amp; SUITE
                </h2>
                <p className="lg-section-sub">{identity.workingMethod}</p>
              </div>
            </div>
          </LiquidReveal>

          <div className="lg-monolith-grid">
            {monoliths.map((pillar, idx) => (
              <LiquidReveal key={pillar.id} variant="rise" delayMs={(idx % 2) * 65}>
                <LiquidGlassSurface as="article" flat className="lg-monolith-card">
                  <div className="lg-meta-row">
                    <span>DISCIPLINE // {pillar.numeral}</span>
                    <span>AUTEUR PILLAR</span>
                  </div>
                  <h3 className="lg-card-title">{pillar.title}</h3>
                  <p className="lg-monolith-quote">&ldquo;{pillar.quote}&rdquo;</p>
                  <p className="lg-card-copy">{pillar.description}</p>
                  <div className="lg-chip-row">
                    {pillar.techniques.map((tech) => (
                      <span key={tech} className="lg-chip">
                        {tech}
                      </span>
                    ))}
                  </div>
                </LiquidGlassSurface>
              </LiquidReveal>
            ))}
          </div>

          <LiquidReveal variant="rise" delayMs={80}>
            <LiquidGlassSurface className="lg-suite-panel">
              <div>
                <div className="lg-suite-photo">
                  <img
                    src={locationPortraitSrc}
                    alt="Zeehad Haque on location in Gazipur, Dhaka"
                    width={800}
                    height={600}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div className="lg-portrait-meta" style={{ paddingTop: 10 }}>
                  <span>ON LOCATION // GAZIPUR</span>
                  <span>DHAKA, BANGLADESH</span>
                </div>

                <div className="lg-inset" style={{ padding: "16px 18px", marginTop: 14 }}>
                  <p className="lg-subhead">PRODUCTION ARSENAL &amp; TOOLKIT</p>
                  <ul className="lg-tools-list">
                    {identity.toolsAndCraft.map((tool) => (
                      <li key={tool}>{tool}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div>
                <p className="lg-subhead">INDEPENDENT FILMMAKING APPROACH</p>
                <p className="lg-lead" style={{ marginTop: 10, maxWidth: "none" }}>
                  {identity.filmmakingApproach}
                </p>

                <div className="lg-chip-row" style={{ marginBottom: 18 }}>
                  {identity.creativeFocus.map((focus) => (
                    <span key={focus} className="lg-chip">
                      {focus}
                    </span>
                  ))}
                </div>

                <p className="lg-subhead">4-STAGE PRODUCTION WORKFLOW</p>
                <div className="lg-workflow-grid">
                  {identity.productionWorkflow.map((step) => (
                    <div key={step.number} className="lg-inset lg-workflow-step">
                      <span className="lg-meta-row">
                        <span>STAGE {step.number}</span>
                      </span>
                      <strong>{step.title}</strong>
                      <p>{step.description}</p>
                    </div>
                  ))}
                </div>

                <div className="lg-inset" style={{ padding: "14px 16px", marginTop: 14 }}>
                  <span className="lg-subhead">ACADEMIC BACKGROUND</span>
                  <p className="lg-card-copy" style={{ marginTop: 6 }}>
                    Shahid Cadet Academy, Monipur Branch · Sreepur Government College (HSC)
                  </p>
                </div>
              </div>
            </LiquidGlassSurface>
          </LiquidReveal>
        </section>

        {/* =================================================================
            SECTION 04 // UPCOMING SLATE (11 PROJECTS) & CREATIVE DOSSIER
            ================================================================= */}
        <section
          id="upcoming"
          className="lg-section"
          aria-labelledby="upcoming-heading"
        >
          <LiquidReveal variant="rise">
            <div className="lg-section-head">
              <div>
                <div className="lg-eyebrow">
                  <span className="lg-status-dot" aria-hidden="true" />
                  <span>Writer&apos;s Room · {upcoming.length} Projects in Development</span>
                </div>
                <h2 id="upcoming-heading" className="lg-section-title">
                  UPCOMING PROJECTS &amp; SLATE
                </h2>
                <p className="lg-section-sub">
                  Active screenplays, psychological mysteries, dark comedies, and pre-production
                  slates currently in development.
                </p>
              </div>
            </div>
          </LiquidReveal>

          <div className="lg-slate-grid">
            {upcoming.map((item, idx) => (
              <LiquidReveal key={item.number} variant="rise" delayMs={(idx % 3) * 50}>
                <LiquidGlassSurface as="article" flat className="lg-slate-card">
                  <div className="lg-meta-row">
                    <span>PROJECT // {item.number}</span>
                    <span>{item.status || "IN DEVELOPMENT"}</span>
                  </div>
                  <h3 className="lg-slate-title">{item.title}</h3>
                  {item.logline && <p className="lg-slate-logline">{item.logline}</p>}
                  <div className="lg-chip-row">
                    {item.genre.split("·").map((tag) => (
                      <span key={tag.trim()} className="lg-chip">
                        {tag.trim()}
                      </span>
                    ))}
                  </div>
                  {item.teaserVideoId && (
                    <div style={{ paddingTop: 6 }}>
                      <button
                        type="button"
                        className="lg-btn lg-btn--compact lg-btn--mono"
                        onClick={() => openTeaserById(item.teaserVideoId!)}
                      >
                        <IconPlay size={13} />
                        <span>Watch Official Teaser</span>
                      </button>
                    </div>
                  )}
                </LiquidGlassSurface>
              </LiquidReveal>
            ))}
          </div>

          {/* Selected Creative Works Dossier (Preserves TUKRE, WAQT, ILLUSION: FACE OF REALITY, etc.) */}
          <LiquidReveal variant="rise" delayMs={80}>
            <LiquidGlassSurface className="lg-dossier">
              <div className="lg-meta-row">
                <span>SELECTED CREATIVE DOSSIER // ARCHIVE &amp; SCREENPLAYS</span>
                <span>{identity.creativeProjects.length} ENTRIES</span>
              </div>
              <div className="lg-dossier-grid">
                {identity.creativeProjects.map((proj) => (
                  <div key={proj.title} className="lg-inset lg-dossier-item">
                    <div className="lg-meta-row">
                      <span>{proj.status}</span>
                    </div>
                    <strong>{proj.title}</strong>
                    <span
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 10.5,
                        color: "var(--lg-text-tertiary)",
                      }}
                    >
                      {proj.category}
                    </span>
                    <p>{proj.description}</p>
                    {proj.href && (
                      <a
                        href={proj.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="lg-text-link"
                      >
                        <span>Watch Teaser</span>
                        <IconArrowUpRight size={12} />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </LiquidGlassSurface>
          </LiquidReveal>
        </section>

        {/* =================================================================
            SECTION 05 // MANIFESTO, INTERACTIVE PORTALS & OFFICIAL CHANNELS
            ================================================================= */}
        <section
          id="horizon"
          className="lg-section"
          aria-labelledby="horizon-heading"
        >
          <LiquidReveal variant="rise">
            <LiquidGlassSurface className="lg-manifesto-card">
              <div className="lg-eyebrow">
                <span className="lg-status-dot" aria-hidden="true" />
                <span>Auteur Manifesto &amp; Interactive Studio</span>
              </div>
              <h2 id="horizon-heading" className="lg-manifesto-quote">
                &ldquo;{identity.statement} {identity.filmmakingApproach}&rdquo;
              </h2>

              <div className="lg-portal-grid">
                <LiquidGlassSurface
                  as="button"
                  type="button"
                  flat
                  interactive
                  className="lg-portal-card"
                  onClick={() => setActivePortal("academy")}
                >
                  <span className="lg-portal-icon" aria-hidden="true">
                    <IconAcademy size={20} />
                  </span>
                  <span className="lg-meta-row" style={{ width: "100%" }}>
                    <span>PORTAL 01 // ZERO TO PRO</span>
                    <IconArrowUpRight />
                  </span>
                  <span className="lg-card-title">Zee Filmmaking Institute</span>
                  <span className="lg-card-copy">
                    30-Day Bangla &amp; English Curriculum, Live Director&apos;s Viewfinder,
                    Story-to-Script Studio, XP Ranks &amp; Playable Cine-Arcade.
                  </span>
                </LiquidGlassSurface>

                <LiquidGlassSurface
                  as="button"
                  type="button"
                  flat
                  interactive
                  className="lg-portal-card"
                  onClick={() => setActivePortal("zeeai")}
                >
                  <span className="lg-portal-icon" aria-hidden="true">
                    <IconSpark size={20} />
                  </span>
                  <span className="lg-meta-row" style={{ width: "100%" }}>
                    <span>PORTAL 02 // CREATIVE VOICE</span>
                    <IconArrowUpRight />
                  </span>
                  <span className="lg-card-title">ZEE AI Companion</span>
                  <span className="lg-card-copy">
                    Natural human conversation, Bangla poetry &amp; shayari, high-concept story
                    hooks, and industry-standard screenplay mentorship.
                  </span>
                </LiquidGlassSurface>

                <LiquidGlassSurface
                  as="button"
                  type="button"
                  flat
                  interactive
                  className="lg-portal-card"
                  onClick={() => setActivePortal("contact")}
                >
                  <span className="lg-portal-icon" aria-hidden="true">
                    <IconMail size={20} />
                  </span>
                  <span className="lg-meta-row" style={{ width: "100%" }}>
                    <span>PORTAL 03 // COLLABORATION</span>
                    <IconArrowUpRight />
                  </span>
                  <span className="lg-card-title">Direct Contact Sanctuary</span>
                  <span className="lg-card-copy">
                    Commission a film, pitch a collaboration, or send a direct studio dispatch to
                    Zeehad Haque.
                  </span>
                </LiquidGlassSurface>
              </div>
            </LiquidGlassSurface>
          </LiquidReveal>

          {/* Official Profiles & Direct Channels Sanctuary */}
          <LiquidReveal variant="rise" delayMs={80}>
            <div style={{ marginTop: 28 }}>
              <div className="lg-section-head" style={{ marginBottom: 18 }}>
                <div>
                  <div className="lg-eyebrow" style={{ marginBottom: 10 }}>
                    <span className="lg-status-dot" aria-hidden="true" />
                    <span>Verified Film Databases &amp; Direct Studio Lines</span>
                  </div>
                  <h3 className="lg-section-title" style={{ fontSize: "clamp(1.4rem, 2.6vw, 2.1rem)" }}>
                    OFFICIAL PROFILES &amp; CHANNELS
                  </h3>
                </div>
              </div>

              <div className="lg-channels-grid">
                {links.map((item) => {
                  const isExternal =
                    item.url.startsWith("http://") ||
                    item.url.startsWith("https://");
                  return (
                    <a
                      key={item.id}
                      href={item.url}
                      target={isExternal ? "_blank" : undefined}
                      rel={isExternal ? "noopener noreferrer" : undefined}
                      className="lg-inset lg-channel-tile"
                    >
                      <span className="lg-meta-row">
                        <span>{item.label}</span>
                        <IconArrowUpRight size={12} />
                      </span>
                      <span className="lg-channel-handle">{item.handle}</span>
                    </a>
                  );
                })}
              </div>
            </div>
          </LiquidReveal>
        </section>
      </main>

      {/* Liquid Glass Footer */}
      <LiquidGlassSurface as="footer" className="lg-footer">
        <div>
          <div className="lg-brand-name" style={{ fontSize: 12.5 }}>
            © {new Date().getFullYear()} ZEEHAD HAQUE · INDEPENDENT FILMMAKER
          </div>
          <div
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 10.5,
              color: "var(--lg-text-tertiary)",
              marginTop: 4,
              letterSpacing: "0.1em",
            }}
          >
            GAZIPUR, DHAKA, BANGLADESH · 24 FPS VISUAL CINEMA
          </div>
        </div>

        <div className="lg-footer-links">
          <a href="/about/" className="lg-footer-link">
            About
          </a>
          <a
            href="/epk/"
            target="_blank"
            rel="noopener noreferrer"
            className="lg-footer-link"
          >
            Press Kit (EPK)
          </a>
          <a href="/inbox" className="lg-footer-link">
            Private Inbox
          </a>
          <a
            href="#top"
            className="lg-footer-link"
            onClick={(e) => handleNavClick(e, "top")}
          >
            Back to Top ↑
          </a>
        </div>
      </LiquidGlassSurface>

      {/* =================================================================
          CINEMA SCREENING THEATER MODAL (ALL 8 FILMS + VERIFIED METADATA)
          ================================================================= */}
      {activeFilm && (
        <div
          className="lg-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={activeFilm.displayTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveFilm(null);
          }}
        >
          <div className="lg-modal-sheet">
            <div className="lg-modal-head">
              <div>
                <div className="lg-meta-row" style={{ justifyContent: "flex-start", gap: 10 }}>
                  <span>{activeFilm.genre}</span>
                  <span>·</span>
                  <span>{activeFilm.year}</span>
                </div>
                <h2 className="lg-modal-title">{activeFilm.displayTitle}</h2>
              </div>

              <div className="lg-modal-actions">
                <a
                  href={activeFilm.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lg-btn lg-btn--compact"
                >
                  <span>YouTube</span>
                  <IconArrowUpRight />
                </a>
                <button
                  type="button"
                  className="lg-btn lg-btn--compact lg-btn--primary"
                  onClick={() => setActiveFilm(null)}
                >
                  <span>Close ✕</span>
                </button>
              </div>
            </div>

            <div
              className={`lg-player${activeFilm.isShort ? " lg-player--vertical" : ""}`}
            >
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${activeFilm.videoId}?autoplay=1&rel=0&modestbranding=1`}
                title={activeFilm.displayTitle}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>

            <div className="lg-modal-details">
              <div>
                <p className="lg-lead" style={{ marginBottom: 14, maxWidth: "none" }}>
                  {activeFilm.description}
                </p>
                {(activeFilm.videoId === "ZSttExMBavg" ||
                  activeFilm.videoId === "jcZx3QuT16g") && (
                  <div className="lg-credential-strip">
                    <a
                      href="https://www.imdb.com/title/tt50571306/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="lg-cred-badge"
                    >
                      <span>IMDb Title · tt50571306</span>
                      <IconArrowUpRight size={11} />
                    </a>
                    <a
                      href="https://www.themoviedb.org/movie/1819480-shadow-iii"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="lg-cred-badge"
                    >
                      <span>TMDb · Shadow / III</span>
                      <IconArrowUpRight size={11} />
                    </a>
                    <a
                      href="https://boxd.it/onh0F"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="lg-cred-badge"
                    >
                      <span>Letterboxd · boxd.it/onh0F</span>
                      <IconArrowUpRight size={11} />
                    </a>
                  </div>
                )}
              </div>

              <dl className="lg-inset lg-spec-list">
                <div className="lg-spec-row">
                  <dt>STATUS</dt>
                  <dd>{activeFilm.projectStatus}</dd>
                </div>
                <div className="lg-spec-row">
                  <dt>FORMAT</dt>
                  <dd>{activeFilm.contentType}</dd>
                </div>
                <div className="lg-spec-row">
                  <dt>RUNTIME</dt>
                  <dd>{activeFilm.runtime}</dd>
                </div>
                <div className="lg-spec-row">
                  <dt>CREDITS</dt>
                  <dd>Zeehad Haque</dd>
                </div>
                <div className="lg-spec-row">
                  <dt>CAMERA</dt>
                  <dd>Blackmagic Camera</dd>
                </div>
                <div className="lg-spec-row">
                  <dt>FINISHING</dt>
                  <dd>DaVinci Resolve</dd>
                </div>
              </dl>
            </div>

            {/* Instant 8-Film Switcher inside Modal */}
            <div style={{ marginTop: 22, paddingTop: 18, borderTop: "1px solid rgba(255,255,255,0.1)" }}>
              <p className="lg-subhead" style={{ marginBottom: 12 }}>
                MORE IN THE SCREENING VAULT ({films.length})
              </p>
              <div className="lg-filter-pills">
                {films.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className="lg-filter-pill"
                    data-active={f.id === activeFilm.id}
                    onClick={() => setActiveFilm(f)}
                  >
                    {f.displayTitle} ({f.year})
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          INTERACTIVE PORTAL MODALS (ACADEMY / ZEE AI / DIRECT CONTACT)
          ================================================================= */}
      {activePortal && (
        <div
          className="lg-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActivePortal(null);
          }}
        >
          <div className="lg-modal-sheet">
            {activePortal === "academy" && renderAcademy(() => setActivePortal(null))}
            {activePortal === "zeeai" && renderZeeAI(() => setActivePortal(null))}
            {activePortal === "contact" && renderContact(() => setActivePortal(null))}
          </div>
        </div>
      )}
    </>
  );
};
