import React, { useEffect, useRef, useState } from "react";
import { ScenicMoodId } from "./ScenicPureCode3DWorld";
import {
  ScenicAnimationRig,
  triggerMoodHoverBurst,
  transitionScenicMood,
} from "./ScenicAnimationRig";
import { CrystalReveal, CrystalText } from "../crystal/CrystalReveal";
import "../../styles/scenic-cinema.css";
import "../../styles/scenic-animations.css";

export interface ScenicFilm {
  id: string;
  title: string;
  genre: string;
  year: string;
  description: string;
  youtubeId: string;
  youtubeUrl?: string;
  thumbnail: string;
  thumbnailFallback?: string;
}

export interface ScenicUpcoming {
  number: string;
  title: string;
  genre: string;
}

export interface ScenicLink {
  id: string;
  label: string;
  handle: string;
  url: string;
}

interface ScenicCinemaWebsiteProps {
  portraitSrc: string;
  bio: string;
  manifesto: string;
  films: ScenicFilm[];
  upcoming: ScenicUpcoming[];
  links: ScenicLink[];
  renderAcademy: (onClose: () => void) => React.ReactNode;
  renderZeeAI: (onClose: () => void) => React.ReactNode;
  renderContact: (onClose: () => void) => React.ReactNode;
  onToggleAudio?: (enabled: boolean) => void;
}

const MOODS: ScenicMoodId[] = ["frost", "ember", "moonlight"];
const MOOD_LABELS: Record<ScenicMoodId, string> = {
  frost: "❄ Frost",
  ember: "🍂 Ember",
  moonlight: "🌙 Moonlight",
};

const CHAPTERS = [
  { id: "top", label: "I · PEAKS" },
  { id: "films", label: "II · VALLEY" },
  { id: "upcoming", label: "III · MIRROR" },
  { id: "horizon", label: "IV · HORIZON" },
];

