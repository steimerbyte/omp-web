import { NextResponse } from "next/server";
import {
  RECOVERY_CODE_TTL_MS,
  consumeRecoveryCode,
  issueRecoveryCode,
} from "@/bin/web-auth-store.js";
import { RequestBodyTooLargeError, readJsonBodyWithinLimit } from "@/lib/request-body";
import { hasJsonContentType } from "@/lib/request-security";
import { CREDENTIAL_BODY_TOO_LARGE, MAX_CREDENTIAL_REQUEST_BODY_BYTES } from "@/lib/web-access-body";
import { getWebAccessStatus } from "@/lib/web-auth";


/**
 * Password recovery, and the only endpoint `proxy.ts` lets through unauthenticated.
 *
 * It hands out nothing: `request` mints a one-time code and prints it on the
 * server's own console — the terminal running omp-web — so completing the flow
 * proves the caller can see that machine. A port scanner that finds this route
 * can make the server print codes it will never read.
 */

export const dynamic = "force-dynamic";

const RECOVERY_BANNER = "─".repeat(52);

function announceRecoveryCode(code: string, expiresAt: number): void {
  const minutes = Math.round(RECOVERY_CODE_TTL_MS / 60_000);
  process.stdout.write([
    "",
    RECOVERY_BANNER,
    "omp-web password recovery",
    "",
    `  Recovery code: ${code}`,
    `  Valid until:   ${new Date(expiresAt).toLocaleTimeString()} (${minutes} minutes)`,
    "",
    "Enter it on the /recover page to set a new password.",
    "If you did not ask for this, ignore it — the code grants nothing on its own.",
    RECOVERY_BANNER,
    "",
  ].join("\n"));
}

export async function POST(req: Request) {
  if (!hasJsonContentType(req)) {
    return NextResponse.json({ error: "JSON-Body erwartet." }, { status: 415 });
  }

  let body: { action?: unknown; code?: unknown; password?: unknown };
  try {
    body = await readJsonBodyWithinLimit(req, MAX_CREDENTIAL_REQUEST_BODY_BYTES) as {
      action?: unknown;
      code?: unknown;
      password?: unknown;
    };
  } catch (error) {
    // Reached without a credential: the cap answers before the store is asked
    // and before a recovery code can be minted.
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json(CREDENTIAL_BODY_TOO_LARGE, { status: 413 });
    }
    return NextResponse.json({ error: "JSON-Body erwartet." }, { status: 400 });
  }

  const status = getWebAccessStatus();
  if (status.managedByEnvironment) {
    return NextResponse.json({
      error: "Der Passwortzugang wird von der Bereitstellung über OMP_WEB_PASSWORD konfiguriert"
        + " (die Unit-Umgebung oder die Geheimnisdatei unter OMP_WEB_SECRETS_FILE); omp-web kann ihn nicht zurücksetzen."
        + " Ändern Sie ihn auf dem Server und starten Sie den Dienst neu.",
    }, { status: 409 });
  }
  // A credential file that cannot be parsed cannot hold a recovery code either,
  // and minting one would mean rewriting the file — which would unlock a server
  // whose password nobody can verify. That case needs a shell on the machine.
  if (status.unreadable) {
    return NextResponse.json({
      error: `Die Zugangsdatei unter ${status.file} konnte nicht gelesen werden.`
        + " Führen Sie `omp-web --reset-password` auf dem Server aus, um sie zu ersetzen.",
    }, { status: 409 });
  }
  if (!status.stored) {
    return NextResponse.json(
      { error: "Es ist kein Passwort konfiguriert, es gibt also nichts wiederherzustellen." },
      { status: 409 },
    );
  }

  if (body.action === "request") {
    const issued = issueRecoveryCode();
    if (!issued.ok) {
      const minutes = Math.ceil(issued.retryAfterMs / 60_000);
      return NextResponse.json(
        {
          error: "Auf der Serverkonsole ist bereits ein Wiederherstellungscode offen und noch etwa"
            + ` ${minutes} ${minutes === 1 ? "Minute" : "Minuten"} gültig. Lesen Sie diesen Code,`
            + " oder führen Sie `omp-web --reset-password` auf dem Server aus.",
        },
        { status: 429, headers: { "Retry-After": String(Math.ceil(issued.retryAfterMs / 1000)) } },
      );
    }
    announceRecoveryCode(issued.code, issued.expiresAt);
    return NextResponse.json(
      { ok: true, expiresAt: issued.expiresAt },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (body.action === "complete") {
    const result = await consumeRecoveryCode(body.code, body.password);
    if (result.ok) {
      return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    }
    switch (result.reason) {
      case "invalid-password":
        return NextResponse.json({ error: result.message }, { status: 400 });
      case "invalid-code":
        return NextResponse.json({
          error: result.remainingAttempts > 0
            ? `Dieser Wiederherstellungscode ist ungültig. ${result.remainingAttempts}`
              + ` ${result.remainingAttempts === 1 ? "Versuch bleibt" : "Versuche bleiben"}, bevor er verworfen wird.`
            : "Dieser Wiederherstellungscode ist ungültig und wurde jetzt verworfen. Fordern Sie einen neuen an.",
        }, { status: 403 });
      case "expired":
        return NextResponse.json({ error: "Dieser Wiederherstellungscode ist abgelaufen. Fordern Sie einen neuen an." }, { status: 403 });
      case "too-many-attempts":
        return NextResponse.json({ error: "Zu viele Versuche. Fordern Sie einen neuen Wiederherstellungscode an." }, { status: 429 });
      case "no-code":
        return NextResponse.json({ error: "Es ist kein Wiederherstellungscode offen. Fordern Sie zuerst einen an." }, { status: 409 });
    }
  }

  return NextResponse.json({ error: "Unbekannte Aktion." }, { status: 400 });
}
