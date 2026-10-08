import { headers } from "next/headers";

import { BusinessError } from "@/lib/recruiting/errors";

import { accessEnvFromProcess, decideAccess } from "./ip-allowlist";

/**
 * Second check for Server Functions. Proxy already rejects the HTTP request;
 * Next.js still requires the same authorization inside each server action
 * because a proxy matcher that skips a path also skips actions posted to it.
 */
export async function assertIpAllowed(action: string) {
  const headerList = await headers();
  const decision = decideAccess(accessEnvFromProcess(), (name) => headerList.get(name));
  if (decision.allowed) return;

  console.warn(
    `[ip-allowlist] denied ip=${decision.ip ?? "unknown"} path=server-action:${action} reason=${decision.reason}`,
  );
  throw new BusinessError("unauthorized", "You are not authorized to perform this operation.");
}
