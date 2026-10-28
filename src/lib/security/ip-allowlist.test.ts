import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { proxy } from "@/proxy";

import { decideAccess, normalizeIp, parseAllowedIps, type AccessEnv, type HeaderLookup } from "./ip-allowlist";

const production: AccessEnv = {
  nodeEnv: "production",
  allowedIps: "1.2.3.4, 2001:db8::1",
  vercel: undefined,
  ipHeaderTrust: undefined,
};

function headers(values: Record<string, string>): HeaderLookup {
  return (name) => values[name.toLowerCase()] ?? null;
}

describe("ip allowlist", () => {
  it("parses multiple addresses and ignores blanks", () => {
    const allowed = parseAllowedIps(" 1.2.3.4, ,5.6.7.8,2001:db8::1 ");
    expect(allowed.has("1.2.3.4")).toBe(true);
    expect(allowed.has("5.6.7.8")).toBe(true);
    const ipv6 = normalizeIp("2001:db8::1");
    expect(ipv6).not.toBeNull();
    expect(ipv6 !== null && allowed.has(ipv6)).toBe(true);
    expect(allowed.size).toBe(3);
  });

  it("matches IPv4-mapped IPv6 and compressed IPv6 to the listed address", () => {
    expect(normalizeIp("::ffff:1.2.3.4")).toBe("1.2.3.4");
    expect(normalizeIp("[2001:db8::1]")).toBe(normalizeIp("2001:0db8:0:0:0:0:0:1"));
    expect(normalizeIp("1.2.3.4:443")).toBe("1.2.3.4");
    expect(normalizeIp("01.2.3.4")).toBeNull();
    expect(normalizeIp("not-an-ip")).toBeNull();
  });

  it("allows a listed address on Vercel and ignores a spoofed forwarded header", () => {
    const decision = decideAccess(
      { ...production, vercel: "1" },
      headers({
        "x-forwarded-for": "9.9.9.9",
        "x-real-ip": "1.2.3.4",
      }),
    );
    expect(decision).toMatchObject({ allowed: true, ip: "1.2.3.4", reason: "allowlist" });
  });

  it("prefers the Vercel platform header over x-real-ip", () => {
    const decision = decideAccess(
      { ...production, vercel: "1" },
      headers({
        "x-vercel-forwarded-for": "2001:db8::1, 8.8.8.8",
        "x-real-ip": "9.9.9.9",
      }),
    );
    expect(decision.allowed).toBe(true);
    expect(decision.ip).toBe(normalizeIp("2001:db8::1"));
  });

  it("denies an unlisted address", () => {
    const decision = decideAccess(
      { ...production, vercel: "1" },
      headers({ "x-real-ip": "9.9.9.9" }),
    );
    expect(decision).toMatchObject({ allowed: false, ip: "9.9.9.9", reason: "denied" });
  });

  it("denies production when the allowlist is missing or empty", () => {
    for (const allowedIps of [undefined, "", "   ,  "]) {
      const decision = decideAccess(
        { ...production, allowedIps, vercel: "1" },
        headers({ "x-real-ip": "1.2.3.4" }),
      );
      expect(decision.allowed).toBe(false);
      expect(decision.reason).toBe("allowlist-missing");
    }
  });

  it("denies production when no trusted client IP is available", () => {
    const decision = decideAccess(
      { ...production, vercel: "1" },
      headers({ "x-forwarded-for": "1.2.3.4" }),
    );
    expect(decision).toMatchObject({ allowed: false, ip: null, reason: "ip-unknown" });
  });

  it("does not trust forwarded headers unless the trust mode says to", () => {
    const decision = decideAccess(production, headers({ "x-forwarded-for": "1.2.3.4", "x-real-ip": "1.2.3.4" }));
    expect(decision.reason).toBe("ip-unknown");
  });

  it("uses the left-most or right-most forwarded address when that mode is configured", () => {
    const env: AccessEnv = { ...production, ipHeaderTrust: "forwarded-left" };
    expect(decideAccess(env, headers({ "x-forwarded-for": "9.9.9.9, 1.2.3.4" })).allowed).toBe(false);
    expect(
      decideAccess(
        { ...production, ipHeaderTrust: "forwarded-right" },
        headers({ "x-forwarded-for": "9.9.9.9, 1.2.3.4" }),
      ).allowed,
    ).toBe(true);
  });

  it("allows local development without an allowlist", () => {
    const decision = decideAccess(
      { nodeEnv: "development", allowedIps: undefined, vercel: undefined, ipHeaderTrust: undefined },
      headers({ "x-forwarded-for": "203.0.113.5" }),
    );
    expect(decision).toMatchObject({ allowed: true, reason: "development-local" });
  });

  it("allows a private address in development when a trust mode is set", () => {
    const decision = decideAccess(
      { nodeEnv: "development", allowedIps: undefined, vercel: undefined, ipHeaderTrust: "forwarded-left" },
      headers({ "x-forwarded-for": "192.168.1.20" }),
    );
    expect(decision.allowed).toBe(true);
    expect(decision.reason).toBe("development-local");
  });

  it("does not apply the office allowlist to the Slack events path", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("ALLOWED_IPS", "1.2.3.4");
    vi.stubEnv("IP_HEADER_TRUST", "");

    const response = proxy(
      new NextRequest("http://stats.fleetlys.com/api/slack/events", {
        method: "POST",
        headers: { "x-real-ip": "203.0.113.9" },
      }),
    );

    expect(response.status).not.toBe(403);
  });

  it("returns 403 from the proxy without revealing the allowlist", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("ALLOWED_IPS", "1.2.3.4");
    vi.stubEnv("IP_HEADER_TRUST", "");

    const response = proxy(
      new NextRequest("http://example.com/people/123", {
        headers: { "x-real-ip": "203.0.113.9" },
      }),
    );

    const body = await response.text();
    expect(response.status).toBe(403);
    expect(body).toContain("Access denied. Your IP address is not authorized to access this dashboard.");
    expect(body).not.toContain("1.2.3.4");
    expect(body).not.toContain("203.0.113.9");
  });

  it("still blocks a public address in development when a trust mode is set", () => {
    const decision = decideAccess(
      { nodeEnv: "development", allowedIps: "1.2.3.4", vercel: undefined, ipHeaderTrust: "forwarded-left" },
      headers({ "x-forwarded-for": "203.0.113.8" }),
    );
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("denied");
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});
