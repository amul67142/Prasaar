// Turns the answers recorded by api-test.mts into docs/API.md.
import { writeFile } from "node:fs/promises";
import { ENDPOINTS, ERROR_CODES, POST_FIELDS, type Endpoint } from "@/lib/api/reference";

export interface Entry {
  group: string;
  name: string;
  method: string;
  path: string;
  request?: unknown;
  headers?: Record<string, string>;
  status: number;
  code?: string;
  body?: unknown;
  ms: number;
  ok: boolean;
  problem?: string;
  doc?: string;
}

interface Input {
  entries: Entry[];
  live: Entry[];
  tools: { name: string; description: string; inputSchema: { properties?: Record<string, unknown>; required?: string[] } }[];
  origin: string;
  secrets: string[];
}

const API = "https://api.prasaar.site";
const SITE = "https://prasaar.site";
const KEY = "pk_live_YOUR_KEY";

/** Table cell: pipes and line breaks would break the row. */
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
const table = (head: string[], rows: (string | number)[][]) =>
  [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.map((c) => cell(String(c))).join(" | ")} |`)].join("\n");
const code = (lang: string, text: string) => `\`\`\`${lang}\n${text}\n\`\`\``;

export async function writeDoc({ entries, live, tools, origin, secrets }: Input) {
  // Test addresses become the real ones; nothing from the test run's keys or signatures is kept.
  const clean = (s: string) => {
    let out = s
      .replaceAll(`${origin}/api/dev-storage/`, "https://storage.example/")
      .replaceAll(`${origin}/api`, API)
      .replaceAll(origin, SITE)
      .replace(/(https:\/\/storage\.example\/[^"?\s]+)\?[^"\s]+/g, "$1?…signature…");
    for (const k of secrets) out = out.replaceAll(k, KEY);
    return out;
  };
  const json = (v: unknown) => clean(JSON.stringify(v, null, 2));
  const example = (key: string) => {
    const e = entries.find((x) => x.doc === key);
    if (!e) throw new Error(`No recorded example for ${key}`);
    return e;
  };

  const curl = (e: Entry) => {
    const lines = [`curl ${e.method === "GET" ? "" : `-X ${e.method} `}"${API}${e.path}"`, `-H "Authorization: Bearer ${KEY}"`];
    for (const [k, v] of Object.entries(e.headers ?? {})) lines.push(`-H "${k}: ${v}"`);
    if (e.request !== undefined) lines.push('-H "Content-Type: application/json"', `-d '${json(e.request).replace(/'/g, "'\\''")}'`);
    return code("bash", lines.join(" \\\n  "));
  };

  // Long lists are cut to the first items in examples.
  const shorten = (e: Entry) => {
    const b = structuredClone(e.body) as Record<string, unknown>;
    if (e.path === "/v1/platforms") return { platforms: [(b.platforms as { platform: string }[]).find((p) => p.platform === "linkedin")] };
    return b;
  };
  const endpoint = (e: Endpoint) => {
    const x = example(`${e.method} ${e.path}`);
    return [
      `### ${e.method} ${e.path}`,
      [e.summary, e.query ? "" : e.detail].filter(Boolean).join(" "),
      e.query ? table(["Query", "Meaning", "Values"], e.query.map((q) => [`\`${q.name}\``, q.about, q.values?.join(", ") ?? ""])) : "",
      curl(x),
      `Answer (HTTP ${x.status})${e.path === "/platforms" ? ", one platform shown" : ""}:`,
      code("json", json(shorten(x))),
      e.path === "/media"
        ? `Next, send the file to \`upload.url\` with the same \`Content-Type\`. The link works for one hour and only for a file of exactly the size you gave:\n\n${code("bash", 'curl -X PUT "UPLOAD_URL" -H "Content-Type: image/png" --data-binary @photo.png')}\n\nThen call \`POST /media/{id}/complete\`, and use the media id in \`media\` when creating a post. For a file that is already online, \`mediaUrls\` or \`POST /media/import\` is simpler.`
        : "",
    ].filter(Boolean).join("\n\n");
  };

  type Rule = { label: string; available: boolean; maxChars: number; requiresMedia: boolean; maxImages: number; maxVideos: number; maxDocuments: number; formats: string[]; firstComment: boolean };
  const rules = (example("GET /platforms").body as { platforms: Rule[] }).platforms;
  const groups = [...new Set(entries.map((e) => e.group))];
  const passed = (list: Entry[]) => list.filter((e) => e.ok).length;
  const mcp = example("mcp");
  const mcpResult = (mcp.body as { result: { structuredContent: unknown } }).result.structuredContent;
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

  const doc = `# Prasaar API

Schedule and publish social posts from your own code, or from an AI assistant.

| | |
|---|---|
| REST API | \`${API}/v1\` |
| MCP server (AI assistants) | \`${API}/mcp\` |
| OpenAPI file (Postman, code generators) | [${API}/v1/openapi.json](${API}/v1/openapi.json) |
| Public docs | [${SITE}/docs](${SITE}/docs) |
| Create a key | [${SITE}/api-keys](${SITE}/api-keys) |

**Test results, ${date}:** ${passed(entries)} of ${entries.length} checks passed on a test server, covering all ${ENDPOINTS.length} endpoints and all ${tools.length} MCP tools.${live.length ? ` ${passed(live)} of ${live.length} checks passed on the live API without a key.` : ""} See [Test results](#test-results) for each check and what was not tested.

## Contents

1. [Start here](#start-here)
2. [Keys and workspaces](#keys-and-workspaces)
3. [Endpoints](#endpoints)
4. [Post fields](#post-fields)
5. [Platform limits](#platform-limits)
6. [Errors](#errors)
7. [MCP for AI assistants](#mcp-for-ai-assistants)
8. [Test results](#test-results)

## Start here

1. Sign in at [${SITE}](${SITE}) and connect at least one account under Channels. The API can't connect accounts.
2. Create a key under **API**. It starts with \`pk_live_\` and is shown once, so save it.
3. Check the key:

${code("bash", `curl ${API}/v1/me -H "Authorization: Bearer ${KEY}"`)}

4. Save a draft. Nothing is published:

${code("bash", `curl ${API}/v1/posts \\\n  -H "Authorization: Bearer ${KEY}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"content": "My first API post", "platforms": ["linkedin"]}'`)}

**Postman:** choose Import, paste \`${API}/v1/openapi.json\`, then set the collection's authorization to Bearer Token with your key.

## Keys and workspaces

- Send the key as \`Authorization: Bearer ${KEY}\`. Tools that can't set that header can send \`X-Prasaar-Key: ${KEY}\`.
- A key acts as the person who made it, with their role. A viewer's key can read but not post.
- A key covers one workspace, or all of yours. With an all-workspaces key, name the workspace on each request: \`X-Prasaar-Workspace: Sunrise Cafe\` (name or id) or \`?workspace=\`.
- Keep keys on your server, never in a web page or app. Revoke a leaked key on the API page; it stops working at once.
- Each key can make 300 requests a minute.
- Free plan: 3 connected accounts, 20 posts a month, scheduling up to 30 days ahead, videos up to 100 MB.

## Endpoints

${table(["Request", "What it does"], ENDPOINTS.map((e) => [`[\`${e.method} ${e.path}\`](#${`${e.method} ${e.path}`.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/ /g, "-")})`, e.summary]))}

