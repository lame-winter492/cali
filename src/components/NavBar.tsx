import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Users, UserPlus, Gamepad2, Library, Clapperboard, Search, ExternalLink, Inbox, X } from "lucide-react";
import type { Game, SteamProfile, ViewMode } from "../types";
import { GameCover } from "./GameCover";
import { api, personaStateLabel, resolveImageSrc } from "../lib/tauri";
import { usePlatformInfo } from "../lib/platformInfo";
import { useI18n } from "../lib/i18n";
import { BrandLogo } from "./BrandLogo";


export function NavBar({
  favorites, onGame, rail,
  activeView,
  onSelectView,
}: {
  rail: boolean;
  favorites: Game[];
  onGame: (game: Game) => void;
  activeView: ViewMode;
  onSelectView: (view: ViewMode) => void;
}) {
  const { pick } = useI18n();
  const platform = usePlatformInfo();
  const items: { id: ViewMode; label: string }[] = [
    { id: "hero", label: pick("Accueil", "Home", "Inicio", "Start", "Start") },
    { id: "library", label: pick("Bibliothèque", "Library", "Biblioteca", "Bibliothek", "Biblioteka") },
    ...(platform && (platform.replay_capture || platform.screenshot)
      ? [{ id: "captures" as ViewMode, label: pick("Clips", "Clips", "Clips", "Clips", "Klipy") }]
      : []),
  ];

  if (rail) {
    return (
      <nav className="cali-rail">
        <button className="flex items-center gap-2 font-bold text-xl tracking-tight" onClick={() => onSelectView("hero")} aria-label="Cali">
          <BrandLogo className="h-9 w-9" /><span>Cali</span>
        </button>
        <div className="grid gap-2 mt-10">
          {items.map(({ id, label }) => {
            const Icon = id === "hero" ? Gamepad2 : id === "library" ? Library : Clapperboard;
            return <button key={id} title={label} aria-label={label} aria-current={id === activeView ? "page" : undefined}
              onClick={() => onSelectView(id)} className="rail-action">
              <Icon size={18} /><span>{label}</span>
            </button>;
          })}
        </div>
        {!!favorites.length && <div className="mt-7 border-t border-white/10 pt-5 overflow-y-auto min-h-0">
          <span className="block mb-3 px-2 text-[10px] uppercase tracking-[.15em] text-white/50">{pick("Favoris","Favorites","Favoritos","Favoriten","Ulubione")}</span>
          {favorites.map(game => <button key={game.id} className="rail-action" onClick={() => onGame(game)} title={game.name} aria-label={game.name}>
            <div className="relative w-7 h-7 rounded-lg overflow-hidden shrink-0"><GameCover game={game} /></div>
            <span className="truncate">{game.name}</span>
          </button>)}
        </div>}
      </nav>
    );
  }

  return (
    <nav className="fixed top-4 left-[4vw] z-40 flex items-center gap-5 pointer-events-none">
      <button
        type="button"
        onClick={() => onSelectView("hero")}
        className="pointer-events-auto text-white drop-shadow-[0_4px_14px_rgba(0,0,0,0.75)]"
        title="Cali"
      >
        <BrandLogo className="w-8 h-8" />
      </button>
      <div className="pointer-events-auto h-11 flex items-center gap-0.5 rounded-full bg-black p-1 shadow-[0_10px_30px_rgba(0,0,0,0.65)]">
        {items.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectView(item.id)}
              className={`relative h-9 px-4 rounded-full text-sm font-semibold transition-colors ${
                active ? "text-zinc-950" : "text-white/60 hover:text-white"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="nav-pill"
                  transition={{ type: "spring", stiffness: 460, damping: 36 }}
                  className="absolute inset-0 rounded-full bg-white"
                />
              )}
              <span className="relative">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function initials(name: string) {
  return name.trim().slice(0, 2).toUpperCase();
}


export function FriendsButton({ friends, docked }: { friends: SteamProfile[]; docked: boolean }) {
  const { pick } = useI18n();
  const [open, setOpen] = useState(false);
  const [requests, setRequests] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const launch = (target: string) => {
    setError("");
    void api.openLink("https://steamcommunity.com/" + target).catch(err => setError(String(err)));
  };
  const ref = useRef<HTMLDivElement>(null);
  const online = friends.filter((f) => f.persona_state > 0);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);


  const sorted = friends.filter(f => f.persona_name.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => Number(b.persona_state > 0) - Number(a.persona_state > 0));

  return (
    <div ref={ref} className={docked ? "pointer-events-auto cali-social" : "pointer-events-auto relative"}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title={pick("Amis", "Friends", "Amigos", "Freunde", "Znajomi")}
        aria-expanded={open} className="social-toggle h-11 pl-3 pr-4 rounded-full bg-black shadow-[0_10px_30px_rgba(0,0,0,0.65)] inline-flex items-center gap-2.5 text-white/75 hover:text-white transition"
      >
        <Users className="w-4 h-4" strokeWidth={1.85} />
        <span className="text-xs font-semibold tabular-nums">{online.length}</span>
      </button>
      {(open || docked) && (
        <aside className={`social-panel ${open ? "is-open" : ""}`}>
          <div className="flex items-center gap-4 mb-4 text-sm font-semibold">
            <button aria-pressed={!requests} className="text-white/50 aria-pressed:text-white" onClick={() => setRequests(false)}>
              {pick("Amis", "Friends", "Amigos", "Freunde", "Znajomi")}
            </button>
            <button aria-pressed={requests} className="text-white/50 aria-pressed:text-white" onClick={() => setRequests(true)}>
              {pick("Invitations","Requests","Solicitudes","Anfragen","Zaproszenia")}
            </button>
            <button className="social-close ml-auto" aria-label="Close" onClick={() => setOpen(false)}><X size={15}/></button>
          </div>
          {requests ? <div className="space-y-3">
            <div className="rounded-2xl bg-white/[.055] p-4">
              <Inbox size={20} className="mb-3"/>
              <h3 className="text-sm font-semibold">Steam {pick("invitations","invites","invitaciones","Einladungen","zaproszenia")}</h3>
              <p className="text-xs text-white/60 my-3 leading-relaxed">{pick("Acceptez ou refusez vos invitations sur Steam.", "Review incoming requests and manage sent invites on Steam.", "Gestiona tus invitaciones en Steam.", "Verwalte erhaltene und gesendete Anfragen auf Steam.", "Zarządzaj zaproszeniami na Steam.")}</p>
              <button onClick={() => launch("my/friends/pending")} className="w-full flex items-center justify-between bg-white text-zinc-950 font-semibold text-xs rounded-xl p-3">
                {pick("Voir les invitations","View requests","Ver solicitudes","Anfragen ansehen","Zobacz zaproszenia")} <ExternalLink size={14}/>
              </button>
            </div>
            <button className="flex items-center gap-2 text-sm p-2" onClick={() => launch("my/friends/add")}><UserPlus size={16}/>{pick("Ajouter un ami","Add a friend","Añadir amigo","Freund hinzufügen","Dodaj znajomego")}</button>
          </div> : <>
          <div className="flex gap-2 items-center">
            <label className="flex items-center gap-2 bg-white/[.07] rounded-xl px-3 h-9 min-w-0 grow">
              <Search size={14} className="text-white/50 shrink-0"/>
              <input className="bg-transparent outline-none text-xs min-w-0 w-full" type="search" value={query} onChange={event => setQuery(event.target.value)}
                placeholder={pick("Rechercher","Find a friend","Buscar amigo","Freund suchen","Szukaj")} />
            </label>
            <button className="rounded-xl bg-white/[.07] p-2.5" title="Steam · Add a friend" aria-label="Steam · Add a friend" onClick={() => launch("my/friends/add")}><UserPlus size={16}/></button>
          </div>
          <div className="my-4 text-[11px] font-medium text-white/55 flex gap-2 items-center">
            <i className="w-1.5 h-1.5 rounded-full bg-emerald-400"/>{online.length} {pick("en ligne","online","en línea","online","online")}
          </div>
          {!sorted.length && <p className="text-xs text-white/60">{pick("Aucun ami", "No friends found", "Sin amigos", "Keine Freunde gefunden", "Brak znajomych")}</p>}
          {sorted.map((f) => (
            <button key={f.steam_id} onClick={() => launch("profiles/" + f.steam_id)} className="w-full text-left flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.06]">
              <div className="relative w-8 h-8 shrink-0">
                {f.avatar_url ? (
                  <img src={resolveImageSrc(f.avatar_url)} alt="" className="w-8 h-8 rounded-full object-cover" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-[10px] font-bold text-white/70">
                    {initials(f.persona_name)}
                  </div>
                )}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-zinc-900 ${
                    f.game_extra_info ? "bg-emerald-400" : f.persona_state > 0 ? "bg-sky-400" : "bg-zinc-600"
                  }`}
                />
              </div>
              <div className="min-w-0">
                <div className={`text-sm font-medium truncate ${f.persona_state > 0 ? "text-white" : "text-white/45"}`}>
                  {f.persona_name}
                </div>
                <div className="text-xs text-white/45 truncate">
                  {personaStateLabel(f.persona_state, f.game_extra_info)}
                </div>
              </div>
            </button>
          ))}
          </>}
          {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
        </aside>
      )}
    </div>
  );
}
