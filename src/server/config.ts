import { z } from "zod";

const configSchema = z.object({
  APP_PASSWORD_HASH: z.string().startsWith("scrypt:"),
  SESSION_SECRET: z.string().min(32),
  GEMINI_API_KEY: z.string().min(1),
  GEMINI_MODEL: z.string().min(1).default("gemini-helium"),
  DATA_DIR: z.string().min(1).default("data"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
});

/** Throws with the names of the bad variables, never with their values. */
export function loadConfig(env: Record<string, string | undefined>) {
  const result = configSchema.safeParse(env);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join("."));
    throw new Error(`Missing or invalid environment variables: ${[...new Set(names)].join(", ")}`);
  }
  return {
    passwordHash: result.data.APP_PASSWORD_HASH,
    sessionSecret: result.data.SESSION_SECRET,
    gemini: { apiKey: result.data.GEMINI_API_KEY, model: result.data.GEMINI_MODEL },
    dataDir: result.data.DATA_DIR,
    port: result.data.PORT,
  };
}
