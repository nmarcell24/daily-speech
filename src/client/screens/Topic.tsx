import { useEffect, useEffectEvent, useState } from "react";
import type { Focus, Topic } from "../../shared/schemas.ts";
import { TopicCard } from "../components/TopicCard.tsx";
import { VideoPicker } from "../components/VideoPicker.tsx";
import { getFocus, getToday, LoginNeededError, swapTopic } from "../lib/api.ts";
import type { Clip } from "../lib/clip.ts";
import { useGreenBrowserBar } from "../lib/theme.ts";
import ui from "../ui.module.css";
import styles from "./Topic.module.css";

export const PREPARE_SECONDS = 30;

type CountdownProps = { running: boolean; onEnd: () => void };

function Countdown({ running, onEnd }: CountdownProps) {
  const [left, setLeft] = useState(PREPARE_SECONDS);
  // Keeps a re-render of the screen from starting the countdown over.
  const end = useEffectEvent(onEnd);

  useEffect(() => {
    if (!running) return;
    const endsAt = performance.now() + PREPARE_SECONDS * 1000;
    const timer = setInterval(() => {
      const seconds = Math.ceil((endsAt - performance.now()) / 1000);
      setLeft(Math.max(0, seconds));
      if (seconds <= 0) {
        clearInterval(timer);
        end();
      }
    }, 250);
    return () => clearInterval(timer);
  }, [running]);

  if (!running) return null;
  return (
    <div>
      <div className={styles.count}>
        <p className={styles.seconds} role="timer" aria-label="Felkészülési idő másodpercben">
          {left}
        </p>
        <p>
          másodperced van.
          <br />
          Gondold végig, mivel kezded.
        </p>
      </div>
      <div className={styles.drain} aria-hidden="true">
        <div style={{ width: `${(left / PREPARE_SECONDS) * 100}%` }} />
      </div>
    </div>
  );
}

type Props = {
  onReady: (topic: Topic) => void;
  onPick: (clip: Clip, topic: Topic) => void;
  onBack: () => void;
  onLoginNeeded: () => void;
};

/** Opening this screen reveals the topic, so the countdown starts right away. */
export function TopicScreen({ onReady, onPick, onBack, onLoginNeeded }: Props) {
  useGreenBrowserBar();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [round, setRound] = useState(0);
  const [failed, setFailed] = useState(false);
  const [swapping, setSwapping] = useState(false);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState("");

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new round loads again
  useEffect(() => {
    let active = true;
    // The focus is only a reminder, so the topic is shown without it too.
    Promise.all([getToday(), getFocus().catch(() => null)]).then(
      ([loaded, current]) => {
        if (!active) return;
        setTopic(loaded);
        setFocus(current);
      },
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

  async function swap() {
    setSwapping(true);
    setError("");
    try {
      setTopic(await swapTopic());
    } catch (reason) {
      if (reason instanceof LoginNeededError) return onLoginNeeded();
      setError("Nem sikerült új témát kérni. Próbáld újra.");
    }
    setSwapping(false);
  }

  if (failed) {
    return (
      <main className={ui.screen}>
        <h1 className={ui.title}>Nem érem el a mai témát</h1>
        <p className={ui.lead}>Ellenőrizd az internetkapcsolatot, majd próbáld újra.</p>
        <button
          type="button"
          className={ui.primary}
          onClick={() => {
            setFailed(false);
            setRound((current) => current + 1);
          }}
        >
          Újrapróbálom
        </button>
        <button type="button" className={ui.quiet} onClick={onBack}>
          Vissza
        </button>
      </main>
    );
  }

  if (!topic) return <main className={ui.felt} aria-busy="true" />;

  return (
    <main className={ui.felt}>
      <div className={ui.screen}>
        <div aria-live="polite">
          <TopicCard key={topic.id} topic={topic.text} />
        </div>
        <Countdown key={topic.id} running={!swapping && !picking} onEnd={() => onReady(topic)} />
        {focus && (
          <p>
            <strong>Erre figyelj:</strong> {focus.title}
          </p>
        )}
        <div className={styles.actions}>
          <button
            type="button"
            className={ui.marker}
            onClick={() => onReady(topic)}
            disabled={swapping}
          >
            Kezdem a felvételt
          </button>
          {topic.canSwap && (
            <button type="button" className={ui.quiet} onClick={swap} disabled={swapping}>
              Másik témát kérek (1 csere)
            </button>
          )}
          {error && (
            <p className={ui.error} role="alert">
              {error}
            </p>
          )}
          {/* Otherwise the camera would open while the user is still choosing a video. */}
          <VideoPicker onOpen={() => setPicking(true)} onPick={(clip) => onPick(clip, topic)} />
          <button type="button" className={ui.quiet} onClick={onBack}>
            Vissza
          </button>
        </div>
      </div>
    </main>
  );
}