The answers below are real ones from the test run, with addresses changed to the live ones.

${ENDPOINTS.map(endpoint).join("\n\n")}

## Post fields

For \`POST /posts\` and \`PATCH /posts/{id}\`. Unknown fields are refused.

${table(["Field", "Type", "Meaning"], POST_FIELDS.map((f) => [`\`${f.name}\``, f.type, f.about]))}

**When it goes out:** use one of \`scheduledAt\`, \`publishNow\`, \`queue\` or \`draft\`. With none of them, the post is saved as a draft.

**Avoid double posts:** send an \`Idempotency-Key\` header, any unique text of up to 200 characters. Repeating the same request with the same key within 24 hours returns the first post instead of making another.

**Post status:** \`draft\`, \`scheduled\`, \`publishing\`, \`published\`, \`partially_published\` (some accounts failed) or \`failed\`. Publishing happens after the answer, so call \`GET /posts/{id}\` to see the result and the link for each account.

### platformSettings

Options for one platform, by platform name, for example \`{"linkedin": {"content": "Text only for LinkedIn"}}\`.

${table(["Option", "Platforms", "Meaning"], [
    ["`content`", "All", "Replaces the post text on this platform."],
    ["`firstComment`", "All", "Replaces the first comment on this platform, where supported."],
    ["`format`", "Instagram, Facebook, YouTube", "`feed`, `reel` or `story`. On YouTube, `reel` means a Short."],
    ["`title`", "YouTube", "Video title."],
    ["`privacy`", "YouTube", "`public`, `unlisted` or `private`."],
    ["`tags`", "YouTube", "List of tags."],
    ["`madeForKids`", "YouTube", "true or false."],
    ["`thumbnailId`", "YouTube", "Media id of a JPEG or PNG under 2 MB."],
    ["`notifySubscribers`, `embeddable`, `aiContent`, `paidPromotion`", "YouTube", "true or false."],
  ])}

## Platform limits

From \`GET /platforms\`, which always has the current values.

${table(["Platform", "Text limit", "Images", "Videos", "PDFs", "Needs media", "First comment", "Formats", "Ready"], rules.map((r) => [r.label, r.maxChars.toLocaleString("en-IN"), r.maxImages, r.maxVideos, r.maxDocuments, r.requiresMedia ? "Yes" : "No", r.firstComment ? "Yes" : "No", r.formats.join(", "), r.available ? "Yes" : "Coming soon"]))}

Files: JPEG, PNG, GIF and WebP up to 20 MB; PDF up to 100 MB; MP4 and MOV up to the plan's limit. Some platforms accept fewer types or smaller files; a post that breaks a platform's rules is refused with \`VALIDATION_FAILED\` before anything is sent.

## Errors

Every error has the same shape. Act on \`code\`; \`message\` is for people.

${code("json", json(example("error").body))}

${table(["Code", "HTTP", "Meaning"], ERROR_CODES.map((e) => [`\`${e.code}\``, e.status, e.about]))}

