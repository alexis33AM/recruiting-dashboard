/**
 * Server-side IP allowlist.
 *
 * Production (any NODE_ENV other than "development") denies the request unless
 * the client address is present in ALLOWED_IPS. An empty or missing allowlist
 * denies everyone.
 *
 * Development (`next dev`, NODE_ENV=development) does not lock out local work:
 * - With no proxy trust configured, every request is allowed. `next dev` does
 *   not expose a trusted client address on the request.
 * - With a trust mode configured, loopback and private addresses are allowed.
 *   A public address must still be listed in ALLOWED_IPS.
 *
 * Client IP is read only from the configured trusted source. Arbitrary
 * forwarded headers are ignored unless that source is selected explicitly,
 * or the process is running on Vercel (VERCEL=1), which sets its own headers.
 */

export type IpHeaderTrust = "vercel" | "forwarded-left" | "forwarded-right";

export type AccessEnv = {
  nodeEnv: string | undefined;
  allowedIps: string | undefined;
  vercel: string | undefined;
  ipHeaderTrust: string | undefined;
};

export type AccessReason =
  | "allowlist"
  | "development-local"
  | "denied"
  | "allowlist-missing"
  | "ip-unknown";

export type AccessDecision = {
  allowed: boolean;
  ip: string | null;
  reason: AccessReason;
};

export type HeaderLookup = (name: string) => string | null;

const TRUST_MODES = new Set<IpHeaderTrust>(["vercel", "forwarded-left", "forwarded-right"]);

export function accessEnvFromProcess(env: NodeJS.ProcessEnv = process.env): AccessEnv {
  return {
    nodeEnv: env.NODE_ENV,
    allowedIps: env.ALLOWED_IPS,
    vercel: env.VERCEL,
    ipHeaderTrust: env.IP_HEADER_TRUST,
  };
}

export function resolveIpHeaderTrust(env: AccessEnv): IpHeaderTrust | "none" {
  const configured = env.ipHeaderTrust?.trim().toLowerCase();
  if (configured && TRUST_MODES.has(configured as IpHeaderTrust)) {
    return configured as IpHeaderTrust;
  }
  if (env.vercel === "1") return "vercel";
  return "none";
}

export function parseAllowedIps(raw: string | undefined): Set<string> {
  const allowed = new Set<string>();
  if (!raw) return allowed;
  for (const part of raw.split(",")) {
    const ip = normalizeIp(part);
    if (ip) allowed.add(ip);
  }
  return allowed;
}

export function normalizeIp(value: string): string | null {
  let token = value.trim();
  if (!token) return null;
  if (
    (token.startsWith('"') && token.endsWith('"')) ||
    (token.startsWith("'") && token.endsWith("'"))
  ) {
    token = token.slice(1, -1).trim();
  }
  if (token.startsWith("[")) {
    const end = token.indexOf("]");
    if (end <= 1) return null;
    token = token.slice(1, end);
  } else {
    const withPort = token.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/);
    if (withPort?.[1]) token = withPort[1];
  }

  token = token.toLowerCase();
  const mapped = token.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mapped?.[1]) token = mapped[1];

  return canonicalIpv4(token) ?? expandIpv6(token);
}

export function readClientIp(getHeader: HeaderLookup, trust: IpHeaderTrust | "none"): string | null {
  if (trust === "vercel") {
    return (
      firstForwardedIp(getHeader("x-vercel-forwarded-for")) ??
      normalizeIp(getHeader("x-real-ip") ?? "")
    );
  }
  if (trust === "forwarded-left") return firstForwardedIp(getHeader("x-forwarded-for"));
  if (trust === "forwarded-right") return lastForwardedIp(getHeader("x-forwarded-for"));
  return null;
}

export function decideAccess(env: AccessEnv, getHeader: HeaderLookup): AccessDecision {
  const trust = resolveIpHeaderTrust(env);
  const ip = readClientIp(getHeader, trust);

  if (isDevelopmentLocalBypass(env, trust, ip)) {
    return { allowed: true, ip, reason: "development-local" };
  }

  const allowlist = parseAllowedIps(env.allowedIps);
  if (allowlist.size === 0) {
    return { allowed: false, ip, reason: "allowlist-missing" };
  }
  if (!ip) {
    return { allowed: false, ip: null, reason: "ip-unknown" };
  }
  if (allowlist.has(ip)) {
    return { allowed: true, ip, reason: "allowlist" };
  }
  return { allowed: false, ip, reason: "denied" };
}

function isDevelopmentLocalBypass(
  env: AccessEnv,
  trust: IpHeaderTrust | "none",
  ip: string | null,
): boolean {
  if (env.nodeEnv !== "development") return false;
  if (trust === "none") return true;
  return ip !== null && isLocalAddress(ip);
}

function firstForwardedIp(header: string | null): string | null {
  if (!header) return null;
  for (const part of header.split(",")) {
    const ip = normalizeIp(part);
    if (ip) return ip;
  }
  return null;
}

function lastForwardedIp(header: string | null): string | null {
  if (!header) return null;
  const parts = header.split(",");
  for (let index = parts.length - 1; index >= 0; index -= 1) {
    const part = parts[index];
    if (!part) continue;
    const ip = normalizeIp(part);
    if (ip) return ip;
  }
  return null;
}

function canonicalIpv4(value: string): string | null {
  const parts = value.split(".");
  if (parts.length !== 4) return null;
  const octets: string[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith("0")) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    octets.push(String(octet));
  }
  return octets.join(".");
}

function expandIpv6(value: string): string | null {
  if (value.includes(".") || value.includes("%")) return null;
  const halves = value.split("::");
  if (halves.length > 2) return null;

  const headSource = halves[0] ?? "";
  const tailSource = halves[1] ?? "";
  const head = headSource === "" ? [] : headSource.split(":");
  const tail = halves.length === 2 ? (tailSource === "" ? [] : tailSource.split(":")) : [];
  if (halves.length === 2 && head.length + tail.length > 7) return null;
  if (halves.length === 1 && head.length !== 8) return null;

  const missing = halves.length === 2 ? 8 - head.length - tail.length : 0;
  const groups = halves.length === 2 ? [...head, ...Array.from({ length: missing }, () => "0"), ...tail] : head;
  if (groups.length !== 8) return null;

  const canonical: string[] = [];
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
    canonical.push(group.padStart(4, "0"));
  }
  return canonical.join(":");
}

function isLocalAddress(ip: string): boolean {
  const ipv4 = canonicalIpv4(ip);
  if (ipv4) {
    const [a, b] = ipv4.split(".").map(Number);
    if (b === undefined) return false;
    if (a === 10 || a === 127) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 169 && b === 254) return true;
    return false;
  }

  const expanded = expandIpv6(ip);
  if (!expanded) return false;
  if (
    expanded === "0000:0000:0000:0000:0000:0000:0000:0001" ||
    expanded === "0000:0000:0000:0000:0000:0000:0000:0000"
  ) {
    return true;
  }
  const first = Number.parseInt(expanded.slice(0, 4), 16);
  if ((first & 0xfe00) === 0xfc00) return true;
  if ((first & 0xffc0) === 0xfe80) return true;
  return false;
}
