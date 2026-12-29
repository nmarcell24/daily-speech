import { type FormEvent, useState } from "react";
import { type LoginResult, login } from "../lib/api.ts";
import { useGreenBrowserBar } from "../lib/theme.ts";
import ui from "../ui.module.css";
import styles from "./Login.module.css";

function errorMessage(result: LoginResult): string {
  switch (result.status) {
    case "ok":
      return "";
    case "wrong-password":
      return "Ez a jelszó nem jó. Próbáld újra.";
    case "blocked":
      return `Túl sok hibás próbálkozás volt. Próbáld újra ${result.minutes} perc múlva.`;
    case "failed":
      return "Nem sikerült belépni. Ellenőrizd a kapcsolatot, majd próbáld újra.";
  }
}

export function Login({ onSuccess }: { onSuccess: () => void }) {
  useGreenBrowserBar();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    if (typeof password !== "string") return;

    setBusy(true);
    setError("");
    const result = await login(password);
    setBusy(false);

    if (result.status === "ok") onSuccess();
    else setError(errorMessage(result));
  }

  return (
    <main className={ui.felt}>
      <div className={ui.screen}>
        <h1 className={styles.name}>Napi beszéd</h1>
        <p className={ui.lead}>Egy téma, két perc, és minden nap egy kicsit jobb beszéd.</p>
        <form className={styles.form} onSubmit={submit}>
          <label className={styles.label} htmlFor="password">
            Jelszó
          </label>
          <input
            className={styles.input}
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={200}
            required
            aria-describedby="login-error"
          />
          <p className={ui.error} id="login-error" role="alert">
            {error}
          </p>
          <button type="submit" className={ui.marker} disabled={busy}>
            {busy ? "Belépés…" : "Belépek"}
          </button>
        </form>
      </div>
    </main>
  );
}
