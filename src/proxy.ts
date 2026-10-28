import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { SLACK_EVENTS_PATH } from "@/lib/slack/paths";
import { accessEnvFromProcess, decideAccess } from "@/lib/security/ip-allowlist";

const FORBIDDEN_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Access denied</title>
</head>
<body>
<p>Access denied. Your IP address is not authorized to access this dashboard.</p>
</body>
</html>`;

export function proxy(request: NextRequest) {
  // Slack's servers are not office IPs. This path is authenticated by the
  // Slack signing secret inside the route, not by the office allowlist.
  if (request.nextUrl.pathname === SLACK_EVENTS_PATH) {
    return NextResponse.next();
  }

  const decision = decideAccess(accessEnvFromProcess(), (name) => request.headers.get(name));
  if (decision.allowed) return NextResponse.next();

  const path = request.nextUrl.pathname;
  console.warn(
    `[ip-allowlist] denied ip=${decision.ip ?? "unknown"} path=${path} reason=${decision.reason}`,
  );

  return new NextResponse(FORBIDDEN_HTML, {
    status: 403,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex",
    },
  });
}
