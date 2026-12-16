import { useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open } from "@tauri-apps/plugin-dialog";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  Check,
  Image as ImageIcon,
  Maximize2,
  Minus,
  Play,
  RotateCcw,
  Search,
  User,
  X,
} from "lucide-react";
import type {
  Game,
  ProfileAccentRing,
  ProfileCustomization,
  ProfileStatusMode,
  SteamProfile,
} from "../types";
import { personaStateLabel, resolveImageSrc } from "../lib/tauri";
import { PLATFORM_LABELS } from "../lib/platforms";
import { fallbackArt } from "../lib/fallbackArt";
import { getActiveLanguage, pickText, useI18n } from "../lib/i18n";

interface TopBarProps {
  allGames: Game[];
  profile: SteamProfile | null;
  profileCustom?: ProfileCustomization;
  showGameAndProfile?: boolean;
  showProfile?: boolean;
  onSelectGame: (game: Game) => void;
  onPlayGame: (game: Game) => void;
  onOpenLibrary: () => void;
  onRefreshSocial: () => void;
  onUpdateProfileCustom: (next: ProfileCustomization) => Promise<void>;
  onEnterBigScreen: () => void;
  extra?: React.ReactNode;
}

type PickFn = (fr: string, en: string, es?: string, de?: string, pl?: string) => string;

const DEFAULT_PROFILE_CUSTOM: ProfileCustomization = {
  display_name: "",
  avatar_path: "",
  banner_path: "",
  status_mode: "auto",
  status_text: "",
  accent_ring: "none",
};

const RING_CLASSES: Record<ProfileAccentRing, string> = {
  none: "",
  white: "ring-2 ring-white/90",
  emerald: "ring-2 ring-emerald-400",
  sky: "ring-2 ring-sky-400",
  amber: "ring-2 ring-amber-400",
  violet: "ring-2 ring-violet-400",
};

const RING_SWATCHES: { id: ProfileAccentRing; label: string; bg: string }[] = [
  { id: "none", label: "Aucun", bg: "bg-zinc-800 border border-white/20" },
  { id: "white", label: "Blanc", bg: "bg-white" },
  { id: "emerald", label: "Vert", bg: "bg-emerald-400" },
  { id: "sky", label: "Bleu", bg: "bg-sky-400" },
  { id: "amber", label: "Ambre", bg: "bg-amber-400" },
  { id: "violet", label: "Violet", bg: "bg-violet-400" },
];

const STATUS_MODES: { id: ProfileStatusMode; label: string; dot: string }[] = [
  { id: "auto", label: "Auto", dot: "bg-zinc-400" },
  { id: "online", label: "En ligne", dot: "bg-emerald-400" },
  { id: "busy", label: "Occupé", dot: "bg-rose-400" },
  { id: "away", label: "Absent", dot: "bg-amber-400" },
  { id: "offline", label: "Hors ligne", dot: "bg-zinc-500" },
];

function ringLabel(id: ProfileAccentRing, pick: PickFn): string {
  switch (id) {
    case "white":
      return pick("Blanc", "White", "Blanco", "Weiß");
    case "emerald":
      return pick("Vert", "Green", "Verde", "Grün");
    case "sky":
      return pick("Bleu", "Blue", "Azul", "Blau");
    case "amber":
      return pick("Ambre", "Amber", "Ámbar", "Bernstein");
    case "violet":
      return pick("Violet", "Violet", "Violeta", "Violett");
    default:
      return pick("Aucun", "None", "Ninguno", "Keiner");
  }
}

function modeLabel(id: ProfileStatusMode, pick: PickFn): string {
  switch (id) {
    case "online":
      return pick("En ligne", "Online", "En línea", "Online");
    case "busy":
      return pick("Occupé", "Busy", "Ocupado", "Beschäftigt");
    case "away":
      return pick("Absent", "Away", "Ausente", "Abwesend");
    case "offline":
      return pick("Hors ligne", "Offline", "Desconectado", "Offline");
    default:
      return "Auto";
  }
}

