import Database from "better-sqlite3";

/** Append only: each entry runs once, in order. */
const MIGRATIONS = [
  `CREATE TABLE attempts (
    id TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('uploaded', 'analyzing', 'done', 'failed')),
    seconds REAL NOT NULL,
    video_file TEXT
  ) STRICT`,
  // Videos uploaded before the analysis existed were only tests, so they do not start by themselves.
  `ALTER TABLE attempts ADD COLUMN tries INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE attempts ADD COLUMN result TEXT;
  UPDATE attempts SET status = 'failed';
  CREATE TABLE analysis_starts (day TEXT NOT NULL) STRICT;
  CREATE INDEX analysis_starts_day ON analysis_starts (day);`,
  `ALTER TABLE attempts ADD COLUMN topic TEXT;
  CREATE TABLE topics_served (id INTEGER PRIMARY KEY, day TEXT NOT NULL, topic TEXT NOT NULL) STRICT;
  CREATE INDEX topics_served_day ON topics_served (day);`,
];

export function openDatabase(path: string): Database.Database {
  const db = new Database(path);
  db.pragma("journal_mode = WAL");

  const applied = db.pragma("user_version", { simple: true }) as number;
  db.transaction(() => {
    for (const migration of MIGRATIONS.slice(applied)) db.exec(migration);
    db.pragma(`user_version = ${MIGRATIONS.length}`);
  })();

  return db;
}
