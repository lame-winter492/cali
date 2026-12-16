import { Maximize2 } from "lucide-react";
import type { PaletteConfig } from "../data/caliData";
import type { ArticleId } from "../data/caliBlog";
import { getArticleHref } from "../data/seo";
import type { LightboxImage } from "./ImageLightbox";

interface FeatureZigZagProps {
  palette: PaletteConfig;
  onOpenArticle: (id: ArticleId) => void;
  onOpenLightbox: (img: LightboxImage) => void;
}

interface FeatureItem {
  id: string;
  articleId: ArticleId;
  title: string;
  paragraphs: string[];
  ctaLabel: string;
  illustration: string;
  alt: string;
  caption: string;
  reverse?: boolean;
  altMesh?: boolean;
}

const FEATURES: FeatureItem[] = [
  {
    id: "library",
    articleId: "steam",
    title: "Unified PC Library",
    paragraphs: [
      "Automatically detects installed games from Steam, Epic Games, Riot Games (VALORANT, League of Legends, TFT, LoR, 2XKO), Battle.net (Overwatch 2, Call of Duty, Diablo IV, WoW, Hearthstone), Ubisoft Connect, EA App, GOG Galaxy, Xbox / Microsoft Store, plus manual local .exe games.",
      "1-click launching, real-time running game detection, clean process termination, up to 16 quick favorites in the top bar, randomized HD backdrop slideshows, and full Game Dossiers with Metacritic scores and global Steam achievement rarity.",
    ],
    ctaLabel: "Read the Library guide",
    illustration: `${import.meta.env.BASE_URL}feature-guides/library.png`,
    alt: "Cali game library feature overview",
    caption: "Unified PC Library — Multi-store filters, instant sorting, and favorites",
    reverse: false,
    altMesh: false,
  },
  {
    id: "boost",
    articleId: "boost",
    title: "Automatic Cali Boost",
    paragraphs: [
      "High Performance / Ultimate Performance power plan enabled automatically on game launch and restored when you exit. High CPU priority (HIGH_PRIORITY_CLASS) applied to the active game process alongside real-time Working Set Trim RAM cleanup displaying exact MB freed.",
      "Focus Mode lowers the priority of background apps (Chrome, Edge, third-party launchers, Spotify) during your session and restores everything upon exit. Includes Windows Game Mode & HAGS checks, Xbox Game DVR toggle, and a 1-click DirectX shader & temp cache cleaner.",
    ],
    ctaLabel: "Read the Cali Boost guide",
    illustration: `${import.meta.env.BASE_URL}feature-guides/boost.png`,
    alt: "Cali performance feature overview",
    caption: "Cali Boost — Working Set Trim, HIGH_PRIORITY_CLASS, and Focus Mode",
    reverse: true,
    altMesh: true,
  },
  {
    id: "replay",
    articleId: "replay",
    title: "GPU Instant Replay & Auto-Clips",
    paragraphs: [
      "Background circular buffer encoded directly on your GPU (NVENC / AMF / QuickSync) using H.264, HEVC, or AV1 up to 60 FPS, with global hotkeys (F9 clip, F8 screenshot, F10 bookmark) and noise-suppressed microphone capture.",
      "Smart Auto-Clips trigger automatically on highlights: unlocked Steam achievements, CS2 & Dota 2 Game State Integration, League of Legends Live Client API, and native Windows OCR (WinRT) across games (kills, aces, victories). Includes a minimalist gallery and 1-click Discord Webhook sharing.",
    ],
    ctaLabel: "Read the Instant Replay guide",
    illustration: `${import.meta.env.BASE_URL}feature-guides/replay.png`,
    alt: "Cali instant replay shortcuts",
    caption: "GPU Instant Replay — Circular AV1 60 FPS buffer and smart Auto-Clips",
    reverse: false,
    altMesh: false,
  },
  {
    id: "stats",
    articleId: "wrapped",
    title: "Advanced Stats & Monthly Wrapped",
    paragraphs: [
      "Accurate playtime tracking combining Steam data with live-tracked sessions across Epic Games, Riot Games, Battle.net, and local .exe titles.",
      "Interactive charts: activity heatmap, game and platform breakdowns, session records, streaks, and a Monthly Recap ('Wrapped') card highlighting your #1 game, month-over-month delta, animated Top 3 podium, favorite time slot, and longest session.",
    ],
    ctaLabel: "Read the Stats guide",
    illustration: `${import.meta.env.BASE_URL}feature-guides/wrapped.png`,
    alt: "Cali playtime stats feature overview",
    caption: "Advanced Stats — Monthly Wrapped recap and annual activity heatmap",
    reverse: true,
    altMesh: true,
  },
  {
    id: "social",
    articleId: "social",
    title: "Discord Rich Presence & Social",
    paragraphs: [
      "Connect your own Discord application in Settings to use Rich Presence over local IPC. Cali shows 'Playing Cali · In Cali' in the launcher, then switches to 'Playing <Game Name>' with a live session timer as soon as a game runs.",
      "Keep an eye on your real-time online Steam friends dock and customize your profile via a clean pop-up: display name, avatar, banner, accent ring color, and custom status.",
    ],
    ctaLabel: "Read the Discord RPC guide",
    illustration: `${import.meta.env.BASE_URL}feature-guides/social.png`,
    alt: "Cali social feature overview",
    caption: "Native Discord RPC & Social — Profile customization and live Steam friends",
    reverse: false,
    altMesh: false,
  },
];

