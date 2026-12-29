import { useEffect, useState } from "react";
import { AREA_IDS, AREAS } from "../../shared/rubric.ts";
import type { AttemptSummary } from "../../shared/schemas.ts";
import type { Scores } from "../../shared/scoring.ts";
import { type ChartPoint, ScoreChart } from "../components/ScoreChart.tsx";
import { LoginNeededError, listAttempts } from "../lib/api.ts";
import ui from "../ui.module.css";
import styles from "./History.module.css";

type Scored = AttemptSummary & { scores: Scores };

const isScored = (attempt: AttemptSummary): attempt is Scored => attempt.scores !== null;

const SHORT_DATE = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "Europe/Budapest",
  month: "short",
  day: "numeric",
});
const FULL_DATE = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "Europe/Budapest",
  dateStyle: "medium",
});

const pointsText = (score: number | null) => (score === null ? "nincs pont" : `${score} pont`);

function statusText({ status, scores }: AttemptSummary): string {
  if (status === "failed") return "Nem sikerült, újra elemezheted";
  return status === "done" ? pointsText(scores?.total ?? null) : "Készül az elemzés";
}

/** Expects the oldest first. */
function Progress({ attempts }: { attempts: Scored[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const last = attempts.length - 1;
  const index = Math.min(picked ?? last, last);
  const [oldest, current, newest] = [attempts[0], attempts[index], attempts[last]];
  if (!oldest || !current || !newest) return null;

  const series = (read: (scores: Scores) => number | null): ChartPoint[] =>
    attempts.map(({ scores, scale }) => ({ value: read(scores), scale }));
  const changed = attempts.some(({ scale }) => scale !== oldest.scale);

  return (
    <section className={ui.stack} aria-label="Pontjaid alakulása">
      <p className={styles.date}>{FULL_DATE.format(current.createdAt)}</p>
      <h2 className={styles.total}>Összpontszám: {pointsText(current.scores.total)}</h2>
      <ScoreChart
        points={series((scores) => scores.total)}
        selected={index}
        onSelect={setPicked}
        width={320}
        height={160}
        labelled
      />
      {last > 0 && (
        <p className={styles.range} aria-hidden="true">
          <span>{SHORT_DATE.format(oldest.createdAt)}</span>
          <span>{SHORT_DATE.format(newest.createdAt)}</span>
        </p>
      )}
      <div className={styles.areas}>
        {AREA_IDS.map((area) => (
          <div key={area}>
            <h3 className={styles.area}>{AREAS[area].label}</h3>
            <p className={styles.score}>{current.scores.areas[area] ?? "–"}</p>
            <ScoreChart
              points={series((scores) => scores.areas[area])}
              selected={index}
              onSelect={setPicked}
              width={100}
              height={64}
            />
          </div>
        ))}
      </div>
      {changed && (
        <p className={ui.lead}>
          A szaggatott vonalnál megváltozott a pontozás. Az előtte és utána kapott pontok nem
          vethetők össze.
        </p>
      )}

      <details className={styles.numbers}>
        <summary>Pontok táblázatban</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Nap</th>
              <th scope="col">Össz.</th>
              {AREA_IDS.map((area) => (
                <th key={area} scope="col">
                  {AREAS[area].label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {attempts.toReversed().map(({ id, createdAt, scores }) => (
              <tr key={id}>
                <th scope="row">{SHORT_DATE.format(createdAt)}</th>
                <td>{scores.total ?? "–"}</td>
                {AREA_IDS.map((area) => (
                  <td key={area}>{scores.areas[area] ?? "–"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

type ListProps = { attempts: AttemptSummary[]; onOpen: (id: string) => void };

/** Expects the newest first, as the server sends them. */
export function HistoryList({ attempts, onOpen }: ListProps) {
  // Without its video, there is nothing to see or do with a failed one.
  const shown = attempts.filter(({ status, canRetry }) => status !== "failed" || canRetry);
  const scored = shown.filter(isScored);

  if (shown.length === 0) {
    return <p className={ui.lead}>Az első értékelésed után itt látod majd, hogyan fejlődsz.</p>;
  }

  return (
    <>
      <Progress attempts={scored.toReversed()} />
      <section>
        <h2 className={styles.heading}>Értékeléseid</h2>
        <ul className={styles.list}>
          {shown.map((attempt) => {
            const older = scored[scored.findIndex(({ id }) => id === attempt.id) + 1];
            const firstOfScale =
              attempt.scale !== null && older !== undefined && older.scale !== attempt.scale;
            return (
              <li key={attempt.id}>
                <button type="button" className={styles.item} onClick={() => onOpen(attempt.id)}>
                  <span className={styles.topic}>
                    {attempt.topic ?? "Szabadon választott téma"}
                  </span>
                  <span className={styles.date}>{FULL_DATE.format(attempt.createdAt)}</span>
                  <span className={styles.status}>{statusText(attempt)}</span>
                </button>
                {firstOfScale && <p className={styles.date}>Innentől új pontozás.</p>}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

type Props = { onOpen: (id: string) => void; onBack: () => void; onLoginNeeded: () => void };

export function History({ onOpen, onBack, onLoginNeeded }: Props) {
  const [attempts, setAttempts] = useState<AttemptSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new round loads again
  useEffect(() => {
    let active = true;
    listAttempts().then(
      (loaded) => active && setAttempts(loaded),
      (reason) => {
        if (!active) return;
        if (reason instanceof LoginNeededError) onLoginNeeded();
        else setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [round, onLoginNeeded]);

  function retry() {
    setFailed(false);
    setRound((current) => current + 1);
  }

  return (
    <main className={ui.screen} aria-busy={!attempts && !failed}>
      <h1 className={ui.title}>Előzmények</h1>
      {attempts && <HistoryList attempts={attempts} onOpen={onOpen} />}
      {failed && (
        <>
          <p className={ui.lead}>Nem érem el a szervert. Ellenőrizd az internetet.</p>
          <button type="button" className={ui.primary} onClick={retry}>
            Újrapróbálom
          </button>
        </>
      )}
      <button type="button" className={ui.quiet} onClick={onBack}>
        Vissza
      </button>
    </main>
  );
}
