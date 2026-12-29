import { useEffect, useRef, useState } from "react";
import { TARGET_SECONDS } from "../../shared/video.ts";
import { TopicStrip } from "../components/TopicCard.tsx";
import { VideoPicker } from "../components/VideoPicker.tsx";
import { type Clip, formatTime } from "../lib/clip.ts";
import { type CameraProblem, cameraProblem, openCamera, record } from "../lib/recorder.ts";
import { LAMPS, lampAt } from "../lib/signal.ts";
import ui from "../ui.module.css";
import styles from "./Record.module.css";

const CAMERA_HELP: Record<CameraProblem, string> = {
  denied:
    "A felvételhez engedélyezned kell a kamerát és a mikrofont. Safariban a címsor bal oldalán lévő ikonnál, a webhely beállításai között teheted meg.",
  missing: "Ezen az eszközön nem találok kamerát vagy mikrofont.",
  busy: "A kamerát most egy másik alkalmazás használja. Zárd be, majd próbáld újra.",
  unknown: "Nem sikerült elindítani a kamerát. Próbáld újra.",
};

type Props = { topic: string | undefined; onClip: (clip: Clip) => void; onBack: () => void };

export function RecordScreen({ topic, onClip, onBack }: Props) {
  const preview = useRef<HTMLVideoElement>(null);
  const recorder = useRef<{ stop: () => void } | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [problem, setProblem] = useState<CameraProblem | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [emptyRecording, setEmptyRecording] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt reopens the camera
  useEffect(() => {
    let opened: MediaStream | null = null;
    let left = false;
    const close = () => {
      for (const track of opened?.getTracks() ?? []) track.stop();
    };

    openCamera().then(
      (result) => {
        opened = result;
        if (left) return close();
        setProblem(null);
        setStream(result);
        for (const track of result.getTracks()) {
          // Another app took the camera before recording started, so ask for it again.
          track.addEventListener("ended", () => {
            if (!left && !recorder.current) setAttempt((value) => value + 1);
          });
        }
      },
      (error) => {
        if (!left) setProblem(cameraProblem(error));
      },
    );

    return () => {
      left = true;
      close();
    };
  }, [attempt]);

  // Runs after rendering, because the preview does not exist while a problem is shown.
  useEffect(() => {
    if (preview.current && !problem) preview.current.srcObject = stream;
  }, [stream, problem]);

  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setSeconds((performance.now() - startedAt) / 1000), 250);
    // Otherwise the screen may lock mid-speech. Recording works without it too.
    const lock = navigator.wakeLock?.request("screen").catch(() => null);
    return () => {
      clearInterval(timer);
      lock?.then((sentinel) => sentinel?.release());
    };
  }, [startedAt]);

  function toggle() {
    if (recorder.current) {
      recorder.current.stop();
      return;
    }
    if (!stream) return;

    setEmptyRecording(false);
    setSeconds(0);
    setStartedAt(performance.now());
    recorder.current = record(stream, (recording) => {
      recorder.current = null;
      setStartedAt(null);
      if (recording) {
        onClip({ id: crypto.randomUUID(), ...recording });
      } else {
        setEmptyRecording(true);
        setAttempt((value) => value + 1);
      }
    });
  }

  if (problem) {
    return (
      <main className={ui.screen}>
        <h1 className={ui.title}>Nem indult el a kamera</h1>
        <p className={ui.lead}>{CAMERA_HELP[problem]}</p>
        <button
          type="button"
          className={ui.primary}
          onClick={() => setAttempt((value) => value + 1)}
        >
          Újrapróbálom
        </button>
        <VideoPicker onPick={onClip} />
        <button type="button" className={ui.quiet} onClick={onBack}>
          Vissza
        </button>
      </main>
    );
  }

  const recording = startedAt !== null;
  const lamp = recording ? lampAt(seconds) : null;

  return (
    <main className={styles.stage}>
      <h1 className={ui.visuallyHidden}>Felvétel</h1>
      <video ref={preview} className={styles.preview} autoPlay muted playsInline />
      <div className={`${styles.frame} ${lamp ? styles[lamp.colour] : ""}`} />
      <div className={styles.top}>{topic && <TopicStrip topic={topic} />}</div>
      <div className={styles.bottom}>
        <div className={styles.progress}>
          <p className={styles.timer} role="timer" aria-label="Felvétel hossza">
            {formatTime(seconds)}
          </p>
          <p className={styles.hint} role="status">
            {emptyRecording && "Nem sikerült a felvétel. Próbáld újra."}
            {!recording && !emptyRecording && (stream ? "Beszélj 1–2 percig" : "Kamera indítása…")}
            {lamp?.text}
          </p>
          <div className={styles.rail} aria-hidden="true">
            <div
              className={`${styles.passed} ${lamp ? styles[lamp.colour] : ""}`}
              style={{ width: `${Math.min(100, (seconds / TARGET_SECONDS) * 100)}%` }}
            />
            {LAMPS.map(({ at, colour }) => (
              <span
                key={at}
                className={`${styles.lamp} ${recording && seconds >= at ? styles[colour] : ""}`}
                style={{ left: `${(at / TARGET_SECONDS) * 100}%` }}
              >
                <span>{formatTime(at)}</span>
              </span>
            ))}
          </div>
        </div>
        <button
          type="button"
          className={`${styles.shutter} ${recording ? styles.recording : ""}`}
          onClick={toggle}
          disabled={!stream}
          aria-label={recording ? "Felvétel befejezése" : "Felvétel indítása"}
        />
        {!recording && (
          <button type="button" className={styles.back} onClick={onBack}>
            Vissza
          </button>
        )}
      </div>
    </main>
  );
}
