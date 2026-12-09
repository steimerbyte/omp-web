import { NextResponse } from "next/server";
import { allowFileRoot } from "@/lib/allowed-roots";
import { validateBotCreate } from "@/lib/bots";
import {
  BotStoreError,
  createBot,
  getBotsPath,
  isBotsPathAllowed,
  readBotsFile,
  toBotView,
} from "@/lib/bots-store";
import { getRequestIdentity, type WebIdentity } from "@/lib/request-identity";
import { hasJsonContentType, isApiRequestAllowed } from "@/lib/request-security";
import { invalidateWritableRoots } from "@/lib/write-access";

export const dynamic = "force-dynamic";

/**
 * GET/POST /api/bots — die Bots des angemeldeten Kontos.
 *
 * Dieselbe Form wie `app/api/quick-phrases/route.ts` und
 * `app/api/scheduled-tasks/route.ts`: eine Datei pro Konto, die Identitaet
 * kommt aus dem Header, den nur `proxy.ts` setzt, und der abgeleitete Pfad
 * wird gegen die Konto-Home geprueft, bevor ein Verzeichnis entsteht.
 */

/**
 * Die Identitaet, oder `null` — und `null` ist hier 403.
 *
 * `getRequestIdentity` ist die gemeinsame Quelle; eine Route, die den Namen
 * aus dem Body oder dem Pfad nimmt, waere die Mandantengrenze an einer Stelle,
 * die man beim Aufruf uebersieht.
 */
function identityFor(req: Request): WebIdentity | null {
  const identity = getRequestIdentity(req.headers);
  if (identity === null) return null;
  return isBotsPathAllowed(identity, getBotsPath(identity)) ? identity : null;
}

/** Der Status, der zu einem Speicherfehler gehoert — ohne die Meldung zu zerlegen. */
function botErrorResponse(error: unknown): NextResponse {
  if (error instanceof BotStoreError) {
    const status = error.field === "version" || error.field === "name" ? 409 : 403;
    return NextResponse.json({ error: error.message, field: error.field }, { status });
  }
  console.error("[bots] the request failed:", error);
  return NextResponse.json({ error: "Unable to save the bot" }, { status: 500 });
}

export async function GET(req: Request) {
  if (!isApiRequestAllowed(req)) {
    return NextResponse.json({ error: "Untrusted API request" }, { status: 403 });
  }
  const identity = identityFor(req);
  if (identity === null) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }
  // `exists` unterscheidet "noch nie eingerichtet" von "der Nutzer hat alle
  // Bots geloescht"; eine vorhandene leere Datei wird nie aufgefuellt.
  const { exists, bots } = readBotsFile(identity);
  return NextResponse.json({ bots: bots.map((bot) => toBotView(identity, bot)), exists });
}

export async function POST(req: Request) {
  if (!isApiRequestAllowed(req)) {
    return NextResponse.json({ error: "Untrusted API request" }, { status: 403 });
  }
  const identity = identityFor(req);
  if (identity === null) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }
  if (!hasJsonContentType(req)) {
    return NextResponse.json({ error: "Content-Type must be application/json" }, { status: 415 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const validated = validateBotCreate(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.reason, field: validated.field }, { status: 400 });
  }

  try {
    const created = createBot(identity, validated.value);
    // Ein Admin hat `/` als Home, und `/` ist keine Schreibwurzel; ohne diesen
    // Grant scheitert `POST /api/agent/new` fuer sein Bot-Home mit 403.
    // Mandanten haben ihr Home bereits als Wurzel und bekommen nichts gegranted.
    // Kein Widerruf bei DELETE: der Grant ist ein enges Unterverzeichnis im
    // eigenen Agent-Verzeichnis, und es gibt keine Revoke-API.
    if (identity.isAdmin) {
      allowFileRoot(created.homePath, identity);
      invalidateWritableRoots();
    }
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return botErrorResponse(error);
  }
}