export const ScenicCinemaWebsite: React.FC<ScenicCinemaWebsiteProps> = ({
  portraitSrc,
  bio,
  manifesto,
  films,
  upcoming,
  links,
  renderAcademy,
  renderZeeAI,
  renderContact,
  onToggleAudio,
}) => {
  const [mood, setMood] = useState<ScenicMoodId>("frost");
  const [activeChapter, setActiveChapter] = useState<"top" | "films" | "upcoming" | "horizon">("top");
  const [audioOn, setAudioOn] = useState(false);
  const [liteMode, setLiteMode] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(pointer: coarse), (max-width: 768px)").matches
  );
  const [activeFilm, setActiveFilm] = useState<ScenicFilm | null>(null);
  const [activePortal, setActivePortal] = useState<"academy" | "zeeai" | "contact" | null>(null);
  const [introVisible, setIntroVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      if (window.sessionStorage.getItem("zee-intro-seen") === "1") return false;
      window.sessionStorage.setItem("zee-intro-seen", "1");
    } catch {
      // Keep the opening sequence available when browser storage is disabled.
    }
    return true;
  });
  const [introClosing, setIntroClosing] = useState(false);
  const [introMuted, setIntroMuted] = useState(true);
  const introVideoRef = useRef<HTMLVideoElement>(null);

  const modalOpen = Boolean(activeFilm || activePortal);

  useEffect(() => {
    document.documentElement.setAttribute("data-scenic-mood", mood);
  }, [mood]);

  useEffect(() => {
    if (!introVisible) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [introVisible]);

  const closeIntro = () => setIntroClosing(true);

  const toggleIntroAudio = async () => {
    const video = introVideoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIntroMuted(nextMuted);
    if (!nextMuted) {
      try {
        await video.play();
      } catch {
        video.muted = true;
        setIntroMuted(true);
      }
    }
  };

  // Lock body scroll & close modal on Escape
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveFilm(null);
        setActivePortal(null);
      }
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [modalOpen]);

  const handleMoodHover = (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerMoodHoverBurst(e);
  };

  const cycleMood = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = MOODS[(MOODS.indexOf(mood) + 1) % MOODS.length];
    triggerMoodHoverBurst(e);
    transitionScenicMood(next, e.clientX, e.clientY, setMood);
  };

  const toggleSound = () => {
    const next = !audioOn;
    setAudioOn(next);
    onToggleAudio?.(next);
  };

  return (
    <>
      <ScenicAnimationRig
        mood={mood}
        liteMode={liteMode}
        paused={modalOpen}
        onChapterChange={setActiveChapter}
      />

      {introVisible && (
        <div
          className={`scenic-intro${introClosing ? " is-leaving" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label="Zeehad Haque opening sequence"
          onTransitionEnd={(event) => {
            if (event.target === event.currentTarget && introClosing) {
              setIntroVisible(false);
            }
          }}
        >
          <div className="scenic-intro-shell">
            <div className="scenic-intro-copy scenic-intro-copy--left">
              <span className="scenic-intro-kicker">THE DIRECTOR'S ENTRANCE</span>
              <h1>
                ZEEHAD
                <em>HAQUE.</em>
              </h1>
              <p>Director · Writer · Cinematographer · Editor</p>
              <span className="scenic-intro-location">INDEPENDENT FILMMAKER / BANGLADESH</span>
            </div>

            <div className="scenic-intro-frame">
              <video
                ref={introVideoRef}
                className="scenic-intro-video"
                src="https://d2ol7oe51mr4n9.cloudfront.net/user_3Imlk1fsuAR1ZpLu8sONWfKfXWQ/ce9fe320-661e-4c11-ba00-9581c49fa088.mp4"
                autoPlay
                playsInline
                preload="auto"
                muted={introMuted}
                onEnded={closeIntro}
              />
              <span className="scenic-intro-frame-label">ORIGINAL OPENING FILM · 15 SEC</span>
            </div>

            <div className="scenic-intro-copy scenic-intro-copy--right">
              <span className="scenic-intro-kicker">A NEW FRAME BEGINS</span>
              <p className="scenic-intro-note">
                A filmmaker's entrance.
                <br />
                Then, the world behind the frame.
              </p>
              <div className="scenic-intro-actions">
                <button type="button" className="scenic-intro-sound" onClick={toggleIntroAudio}>
                  {introMuted ? "ENABLE ORIGINAL AUDIO" : "MUTE AUDIO"}
                </button>
                <button type="button" className="scenic-intro-skip" onClick={closeIntro}>
                  SKIP INTRO <span aria-hidden="true">↗</span>
                </button>
              </div>
              <span className="scenic-intro-location">GAZIPUR · BANGLADESH</span>
            </div>
          </div>
          <div className="scenic-intro-footer">
            <span>ZEEHAD HAQUE</span>
            <span>THE FILMMAKER BEHIND THE FRAME</span>
            <span>24 FPS · ORIGINAL FILE</span>
          </div>
        </div>
      )}

      {/* Silent Right-Edge Elevation Chapter Rail */}
      <aside className="scenic-chapter-rail" aria-label="Visual Chapters">
        {CHAPTERS.map((ch) => (
          <a
            key={ch.id}
            href={`#${ch.id}`}
            title={ch.label}
            aria-label={ch.label}
            className="scenic-chapter-dot"
            data-active={activeChapter === ch.id}
            data-cursor-label={ch.label}
          />
        ))}
      </aside>

      {/* FLOATING FROSTED NAVIGATION */}
      <header className="scenic-nav-dock">
        <nav className="crystal-card scenic-nav-inner" aria-label="Main Navigation">
          <a href="#top" className="scenic-brand" data-cursor-label="PEAKS">
            <span className="scenic-brand-name">ZEEHAD HAQUE</span>
            <span className="scenic-brand-role">Director · Writer · Cinematographer · Editor</span>
          </a>

          <div className="scenic-nav-links">
            <a href="#films" className="crystal-btn" data-cursor-label="VAULT">
              Films
            </a>
            <a href="#upcoming" className="crystal-btn" data-cursor-label="SLATE">
              Upcoming
            </a>
            <a
              href="/about/"
              className="crystal-btn"
              data-cursor-label="ABOUT"
            >
              About
            </a>
            <a
              href="/epk/"
              className="crystal-btn"
              data-cursor-label="PRESS KIT"
              target="_blank"
              rel="noopener noreferrer"
            >
              Press Kit
            </a>
            <button
              type="button"
              className="crystal-btn"
              data-cursor-label="INSTITUTE"
              onClick={() => setActivePortal("academy")}
            >
              Academy
            </button>
            <button
              type="button"
              className="crystal-btn"
              data-cursor-label="AI"
              onClick={() => setActivePortal("zeeai")}
            >
              ZEE AI
            </button>
            <button
              type="button"
              className="crystal-btn scenic-mood-btn"
              data-cursor-label="SHIFT MOOD"
              onMouseEnter={handleMoodHover}
              onClick={cycleMood}
            >
              <span className="scenic-mood-orb" aria-hidden="true" />
              <span>{MOOD_LABELS[mood]}</span>
            </button>
            <button
              type="button"
              className="crystal-btn"
              data-cursor-label="AUDIO"
              onClick={toggleSound}
            >
              {audioOn ? "Sound ON" : "Sound OFF"}
            </button>
            <button
              type="button"
              className="crystal-btn"
              data-cursor-label="FPS"
              onClick={() => setLiteMode((v) => !v)}
            >
              {liteMode ? "Full FX" : "Lite"}
            </button>
          </div>
        </nav>
      </header>

      <main id="top" className="scenic-main">
        {/* CHAPTER I // SNOW-CROWNED PEAKS & IDENTITY */}
        <section className="scenic-section scenic-hero">
          <div>
            <CrystalReveal variant="drop">
              <div className="scenic-chapter-pill">
                <span className="scenic-pulse-dot" />
                <span>Independent Filmmaker · Visual Cinema</span>
              </div>
            </CrystalReveal>

            <h1 className="scenic-headline">
              <CrystalText text="ZEEHAD HAQUE" staggerMs={45} />
            </h1>

            <p className="scenic-lead">
              <CrystalText text={bio} staggerMs={16} />
            </p>

            <CrystalReveal variant="rise" delayMs={150}>
              <div className="scenic-cta-row">
                <a
                  href="#films"
                  className="crystal-btn crystal-btn--prism"
                  data-cursor-label="SCREENING"
                >
                  Explore Film Vault ({films.length})
                </a>
                <button
                  type="button"
                  className="crystal-btn"
                  data-cursor-label="LEARN"
                  onClick={() => setActivePortal("academy")}
                >
                  Filmmaking Institute
                </button>
                <button
                  type="button"
                  className="crystal-btn"
                  data-cursor-label="TALK"
                  onClick={() => setActivePortal("zeeai")}
                >
                  Talk to ZEE AI
                </button>
                <button
                  type="button"
                  className="crystal-btn"
                  data-cursor-label="CONNECT"
                  onClick={() => setActivePortal("contact")}
                >
                  Direct Contact
                </button>
              </div>
            </CrystalReveal>
          </div>

          <CrystalReveal variant="prism" delayMs={110}>
            <div className="crystal-card scenic-portrait-vessel" data-cursor-label="DIRECTOR">
              <div className="scenic-portrait-frame">
                <img
                  src={portraitSrc}
                  alt="Zeehad Haque — Independent Filmmaker"
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                />
              </div>
              <div className="scenic-portrait-caption">
                <span>AUTEUR // ZEEHAD HAQUE</span>
                <span>24 FPS · SILENCE & LIGHT</span>
              </div>
            </div>
          </CrystalReveal>
        </section>

        {/* CHAPTER II // MISTY VALLEY & SCREENING VAULT */}
        <section id="films" className="scenic-section scenic-offscreen">
          <CrystalReveal variant="ray">
            <div className="scenic-chapter-pill">
              <span className="scenic-pulse-dot" />
              <span>Complete Filmography · Click to Screen</span>
            </div>
            <h2 className="scenic-section-title">
              <CrystalText text="THE SCREENING VAULT" staggerMs={35} />
            </h2>
          </CrystalReveal>

          <div className="scenic-film-grid">
            {films.map((film, idx) => (
              <CrystalReveal key={film.id} variant="prism" delayMs={(idx % 3) * 70}>
                <article
                  className="crystal-card scenic-film-card"
                  data-cursor-label="PLAY FILM"
                  onClick={() => setActiveFilm(film)}
                >
                  <div className="scenic-thumb">
                    <img
                      src={film.thumbnail}
                      alt={film.title}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (film.thumbnailFallback && img.src !== film.thumbnailFallback) {
                          img.src = film.thumbnailFallback;
                        }
                      }}
                    />
                    <span className="scenic-play-orb" aria-hidden="true">
                      ▶
                    </span>
                  </div>
                  <div className="scenic-meta">
                    <span>{film.genre}</span>
                    <span>{film.year}</span>
                  </div>
                  <h3 className="scenic-card-title">{film.title}</h3>
                  <p className="scenic-card-desc">{film.description}</p>
                </article>
              </CrystalReveal>
            ))}
          </div>
        </section>

        {/* CHAPTER III // MIRROR LAKE & 11 UPCOMING PROJECTS */}
        <section id="upcoming" className="scenic-section scenic-offscreen">
          <CrystalReveal variant="ray">
            <div className="scenic-chapter-pill">
              <span className="scenic-pulse-dot" />
              <span>Future Slate · {upcoming.length} Projects in Development</span>
            </div>
            <h2 className="scenic-section-title">
              <CrystalText text="UPCOMING PROJECTS" staggerMs={35} />
            </h2>
          </CrystalReveal>

          <div className="scenic-slate-grid">
            {upcoming.map((item, idx) => (
              <CrystalReveal key={item.number} variant="rise" delayMs={(idx % 4) * 55}>
                <article
                  className="crystal-card scenic-slate-card"
                  data-cursor-label={`SLATE ${item.number}`}
                >
                  <div className="scenic-meta">
                    <span>PROJECT // {item.number}</span>
                    <span>UPCOMING</span>
                  </div>
                  <h3 className="scenic-slate-title">{item.title}</h3>
                  <div className="scenic-tags">
                    {item.genre.split("·").map((tag) => (
                      <span key={tag.trim()} className="scenic-chip">
                        {tag.trim()}
                      </span>
                    ))}
                  </div>
                </article>
              </CrystalReveal>
            ))}
          </div>
        </section>

        {/* CHAPTER IV // MOONLIT HORIZON — MANIFESTO, PORTALS & CHANNELS */}
        <section id="horizon" className="scenic-section scenic-offscreen">
          <CrystalReveal variant="prism">
            <div className="crystal-card" style={{ padding: "clamp(26px, 4vw, 52px)" }}>
              <div className="scenic-chapter-pill">
                <span className="scenic-pulse-dot" />
                <span>Auteur Manifesto</span>
              </div>
              <p
                className="scenic-lead"
                style={{ maxWidth: "none", fontSize: "clamp(17px, 2vw, 24px)", marginBottom: 0 }}
              >
                <CrystalText text={manifesto} staggerMs={16} />
              </p>

              <div className="scenic-portal-grid">
                <button
                  type="button"
                  className="crystal-card scenic-portal-card"
                  data-cursor-label="ENTER ACADEMY"
                  onClick={() => setActivePortal("academy")}
                >
                  <span className="scenic-meta">PORTAL 01 // ZERO TO PRO</span>
                  <h3 className="scenic-card-title">Zee Filmmaking Institute</h3>
                  <p className="scenic-card-desc">
                    30-Day Curriculum, Live Director's Viewfinder, Story-to-Script Studio & Playable
                    Cine-Arcade.
                  </p>
                </button>

                <button
                  type="button"
                  className="crystal-card scenic-portal-card"
                  data-cursor-label="CHAT ZEE AI"
                  onClick={() => setActivePortal("zeeai")}
                >
                  <span className="scenic-meta">PORTAL 02 // CREATIVE VOICE</span>
                  <h3 className="scenic-card-title">ZEE AI Companion</h3>
                  <p className="scenic-card-desc">
                    Natural human conversations, soulful poetry, shayari, story concepts & proper
                    screenplay mentorship.
                  </p>
                </button>

                <button
                  type="button"
                  className="crystal-card scenic-portal-card"
                  data-cursor-label="SEND MESSAGE"
                  onClick={() => setActivePortal("contact")}
                >
                  <span className="scenic-meta">PORTAL 03 // COLLABORATION</span>
                  <h3 className="scenic-card-title">Direct Contact Sanctuary</h3>
                  <p className="scenic-card-desc">
                    Commission a film, pitch a collaboration, or reach Zeehad Haque directly via
                    the private dispatch.
                  </p>
                </button>
              </div>
            </div>
          </CrystalReveal>

          {/* Official Channels Sanctuary */}
          <CrystalReveal variant="rise" delayMs={100}>
            <div className="crystal-card" style={{ padding: "clamp(22px, 3vw, 42px)", marginTop: 28 }}>
              <div className="scenic-chapter-pill">
                <span className="scenic-pulse-dot" />
                <span>Official Profiles & Direct Channels</span>
              </div>

              <div className="scenic-links-grid">
                {links.map((item) => {
                  const isHttp = item.url.startsWith("http");
                  return (
                    <a
                      key={item.id}
                      href={item.url}
                      target={isHttp ? "_blank" : undefined}
                      rel={isHttp ? "noopener noreferrer" : undefined}
                      className="crystal-card scenic-link-tile"
                      data-cursor-label={`OPEN ${item.label.toUpperCase()}`}
                    >
                      <span className="scenic-meta">{item.label}</span>
                      <span style={{ fontSize: 14, fontWeight: 500, wordBreak: "break-word" }}>
                        {item.handle}
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          </CrystalReveal>
        </section>
      </main>

      <footer className="scenic-footer">
        <span>© {new Date().getFullYear()} ZEEHAD HAQUE · ATMOSPHERIC CINEMA</span>
        <span>GAZIPUR, BANGLADESH</span>
      </footer>

      {/* YOUTUBE SCREENING THEATER MODAL */}
      {activeFilm && (
        <div
          className="scenic-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setActiveFilm(null)}
        >
          <div className="crystal-card scenic-modal-sheet">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 18 }}>
              <div>
                <div className="scenic-meta">{activeFilm.genre}</div>
                <h2 className="scenic-card-title" style={{ fontSize: "clamp(20px, 2.5vw, 28px)", marginTop: 4 }}>
                  {activeFilm.title}
                </h2>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                {activeFilm.youtubeUrl && (
                  <a
                    href={activeFilm.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="crystal-btn"
                  >
                    YouTube ↗
                  </a>
                )}
                <button type="button" className="crystal-btn" onClick={() => setActiveFilm(null)}>
                  Close ✕
                </button>
              </div>
            </div>

            <div style={{ position: "relative", paddingTop: "56.25%", borderRadius: 16, overflow: "hidden", marginBottom: 18, background: "#000" }}>
              <iframe
                src={`https://www.youtube.com/embed/${activeFilm.youtubeId}?autoplay=1&rel=0`}
                title={activeFilm.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
              />
            </div>
            <p className="scenic-lead" style={{ marginBottom: 0, maxWidth: "none" }}>
              {activeFilm.description}
            </p>
          </div>
        </div>
      )}

      {/* ACADEMY / ZEE AI / CONTACT GLASS MODAL (Single clean close button inside each modal) */}
      {activePortal && (
        <div
          className="scenic-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setActivePortal(null)}
        >
          <div className="crystal-card scenic-modal-sheet">
            {activePortal === "academy" && renderAcademy(() => setActivePortal(null))}
            {activePortal === "zeeai" && renderZeeAI(() => setActivePortal(null))}
            {activePortal === "contact" && renderContact(() => setActivePortal(null))}
          </div>
        </div>
      )}
    </>
  );
};
