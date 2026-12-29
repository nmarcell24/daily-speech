import { useEffect, useState } from "react";
import type { AttemptDetails } from "../../shared/schemas.ts";
import { DeleteAttempt } from "../components/DeleteAttempt.tsx";
import { getAttempt, LoginNeededError, type RetryResult, retryAttempt } from "../lib/api.ts";
import ui from "../ui.module.css";
import { Result } from "./Result.tsx";
import styles from "./Review.module.css";

const POLL_MS = 3000;

const RETRY_ERROR: Record<Exclude<RetryResult, "ok" | "unauthorized">, string> = {
  limit: "Ma már elindítottad a napi 10 elemzést. Holnap újra próbálhatod, amíg megvan a videó.",
  expired: "Ez a videó már törlődött. Készíts egy új felvételt.",
  failed: "Nem érem el a szervert. Ellenőrizd az internetet, és próbáld újra.",
};

type Props = { id: string; onDone: () => void; onLoginNeeded: () => void };

/** Waits for the analysis, then shows its result. */
export function Attempt({ id, onDone, onLoginNeeded }: Props) {
  const [attempt, setAttempt] = useState<AttemptDetails | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");
  // Changes when the user starts the analysis again, which restarts the polling.
  const [round, setRound] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: round only triggers a new round
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let active = true;

    async function poll() {
      try {
        const next = await getAttempt(id);
        if (!active) return;
        setOffline(false);
        setAttempt(next);
        if (next.status === "done" || next.status === "failed") return;
      } catch (reason) {
        if (!active) return;
        if (reason instanceof LoginNeededError) return onLoginNeeded();
        setOffline(true);
      }
      timer = setTimeout(poll, POLL_MS);
    }

    poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, round, onLoginNeeded]);

  async function retry() {
    setError("");
    const result = await retryAttempt(id);
    if (result === "unauthorized") return onLoginNeeded();
    if (result !== "ok") return setError(RETRY_ERROR[result]);
    setAttempt(null);
    setRound((current) => current + 1);
  }

  const remove = <DeleteAttempt id={id} onDeleted={onDone} onLoginNeeded={onLoginNeeded} />;

  if (attempt?.result) {
    const { result, topic, previousTotal, improved } = attempt;
    return <Result {...{ result, topic, previousTotal, improved, onDone }}>{remove}</Result>;
  }

  if (attempt?.status === "failed") {
    return (
      <main className={ui.screen}>
        <h1 className={ui.title}>Nem sikerült az elemzés</h1>
        <p className={ui.lead}>
          {attempt.canRetry
            ? "A videód megvan, a felvételtől számítva nagyjából egy napig újra elemezheted."
            : "Ez a videó már törlődött. Készíts egy új felvételt."}
        </p>
        <p className={ui.error} role="alert">
          {error}
        </p>
        {attempt.canRetry && (
          <button type="button" className={ui.primary} onClick={retry}>
            Újra elemzem
          </button>
        )}
        <button type="button" className={ui.quiet} onClick={onDone}>
          Vissza
        </button>
        {remove}
      </main>
    );
  }

  return (
    <main className={ui.screen}>
      <h1 className={ui.title}>Elemzem a videódat</h1>
      <p className={ui.lead}>
        Ez általában egy-két perc. Közben bezárhatod az oldalt, az eredményt a kezdőlapon találod.
      </p>
      <progress className={styles.progress} aria-label="Elemzés folyamatban" />
      <p role="status">{offline && "Most nincs kapcsolat. Amint visszajön, folytatom."}</p>
      <button type="button" className={ui.quiet} onClick={onDone}>
        Vissza
      </button>
    </main>
  );
}
