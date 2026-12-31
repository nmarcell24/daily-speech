import type { ReactNode } from "react";
import styles from "./Menu.module.css";

export type Tab = "home" | "history" | "rubric";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "home", label: "Főoldal", icon: "M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5.5h4V20" },
  { id: "history", label: "Előzmények", icon: "M4 4v16h16M8 15l3.5-4.5 3 2.5L20 6.5" },
  {
    id: "rubric",
    label: "Szempontok",
    icon: "M3.5 6 5 7.5 8 4.5M3.5 12 5 13.5 8 10.5M3.5 18 5 19.5 8 16.5M12 6h8.5M12 12h8.5M12 18h8.5",
  },
];

type Props = { current: Tab; onSelect: (tab: Tab) => void; children: ReactNode };

/** A main page with the menu below it. The steps of a practice have no menu, so no tap can lose the video. */
export function WithMenu({ current, onSelect, children }: Props) {
  return (
    <div className={styles.page}>
      {children}
      <nav className={styles.menu} aria-label="Főmenü">
        {TABS.map(({ id, label, icon }) => (
          <button
            key={id}
            type="button"
            className={styles.tab}
            aria-current={id === current ? "page" : undefined}
            onClick={() => onSelect(id)}
          >
            <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
              <path d={icon} />
            </svg>
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
