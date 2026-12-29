import { useEffect, useState } from "react";
import { videoProblem } from "../../shared/video.ts";
import { type Clip, formatTime, PROBLEM_TEXT } from "../lib/clip.ts";
import { type UploadResult, uploadClip } from "../lib/upload.ts";
import ui from "../ui.module.css";
import styles from "./Review.module.css";

const UPLOAD_ERROR: Record<Exclude<UploadResult, "ok" | "unauthorized">, string> = {
  failed: "Megszakadt a feltöltés, de a videód megvan. Ellenőrizd az internetet, és küldd újra.",
  limit: "Ma már elindítottad a napi 10 elemzést. Holnap újra küldhetsz videót.",
  rejected: "A szerver nem fogadta el ezt a videót. Vedd fel újra.",
};

type Props = {
  clip: Clip;
  topicId: number | undefined;
  onSent: () => void;
  onRetake: () => void;
  onLoginNeeded: () => void;
};

export function Review({ clip, topicId, onSent, onRetake, onLoginNeeded }: Props) {
  const [url, setUrl] = useState<string>();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const created = URL.createObjectURL(clip.blob);
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [clip]);

  const problem = videoProblem({
    contentType: clip.blob.type,
    seconds: clip.seconds,
    bytes: clip.blob.size,
  });

  async function send() {
    setError("");
    setProgress(0);
    const result = await uploadClip(clip, topicId, setProgress);
    setProgress(null);

    if (result === "ok") onSent();
    else if (result === "unauthorized") onLoginNeeded();
    else setError(UPLOAD_ERROR[result]);
  }

  const sending = progress !== null;

  return (
    <main className={ui.screen}>
      <h1 className={ui.title}>Nézd vissza</h1>
      {clip.interrupted && (
        <p className={styles.notice}>
          A felvétel félbeszakadt, de az addigi rész megvan ({formatTime(clip.seconds)}).
        </p>
      )}
      {/* biome-ignore lint/a11y/useMediaCaption: the user's own recording, made moments ago */}
      <video className={styles.video} src={url} controls playsInline />
      {problem && <p className={styles.notice}>{PROBLEM_TEXT[problem]}</p>}
      <p className={ui.error} role="alert">
        {error}
      </p>
      {sending ? (
        <div className={ui.stack}>
          <label htmlFor="upload">
            {progress < 1 ? `Feltöltés: ${Math.round(progress * 100)}%` : "Mentés…"}
          </label>
          <progress id="upload" className={styles.progress} value={progress} />
          <p className={ui.lead}>Maradj ezen az oldalon, amíg befejeződik.</p>
        </div>
      ) : (
        <>
          {!problem && (
            <button type="button" className={ui.primary} onClick={send}>
              {error ? "Újraküldöm" : "Beküldöm"}
            </button>
          )}
          <button type="button" className={problem ? ui.primary : ui.quiet} onClick={onRetake}>
            Újra felveszem
          </button>
        </>
      )}
    </main>
  );
}
