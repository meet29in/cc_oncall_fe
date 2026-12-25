import { NextResponse, type NextRequest } from "next/server";

import { backendURL } from "@/lib/backend-url";

/**
 * Sends API calls and calendar feeds to the backend. Browsers then only ever talk to this
 * origin, so the session cookie stays first-party and there is no CORS to configure.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  return NextResponse.rewrite(backendURL(pathname + search));
}

export const config = { matcher: ["/api/:path*", "/ical/:path*"] };
