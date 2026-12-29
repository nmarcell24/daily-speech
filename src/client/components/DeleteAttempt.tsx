import { useState } from "react";
import { deleteAttempt, LoginNeededError } from "../lib/api.ts";
import ui from "../ui.module.css";

type Props = { id: string; onDeleted: () => void; onLoginNeeded: () => void };

export function DeleteAttempt({ id, onDeleted, onLoginNeeded }: Props) {
  const [step, setStep] = useState<"closed" | "asking" | "deleting">("closed");
  const [error, setError] = useState("");

  async function remove() {
    setStep("deleting");
    setError("");
    try {
      await deleteAttempt(id);
      onDeleted();
    } catch (reason) {
      if (reason instanceof LoginNeededError) return onLoginNeeded();
      setError("Nem sikerült törölni. Ellenőrizd az internetet, és próbáld újra.");
      setStep("asking");
    }
  }

  if (step === "closed") {
    return (
      <button type="button" className={ui.quiet} onClick={() => setStep("asking")}>
        Elemzés törlése
      </button>
    );
  }

  const deleting = step === "deleting";
  return (
    <section className={ui.stack} aria-label="Törlés megerősítése">
      <p role="alert">
        Biztosan törlöd ezt az elemzést? A grafikonról és a listából is eltűnik, és nem hozható
        vissza.
      </p>
      <button type="button" className={ui.danger} onClick={remove} disabled={deleting}>
        {deleting ? "Törlöm…" : "Igen, törlöm"}
      </button>
      <button
        type="button"
        className={ui.quiet}
        onClick={() => setStep("closed")}
        disabled={deleting}
      >
        Megtartom
      </button>
      <p className={ui.error} role="alert">
        {error}
      </p>
    </section>
  );
}
