import type { NextConfig } from "next";
import web from "./src/generated/web.json" with { type: "json" };

// Pages with a Markdown twin, as on tickerz.com and Labs: the same path with Accept: text/markdown gets
// /md/<path>. beforeFiles, because static pages are served before ordinary rewrites are tried.
const twins = web.pages.filter((p) => "title" in p).map(({ path }) => [path, path === "/" ? "/md" : "/md" + path]);
const markdown = [{ type: "header" as const, key: "accept", value: "(.*)text/markdown(.*)" }];

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The language was called typeshi until December 2026. Its old address forwards for good, path and query kept.
  async redirects() {
    return [{ source: "/:path*", has: [{ type: "host" as const, value: "typeshi\\.tickerz\\.com" }], destination: "https://tock.tickerz.com/:path*", permanent: true }];
  },
  async rewrites() {
    return { beforeFiles: twins.map(([source, destination]) => ({ source, destination, has: markdown })), afterFiles: [], fallback: [] };
  },
  async headers() {
    return [
      ...twins.map(([source]) => ({ source, headers: [{ key: "Vary", value: "Accept" }] })),
      {
        source: "/.well-known/api-catalog",
        headers: [
          { key: "Content-Type", value: "application/linkset+json; charset=utf-8" },
          { key: "Access-Control-Allow-Origin", value: "*" },
        ],
      },
      ...["/openapi.json", "/lab/:path*.json"].map(source => ({
        source, headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      })),
      {
        // The site loads the compiler as /tock.wasm?v=<content hash> (src/generated/wasm.ts, written by
        // scripts/sync.mjs). A new build is a new URL, so that one is cached for good.
        source: "/tock.wasm",
        has: [{ type: "query", key: "v" }],
        headers: [
          { key: "Content-Type", value: "application/wasm" },
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        // Without the hash, always check: an old copy kept for an hour ran the previous compiler after a deploy.
        source: "/tock.wasm",
        missing: [{ type: "query", key: "v" }],
        headers: [
          { key: "Content-Type", value: "application/wasm" },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
    ];
  },
};

export default config;
