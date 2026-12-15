import { apiRoute } from "@/lib/api/http";
import { getAccount } from "@/lib/api/ops";

/** The workspace this request acts in, your role there, and the plan's limits. */
export const GET = apiRoute(({ ctx }) => getAccount(ctx));
