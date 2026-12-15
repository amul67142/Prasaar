import { SquareTerminal } from "lucide-react";
import { siClaude, siCline, siCursor, siGithubcopilot, siGooglegemini, siMake, siN8n, siReplit, siWindsurf, siZapier } from "simple-icons";
import { Glyph } from "@/components/platform-icon";

/** Assistants and automation tools that work with Prasaar over MCP or the REST API. */
export const AGENTS: { name: string; path?: string; color: string; via: "MCP" | "API" }[] = [
  { name: "Claude Code", path: siClaude.path, color: "#D97757", via: "MCP" },
  { name: "Claude Desktop", path: siClaude.path, color: "#D97757", via: "MCP" },
  { name: "ChatGPT Codex", color: "#10A37F", via: "MCP" },
  { name: "Cursor", path: siCursor.path, color: "#000000", via: "MCP" },
  { name: "GitHub Copilot", path: siGithubcopilot.path, color: "#000000", via: "MCP" },
  { name: "Windsurf", path: siWindsurf.path, color: "#0B100F", via: "MCP" },
  { name: "Gemini CLI", path: siGooglegemini.path, color: "#8E75B2", via: "MCP" },
  { name: "Cline", path: siCline.path, color: "#18181B", via: "MCP" },
  { name: "Replit", path: siReplit.path, color: "#F26207", via: "MCP" },
  { name: "n8n", path: siN8n.path, color: "#EA4B71", via: "API" },
  { name: "Make", path: siMake.path, color: "#6D00CC", via: "API" },
  { name: "Zapier", path: siZapier.path, color: "#FF4F00", via: "API" },
];

export function AgentTile({ name, path, color }: { name: string; path?: string; color: string }) {
  return (
    <span className="flex flex-col items-center gap-1.5 text-center">
      {/* Near-black brand colours would vanish in dark mode, so those follow the text colour. */}
      <span className="flex size-12 items-center justify-center rounded-xl border bg-background text-foreground shadow-sm" style={/^#[01]/.test(color) ? undefined : { color }}>
        {path ? <Glyph path={path} className="size-6" /> : <SquareTerminal className="size-6" />}
      </span>
      <span className="text-xs leading-tight text-muted-foreground">{name}</span>
    </span>
  );
}