## MCP for AI assistants

Lets Claude, Cursor, VS Code and other assistants use Prasaar with the same keys. In Claude Code:

${code("bash", `claude mcp add --transport http prasaar ${API}/mcp --header "Authorization: Bearer ${KEY}"`)}

Setup for other apps is at [${SITE}/docs#mcp](${SITE}/docs#mcp).

${table(["Tool", "What it does", "Required"], tools.map((t) => [`\`${t.name}\``, t.description, (t.inputSchema.required ?? []).map((r) => `\`${r}\``).join(", ") || "–"]))}

With an all-workspaces key, pass \`workspace\` (name or id) to any tool that works in one workspace.

When a tool can't do what was asked, the HTTP answer is still 200, with \`isError: true\` and the reason in \`content\`. Only a missing or wrong key gives 401.

Example call:

${code("json", json(mcp.request))}

The post it returned:

${code("json", json(mcpResult))}

## Test results

Run on ${date}. ${passed(entries)} of ${entries.length} passed.

**How it was tested:** real HTTP requests to a production build with its own empty database. Publishing went to a stand-in Mastodon server, so scheduling, sending, failing and retrying all ran without posting anywhere public.

**Not tested here:**

- The live API with a real key.
- Real posts to LinkedIn, YouTube, Telegram, Bluesky or Mastodon through the API.
- Facebook and Instagram, which wait for Meta's approval.
- Large video uploads.

Times are from the test computer, so live times will differ.

${groups.map((g) => {
    const list = entries.filter((e) => e.group === g);
    return `### ${g} (${passed(list)} of ${list.length})\n\n${table(["Check", "Request", "Answer", "Time", "Result"], list.map((e) => [e.name, `\`${e.method} ${clean(e.path).split("?")[0].replace(/[a-f0-9]{24}/g, "{id}")}\``, `${e.status}${e.code ? ` ${e.code}` : ""}`, `${e.ms} ms`, e.ok ? "Pass" : `**Fail:** ${e.problem}`]))}`;
  }).join("\n\n")}
${live.length ? `
### Live API without a key (${passed(live)} of ${live.length})

Checked at \`${API}\`. The two public addresses open, and everything else refuses requests without a key.

${table(["Check", "Request", "Answer", "Time", "Result"], live.map((e) => [e.name, `\`${e.method} ${e.path.replace(/[a-f0-9]{24}/g, "{id}")}\``, e.status, `${e.ms} ms`, e.ok ? "Pass" : `**Fail:** ${e.problem}`]))}
` : ""}
To run this again and refresh this file: \`npm run build\`, then \`npm run api:test\`, with \`npm run db:dev\` running.
`;

  for (const k of secrets) if (doc.includes(k)) throw new Error("A key leaked into the document");
  if (doc.includes("localhost")) throw new Error("A test address leaked into the document");
  await writeFile("docs/API.md", doc);
  console.log("\nWrote docs/API.md");
}
