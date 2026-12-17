import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Game } from "../types";
import { useI18n } from "../lib/i18n";
import { gameHeroSrc, GameCover } from "./GameCover";

interface HomeShelfProps {
  games: Game[];
  selectedId: string | null;
  runningGameIds: Set<string>;
  onSelect: (game: Game) => void;
  onPlay: (game: Game) => void;
  onOpenLibrary: () => void;
}

/** Row of covers under the home hero, as in the fullscreen mode. */
export function HomeShelf({ games, selectedId, runningGameIds, onSelect, onPlay, onOpenLibrary }: HomeShelfProps) {
  const strip = useRef<HTMLDivElement>(null);
  const { pick } = useI18n();
  if (games.length === 0) return null;

  return (
    <section className="cali-shelf w-full">
      <div className="flex items-center justify-between mb-3 pr-1">
        <h2 className="text-sm font-semibold text-white/85 drop-shadow">
          {pick("Joués récemment", "Recently played", "Jugados recientemente", "Zuletzt gespielt", "Ostatnio grane")}
        </h2>
        <div className="flex items-center gap-2">
        {games.length > 3 && [-1, 1].map(direction => (
          <button key={direction} aria-label={direction < 0 ? "Previous games" : "Next games"}
            className="rounded-full bg-white/10 hover:bg-white/20 p-1.5"
            onClick={() => strip.current?.scrollBy({ left: direction * strip.current.clientWidth * .85, behavior: "smooth" })}>
            {direction < 0 ? <ChevronLeft size={14}/> : <ChevronRight size={14}/>}
          </button>
        ))}
        <button
          type="button"
          onClick={onOpenLibrary}
          className="inline-flex items-center gap-1 text-xs font-medium text-white/55 hover:text-white transition"
        >
          {pick("Tout voir", "See all", "Ver todo", "Alle anzeigen", "Zobacz wszystko")}
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        </div>
      </div>
      <div ref={strip} className="flex gap-4 overflow-x-auto no-scrollbar py-2 -my-2 px-1 -mx-1">
        {games.map((game) => {
          const active = game.id === selectedId;
          return (
            <button
              key={game.id}
              type="button"
              data-pad-card
              onClick={() => onSelect(game)}
              onDoubleClick={() => onPlay(game)}
              title={game.name}
              className={`relative shrink-0 w-[clamp(144px,15vw,260px)] aspect-[1.65] rounded-2xl overflow-hidden bg-zinc-900 transition-[transform,opacity,box-shadow] duration-200 ${
                active
                  ? "ring-2 ring-white scale-[1.04] shadow-[0_14px_30px_rgba(0,0,0,0.6)]"
                  : "opacity-75 hover:opacity-100 hover:scale-[1.03]"
              }`}
            >
              <GameCover game={game} />
              <img src={gameHeroSrc(game)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" onError={event => { event.currentTarget.style.display = "none"; }} />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 to-transparent px-3 pb-2.5 pt-9 text-left text-xs font-semibold truncate">{game.name}</span>
              {runningGameIds.has(game.id) && (
                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-white text-zinc-950 text-[9px] font-semibold">
                  {pick("En cours", "Running", "En curso", "Läuft", "Uruchomiona")}
                </span>
              )}
              <span data-pad-action="play" className="hidden" onClick={(e) => { e.stopPropagation(); onPlay(game); }} />
            </button>
          );
        })}
      </div>
    </section>
  );
}
