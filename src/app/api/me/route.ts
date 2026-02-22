import { verifyIdToken } from "@/lib/auth";
import { jsonError, jsonResponse } from "@/lib/apiResponse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await verifyIdToken(request.headers.get("authorization"));
    if (!user) {
      return jsonError(401, "unauthorized");
    }
    return jsonResponse(200, user);
  } catch {
    return jsonError(500, "internal");
  }
}
