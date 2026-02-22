import { verifyIdToken } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { getArtifact } from "@/lib/artifacts";
import { jsonError, securityHeaders } from "@/lib/apiResponse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await verifyIdToken(request.headers.get("authorization"));
    if (!user) {
      return jsonError(401, "unauthorized");
    }

    const rate = checkRateLimit(`download:${user.sub}`, 20, 24 * 60 * 60 * 1000);
    if (!rate.allowed) {
      return jsonError(429, "rate_limited");
    }

    const url = new URL(request.url);
    const generationId = url.searchParams.get("generationId");
    if (!generationId) {
      return jsonError(400, "bad_request", "generationId is required.");
    }

    const artifact = getArtifact(generationId, user.sub);
    if (!artifact) {
      return jsonError(404, "not_found");
    }

    const headers = {
      ...securityHeaders(),
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": "attachment; filename=tailored-resume.docx",
    };

    return new Response(artifact.docxBytes as unknown as BodyInit, {
      status: 200,
      headers,
    });
  } catch {
    return jsonError(500, "internal");
  }
}
