import React, { Suspense, lazy } from "react";
import {
  LiquidPortfolio,
  type PortfolioChannelLink,
  type PortfolioUpcomingItem,
} from "../components/liquid/LiquidPortfolio";
import { videoArchive } from "../data/videoArchive";
import { siteIdentity } from "../data/site";
import { SITE_CONFIG } from "../data/siteConfig";
import { toggleSpatialAudio } from "../utils/spatialAudio";

// Lazy-load /inbox and heavy interactive studio portals so initial load & first paint are instant
const InboxApp = lazy(() =>
  import("./InboxApp").then((m) => ({ default: m.InboxApp })),
);
const AcademyModal = lazy(() =>
  import("../overlays/AcademyModal").then((m) => ({ default: m.AcademyModal })),
);
const ZeeAIChatModal = lazy(() =>
  import("../overlays/ZeeAIChatModal").then((m) => ({ default: m.ZeeAIChatModal })),
);
const ContactModal = lazy(() =>
  import("../overlays/ContactModal").then((m) => ({ default: m.ContactModal })),
);

const UPCOMING_PROJECTS: readonly PortfolioUpcomingItem[] = [
  {
    number: "01",
    title: "GHURPAK (ঘুরপাক)",
    genre: "Psychological Thriller · Comedy",
    status: "Screenplay Draft",
    logline:
      "A spiraling dark comedy thriller where a trivial deception entangles an unassuming protagonist in an inescapable web of suspicion.",
  },
  {
    number: "02",
    title: "ONUSONDHAN (অনুসন্ধান)",
    genre: "Thriller · Mystery · Comedy",
    status: "Outline & Treatment",
    logline:
      "An unconventional investigator unravels an absurd yet menacing conspiracy through unconventional interrogation and deductive leaps.",
  },
  {
    number: "03",
    title: "শেষ বিকেল: The Last Meetup",
    genre: "Coming-of-Age · Friendship · Comedy Drama",
    status: "Screenplay Development",
    logline:
      "On the final evening before parting ways, four lifelong friends navigate unresolved grief, laughter, and unspoken confessions.",
  },
  {
    number: "04",
    title: "শ্যামল দীপ (Shyamol Deep)",
    genre: "Slice-of-Life · Friendship · Adventure Drama",
    status: "Concept & Narrative Map",
    logline:
      "An impromptu voyage to a remote riverine delta leads young souls to discover forgotten heritage and internal reconciliation.",
  },
  {
    number: "05",
    title: "প্রতিধ্বনি (Protiddhoni / Echo)",
    genre: "Literary · Psychological Drama",
    status: "Screenplay Draft",
    logline:
      "The echoes of an ancestral guilt resurface through recurring dreams and mirror reflections, driving a scholar toward reckoning.",
  },
  {
    number: "06",
    title: "নক্ষত্রের ওপারে (Nakshatrer Opare)",
    genre: "Psychological Mystery · Supernatural",
    status: "Screenplay Development",
    logline:
      "Beyond the constellations lies a boundary of human perception where celestial signs blur the demarcation between hallucination and reality.",
  },
  {
    number: "07",
    title: "ওই বাড়িটার সামনে যেও না (Don't Go There)",
    genre: "Mystery · Survival · Action · Psychological Suspense",
    status: "Teaser Released",
    logline:
      "A forsaken ancestral mansion stands past the village line; those who cross its shadowed threshold must survive what watches from the dark.",
    teaserVideoId: "Zoqn6CyBIzU",
  },
  {
    number: "08",
    title: "AUTOPSY",
    genre: "Thriller",
    status: "Teaser Released",
    logline:
      "Within the cold metallic confines of a municipal morgue, a solitary forensic pathologist encounters anomalies that defy biological decay.",
    teaserVideoId: "zBJNLNok3Pc",
  },
  {
    number: "09",
    title: "ELSEWHERE",
    genre: "Adda Noir · Mystery",
    status: "In Development",
  },
  {
    number: "10",
    title: "ILLUSION",
    genre: "Psychological Mystery · Action · Crime · Thriller",
    status: "Film Concept",
    logline:
      "A dialogue-free psychological concept exploring duality and the uncertain boundary between perception and reality.",
  },
  {
    number: "11",
    title: "PUSHPA: THE DARK SIDE OF THE KNIGHT",
    genre: "Psychological Mystery · Romance · Thriller",
    status: "In Development",
  },
];

