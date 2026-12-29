import { useCallback, useEffect, useState } from "react";
import type { Topic } from "../shared/schemas.ts";
import { hasSession } from "./lib/api.ts";
import type { Clip } from "./lib/clip.ts";
import { Attempt } from "./screens/Attempt.tsx";
import { History } from "./screens/History.tsx";
import { Home } from "./screens/Home.tsx";
import { Login } from "./screens/Login.tsx";
import { RecordScreen } from "./screens/Record.tsx";
import { Review } from "./screens/Review.tsx";
import { TopicScreen } from "./screens/Topic.tsx";
import ui from "./ui.module.css";

type View =
  "loading" | "offline" | "login" | "home" | "topic" | "record" | "review" | "attempt" | "history";

export function App() {
  const [view, setView] = useState<View>("loading");
  // Kept here so that a failed upload or an expired session does not lose the recording.
  const [clip, setClip] = useState<Clip | null>(null);
  /** What the user is speaking about. Stays the same if midnight passes meanwhile. */
  const [topic, setTopic] = useState<Topic | null>(null);
  const [attemptId, setAttemptId] = useState("");
  const [fromHistory, setFromHistory] = useState(false);
  const showLogin = useCallback(() => setView("login"), []);

  const checkSession = useCallback(() => {
    setView("loading");
    hasSession().then(
      (active) => setView(active ? "home" : "login"),
      () => setView("offline"),
    );
  }, []);

  useEffect(checkSession, [checkSession]);

  function review(next: Clip) {
    setClip(next);
    setView("review");
  }

  function drop(next: View) {
    setClip(null);
    setView(next);
  }

  function openAttempt(id: string, listed = false) {
    setAttemptId(id);
    setFromHistory(listed);
    drop("attempt");
  }

  if (view === "review" && clip) {
    return (
      <Review
        clip={clip}
        topicId={topic?.id}
        onSent={() => openAttempt(clip.id)}
        onRetake={() => drop("record")}
        onLoginNeeded={showLogin}
      />
    );
  }

  switch (view) {
    case "offline":
      return (
        <main className={ui.screen}>
          <h1 className={ui.title}>Nem érem el a szervert</h1>
          <p className={ui.lead}>Ellenőrizd az internetkapcsolatot, majd próbáld újra.</p>
          <button type="button" className={ui.primary} onClick={checkSession}>
            Újrapróbálom
          </button>
        </main>
      );
    case "login":
      return <Login onSuccess={() => setView(clip ? "review" : "home")} />;
    case "topic":
      return (
        <TopicScreen
          onReady={(shown) => {
            setTopic(shown);
            setView("record");
          }}
          onPick={(picked, shown) => {
            setTopic(shown);
            review(picked);
          }}
          onBack={() => setView("home")}
          onLoginNeeded={showLogin}
        />
      );
    case "record":
      return <RecordScreen topic={topic?.text} onClip={review} onBack={() => setView("home")} />;
    case "attempt":
      return (
        <Attempt
          id={attemptId}
          onDone={() => setView(fromHistory ? "history" : "home")}
          onLoginNeeded={showLogin}
        />
      );
    case "history":
      return (
        <History
          onOpen={(id) => openAttempt(id, true)}
          onBack={() => setView("home")}
          onLoginNeeded={showLogin}
        />
      );
    case "home":
      return (
        <Home
          onStart={() => setView("topic")}
          onOpen={openAttempt}
          onHistory={() => setView("history")}
          onLoginNeeded={showLogin}
          onLogout={() => drop("login")}
        />
      );
    default:
      return <main className={ui.screen} aria-busy="true" />;
  }
}
