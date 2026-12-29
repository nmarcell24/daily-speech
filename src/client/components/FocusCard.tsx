import type { Focus } from "../../shared/schemas.ts";
import styles from "./FocusCard.module.css";

type Props = { heading: string; focus: Focus; detailed?: boolean };

/** The one thing to take away, so the only text marked with the highlighter. */
export function FocusCard({ heading, focus, detailed = false }: Props) {
  return (
    <section className={`${styles.focus} ${detailed ? styles.detailed : ""}`}>
      <h2>{heading}</h2>
      <h3>
        <mark>{focus.title}</mark>
      </h3>
      {detailed ? (
        <>
          <p>{focus.why}</p>
          <p>
            <strong>Gyakorlat:</strong> {focus.exercise}
          </p>
        </>
      ) : (
        <details>
          <summary>Gyakorlat hozzá</summary>
          <p>{focus.exercise}</p>
        </details>
      )}
    </section>
  );
}
