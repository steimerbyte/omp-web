import { NextRequest, NextResponse } from "next/server";
import { bumpSessionEpoch } from "@/bin/web-auth-store.js";
import { RequestBodyTooLargeError, readJsonBodyWithinLimit } from "@/lib/request-body";
import { hasJsonContentType, isApiRequestAllowed } from "@/lib/request-security";
import { CREDENTIAL_BODY_TOO_LARGE, MAX_CREDENTIAL_REQUEST_BODY_BYTES } from "@/lib/web-access-body";
import {
  SESSION_COOKIE_NAME,
  issueSessionCookie,
  readSession,
  sessionCookieOptions,
} from "@/lib/web-auth-session";
import { getExpectedUsername, verifyCredential } from "@/lib/web-auth";

/**
 * Exchange a web password for a session cookie.
 *
 * This is the browser door next to Basic Auth, not a replacement for it: curl,
 * the reverse proxy, and every existing client keep sending `Authorization:
 * Basic`, and `proxy.ts` still accepts that. What a cookie buys is a login page
 * instead of a native auth dialog.
 *
 * The username is optional. Omitting it means the configured single-user name,
 * which is how every existing deployment signs in. Supplying one selects an
 * account from `omp-web-accounts.json`. The login page sends the name the
 * visitor typed and no other — it does not pre-fill one.
 */

export const dynamic = "force-dynamic";

/**
 * One message for every failure. Whether the password was wrong, the store was
 * missing, or the lock is off is exactly what an attacker wants to learn, and
 * none of it helps a person who mistyped their password.
 */
const REJECTED = "Anmeldung fehlgeschlagen. Prüfen Sie das Passwort und versuchen Sie es erneut.";

/**
 * Roughly the cost of one scrypt verification, paid on every rejected attempt
 * so that a wrong password, a missing store, and a correct one are
 * indistinguishable over the wire.
 */
const FAILURE_DELAY_MS = 150;

const NO_STORE = { "Cache-Control": "no-store" } as const;

async function pause(ms: number): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  setTimeout(resolve, ms);
  await promise;
}

function rejected(): NextResponse {
  return NextResponse.json({ error: REJECTED }, { status: 401, headers: NO_STORE });
}

export async function POST(req: Request) {
  if (!isApiRequestAllowed(req)) {
    return NextResponse.json({ error: "Nicht vertrauenswürdige API-Anfrage" }, { status: 403 });
  }
  if (!hasJsonContentType(req)) {
    return NextResponse.json({ error: "JSON-Body erwartet." }, { status: 415 });
  }

  let body: { username?: unknown; password?: unknown };
  try {
    body = await readJsonBodyWithinLimit(req, MAX_CREDENTIAL_REQUEST_BODY_BYTES) as {
      username?: unknown;
      password?: unknown;
    };
  } catch (error) {
    // The body is read before any credential check, and login plus recovery are
    // the only routes an unauthenticated caller reaches — so the cap answers
    // here rather than at the proxy.
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json(CREDENTIAL_BODY_TOO_LARGE, { status: 413 });
    }
    return NextResponse.json({ error: "JSON-Body erwartet." }, { status: 400 });
  }

  if (typeof body.password !== "string" || body.password.length === 0) {
    await pause(FAILURE_DELAY_MS);
    return rejected();
  }

  // A browser with more than one account has to say which one it means. The
  // field is optional: a client that omits it gets the configured single-user
  // name, which is how every existing deployment has always signed in.
  const requested = typeof body.username === "string" ? body.username.trim() : "";
  const username = requested.length > 0 ? requested : getExpectedUsername();

  const identity = await verifyCredential(username, body.password);
  if (identity === null) {
    await pause(FAILURE_DELAY_MS);
    return rejected();
  }

  // The name goes into the signed cookie, so `proxy.ts` can rebuild the identity
  // on the next request without asking the store again.
  const session = issueSessionCookie({ username: identity.username });
  if (session === null) {
    await pause(FAILURE_DELAY_MS);
    return rejected();
  }

  const response = NextResponse.json({ ok: true, user: identity }, { headers: NO_STORE });
  // Same attributes as the proxy's renewal — one helper, so the two can never
  // drift apart. Whether the cookie is `Secure` is decided by the helper (TLS
  // origin or `OMP_WEB_TRUST_PROXY`), never by a request header.
  response.cookies.set({ name: SESSION_COOKIE_NAME, value: session, ...sessionCookieOptions(req.url) });
  return response;
}

/**
 * Sign out.
 *
 * Clearing the cookie is only half of it: the cookie is self-contained, so a
 * copy taken before this call kept working. The second half is the epoch bump —
 * `readSession` derives its key from the account's epoch, so the very next
 * request with the old copy fails the signature check, on this server and on
 * any other one sharing the store. Every session of that user dies, which is
 * what "log out everywhere" means.
 *
 * The Basic Auth path still cannot be signed out of: it is a header, not a
 * session, and nothing here can un-send it.
 */
export async function DELETE(req: NextRequest) {
  const session = readSession(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (session !== null) {
    try {
      bumpSessionEpoch(session.username);
    } catch (error) {
      // The store is not writable: the browser cookie is still cleared, and the
      // copy left elsewhere expires with its own TTL. Failing the logout would
      // leave the user signed in *here* as well, which is worse.
      console.error(`[omp-web] could not revoke sessions for ${session.username}:`, error);
    }
  }
  const response = NextResponse.json({ ok: true }, { headers: NO_STORE });
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    ...sessionCookieOptions(req.nextUrl),
    maxAge: 0,
  });
  return response;
}
