import { useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { AnimatePresence, motion } from "framer-motion";
import {
  Maximize2,
  Minus,
  Play,
  Search,
  Settings,
  X,
} from "lucide-react";
import type { Game } from "../types";
import { resolveImageSrc } from "../lib/tauri";
import { PLATFORM_LABELS } from "../lib/platforms";
import { fallbackArt } from "../lib/fallbackArt";
import { useI18n } from "../lib/i18n";

interface TopBarProps {
  allGames: Game[];
  showGameAndProfile?: boolean;
  onSelectGame: (game: Game) => void;
  onPlayGame: (game: Game) => void;
  onOpenLibrary: () => void;
  onEnterBigScreen: () => void;
  onOpenSettings: () => void;
  settingsOpen: boolean;
  extra?: React.ReactNode;
}

export function TopBar({
  allGames,
  showGameAndProfile = true,
  onSelectGame,
  onPlayGame,
  onOpenLibrary,
  onEnterBigScreen,
  onOpenSettings,
  settingsOpen,
  extra,
}: TopBarProps) {
  const { pick } = useI18n();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedResult, setSelectedResult] = useState(0);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!showGameAndProfile) {

      setSearchOpen(false);
    }
  }, [showGameAndProfile]);

  useEffect(() => {
    if (!showGameAndProfile) return;
    const onGlobalKey = (event: KeyboardEvent) => {
      if (event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey)) return;
      if (!["f", "k"].includes(event.key.toLowerCase())) return;
      event.preventDefault();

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

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label={pick("Paramètres", "Settings", "Ajustes", "Einstellungen", "Ustawienia")}
          title={pick("Paramètres", "Settings", "Ajustes", "Einstellungen", "Ustawienia")}
          aria-pressed={settingsOpen}
          className={"pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.65)] transition " +
            (settingsOpen ? "bg-white text-zinc-950" : "bg-black text-white/70 hover:text-white")}
        >
          <Settings size={18} aria-hidden="true" />
        </button>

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
