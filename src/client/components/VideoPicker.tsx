import { type ChangeEvent, useState } from "react";
import { videoProblem, videoType } from "../../shared/video.ts";
import { type Clip, PROBLEM_TEXT, readDuration } from "../lib/clip.ts";
import ui from "../ui.module.css";

type Props = { onPick: (clip: Clip) => void; onOpen?: () => void };

/** Lets the user send a video made with the phone's own camera app. */
export function VideoPicker({ onPick, onOpen }: Props) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setBusy(true);
    setMessage("");
    try {
      const seconds = await readDuration(file);
      const contentType = videoType(file);
      const problem = videoProblem({ contentType, seconds, bytes: file.size });
      if (problem) {
        setMessage(PROBLEM_TEXT[problem]);
        return;
      }
      const blob = new Blob([file], { type: contentType });
      onPick({ id: crypto.randomUUID(), blob, seconds, interrupted: false });
    } catch {
      setMessage("Ezt a videót nem tudom megnyitni. Próbálj egy másikat.");
    } finally {
      setBusy(false);
      // Picking the same file again should trigger another change event.
      input.value = "";
    }
  }

  return (
    <div className={ui.stack}>
      <label className={ui.quiet} aria-busy={busy}>
        {busy ? "Videó megnyitása…" : "Meglévő videót választok"}
        <input
          className={ui.hiddenInput}
          type="file"
          accept="video/*"
          onClick={onOpen}
          onChange={pick}
          disabled={busy}
        />
      </label>
      {message && (
        <p className={ui.error} role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
