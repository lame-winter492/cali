import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { confirm } from "@tauri-apps/plugin-dialog";
import { RefreshCw } from "lucide-react";
import { useI18n } from "../lib/i18n";
import { api } from "../lib/tauri";
import {
  checkForUpdates,
  installPendingUpdate,
  useUpdaterStatus,
  rollBackToVersion,
} from "../lib/updater";
import { CorbelSwitch } from "./SettingsView";

/** Settings → System: silent auto-update toggle, current version and manual check. */
export function UpdaterSettingsCard({
  autoUpdate,
  onChange,
}: {
  autoUpdate: boolean;
  onChange: (next: boolean) => Promise<void>;
}) {
  const { pick } = useI18n();
  const status = useUpdaterStatus();
  const [version, setVersion] = useState("");
  const [olderVersions, setOlderVersions] = useState<string[] | null>(null);
  const [selectedVersion, setSelectedVersion] = useState("");
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [versionError, setVersionError] = useState("");

  const loadOlderVersions = async () => {
    setLoadingVersions(true);
    setVersionError("");
    try {
      const versions = await api.listOlderReleases();
      setOlderVersions(versions);
      setSelectedVersion(versions[0] ?? "");
    } catch (error) {
      setVersionError(String(error));
    } finally {
      setLoadingVersions(false);
    }
  };

  const handleRollback = async () => {
    if (!selectedVersion) return;
    if (!await confirm(`Install Cali v${selectedVersion}? Cali will restart and automatic updates will be paused.`, "Install older version")) return;
    setVersionError("");
    try {
      await rollBackToVersion(selectedVersion, () => onChange(false));
    } catch (error) {
      setVersionError(String(error));
    }
  };

  useEffect(() => {
    void getVersion().then(setVersion).catch(() => {});
  }, []);

  const busy =
    status.phase === "checking" ||
    status.phase === "downloading" ||
    status.phase === "installing";

  const statusText = (() => {
    switch (status.phase) {
      case "checking":
        return pick("Recherche de mises à jour…", "Checking for updates…", "Buscando actualizaciones…", "Suche nach Updates…", "Sprawdzanie aktualizacji…");
      case "up-to-date":
        return pick("Cali est à jour", "Cali is up to date", "Cali está actualizado", "Cali ist aktuell", "Cali jest aktualne");
      case "available":
        return pick(`Version ${status.version} disponible`, `Version ${status.version} available`, `Versión ${status.version} disponible`, `Version ${status.version} verfügbar`, `Dostępna wersja ${status.version}`);
      case "downloading": {
        const pct = status.progress !== undefined ? ` ${Math.round(status.progress * 100)}%` : "";
        return pick(`Téléchargement${pct}…`, `Downloading${pct}…`, `Descargando${pct}…`, `Herunterladen${pct}…`, `Pobieranie${pct}…`);
      }
      case "installing":
        return pick("Installation, Cali va redémarrer…", "Installing, Cali will restart…", "Instalando, Cali se reiniciará…", "Installation, Cali startet neu…", "Instalacja, Cali uruchomi się ponownie…");
      case "error":
        return pick("Mise à jour impossible pour le moment", "Update unavailable right now", "Actualización no disponible ahora", "Update derzeit nicht möglich", "Aktualizacja jest teraz niedostępna");
      default:
        return "";
    }
  })();

  const handleCheck = async () => {
    try {
      await checkForUpdates();
    } catch {
      // Status already reflects the error
    }
  };

  return (
    <div className="rounded-2xl bg-white/[0.05] p-5 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-medium text-white/45 uppercase tracking-wider">
          {pick("Mises à jour", "Updates", "Actualizaciones", "Updates", "Aktualizacje")}
        </div>
        {version && <span className="text-[11px] text-white/55" title={"Build " + version}>Cali 1.0 Alpha</span>}
      </div>

      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-white">
            {pick(
              "Mise à jour automatique",
              "Automatic updates",
              "Actualizaciones automáticas",
              "Automatische Updates",
              "Automatyczne aktualizacje"
            )}
          </div>
          <div className="text-xs text-white/50 mt-0.5 max-w-xl">
            {pick(
              "Télécharge et installe les nouvelles versions en arrière-plan, sans fenêtre d'installation, puis Cali redémarre tout seul. Jamais pendant une partie.",
              "Downloads and installs new versions in the background with no installer window, then Cali restarts on its own. Never while you're playing.",
              "Descarga e instala las nuevas versiones en segundo plano, sin ventana de instalación, y Cali se reinicia solo. Nunca durante una partida.",
              "Lädt neue Versionen im Hintergrund herunter und installiert sie ohne Installationsfenster, danach startet Cali von selbst neu. Nie während des Spielens.",
              "Pobiera i instaluje nowe wersje w tle, bez okna instalatora, a potem Cali samo się uruchamia ponownie. Nigdy w trakcie gry."
            )}
          </div>
        </div>
        <CorbelSwitch
          on={autoUpdate}
          label={pick("Mise à jour automatique", "Automatic updates", "Actualizaciones automáticas", "Automatische Updates", "Automatyczne aktualizacje")}
          onChange={(next) => void onChange(next)}
        />
      </div>

      <div className="border-t border-white/10 pt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs text-white/60 min-h-[1rem]">{statusText} {status.phase === "error" && status.error}</div>
        <div className="flex items-center gap-2">
          {status.phase === "available" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void installPendingUpdate().catch(() => {})}
              className="h-8 px-3.5 rounded-full bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-100 transition disabled:opacity-60"
            >
              {pick("Installer maintenant", "Install now", "Instalar ahora", "Jetzt installieren", "Zainstaluj teraz")}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCheck()}
            className="h-8 px-3.5 rounded-full bg-white/[0.08] text-white/80 text-xs font-semibold hover:bg-white/[0.14] hover:text-white transition disabled:opacity-60 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${status.phase === "checking" ? "animate-spin" : ""}`} strokeWidth={1.75} />
            {pick("Vérifier maintenant", "Check now", "Comprobar ahora", "Jetzt prüfen", "Sprawdź teraz")}
          </button>
        </div>
      </div>
      <div className="border-t border-white/10 pt-4 flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy || loadingVersions} onClick={() => void loadOlderVersions()}
          className="h-8 px-3.5 rounded-full bg-white/[0.08] text-white/80 text-xs font-semibold disabled:opacity-60">
          {loadingVersions ? pick("Chargement des versions…", "Loading versions…") : pick("Versions antérieures", "Find older versions")}
        </button>
        {!!olderVersions?.length && (
          <>
            <select aria-label={pick("Versions antérieures", "Find older versions")} value={selectedVersion} disabled={busy || loadingVersions}
              onChange={(event) => setSelectedVersion(event.target.value)} className="h-8 rounded-md bg-zinc-800 px-2 text-xs">
              {olderVersions.map((older) => <option key={older} value={older}>Cali v{older}</option>)}
            </select>
            <button type="button" disabled={busy || loadingVersions} onClick={() => void handleRollback()}
              className="h-8 px-3.5 rounded-full bg-white text-zinc-950 text-xs font-semibold disabled:opacity-60">
              {pick("Installer une ancienne version", "Install older version")}
            </button>
          </>
        )}
        {olderVersions?.length === 0 && <span className="text-xs text-white/60">{pick("Aucune version antérieure signée trouvée.", "No older signed releases found.")}</span>}
        {versionError && <p role="alert" className="basis-full text-xs text-red-300">{versionError}</p>}
      </div>
    </div>
  );
}
