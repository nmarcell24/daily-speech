import { createServer, request } from "node:http";
import type { AddressInfo } from "node:net";

/**
 * WebKit ignores Secure cookies on http://localhost, unlike Chromium. This stands in front of
 * the server and takes that mark off the session cookie, so that the app itself stays strict.
 */
export async function startCookieProxy(target: string) {
  const server = createServer((incoming, response) => {
    const cookie = incoming.headers.cookie?.replace("session=", "__Host-session=");
    const forwarded = request(
      target + incoming.url,
      { method: incoming.method, headers: { ...incoming.headers, ...(cookie && { cookie }) } },
      (answer) => {
        const headers = { ...answer.headers };
        headers["set-cookie"] = headers["set-cookie"]?.map((value) =>
          value.replace("__Host-", "").replace("; Secure", ""),
        );
        if (!headers["set-cookie"]) delete headers["set-cookie"];
        response.writeHead(answer.statusCode ?? 502, headers);
        answer.pipe(response);
      },
    );
    forwarded.on("error", () => response.destroy());
    incoming.pipe(forwarded);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}`,
    close() {
      server.close();
      server.closeAllConnections();
    },
  };
}