function resolveStatusDisplay(
  profile: SteamProfile | null,
  custom: ProfileCustomization
): { dotClass: string; text: string } {
  const lang = getActiveLanguage();
  const pk: PickFn = (fr, en, es, de, pl) => pickText(lang, fr, en, es, de, pl);
  const manualText = custom.status_text.trim();
  if (custom.status_mode !== "auto") {
    switch (custom.status_mode) {
      case "online":
        return { dotClass: "bg-emerald-400", text: manualText || modeLabel("online", pk) };
      case "busy":
        return { dotClass: "bg-rose-400", text: manualText || modeLabel("busy", pk) };
      case "away":
        return { dotClass: "bg-amber-400", text: manualText || modeLabel("away", pk) };
      case "offline":
        return { dotClass: "bg-zinc-500", text: manualText || modeLabel("offline", pk) };
    }
  }

  const isInGame = Boolean(profile?.game_extra_info);
  const isOnline = (profile?.persona_state ?? 0) > 0;
  const dotClass = isInGame
    ? "bg-emerald-400"
    : isOnline
      ? "bg-sky-400"
      : "bg-zinc-500";
  const text =
    manualText ||
    (profile
      ? personaStateLabel(profile.persona_state, profile.game_extra_info)
      : pk("Détection...", "Detecting...", "Detectando...", "Erkennung..."));
  return { dotClass, text };
}

