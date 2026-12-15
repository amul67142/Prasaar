import { apiRoute } from "@/lib/api/http";
import { keyWorkspaces } from "@/lib/api/keys";

/** Workspaces this key can act in. Agencies: pass one as X-Prasaar-Workspace (id or name). */
export const GET = apiRoute(async ({ caller }) => ({ workspaces: await keyWorkspaces(caller) }));
