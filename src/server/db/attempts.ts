import type { Database } from "better-sqlite3";
import type { AnalysisResult, AttemptStatus, Focus } from "../../shared/schemas.ts";

export type Attempt = {
  id: string;
  createdAt: number;
  status: AttemptStatus;
  seconds: number;
  topic: string | null;
  /** Null once the video is deleted after a successful analysis. */
  videoFile: string | null;
  /** Analysis calls since the user last started it. */
  tries: number;
  result: AnalysisResult | null;
};

type NewAttempt = Pick<Attempt, "id" | "createdAt" | "seconds" | "topic" | "videoFile">;
type Row = Omit<Attempt, "result"> & { result: string | null };

export type AttemptStore = ReturnType<typeof createAttemptStore>;

export function createAttemptStore(db: Database) {
  const insert = db.prepare<NewAttempt>(
    `INSERT INTO attempts (id, created_at, status, seconds, topic, video_file)
     VALUES (@id, @createdAt, 'uploaded', @seconds, @topic, @videoFile)
     ON CONFLICT (id) DO NOTHING`,
  );
  const select = db.prepare<[string], Row>(
    `SELECT id, created_at AS createdAt, status, seconds, topic, video_file AS videoFile, tries, result
     FROM attempts WHERE id = ?`,
  );
  const list = db.prepare<
    [],
    Omit<Row, "result" | "tries" | "seconds"> & { scores: string | null; scale: string | null }
  >(
    `SELECT id, created_at AS createdAt, status, topic, video_file AS videoFile,
       json_extract(result, '$.scores') AS scores,
       json_extract(result, '$.model') || '/' || json_extract(result, '$.rubricVersion') AS scale
     FROM attempts ORDER BY created_at DESC`,
  );
  const previous = db
    .prepare<[number, string, number], string>(
      `SELECT result FROM attempts
       WHERE status = 'done' AND created_at < ?
         AND json_extract(result, '$.scores.total') IS NOT NULL
         AND json_extract(result, '$.model') = ?
         AND json_extract(result, '$.rubricVersion') = ?
       ORDER BY created_at DESC LIMIT 1`,
    )
    .pluck();
  const latestFocus = db
    .prepare<[number], string>(
      `SELECT json_extract(result, '$.focus') FROM attempts
       WHERE status = 'done' AND created_at < ?
       ORDER BY created_at DESC LIMIT 1`,
    )
    .pluck();
  const count = db.prepare<[], number>("SELECT count(*) FROM attempts").pluck();
  const videoFiles = db
    .prepare<[], string>("SELECT video_file FROM attempts WHERE video_file IS NOT NULL")
    .pluck();
  const unfinished = db
    .prepare<[], string>("SELECT id FROM attempts WHERE status IN ('uploaded', 'analyzing')")
    .pluck();

  const reset = db.prepare("UPDATE attempts SET status = 'analyzing', tries = 0 WHERE id = ?");
  const recordStart = db.prepare("INSERT INTO analysis_starts (day) VALUES (?)");
  const startsOn = db
    .prepare<[string], number>("SELECT count(*) FROM analysis_starts WHERE day = ?")
    .pluck();
  const beginTry = db.prepare(
    "UPDATE attempts SET status = 'analyzing', tries = tries + 1 WHERE id = ?",
  );
  const finish = db.prepare(
    "UPDATE attempts SET status = 'done', result = ?, video_file = NULL WHERE id = ?",
  );
  const fail = db.prepare("UPDATE attempts SET status = 'failed' WHERE id = ?");
  const remove = db.prepare("DELETE FROM attempts WHERE id = ?");

  return {
    add: (attempt: NewAttempt) => void insert.run(attempt),
    get(id: string): Attempt | undefined {
      const row = select.get(id);
      return row && { ...row, result: row.result === null ? null : JSON.parse(row.result) };
    },
    list: () => list.all(),
    /** The last earlier result with a total whose scores can be compared with this one. */
    previous({ createdAt, result }: Attempt): AnalysisResult | null {
      const row = result && previous.get(createdAt, result.model, result.rubricVersion);
      return row ? JSON.parse(row) : null;
    },
    latestFocus(before = Number.MAX_SAFE_INTEGER): Focus | null {
      const row = latestFocus.get(before);
      return row ? JSON.parse(row) : null;
    },
    count: () => count.get() ?? 0,
    videoFiles: () => videoFiles.all(),
    unfinished: () => unfinished.all(),

    /** Counts towards the limit of that day, also when the same attempt is started again. */
    start: db.transaction((id: string, day: string) => {
      reset.run(id);
      recordStart.run(day);
    }),
    startsOn: (day: string) => startsOn.get(day) ?? 0,
    beginTry: (id: string) => void beginTry.run(id),
    finish: (id: string, result: AnalysisResult) => void finish.run(JSON.stringify(result), id),
    fail: (id: string) => void fail.run(id),
    remove: (id: string) => void remove.run(id),
  };
}