export function TopBar({
  allGames,
  profile,
  profileCustom,
  showGameAndProfile = true,
  showProfile = true,
  onSelectGame,
  onPlayGame,
  onOpenLibrary,
  onRefreshSocial,
  onUpdateProfileCustom,
  onEnterBigScreen,
  extra,
}: TopBarProps) {
  const { pick } = useI18n();
  const [profileOpen, setProfileOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedResult, setSelectedResult] = useState(0);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState<ProfileCustomization>(
    profileCustom ?? DEFAULT_PROFILE_CUSTOM
  );
  const profileContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const activeCustom = profileCustom ?? DEFAULT_PROFILE_CUSTOM;

  useEffect(() => {
    setDraft(activeCustom);
  }, [
    activeCustom.display_name,
    activeCustom.avatar_path,
    activeCustom.banner_path,
    activeCustom.status_mode,
    activeCustom.status_text,
    activeCustom.accent_ring,
  ]);

  useEffect(() => {
    if (!profileOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        profileContainerRef.current &&
        !profileContainerRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProfileOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [profileOpen]);

  useEffect(() => {
    if (!showGameAndProfile) {
      setProfileOpen(false);
      setSearchOpen(false);
    }
  }, [showGameAndProfile]);

  useEffect(() => {
    if (!showGameAndProfile) return;
    const onGlobalKey = (event: KeyboardEvent) => {
      if (event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey)) return;
      if (!["f", "k"].includes(event.key.toLowerCase())) return;
      event.preventDefault();
      setProfileOpen(false);
      if (searchOpen) {
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else {
        setSearchQuery("");
        setSelectedResult(0);
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [showGameAndProfile, searchOpen]);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().normalize("NFKC").toLowerCase();
    if (!query) return allGames.slice(0, 8);
    const words = query.split(/\s+/);
    const matches = allGames.flatMap((game) => {
      const name = game.name.normalize("NFKC").toLowerCase();
      const platform = PLATFORM_LABELS[game.source]?.toLowerCase() ?? "";
      const searchable = `${name} ${platform}`;
      if (!words.every((word) => searchable.includes(word))) return [];
      return [{ game, rank: name === query ? 0 : name.startsWith(query) ? 1 : 2 }];
    });
    return matches.sort((a, b) => a.rank - b.rank).slice(0, 10).map(({ game }) => game);
  }, [allGames, searchQuery]);

  const activeResult = Math.min(selectedResult, searchResults.length - 1);
  const closeSearch = () => {
    setSearchOpen(false);
    searchTriggerRef.current?.focus();
  };
  const searchLabel = pick("Rechercher un jeu", "Search games", "Buscar juegos", "Spiele suchen", "Szukaj gier");
  const searchShortcut = pick("Ctrl+F", "Ctrl+F", "Ctrl+F", "Strg+F", "Ctrl+F");

  const effectiveAvatar = resolveImageSrc(
    activeCustom.avatar_path || profile?.avatar_url
  );
  const effectiveName =
    activeCustom.display_name.trim() || profile?.persona_name || "Steam";
  const effectiveRingClass =
    RING_CLASSES[activeCustom.accent_ring] ?? RING_CLASSES.none;
  const effectiveStatus = resolveStatusDisplay(profile, activeCustom);

  const draftAvatar = resolveImageSrc(draft.avatar_path || profile?.avatar_url);
  const draftBanner = resolveImageSrc(draft.banner_path);
  const draftName = draft.display_name.trim() || profile?.persona_name || "Steam";
  const draftRingClass = RING_CLASSES[draft.accent_ring] ?? RING_CLASSES.none;
  const draftStatus = resolveStatusDisplay(profile, draft);

  const handleBrowseImage = async (target: "avatar_path" | "banner_path") => {
    const selected = await open({
      multiple: false,
      title:
        target === "avatar_path"
          ? pickText(getActiveLanguage(), "Choisir un avatar personnalisé", "Choose a custom avatar", "Elegir un avatar personalizado", "Eigenen Avatar wählen", "Wybierz własny awatar")
          : pickText(getActiveLanguage(), "Choisir une bannière de profil", "Choose a profile banner", "Elegir un banner de perfil", "Profilbanner wählen", "Wybierz baner profilu"),
      filters: [
        { name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "gif"] },
      ],
    });
    if (typeof selected === "string" && selected) {
      setDraft((prev) => ({ ...prev, [target]: selected }));
    }
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      await onUpdateProfileCustom(draft);
      setProfileOpen(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResetProfile = async () => {
    setSavingProfile(true);
    try {
      setDraft(DEFAULT_PROFILE_CUSTOM);
      await onUpdateProfileCustom(DEFAULT_PROFILE_CUSTOM);
      setProfileOpen(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleMinimize = () => {
    void getCurrentWindow().minimize();
  };

  const handleClose = () => {
    void getCurrentWindow().close();
  };

  return (
    <>
      {/* Transparent Frameless Window Drag Strip */}
      <div
        data-tauri-drag-region
        className="fixed top-0 inset-x-0 h-14 z-30 select-none"
      />

      <AnimatePresence>
        {showGameAndProfile && searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] flex items-start justify-center bg-black/35 px-4 pt-[max(4.5rem,10vh)]"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeSearch();
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={searchLabel}
              initial={{ opacity: 0, scale: 0.92, y: -12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -8 }}
              transition={{ duration: 0.17 }}
              className="w-full max-w-[34rem] overflow-hidden rounded-[1.8rem] border border-white/15 bg-zinc-950 shadow-[0_24px_70px_rgba(0,0,0,0.8)]"
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                if (event.key === "Escape") {
                  event.stopPropagation();
                  closeSearch();
                }
                if (event.key === "Tab") {
                  const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("input, button"));
                  const first = focusable[0];
                  const last = focusable[focusable.length - 1];
                  if ((event.shiftKey && document.activeElement === first) ||
                      (!event.shiftKey && document.activeElement === last)) {
                    event.preventDefault();
                    (event.shiftKey ? last : first)?.focus();
                  }
                }
              }}
            >
              <div className="flex h-14 items-center gap-3 px-5">
                <Search size={19} className="shrink-0 text-white/55" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="text"
                  role="combobox"
                  aria-label={searchLabel}
                  aria-expanded={true}
                  aria-controls="home-game-search-results"
                  aria-activedescendant={activeResult >= 0 ? `home-game-result-${activeResult}` : undefined}
                  autoComplete="off"
                  spellCheck={false}
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    setSelectedResult(0);
                  }}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                      event.preventDefault();
                      if (searchResults.length === 0) return;
                      const offset = event.key === "ArrowDown" ? 1 : -1;
                      const next = (activeResult + offset + searchResults.length) % searchResults.length;
                      setSelectedResult(next);
                      document.getElementById(`home-game-result-${next}`)?.scrollIntoView?.({ block: "nearest" });
                    } else if (event.key === "Enter" && activeResult >= 0) {
                      event.preventDefault();
                      onSelectGame(searchResults[activeResult]);
                      closeSearch();
                    }
                  }}
                  placeholder={searchLabel}
                  className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-white/45 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={closeSearch}
                  aria-label={pick("Fermer", "Close", "Cerrar", "Schließen", "Zamknij")}
                  className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white/70 hover:bg-white/20"
                >
                  Esc
                </button>
              </div>

              <div id="home-game-search-results" role="listbox" aria-label={searchLabel}
                className="max-h-[55vh] overflow-y-auto border-t border-white/10 p-2">
                {searchResults.map((game, index) => {
                  const thumb = resolveImageSrc(game.icon_url || game.cover_url || game.hero_url) || fallbackArt(game);
                  return (
                    <div
                      key={game.id}
                      id={`home-game-result-${index}`}
                      role="option"
                      aria-selected={index === activeResult}
                      onMouseMove={() => setSelectedResult(index)}
                      className={`group flex items-center gap-2 rounded-2xl p-1.5 ${index === activeResult ? "bg-white/10" : ""}`}
                    >
                      <button type="button" onClick={() => { onSelectGame(game); closeSearch(); }}
                        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus-visible:outline focus-visible:outline-white">
                        <img src={thumb} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-zinc-800 object-cover" />
                        <span className="flex-1 truncate text-sm font-medium">{game.name}</span>
                        <span className="shrink-0 text-xs text-white/55">{PLATFORM_LABELS[game.source]}</span>
                      </button>
                      <button type="button" onClick={() => { closeSearch(); onPlayGame(game); }}
                        aria-label={`${pick("Lancer", "Play", "Jugar", "Spielen", "Graj")} ${game.name}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white hover:text-zinc-950">
                        <Play size={13} aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
              {searchResults.length === 0 && (
                <p role="status" className="px-5 pb-5 text-center text-sm text-white/55">
                  {pick("Aucun jeu trouvé", "No games found", "No se encontraron juegos", "Keine Spiele gefunden", "Nie znaleziono gier")}
                </p>
              )}
              <button type="button" onClick={() => { closeSearch(); onOpenLibrary(); }}
                className="w-full border-t border-white/10 px-5 py-3 text-left text-xs text-white/65 hover:bg-white/10 hover:text-white">
                {pick("Ouvrir la bibliothèque", "Open library", "Abrir biblioteca", "Bibliothek öffnen", "Otwórz bibliotekę")}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Aligned Top-Right Pills + Home Search + Discreet Window Controls */}
      <header className="fixed top-4 right-[4vw] z-40 flex items-center gap-2.5 pointer-events-none">
        {extra}
        {showGameAndProfile && (
          <button
            ref={searchTriggerRef}
            type="button"
            onClick={() => {
              setProfileOpen(false);
              setSearchQuery("");
              setSelectedResult(0);
              setSearchOpen(true);
            }}
            aria-label={searchLabel}
            aria-keyshortcuts="Control+F Meta+F"
            title={`${searchLabel} (${searchShortcut})`}
            className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-black text-white/65 shadow-[0_10px_30px_rgba(0,0,0,0.65)] hover:text-white focus-visible:outline focus-visible:outline-white"
          >
            <Search size={17} aria-hidden="true" />
          </button>
        )}

        {showGameAndProfile && showProfile && (
          <div ref={profileContainerRef} className="pointer-events-auto relative">
            {/* Avatar only; name, status and editing live in the popover */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                if (!profileOpen) onRefreshSocial();
                setProfileOpen((v) => !v);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (!profileOpen) onRefreshSocial();
                  setProfileOpen((v) => !v);
                }
              }}
              title={`${effectiveName} · ${effectiveStatus.text}`}
              className="w-11 h-11 flex items-center justify-center rounded-full bg-black shadow-[0_10px_30px_rgba(0,0,0,0.65)] cursor-pointer hover:bg-zinc-900 transition-colors"
            >
              <div className="relative w-7 h-7 rounded-full overflow-visible shrink-0">
                <div className={`w-7 h-7 rounded-full overflow-hidden bg-zinc-800 ${effectiveRingClass}`}>
                  {effectiveAvatar ? (
                    <img src={effectiveAvatar} alt={effectiveName} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/65">
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
                {(profile || activeCustom.status_mode !== "auto") && (
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-black ${effectiveStatus.dotClass}`}
                  />
                )}
              </div>
            </div>

            {/* Profile Customization Popover */}
            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute right-0 top-[52px] z-50 w-[320px] rounded-2xl bg-black border border-white/10 shadow-[0_24px_64px_rgba(0,0,0,0.88)] overflow-hidden"
                >
                  {/* Live Banner Preview Header */}
                  <div className="relative h-16 bg-zinc-900 overflow-hidden">
                    {draftBanner ? (
                      <img
                        src={draftBanner}
                        alt={pickText(getActiveLanguage(), "Bannière de profil", "Profile banner", "Banner de perfil", "Profilbanner", "Baner profilu")}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-zinc-900 via-zinc-950 to-black" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

                    <div className="absolute top-2 right-2 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleBrowseImage("banner_path")}
                        title={pick("Changer la bannière", "Change banner", "Cambiar banner", "Banner ändern")}
                        className="w-7 h-7 rounded-full bg-black/70 hover:bg-black text-white/80 hover:text-white flex items-center justify-center transition"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                      </button>
                      {draft.banner_path && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, banner_path: "" }))
                          }
                          title={pick("Retirer la bannière", "Remove banner", "Quitar banner", "Banner entfernen")}
                          className="w-7 h-7 rounded-full bg-black/70 hover:bg-black text-white/80 hover:text-white flex items-center justify-center transition"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Avatar & Identity Preview */}
                  <div className="px-4 pb-4 -mt-7 relative flex flex-col gap-3.5">
                    <div className="flex items-end gap-3">
                      <button
                        type="button"
                        onClick={() => void handleBrowseImage("avatar_path")}
                        title={pick("Choisir un avatar local", "Choose a local avatar", "Elegir avatar local", "Lokalen Avatar wählen")}
                        className="relative group/av w-14 h-14 rounded-full shrink-0 focus:outline-none"
                      >
                        <div
                          className={`w-14 h-14 rounded-full overflow-hidden bg-zinc-900 border-2 border-black ${draftRingClass}`}
                        >
                          {draftAvatar ? (
                            <img
                              src={draftAvatar}
                              alt={draftName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-white/60">
                              <User className="w-6 h-6" />
                            </div>
                          )}
                        </div>
                        <span className="absolute inset-0 rounded-full bg-black/60 opacity-0 group-hover/av:opacity-100 transition-opacity flex items-center justify-center text-white">
                          <Camera className="w-4 h-4" />
                        </span>
                        <span
                          className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-black ${draftStatus.dotClass}`}
                        />
                      </button>

                      <div className="min-w-0 flex-1 pb-0.5">
                        <div className="text-sm font-semibold text-white truncate">
                          {draftName}
                        </div>
                        <div className="text-[11px] text-white/55 truncate">
                          {draftStatus.text}
                        </div>
                      </div>

                      {draft.avatar_path && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, avatar_path: "" }))
                          }
                          title={pick("Revenir à l'avatar Steam", "Back to Steam avatar", "Volver al avatar de Steam", "Zurück zum Steam-Avatar")}
                          className="mb-1 text-[10px] text-white/50 hover:text-white transition"
                        >
                          {pick("Avatar défaut", "Default avatar", "Avatar por defecto", "Standard-Avatar")}
                        </button>
                      )}
                    </div>

                    {/* Display Name Input */}
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-medium uppercase tracking-wider text-white/45">
                        {pick("Pseudo affiché", "Display name", "Nombre visible", "Anzeigename")}
                      </label>
                      <input
                        type="text"
                        value={draft.display_name}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            display_name: e.target.value,
                          }))
                        }
                        placeholder={profile?.persona_name ?? pick("Pseudo Steam", "Steam name", "Nombre de Steam", "Steam-Name")}
                        maxLength={32}
                        className="w-full h-8 px-3 rounded-lg bg-white/[0.06] border border-white/10 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-white/30 transition"
                      />
                    </div>

                    {/* Custom Status Text */}
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-medium uppercase tracking-wider text-white/45">
                        {pick("Statut personnalisé", "Custom status", "Estado personalizado", "Eigener Status")}
                      </label>
                      <input
                        type="text"
                        value={draft.status_text}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            status_text: e.target.value,
                          }))
                        }
                        placeholder={pick("Automatique (Steam / Jeu actif)", "Automatic (Steam / Active game)", "Automático (Steam / Juego activo)", "Automatisch (Steam / Aktives Spiel)")}
                        maxLength={48}
                        className="w-full h-8 px-3 rounded-lg bg-white/[0.06] border border-white/10 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-white/30 transition"
                      />
                    </div>

                    {/* Presence Mode Selector */}
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-white/45">
                        {pick("Présence", "Presence", "Presencia", "Präsenz")}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {STATUS_MODES.map((m) => {
                          const active = draft.status_mode === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  status_mode: m.id,
                                }))
                              }
                              className={`inline-flex items-center gap-1.5 px-2.5 h-6 rounded-full text-[11px] font-medium transition ${
                                active
                                  ? "bg-white text-zinc-950 font-semibold"
                                  : "bg-white/[0.06] text-white/65 hover:text-white hover:bg-white/[0.12]"
                              }`}
                            >
                              {m.id !== "auto" && (
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${m.dot}`}
                                />
                              )}
                              <span>{modeLabel(m.id, pick)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Accent Ring Selector */}
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-white/45">
                        {pick("Contour d'avatar", "Avatar ring", "Borde de avatar", "Avatar-Rahmen")}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {RING_SWATCHES.map((sw) => {
                          const active = draft.accent_ring === sw.id;
                          return (
                            <button
                              key={sw.id}
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  accent_ring: sw.id,
                                }))
                              }
                              title={ringLabel(sw.id, pick)}
                              aria-label={ringLabel(sw.id, pick)}
                              className={`w-5 h-5 rounded-full ${sw.bg} transition-transform ${
                                active
                                  ? "ring-2 ring-white ring-offset-2 ring-offset-black scale-110"
                                  : "opacity-75 hover:opacity-100"
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <button
                        type="button"
                        disabled={savingProfile}
                        onClick={() => void handleResetProfile()}
                        className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-medium text-white/75 hover:text-white transition disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{pick("Réinitialiser", "Reset", "Restablecer", "Zurücksetzen")}</span>
                      </button>

                      <button
                        type="button"
                        disabled={savingProfile}
                        onClick={() => void handleSaveProfile()}
                        className="inline-flex items-center gap-1.5 px-4 h-8 rounded-full bg-white hover:bg-zinc-100 text-[11px] font-semibold text-zinc-950 transition disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>
                          {savingProfile
                            ? pick("Enregistrement...", "Saving...", "Guardando...", "Speichern...")
                            : pick("Enregistrer", "Save", "Guardar", "Speichern")}
                        </span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Discreet Frameless Window Controls */}
        <div className="pointer-events-auto h-11 flex items-center gap-0.5 px-1.5 rounded-full bg-black border-0 shadow-[0_10px_30px_rgba(0,0,0,0.65)]">
          <button
            type="button"
            onClick={handleMinimize}
            title={pick("Minimiser", "Minimize", "Minimizar", "Minimieren")}
            aria-label={pick("Minimiser la fenêtre", "Minimize window", "Minimizar ventana", "Fenster minimieren")}
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/65 hover:text-white hover:bg-white/10 transition"
          >
            <Minus className="w-3.5 h-3.5" strokeWidth={1.85} />
          </button>
          <button
            type="button"
            onClick={onEnterBigScreen}
            title={pick("Mode plein écran", "Fullscreen mode", "Modo pantalla completa", "Vollbildmodus", "Tryb pełnoekranowy")}
            aria-label={pick("Mode plein écran", "Fullscreen mode", "Modo pantalla completa", "Vollbildmodus", "Tryb pełnoekranowy")}
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/65 hover:text-white hover:bg-white/10 transition"
          >
            <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.85} />
          </button>
          <button
            type="button"
            onClick={handleClose}
            title={pick("Fermer", "Close", "Cerrar", "Schließen")}
            aria-label={pick("Fermer la fenêtre", "Close window", "Cerrar ventana", "Fenster schließen")}
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/65 hover:text-white hover:bg-white/15 transition"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.85} />
          </button>
        </div>
      </header>
    </>
  );
}
