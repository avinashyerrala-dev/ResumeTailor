import "server-only";
import dns from "dns/promises";
import net from "net";

const MAX_BYTES = 1024 * 1024;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 8000;

function isPrivateIpv4(ip: string) {
  const parts = ip.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => Number.isNaN(part))) {
    return true;
  }
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

function isPrivateIpv6(ip: string) {
  const normalized = ip.toLowerCase();
  if (normalized === "::1" || normalized === "0:0:0:0:0:0:0:1") return true;
  if (normalized === "::" || normalized === "0:0:0:0:0:0:0:0") return true;
  const firstHextet = parseInt(normalized.split(":")[0] || "0", 16);
  if ((firstHextet & 0xfe00) === 0xfc00) return true; // fc00::/7
  if ((firstHextet & 0xffc0) === 0xfe80) return true; // fe80::/10

  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.replace("::ffff:", "");
    if (net.isIP(mapped) === 4) {
      return isPrivateIpv4(mapped);
    }
  }

  return false;
}

function isPrivateIp(ip: string) {
  const kind = net.isIP(ip);
  if (kind === 4) return isPrivateIpv4(ip);
  if (kind === 6) return isPrivateIpv6(ip);
  return true;
}

async function assertPublicHost(hostname: string) {
  if (hostname === "localhost") {
    throw new Error("blocked_host");
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error("blocked_ip");
    }
    return;
  }

  const results = await dns.lookup(hostname, { all: true, verbatim: true });
  if (!results.length) {
    throw new Error("dns_failed");
  }
  for (const record of results) {
    if (isPrivateIp(record.address)) {
      throw new Error("blocked_ip");
    }
  }
}

async function readResponseText(response: Response) {
  const contentLength = response.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_BYTES) {
    throw new Error("response_too_large");
  }

  const reader = response.body?.getReader();
  if (!reader) {
    return "";
  }

  let received = 0;
  const chunks: Uint8Array[] = [];

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    received += value.length;
    if (received > MAX_BYTES) {
      throw new Error("response_too_large");
    }
    chunks.push(value);
  }

  const buffer = Buffer.concat(chunks);
  return buffer.toString("utf-8");
}

export async function safeFetchJobText(urlString: string) {
  let currentUrl = new URL(urlString);
  let redirects = 0;

  if (!/^https?:$/.test(currentUrl.protocol)) {
    throw new Error("invalid_protocol");
  }

  while (true) {
    await assertPublicHost(currentUrl.hostname);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(currentUrl.toString(), {
        redirect: "manual",
        signal: controller.signal,
        cache: "no-store",
        headers: {
          "User-Agent": "ATS-Resume-Tailor/1.0",
          Accept: "text/html,application/xhtml+xml",
        },
      });
    } finally {
      clearTimeout(timeout);
    }

    if (response.status >= 300 && response.status < 400) {
      redirects += 1;
      if (redirects > MAX_REDIRECTS) {
        throw new Error("too_many_redirects");
      }
      const location = response.headers.get("location");
      if (!location) {
        throw new Error("redirect_failed");
      }
      currentUrl = new URL(location, currentUrl);
      if (!/^https?:$/.test(currentUrl.protocol)) {
        throw new Error("invalid_protocol");
      }
      continue;
    }

    if (!response.ok) {
      throw new Error("fetch_failed");
    }

    const html = await readResponseText(response);
    return html;
  }
}
