import { useEffect, useState } from "react";
import type { AttemptSummary, Focus } from "../../shared/schemas.ts";
import { FocusCard } from "../components/FocusCard.tsx";
import { Deck } from "../components/TopicCard.tsx";
import { getFocus, LoginNeededError, listAttempts, logout } from "../lib/api.ts";
import { useGreenBrowserBar } from "../lib/theme.ts";
import ui from "../ui.module.css";
import styles from "./Home.module.css";

const TODAY = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "Europe/Budapest",
  month: "short",
  day: "numeric",
  weekday: "long",
});

/** Null when there is nothing to open. */
function latestText({ status, scores, canRetry }: AttemptSummary): string | null {
  if (status === "failed") return canRetry ? "Az utolsó elemzés nem sikerült" : null;
  if (status !== "done") return "Készül az elemzésed";
  const total = scores?.total ?? null;
  return total === null ? "Legutóbbi értékelés" : `Legutóbbi értékelés: ${total} pont`;
}

type Props = {
  onStart: () => void;
  onOpen: (id: string) => void;
  onHistory: () => void;
  onLogout: () => void;
  onLoginNeeded: () => void;
};

export function Home({ onStart, onOpen, onHistory, onLogout, onLoginNeeded }: Props) {
  useGreenBrowserBar();
  const [error, setError] = useState("");

  const [latest, setLatest] = useState<AttemptSummary | null>(null);
  const [focus, setFocus] = useState<Focus | null>(null);

  useEffect(() => {
    Promise.all([listAttempts(), getFocus()]).then(
      ([[newest], current]) => {
        setLatest(newest ?? null);
        setFocus(current);
      },
      (reason) => {
        if (reason instanceof LoginNeededError) onLoginNeeded();
        else setError("Nem sikerült betölteni a legutóbbi értékelésed.");
      },
    );
  }, [onLoginNeeded]);

  const text = latest && latestText(latest);

  async function leave() {
    try {
      await logout();
      onLogout();
    } catch {
      setError("Nem sikerült kilépni. Próbáld újra.");
    }
  }

  return (
    <main>
      <div className={styles.table}>
        <div className={styles.bar}>
          <h1>Napi beszéd</h1>
          <span>{TODAY.format(Date.now())}</span>
        </div>
        <button type="button" className={styles.draw} onClick={onStart}>
          <Deck />
          <span className={ui.marker}>Mutasd a mai témát</span>
        </button>
      </div>
      <div className={styles.below}>
        {focus ? (
          <FocusCard heading="Most erre figyelj" focus={focus} />
        ) : (
          <p className={ui.lead}>
            Fordítsd meg a kártyát, készülj fél percig, aztán beszélj a témáról 1–2 percet.
          </p>
        )}
        <p className={ui.error} role="alert">
          {error}
        </p>
        <div className={styles.links}>
          {latest && text && (
            <button type="button" className={ui.quiet} onClick={() => onOpen(latest.id)}>
              {text}
            </button>
          )}
          <button type="button" className={ui.quiet} onClick={onHistory}>
            Előzmények
          </button>
          <button type="button" className={ui.quiet} onClick={leave}>
            Kilépek
          </button>
        </div>
      </div>
    </main>
  );
}
