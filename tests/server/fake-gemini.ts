import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { CRITERION_IDS } from "../../src/shared/rubric.ts";
import type { Analysis } from "../../src/shared/schemas.ts";

export const ANALYSIS: Analysis = {
  transcript: "Hát, ma a kedvenc helyemről beszélek.",
  criteria: Object.fromEntries(
    CRITERION_IDS.map((id) => [id, { example: "0:12", reason: "Jól követhető.", score: 7 }]),
  ) as Analysis["criteria"],
  strengths: [
    { criterion: "openingClosing", title: "Erős nyitás", detail: "Kérdéssel kezdtél." },
    { criterion: "pace", title: "Nyugodt tempó", detail: "Végig követhető voltál." },
  ],
  improvements: [
    { title: "Hiányzó zárás", detail: "Hirtelen lett vége.", tip: "Foglald össze egy mondatban." },
    { title: "Töltelékszavak", detail: "Sok a „hát”.", tip: "Tarts helyette szünetet." },
  ],
  focusReview: null,
  focus: { title: "Zárás", why: "Ez marad meg.", exercise: "Mondj három zárómondatot." },
  encouragement: "A nyitásod már most figyelmet kelt.",
};

export type FakeReply = {
  text?: string;
  status?: string;
  httpStatus?: number;
  fileState?: string;
  deleteStatus?: number;
};

export type RecordedRequest = { method: string; path: string; body: string };

async function readBody(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

/** Speaks just enough of the Gemini API for the real SDK to run against it. */
export async function startFakeGemini(reply: FakeReply = {}) {
  const requests: RecordedRequest[] = [];
  let polls = 0;

  const server = createServer(async (request, response) => {
    const path = request.url ?? "";
    const method = request.method ?? "";
    requests.push({ method, path, body: await readBody(request) });

    const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const file = (state: string) => ({
      name: "files/abc",
      uri: `${address}/v1beta/files/abc`,
      mimeType: "video/mp4",
      state,
    });
    const send = (status: number, body: unknown, headers = {}) => {
      response.writeHead(status, { "content-type": "application/json", ...headers });
      response.end(JSON.stringify(body));
    };

    if (path.startsWith("/bytes")) {
      send(200, { file: file("PROCESSING") }, { "x-goog-upload-status": "final" });
    } else if (path.includes("/upload/")) {
      send(200, {}, { "x-goog-upload-url": `${address}/bytes` });
    } else if (path.includes("/interactions")) {
      if (reply.httpStatus) return send(reply.httpStatus, { error: { message: "secret detail" } });
      const text = reply.text ?? JSON.stringify(ANALYSIS);
      send(200, {
        id: "interaction-1",
        status: reply.status ?? "completed",
        steps: [{ type: "model_output", content: [{ type: "text", text }] }],
        usage: {
          total_input_tokens: 30_000,
          total_output_tokens: 3_000,
          total_thought_tokens: 500,
        },
      });
    } else if (method === "DELETE") {
      send(reply.deleteStatus ?? 200, {});
    } else {
      polls++;
      send(200, file(reply.fileState ?? (polls > 1 ? "ACTIVE" : "PROCESSING")));
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    requests,
    close: () => void server.close(),
  };
}
