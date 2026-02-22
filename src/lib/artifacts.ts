import "server-only";
import { randomUUID } from "crypto";

export type StoredArtifact = {
  ownerSub: string;
  docxBytes: Buffer;
  previewPdfBytes: Buffer;
  expiresAt: number;
};

const store = new Map<string, StoredArtifact>();

function purgeExpired() {
  const now = Date.now();
  for (const [key, value] of store.entries()) {
    if (value.expiresAt <= now) {
      store.delete(key);
    }
  }
}

export function storeArtifact(ownerSub: string, docxBytes: Buffer, previewPdfBytes: Buffer) {
  purgeExpired();
  const generationId = randomUUID();
  const expiresAt = Date.now() + 30 * 60 * 1000;
  store.set(generationId, { ownerSub, docxBytes, previewPdfBytes, expiresAt });
  return { generationId, expiresAt };
}

export function getArtifact(generationId: string, ownerSub: string) {
  purgeExpired();
  const artifact = store.get(generationId);
  if (!artifact) {
    return null;
  }
  if (artifact.ownerSub !== ownerSub) {
    return null;
  }
  if (artifact.expiresAt <= Date.now()) {
    store.delete(generationId);
    return null;
  }
  return artifact;
}
