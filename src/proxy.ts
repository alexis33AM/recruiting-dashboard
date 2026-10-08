import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { accessEnvFromProcess, decideAccess } from "@/lib/security/ip-allowlist";

const FORBIDDEN_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Access denied</title>
</head>
<body>
<h1>Access denied</h1>
<p>Your IP address is not authorized to access this dashboard.</p>
</body>
</html>`;

export function proxy(request: NextRequest) {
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
