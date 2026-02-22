import "server-only";
import { OAuth2Client } from "google-auth-library";

export type AuthUser = {
  sub: string;
  email?: string | null;
  name?: string | null;
  picture?: string | null;
};

let cachedClient: OAuth2Client | null = null;

function getClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw new Error("GOOGLE_CLIENT_ID is not configured");
  }
  if (!cachedClient) {
    cachedClient = new OAuth2Client(clientId);
  }
  return cachedClient;
}

export async function verifyIdToken(authorizationHeader: string | null): Promise<AuthUser | null> {
  if (!authorizationHeader?.startsWith("Bearer ")) {
    return null;
  }
  const token = authorizationHeader.replace("Bearer ", "").trim();
  if (!token) {
    return null;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw new Error("GOOGLE_CLIENT_ID is not configured");
  }

  const ticket = await getClient().verifyIdToken({
    idToken: token,
    audience: clientId,
  });

  const payload = ticket.getPayload();
  if (!payload?.sub) {
    return null;
  }

  return {
    sub: payload.sub,
    email: payload.email ?? null,
    name: payload.name ?? null,
    picture: payload.picture ?? null,
  };
}