export function FeatureZigZag({
  palette,
  onOpenArticle,
  onOpenLightbox,
}: FeatureZigZagProps) {
  return (
    <div className="py-4 sm:py-8">
      {FEATURES.map((feat) => {
        const mesh = feat.altMesh ? palette.studioMeshAlt : palette.studioMesh;
        return (
          <section key={feat.id} id={feat.id} className="py-14 lg:py-[64px]">
            <div className="u-shell grid grid-cols-1 md:grid-cols-2 items-center gap-9 lg:gap-[88px]">
              {/* Text column */}
              <div
                className={`max-w-[500px] ${
                  feat.reverse ? "order-1 md:order-2" : "order-1"
                }`}
              >
                <h2
                  className="font-semibold text-[34px] sm:text-[44px] lg:text-[52px] leading-[1.0] tracking-[-0.05em] text-[#f5f5f5]"
                  style={{ textWrap: "balance" }}
                >
                  {feat.title}
                </h2>

                {feat.paragraphs.map((p, idx) => (
                  <p
                    key={idx}
                    className={`${
                      idx === 0 ? "mt-6" : "mt-3.5"
                    } text-[16px] leading-[1.64] tracking-[-0.012em] text-[#d8d8d8]`}
                  >
                    {p}
                  </p>
                ))}

                <div className="mt-7">
                  <a
                    href={getArticleHref(feat.articleId)}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                      e.preventDefault();
                      onOpenArticle(feat.articleId);
                    }}
                    className="cali-press inline-flex items-center justify-center min-h-[50px] px-6 rounded-full bg-[#383838] hover:bg-[#484848] text-[14px] font-semibold text-[#f5f5f5]"
                  >
                    {feat.ctaLabel}
                  </a>
                </div>
              </div>

              {/* Cali feature illustration */}
              <button
                type="button"
                onClick={() =>
                  onOpenLightbox({
                    src: feat.illustration,
                    alt: feat.alt,
                    caption: feat.caption,
                  })
                }
                className={`group relative block w-full rounded-[22px] p-3.5 sm:p-5 overflow-hidden text-left cursor-zoom-in ${
                  feat.reverse ? "order-2 md:order-1" : "order-2"
                }`}
                style={{ background: mesh }}
              >
                <img
                  src={feat.illustration}
                  alt={feat.alt}
                  width={1360}
                  height={820}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-auto aspect-[1360/820] block rounded-[16px] shadow-[0_18px_48px_rgba(0,0,0,0.42)] transition-transform duration-300 group-hover:scale-[1.012]"
                />
                <span className="pointer-events-none absolute right-6 bottom-6 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/75 backdrop-blur-md text-[11px] font-medium text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Expand</span>
                </span>
              </button>
            </div>
          </section>
        );
      })}
    </div>
  );
}
