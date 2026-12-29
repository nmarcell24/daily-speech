import { AREAS, type AreaId, CRITERIA } from "../../shared/rubric.ts";
import type { AnalysisResult } from "../../shared/schemas.ts";
import styles from "./AreaBar.module.css";

/** Decorative: the score is always next to it as text. The notches mark the five levels. */
function Bar({ percent, thin = false }: { percent: number | null; thin?: boolean }) {
  const className = [styles.bar, thin && styles.thin, percent === null && styles.empty];
  return (
    <div className={className.filter(Boolean).join(" ")} aria-hidden="true">
      {percent !== null && <div className={styles.fill} style={{ width: `${percent}%` }} />}
    </div>
  );
}

type Props = { area: AreaId; result: Pick<AnalysisResult, "criteria" | "scores"> };

export function AreaBar({ area, result }: Props) {
  const { label, weight, criteria } = AREAS[area];
  const score = result.scores.areas[area];

  return (
    <details className={styles.area}>
      <summary className={styles.summary}>
        <span className={styles.head}>
          <span className={styles.label}>{label}</span>
          <span className={score === null ? styles.missing : styles.score}>
            {score === null ? "nem értékelhető" : `${score}%`}
          </span>
          <svg className={styles.chevron} viewBox="0 0 12 8" aria-hidden="true">
            <path d="M1 1.5 6 6.5 11 1.5" />
          </svg>
        </span>
        <Bar percent={score} />
      </summary>

      <ul className={styles.criteria}>
        {criteria.map((id) => {
          const { score: points, reason, example } = result.criteria[id];
          return (
            <li key={id}>
              <div className={styles.head}>
                <span className={styles.criterion}>{CRITERIA[id].label}</span>
                <span className={styles.points}>
                  {points === null ? "nem értékelhető" : `${points}/10`}
                </span>
              </div>
              <Bar percent={points === null ? null : points * 10} thin />
              <p>{reason}</p>
              {example && <p className={styles.example}>{example}</p>}
            </li>
          );
        })}
      </ul>
      <p className={styles.weight}>Az összpontszám {weight}%-át adja.</p>
    </details>
  );
}
