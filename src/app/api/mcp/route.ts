import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, errorBody } from "@/lib/api/http";
import { callTool, SERVER_INSTRUCTIONS, SUPPORTED_PROTOCOL_VERSIONS, toolList } from "@/lib/api/mcp";
import { appUrl } from "@/lib/env";

// Prasaar's MCP server: Streamable HTTP transport, stateless, answering every request
// with a JSON response (no SSE stream, no session id). Auth: the same API keys as /api/v1.

export const maxDuration = 300;

type RpcRequest = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

const rpcError = (id: RpcRequest["id"], code: number, message: string, data?: unknown) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data ? { data } : {}) } });
const rpcResult = (id: RpcRequest["id"], result: unknown) => ({ jsonrpc: "2.0", id, result });

export async function POST(req: NextRequest) {
  let caller;
  try {
    caller = await authenticateRequest(req);
  } catch (err) {
    const { status, body } = errorBody(err);
    return NextResponse.json(rpcError(null, -32001, body.error.message, { code: body.error.code }), {
      status,
      headers: status === 401 ? { "WWW-Authenticate": 'Bearer realm="prasaar", error="invalid_token"' } : undefined,
    });
  }

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json(rpcError(null, -32700, "Parse error: send a JSON-RPC 2.0 message."), { status: 400 });
  }

  const handle = async (msg: RpcRequest) => {
    // Notifications (no id) get no response.
    const isNotification = msg.id === undefined;
    switch (msg.method) {
      case "initialize": {
        const asked = String(msg.params?.protocolVersion ?? "");
        return rpcResult(msg.id, {
          protocolVersion: SUPPORTED_PROTOCOL_VERSIONS.includes(asked) ? asked : SUPPORTED_PROTOCOL_VERSIONS[1],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "prasaar", title: "Prasaar", version: "1.0.0", websiteUrl: appUrl() },
          instructions: SERVER_INSTRUCTIONS,
        });
      }
      case "ping":
        return rpcResult(msg.id, {});
      case "tools/list":
        return rpcResult(msg.id, { tools: toolList() });
      case "tools/call": {
        const name = String(msg.params?.name ?? "");
        return rpcResult(msg.id, await callTool(caller, name, msg.params?.arguments));
      }
      case "resources/list":
        return rpcResult(msg.id, { resources: [] });
      case "prompts/list":
        return rpcResult(msg.id, { prompts: [] });
      default:
        if (isNotification || msg.method?.startsWith("notifications/")) return null;
        return rpcError(msg.id, -32601, `Method not found: ${msg.method}`);
    }
  };

  if (Array.isArray(payload)) {
    const replies = (await Promise.all(payload.map((m) => handle(m as RpcRequest)))).filter(Boolean);
    return replies.length ? NextResponse.json(replies) : new NextResponse(null, { status: 202 });
  }
  const reply = await handle(payload as RpcRequest);
  return reply ? NextResponse.json(reply) : new NextResponse(null, { status: 202 });
}

// No server-initiated stream: clients fall back to plain request/response.
export function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}

export function DELETE() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}
