import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { hashPassword } from "../src/server/auth/password.ts";

const MIN_LENGTH = 12;

// readline echoes typed characters to its output; this one discards them.
const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
const input = createInterface({ input: process.stdin, output: silent, terminal: true });
// The iterator buffers lines, so input that arrives early is not lost.
const lines = input[Symbol.asyncIterator]();

// Prompts go to stderr, so that stdout can be piped into `fly secrets import`.
async function ask(prompt: string): Promise<string> {
  process.stderr.write(prompt);
  const { value: answer = "" } = await lines.next();
  process.stderr.write("\n");
  return answer;
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const password = await ask(
  `Új jelszó (legalább ${MIN_LENGTH} karakter, gépelés közben nem látszik): `,
);
if (password.length < MIN_LENGTH) fail("Túl rövid jelszó. Nem változott semmi.");
if ((await ask("Még egyszer: ")) !== password)
  fail("A két jelszó nem egyezik. Nem változott semmi.");
input.close();

console.log(`APP_PASSWORD_HASH=${await hashPassword(password)}`);
console.log(`SESSION_SECRET=${randomBytes(32).toString("base64url")}`);
