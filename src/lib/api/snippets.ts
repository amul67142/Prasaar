// Client-safe code snippets for the API page, the MCP page and the public docs.
// `api` is apiUrl(): https://api.prasaar.site in production, http://localhost:3000/api locally.

export function apiExamples(api: string, key = "pk_live_YOUR_KEY"): Record<string, string> {
  const url = `${api}/v1/posts`;
  return {
    cURL: `curl ${url} \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: launch-post-1" \\
  -d '{
    "content": "Site visits open this Sunday!",
    "platforms": ["linkedin", "bluesky"],
    "mediaUrls": ["https://example.com/photo.jpg"],
    "scheduledAt": "2026-12-20T10:00:00+05:30"
  }'`,
    "Node.js": `const res = await fetch("${url}", {
  method: "POST",
  headers: {
    Authorization: "Bearer ${key}",
    "Content-Type": "application/json",
    "Idempotency-Key": crypto.randomUUID(),
  },
  body: JSON.stringify({
    content: "Site visits open this Sunday!",
    platforms: ["linkedin", "bluesky"],
    mediaUrls: ["https://example.com/photo.jpg"],
    scheduledAt: "2026-12-20T10:00:00+05:30",
  }),
});
console.log(await res.json());`,
    Python: `import requests, uuid

res = requests.post(
    "${url}",
    headers={
        "Authorization": "Bearer ${key}",
        "Idempotency-Key": str(uuid.uuid4()),
    },
    json={
        "content": "Site visits open this Sunday!",
        "platforms": ["linkedin", "bluesky"],
        "mediaUrls": ["https://example.com/photo.jpg"],
        "scheduledAt": "2026-12-20T10:00:00+05:30",
    },
)
print(res.json())`,
    PHP: `<?php
$ch = curl_init("${url}");
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => [
        "Authorization: Bearer ${key}",
        "Content-Type: application/json",
    ],
    CURLOPT_POSTFIELDS => json_encode([
        "content" => "Site visits open this Sunday!",
        "platforms" => ["linkedin", "bluesky"],
        "scheduledAt" => "2026-12-20T10:00:00+05:30",
    ]),
]);
echo curl_exec($ch);`,
  };
}

export function mcpUrl(api: string) {
  return `${api}/mcp`;
}

/** Setup for each MCP client. */
export function mcpExamples(api: string, key = "pk_live_YOUR_KEY"): Record<string, string> {
  const url = mcpUrl(api);
  const httpJson = JSON.stringify({ mcpServers: { prasaar: { type: "http", url, headers: { Authorization: `Bearer ${key}` } } } }, null, 2);
  return {
    "Claude Code": `claude mcp add --transport http prasaar ${url} \\
  --header "Authorization: Bearer ${key}"`,
    Cursor: `// ~/.cursor/mcp.json (or .cursor/mcp.json in a project)
${JSON.stringify({ mcpServers: { prasaar: { url, headers: { Authorization: `Bearer ${key}` } } } }, null, 2)}`,
    "VS Code": `// .vscode/mcp.json
${JSON.stringify({ servers: { prasaar: { type: "http", url, headers: { Authorization: `Bearer ${key}` } } } }, null, 2)}`,
    "Claude Desktop": `// Settings → Developer → Edit Config (claude_desktop_config.json)
${JSON.stringify(
  { mcpServers: { prasaar: { command: "npx", args: ["-y", "mcp-remote", url, "--header", "Authorization:${AUTH}"], env: { AUTH: `Bearer ${key}` } } } },
  null,
  2,
)}`,
    "Codex CLI": `# ~/.codex/config.toml
[mcp_servers.prasaar]
url = "${url}"
http_headers = { Authorization = "Bearer ${key}" }`,
    "Any MCP client": `// Streamable HTTP, stateless, JSON responses
${httpJson}`,
  };
}

export const AGENT_PROMPTS = [
  { you: "Schedule a LinkedIn post for tomorrow at 9 am saying we're hiring two engineers in Pune.", ai: "Scheduled for tomorrow, 9:00 AM IST, on your LinkedIn profile." },
  { you: "Turn this blog link into a LinkedIn post and a Telegram post for Friday evening.", ai: "Created both, with the blog's cover image. Scheduled for Fri 6:30 PM." },
  { you: "What's going out next week, and did anything fail?", ai: "9 posts across LinkedIn, Bluesky and Telegram. One LinkedIn post failed: the account needs reconnecting." },
  { you: "How did our Mastodon do this month?", ai: "12 posts, 840 likes, 96 comments, 130 shares. Best: Tuesday's launch post with 210 likes." },
];
