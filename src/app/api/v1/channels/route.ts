import { apiRoute } from "@/lib/api/http";
import { listChannelsOp } from "@/lib/api/ops";

/** Connected accounts in the workspace. Use their ids in `channels` when creating posts. */
export const GET = apiRoute(({ ctx }) => listChannelsOp(ctx));
