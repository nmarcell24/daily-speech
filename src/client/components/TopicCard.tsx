import styles from "./TopicCard.module.css";

function FaceDown({ className = "" }: { className?: string }) {
  return (
    <span className={`${styles.card} ${className}`} aria-hidden="true">
      <span className={styles.top}>
        <span>Mai téma</span>
        <span>1–2 perc</span>
      </span>
      <span className={styles.mark}>?</span>
    </span>
  );
}

/** Decorative: today's card, still face down on top of the deck. */
export function Deck() {
  return (
    <span className={styles.deck} aria-hidden="true">
      <span className={styles.under} />
      <span className={styles.under} />
      <FaceDown />
    </span>
  );
}

/** Turns over when it appears. Give it a key, so that another topic turns over again. */
export function TopicCard({ topic }: { topic: string }) {
  return (
    <div className={styles.scene}>
      <div className={styles.turning}>
        <div className={styles.card}>
          <div className={styles.top}>
            <span>A mai témád</span>
            <span>1–2 perc</span>
          </div>
          <h1 className={styles.text}>{topic}</h1>
        </div>
        <FaceDown className={styles.back} />
      </div>
    </div>
  );
}

/** The same card as a reminder on other screens. */
export function TopicStrip({ topic }: { topic: string }) {
  return <p className={styles.strip}>{topic}</p>;
}
