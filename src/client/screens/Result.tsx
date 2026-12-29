import type { ReactNode } from "react";
import { AREA_IDS, AREAS, CRITERIA, STRENGTH_MIN_SCORE } from "../../shared/rubric.ts";
import type { AnalysisResult, FocusReview } from "../../shared/schemas.ts";
import type { Improvement } from "../../shared/scoring.ts";
import { AreaBar } from "../components/AreaBar.tsx";
import { FocusCard } from "../components/FocusCard.tsx";
import { TopicStrip } from "../components/TopicCard.tsx";
import ui from "../ui.module.css";
import styles from "./Result.module.css";

/** The same video scored up to 4 points apart in the measurement of 2026-12-28. */
const NOISE = 4;

const VERDICT: Record<FocusReview["verdict"], string> = {
  achieved: "Sikerült",
  partly: "Részben sikerült",
  not_yet: "Még nem sikerült",
  not_assessable: "Most nem lehetett megítélni",
};

function changeText(change: number): string {
  if (change === 0) return "Ugyanannyi, mint legutóbb.";
  const points = `${Math.abs(change)} ponttal ${change > 0 ? "több" : "kevesebb"}, mint legutóbb.`;
  return Math.abs(change) > NOISE
    ? points
    : `${points} Ekkora különbség még lehet az értékelés ingadozása.`;
}

type Props = {
  result: AnalysisResult;
  topic: string | null;
  previousTotal: number | null;
  improved: Improvement[];
  onDone: () => void;
  /** Shown below everything else. */
  children?: ReactNode;
};

export function Result({ result, topic, previousTotal, improved, onDone, children }: Props) {
  const { scores, strengths, improvements, focus, focusReview, metrics } = result;
  const { total } = scores;
  const missing = AREA_IDS.filter((area) => scores.areas[area] === null);

  return (
    <main className={ui.screen}>
      <header>
        {topic && (
          <div className={styles.topic}>
            <TopicStrip topic={topic} />
          </div>
        )}
        <h1 className={styles.heading}>Összpontszám</h1>
        {total === null ? (
          <p className={ui.lead}>
            Most nincs, mert ez a terület nem volt értékelhető:{" "}
            {missing.map((area) => AREAS[area].label).join(", ")}.
          </p>
        ) : (
          <>
            <p className={styles.total}>
              {total}
              <span className={styles.outOf}> / 100</span>
            </p>
            {previousTotal !== null && (
              <p className={ui.lead}>{changeText(total - previousTotal)}</p>
            )}
          </>
        )}
      </header>

      <section className={ui.stack} aria-label="Területek">
        {AREA_IDS.map((area) => (
          <AreaBar key={area} area={area} result={result} />
        ))}
      </section>

      {focusReview && (
        <section className={styles.section}>
          <h2>Amire most figyeltél</h2>
          <h3>
            {focusReview.title}: {VERDICT[focusReview.verdict]}
          </h3>
          <p>{focusReview.comment}</p>
          {focusReview.example && <p>Példa: {focusReview.example}</p>}
        </section>
      )}

      {improved.length > 0 && (
        <section className={styles.section}>
          <h2>Ahol sokat javultál</h2>
          <ul>
            {improved.map(({ criterion, from, to }) => (
              <li key={criterion}>
                {CRITERIA[criterion].label}: {from} helyett {to} pont
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.section}>
        <h2>Ami jól ment</h2>
        {strengths.length > 0 ? (
          <ul className={styles.list}>
            {strengths.map(({ title, detail }) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{detail}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p>
            Most egyik szempont sem érte el a {STRENGTH_MIN_SCORE} pontot, ezért nem emelek ki
            erősséget.
          </p>
        )}
      </section>

      <section className={styles.section}>
        <h2>Amin javíts</h2>
        <ul className={styles.list}>
          {improvements.map(({ title, detail, tip }) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{detail}</p>
              <p className={styles.tip}>
                <strong>Próbáld ki:</strong> {tip}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <FocusCard heading="A következő videódban erre figyelj" focus={focus} detailed />

      <section className={styles.section}>
        <h2>Mért adatok</h2>
        <p>{metrics.wordsPerMinute} szó percenként</p>
        <p>
          {metrics.fillers.total === 0
            ? "Nincs töltelékszó"
            : `${metrics.fillers.total} lehetséges töltelékszó: ${metrics.fillers.words
                .map(({ word, count }) => `${word} (${count})`)
                .join(", ")}`}
        </p>
      </section>

      <details className={styles.transcript}>
        <summary>Amit mondtál, szóról szóra</summary>
        <p>{result.transcript}</p>
      </details>

      <p className={styles.closing}>{result.encouragement}</p>

      <button type="button" className={ui.primary} onClick={onDone}>
        Kész
      </button>
      {children}
    </main>
  );
}
