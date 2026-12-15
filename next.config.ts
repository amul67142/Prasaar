import type { NextConfig } from "next";

const site = (process.env.APP_URL ?? "https://prasaar.site").replace(/\/$/, "");
// The API's own host, like api.prasaar.site (and api.localhost when developing).
const apiHost = [{ type: "host" as const, value: "api\\..+" }];
// Other addresses people may still use: www, and the address Prasaar had before 15 December 2026.
const oldHost = [{ type: "host" as const, value: "(?:www\\.prasaar\\.site|prasaar\\.artors\\.in)" }];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["mongoose", "mongodb-memory-server"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // api.<site>/v1/… and api.<site>/mcp serve the same handlers as <site>/api/v1/… and <site>/api/mcp.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", has: apiHost, destination: "/api/v1" },
        { source: "/v1", has: apiHost, destination: "/api/v1" },
        { source: "/v1/:path*", has: apiHost, destination: "/api/v1/:path*" },
        { source: "/mcp", has: apiHost, destination: "/api/mcp" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  // Anything else on the API host (a page, a typo) goes to the website, and old addresses go to the new one.
  async redirects() {
    return [
      { source: "/:path((?!v1(?:/|$)|mcp$|api/|_next/).+)", has: apiHost, destination: `${site}/:path`, permanent: false },
      // /api stays on the old address: queued publish jobs and platform callbacks were registered there.
      { source: "/", has: oldHost, destination: `${site}/`, permanent: true },
      { source: "/:path((?!api/|_next/).+)", has: oldHost, destination: `${site}/:path`, permanent: true },
    ];
  },
};

export default nextConfig;
