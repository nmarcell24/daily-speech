import { AREA_IDS, AREAS, CRITERIA, CRITERION_IDS } from "../../shared/rubric.ts";
import ui from "../ui.module.css";
import styles from "./Rubric.module.css";

const LEVEL_POINTS = ["1–2", "3–4", "5–6", "7–8", "9–10"];

/** Shows the same level texts that the AI scores by. */
export function Rubric() {
  return (
    <main className={ui.screen}>
      <h1 className={ui.title}>Szempontok</h1>
      <p className={ui.lead}>
        Minden videódat ez a {CRITERION_IDS.length} szempont alapján értékeli az AI, egyenként 1–10
        ponttal. Koppints egyre, és megnézheted, miért hány pont jár.
      </p>
      {AREA_IDS.map((area) => (
        <section key={area}>
          <h2 className={styles.area}>{AREAS[area].label}</h2>
          <p className={styles.weight}>Az összpontszám {AREAS[area].weight}%-át adja.</p>
          {AREAS[area].criteria.map((id) => (
            <details key={id} className={styles.criterion}>
              <summary>{CRITERIA[id].label}</summary>
              <dl className={styles.levels}>
                {CRITERIA[id].levels.map((text, level) => (
                  <div key={text}>
                    <dt>{LEVEL_POINTS[level]} pont</dt>
                    <dd>{text}</dd>
                  </div>
                ))}
              </dl>
            </details>
          ))}
        </section>
      ))}
    </main>
  );
}
