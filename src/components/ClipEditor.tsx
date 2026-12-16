import { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw, Scissors } from "lucide-react";
import { api, resolveImageSrc } from "../lib/tauri";
import type { CaptureItem, ClipEditOptions, ClipFormat } from "../types";

const MIN_RANGE = 0.4;
const ASPECTS = {
  original: "Source",
  landscape: "16:9",
  square: "1:1",
  portrait: "9:16",
} satisfies Record<ClipEditOptions["aspect"], string>;

const field = "w-full rounded-lg bg-zinc-900 border border-white/15 px-2.5 py-2 text-sm text-white";
const button = "inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-medium disabled:opacity-40";

function timecode(seconds: number) {
  const ms = Math.round(Math.max(0, seconds) * 1000);
  return String(Math.floor(ms / 60000)).padStart(2, "0") + ":" +
    String(Math.floor(ms / 1000) % 60).padStart(2, "0") + "." +
    String(ms % 1000).padStart(3, "0");
}

function initialOptions(clip: CaptureItem): ClipEditOptions {
  return { title: clip.custom_title ?? "", speed: 1, volume: 1, aspect: "original", max_size: 0, fps: 0 };
}

export function ClipEditor({ clip, onClose, onExport }: {
  clip: CaptureItem;
  onClose: () => void;
  onExport: (start: number, end: number, format: ClipFormat, options: ClipEditOptions) => Promise<void>;
}) {
  const player = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);
  const [sourceRatio, setSourceRatio] = useState(16 / 9);
  const [playhead, setPlayhead] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [repeat, setRepeat] = useState(true);
  const [options, setOptions] = useState(() => initialOptions(clip));
  const [format, setFormat] = useState<ClipFormat>("mp4");
  const [waveform, setWaveform] = useState<number[]>([]);
  const [showWaveform, setShowWaveform] = useState(false);
  const [waveStatus, setWaveStatus] = useState("");
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const ratio = options.aspect === "original" ? sourceRatio : { landscape: 16 / 9, square: 1, portrait: 9 / 16 }[options.aspect];

  useEffect(() => {
    if (!player.current) return;
    player.current.playbackRate = options.speed;
    player.current.volume = options.volume;
  }, [options.speed, options.volume]);

  useEffect(() => {
    if (!showWaveform) return;
    let active = true;
    setWaveStatus("Loading waveform…");
    void api.getClipWaveform(clip.path).then((bars) => {
      if (!active) return;
      setWaveform(bars);
      setWaveStatus(bars.length ? "" : "No audio waveform available.");
    }).catch(() => {
      if (active) setWaveStatus("Audio waveform unavailable for this clip.");
    });
    return () => { active = false; };
  }, [clip.path, showWaveform]);

  function seek(seconds: number) {
    const next = Math.min(duration, Math.max(0, seconds));
    if (player.current) player.current.currentTime = next;
    setPlayhead(next);
  }

  function trimIn(seconds: number) {
    if (Number.isFinite(seconds)) setStart(Math.max(0, Math.min(end - MIN_RANGE, seconds)));
  }

  function trimOut(seconds: number) {
    if (Number.isFinite(seconds)) setEnd(Math.min(duration, Math.max(start + MIN_RANGE, seconds)));
  }

  function togglePlayback() {
    const video = player.current;
    if (!video || duration <= 0) return;
    if (!video.paused) { video.pause(); return; }
    if (video.currentTime < start || video.currentTime >= end) seek(start);
    void video.play().catch(() => setError("Preview could not start."));
  }

  function reset() {
    player.current?.pause();
    setStart(0);
    setEnd(duration);
    setOptions(initialOptions(clip));
    setFormat("mp4");
    setError("");
    setMessage("");
    seek(0);
  }

  async function save() {
    if (exporting || end - start < MIN_RANGE) return;
    setExporting(true);
    setMessage("");
    setError("");
    player.current?.pause();
    try {
      await onExport(start, end, format, options);
      setMessage("Export saved as a new clip in your library.");
    } catch (reason) {
      setError(String(reason));
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-2xl border border-white/15 bg-zinc-950 text-white"
      tabIndex={0} aria-label="Clip editor"
      onKeyDown={(event) => {
        if (event.ctrlKey || event.altKey || event.metaKey ||
          (event.target instanceof HTMLElement && event.target.closest("input, select, button"))) return;
        const key = event.key.toLowerCase();
        if (![" ", "i", "o", "arrowleft", "arrowright"].includes(key)) return;
        event.preventDefault();
        if (key === " ") togglePlayback();
        if (key === "i") trimIn(playhead);
        if (key === "o") trimOut(playhead);
        if (key === "arrowleft") seek(playhead - (event.shiftKey ? 5 : 1));
        if (key === "arrowright") seek(playhead + (event.shiftKey ? 5 : 1));
      }}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-semibold"><Scissors size={16} /> Clip editor</h2>
          <p className="truncate text-xs text-white/55">{clip.custom_title || clip.filename}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className={button} disabled={exporting} onClick={reset}><RotateCcw size={14} /> Reset</button>
          <button type="button" className={button} onClick={onClose}>Back to preview</button>
          <button type="button" disabled={exporting || end - start < MIN_RANGE}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-zinc-950 disabled:opacity-40"
            onClick={() => void save()}><Download size={15} />{exporting ? "Exporting…" : "Export copy"}</button>
        </div>
      </header>

      <div className="grid gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="grid h-[min(42vh,31rem)] min-h-40 place-items-center overflow-hidden rounded-xl bg-black">
          <div className="relative overflow-hidden" style={{ aspectRatio: ratio, width: "min(100%, " + (42 * ratio) + "vh, " + (31 * ratio) + "rem)", maxHeight: "100%" }}>
            <video ref={player} src={resolveImageSrc(clip.path)} playsInline preload="metadata"
              className="absolute inset-0 h-full w-full object-cover" onClick={togglePlayback}
              onLoadedMetadata={(event) => {
                const video = event.currentTarget;
                if (!Number.isFinite(video.duration)) return;
                setDuration(video.duration);
                setEnd(video.duration);
                if (video.videoHeight) setSourceRatio(video.videoWidth / video.videoHeight);
              }}
              onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
              onError={() => setError("This video could not be opened for preview.")}
              onTimeUpdate={(event) => {
                const video = event.currentTarget;
                if (!video.paused && end > start && video.currentTime >= end) {
                  if (!repeat) video.pause();
                  seek(repeat ? start : end);
                  return;
                }
                setPlayhead(video.currentTime);
              }} />
          </div>
        </div>

        <aside className="grid content-start gap-2 rounded-xl bg-white/[0.04] p-3 text-xs">
          <label className="grid gap-1">Export name
            <input className={field} value={options.title} maxLength={100} placeholder="Optional"
              onChange={(event) => setOptions({ ...options, title: event.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1">Crop
              <select className={field} value={options.aspect}
                onChange={(event) => setOptions({ ...options, aspect: event.target.value as ClipEditOptions["aspect"] })}>
                {Object.entries(ASPECTS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label className="grid gap-1">Speed
              <select className={field} value={options.speed}
                onChange={(event) => setOptions({ ...options, speed: Number(event.target.value) })}>
                {[0.5, 0.75, 1, 1.25, 1.5, 2].map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
              </select>
            </label>
            <label className="grid gap-1">Size
              <select className={field} value={options.max_size}
                onChange={(event) => setOptions({ ...options, max_size: Number(event.target.value) })}>
                <option value={0}>Source</option><option value={1080}>Max 1080px</option><option value={720}>Max 720px</option>
              </select>
            </label>
            <label className="grid gap-1">Frame rate
              <select className={field} value={options.fps}
                onChange={(event) => setOptions({ ...options, fps: Number(event.target.value) })}>
                <option value={0}>Source</option><option value={30}>30 FPS</option><option value={60}>60 FPS</option>
              </select>
            </label>
          </div>
          <label className="grid gap-1">Format
            <select className={field} value={format} onChange={(event) => setFormat(event.target.value as ClipFormat)}>
              <option value="mp4">MP4</option><option value="webm">WebM</option><option value="mov">MOV</option>
            </select>
          </label>
          <label className="grid gap-1">Volume · {options.volume === 0 ? "Muted" : Math.round(options.volume * 100) + "%"}
            <input type="range" min={0} max={1} step={0.05} value={options.volume}
              onChange={(event) => setOptions({ ...options, volume: event.target.valueAsNumber })} />
          </label>
        </aside>
      </div>

      <div className="grid gap-3 border-t border-white/10 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={button} onClick={togglePlayback} disabled={!duration}>
            {playing ? <Pause size={15} /> : <Play size={15} />}{playing ? "Pause" : "Play selection"}
          </button>
          <span className="font-mono text-xs tabular-nums">{timecode(playhead)} / {timecode(duration)}</span>
          <label className="ml-auto flex items-center gap-1.5 text-xs"><input type="checkbox" checked={repeat} onChange={(event) => setRepeat(event.target.checked)} /> Loop selection</label>
          <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={showWaveform} onChange={(event) => setShowWaveform(event.target.checked)} /> Waveform</label>
        </div>
        <div className="relative grid h-14 overflow-hidden rounded-lg bg-white/5">
          {duration > 0 && <div className="pointer-events-none absolute inset-y-0 border-x border-white/65 bg-white/15"
            style={{ left: (start / duration * 100) + "%", right: (100 - end / duration * 100) + "%" }} />}
          {showWaveform && <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center gap-px px-1">
            {waveform.map((bar, index) => <i key={index} className="flex-1 rounded bg-white/35" style={{ height: Math.max(3, bar * 85) + "%" }} />)}
          </div>}
          <input type="range" aria-label="Timeline playhead" className="relative z-10 m-0 w-full cursor-pointer self-center"
            min={0} max={duration || 1} step={0.01} value={playhead} disabled={!duration}
            onChange={(event) => seek(event.target.valueAsNumber)} />
        </div>
        {showWaveform && waveStatus && <p className="text-xs text-white/60">{waveStatus}</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="grid gap-1">
            <label className="grid gap-1 text-xs">In · {timecode(start)}
              <input aria-label="Trim in" type="range" min={0} max={Math.max(0, end - MIN_RANGE)}
                value={start} step={0.01} disabled={duration < MIN_RANGE}
                onChange={(event) => { trimIn(event.target.valueAsNumber); seek(event.target.valueAsNumber); }} />
            </label>
            <button type="button" className={button} onClick={() => trimIn(playhead)} disabled={!duration}>Set in at playhead (I)</button>
          </div>
          <div className="grid gap-1">
            <label className="grid gap-1 text-xs">Out · {timecode(end)}
              <input aria-label="Trim out" type="range" min={Math.min(duration, start + MIN_RANGE)} max={duration}
                value={end} step={0.01} disabled={duration < MIN_RANGE}
                onChange={(event) => { trimOut(event.target.valueAsNumber); seek(event.target.valueAsNumber); }} />
            </label>
            <button type="button" className={button} onClick={() => trimOut(playhead)} disabled={!duration}>Set out at playhead (O)</button>
          </div>
        </div>
        {!!clip.markers?.length && <div className="flex flex-wrap gap-1.5">
          {clip.markers.map((marker, index) => <button key={index} type="button" className={button} onClick={() => seek(marker.time_sec)}>
            {timecode(marker.time_sec)} {marker.label}
          </button>)}
        </div>}
        <p className="text-xs text-white/65">Export duration · {timecode((end - start) / options.speed)}. Your source clip stays in the library.</p>
        {message && <p role="status" className="text-xs text-white">{message}</p>}
        {error && <p role="alert" className="break-words text-xs text-red-300">{error}</p>}
      </div>
    </section>
  );
}