const SANCTUARY_LINKS: readonly PortfolioChannelLink[] = [
  {
    id: "website",
    label: "Official Website",
    handle: "zeehadhaque.zeehadhaque.workers.dev",
    url: "https://zeehadhaque.zeehadhaque.workers.dev/",
  },
  {
    id: "imdb",
    label: "IMDb Profile",
    handle: "Zeehad Haque · nm19082308",
    url: "https://www.imdb.com/name/nm19082308/",
  },
  {
    id: "imdb-shadow",
    label: "IMDb — SHADOW / III",
    handle: "Title · tt50571306",
    url: "https://www.imdb.com/title/tt50571306/",
  },
  {
    id: "letterboxd",
    label: "Letterboxd",
    handle: "Zeehad Haque · Director",
    url: "https://letterboxd.com/director/zeehad-haque/",
  },
  {
    id: "tmdb",
    label: "TMDB",
    handle: "Zeehad Haque · Person 6603477",
    url: "https://www.themoviedb.org/person/6603477-zeehad-haque",
  },
  {
    id: "moviefone",
    label: "Moviefone",
    handle: "Zeehad Haque",
    url: "https://www.moviefone.com/celebrity/zeehad-haque/MOhuPZ93XNEPeyMAzAhNn4/main/",
  },
  {
    id: "filmfreeway",
    label: "FilmFreeway",
    handle: "Zeehad Haque",
    url: "https://filmfreeway.com/ZeehadHaque",
  },
  {
    id: "wikidata",
    label: "Wikidata",
    handle: "Q142020060 · Filmmaker",
    url: "https://www.wikidata.org/wiki/Q142020060",
  },
  {
    id: "youtube",
    label: "YouTube",
    handle: "@zeehadhaque",
    url: "https://www.youtube.com/@zeehadhaque",
  },
  {
    id: "instagram",
    label: "Instagram",
    handle: "@heyyfalgun",
    url: "https://www.instagram.com/heyyfalgun/",
  },
  {
    id: "medium",
    label: "Medium",
    handle: "@zeehadhaque",
    url: "https://medium.com/@zeehadhaque",
  },
  {
    id: "github",
    label: "GitHub",
    handle: "github.com/zeehadhaque",
    url: "https://github.com/zeehadhaque",
  },
  {
    id: "about",
    label: "Filmmaker Profile",
    handle: "/about/ · Biography & Works",
    url: "/about/",
  },
  {
    id: "epk",
    label: "Electronic Press Kit",
    handle: "/epk/ · Press & Festival Kit",
    url: "/epk/",
  },
  {
    id: "gmail",
    label: "Gmail",
    handle: "zeehadhaque@gmail.com",
    url: "mailto:zeehadhaque@gmail.com",
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    handle: "+880 1629-851155",
    url: "https://wa.me/8801629851155",
  },
];

export function App() {
  // 1. Strict Zero-Touch Inbox Route Protection
  const isInboxRoute =
    typeof window !== "undefined" &&
    window.location.pathname.replace(/\/+$/, "") === "/inbox";

  if (isInboxRoute) {
    return (
      <Suspense
        fallback={
          <div className="lg-modal-loading" aria-busy="true">
            Opening Private Archive…
          </div>
        }
      >
        <InboxApp />
      </Suspense>
    );
  }

  // 2. Mount Apple-Style Liquid Glass Portfolio on /
  return (
    <LiquidPortfolio
      portraitSrc="/assets/images/profile/zeehad-haque.jpg"
      locationPortraitSrc="/assets/images/profile/zeehad-obsidian-portrait.jpg"
      identity={siteIdentity}
      films={videoArchive}
      monoliths={SITE_CONFIG.monoliths}
      upcoming={UPCOMING_PROJECTS}
      links={SANCTUARY_LINKS}
      renderAcademy={(onClose) => (
        <Suspense
          fallback={
            <div className="lg-modal-loading" aria-busy="true">
              Loading Filmmaking Institute…
            </div>
          }
        >
          <AcademyModal onClose={onClose} />
        </Suspense>
      )}
      renderZeeAI={(onClose) => (
        <Suspense
          fallback={
            <div className="lg-modal-loading" aria-busy="true">
              Connecting ZEE AI…
            </div>
          }
        >
          <ZeeAIChatModal onClose={onClose} />
        </Suspense>
      )}
      renderContact={(onClose) => (
        <Suspense
          fallback={
            <div className="lg-modal-loading" aria-busy="true">
              Opening Direct Contact…
            </div>
          }
        >
          <ContactModal onClose={onClose} />
        </Suspense>
      )}
      onToggleAudio={() => toggleSpatialAudio()}
    />
  );
}
