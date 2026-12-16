import { useEffect, useState } from "react";
import { api, type EpicSyncStatus } from "../lib/tauri";

export function EpicPlaytimeSync() {
  const [status, setStatus] = useState<EpicSyncStatus | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void api.epicSyncStatus().then(setStatus).catch((err) => setError(String(err)));
  }, []);

  const run = async (action: () => Promise<EpicSyncStatus>) => {
    setBusy(true);
    setError("");
    try {
      setStatus(await action());
      setConnecting(false);
      setCode("");
    } catch (err) {
      setError(String(err));
      void api.epicSyncStatus().then(setStatus).catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <h2 className="text-sm font-semibold">Epic playtime sync</h2>
      <p className="mt-1 text-xs leading-relaxed text-white/65">
        {status?.connected
          ? "Cali automatically refreshes lifetime playtime for your Epic games."
          : "Connect your Epic Games account once to sync lifetime playtime for your Epic games."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {status?.connected ? (
          <>
            <button type="button" disabled={busy} onClick={() => void run(api.refreshEpicPlaytime)}
              className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-zinc-950 disabled:opacity-50">
              Sync now
            </button>
            <button type="button" disabled={busy} onClick={() => void run(api.disconnectEpicPlaytime)}
              className="rounded-full bg-white/10 px-4 py-1.5 text-xs disabled:opacity-50">
              Disconnect Epic
            </button>
          </>
        ) : (
          <button type="button" disabled={busy} onClick={() => {
            setError("");
            setBusy(true);
            void api.openEpicPlaytimeLogin()
              .then(() => setConnecting(true))
              .catch((err) => setError(String(err)))
              .finally(() => setBusy(false));
          }} className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-zinc-950 disabled:opacity-50">
            {connecting ? "Reopen Epic sign-in" : status?.needs_sign_in ? "Reconnect Epic Games" : "Connect Epic Games"}
          </button>
        )}
      </div>
      {connecting && (
        <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          if (busy || !code.trim()) return;
          if (code.includes("EULA_ACCEPTANCE")) {
            setError("Epic requires you to review its agreement before it can issue a code.");
            return;
          }
          void run(() => api.connectEpicPlaytime(code));
        }}>
          <p className="w-full text-xs text-white/65">
            Finish signing in in your browser. If Epic shows EULA_ACCEPTANCE, review the
            agreement in the Epic Games Launcher, then reopen Epic sign-in.
          </p>
          <label className="grid grow gap-1 text-xs text-white/75">
            Epic authorization code
            <input type="password" autoComplete="off" spellCheck={false} value={code}
              placeholder="Paste the code shown by Epic after signing in"
              onChange={(event) => setCode(event.target.value)} required
              className="rounded-lg border border-white/10 bg-white/10 px-3 py-2 text-white" />
          </label>
          <button type="submit" disabled={busy || !code.trim()}
            className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950 disabled:opacity-50">
            {busy ? "Connecting…" : "Connect and sync"}
          </button>
          <button type="button" disabled={busy} onClick={() => {
            setConnecting(false);
            setCode("");
            setError("");
          }} className="rounded-full bg-white/10 px-4 py-2 text-xs">
            Cancel
          </button>
        </form>
      )}
      {status?.connected && status.last_synced > 0 && (
        <p className="mt-2 text-xs text-white/55">Last synced {new Date(status.last_synced * 1000).toLocaleString()}</p>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-red-300">{error}</p>}
    </section>
  );
}
