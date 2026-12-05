import { NextResponse } from "next/server";
import { validateBotPatch } from "@/lib/bots";
import {
  BotStoreError,
  botById,
  deleteBot,
  getBotsPath,
  isBotsPathAllowed,
  updateBot,
} from "@/lib/bots-store";
import { getRequestIdentity, type WebIdentity } from "@/lib/request-identity";
import { hasJsonContentType, isApiRequestAllowed } from "@/lib/request-security";

export const dynamic = "force-dynamic";

/**
 * PATCH/DELETE /api/bots/[id] — einen Bot aendern oder loeschen.
 *
 * ### Warum 404 und nicht 403 bei einem fremden Bot
 *
 * Die Bots liegen pro Konto in getrennten Dateien; ein fremder Bot ist in
 * dieser Datei gar nicht vorhanden. Dieselbe Antwort, dieselbe Begruendung wie
 * in `app/api/scheduled-tasks/[id]/route.ts`.
 *
 * ### Warum `PATCH` und nicht `PUT`
 *
 * Das Umbenennen schickt nur `{ name }`. Ein `PUT` muesste alle uebrigen Felder
 * mitschicken, sonst waeren sie weg; `PATCH` heisst "aendere dies, lass den
 * Rest stehen".
 */

function identityFor(req: Request): WebIdentity | null {
  const identity = getRequestIdentity(req.headers);
  if (identity === null) return null;
  return isBotsPathAllowed(identity, getBotsPath(identity)) ? identity : null;
}

function botErrorResponse(error: unknown): NextResponse {
  if (error instanceof BotStoreError) {
    const status = error.field === "version" || error.field === "name" ? 409 : 403;
    return NextResponse.json({ error: error.message, field: error.field }, { status });
  }
  console.error("[bots] the request failed:", error);
  return NextResponse.json({ error: "Unable to save the bot" }, { status: 500 });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const { id } = await params;
  // Vor dem Body: ein fremder Bot soll 404 sein, auch wenn der Body kaputt ist —
  // sonst verraet der Statuscode, dass es ihn gibt.
  if (botById(identity, id) === null) {
    return NextResponse.json({ error: "Bot not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const validated = validateBotPatch(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.reason, field: validated.field }, { status: 400 });
  }

  try {
    const updated = updateBot(identity, id, validated.value);
    if (updated === null) return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    return NextResponse.json(updated);
  } catch (error) {
    return botErrorResponse(error);
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isApiRequestAllowed(req)) {
    return NextResponse.json({ error: "Untrusted API request" }, { status: 403 });
  }
  const identity = identityFor(req);
  if (identity === null) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  const { id } = await params;
  // Standard ist "Dateien behalten": das Gedaechtnis ist Nutzerinhalt, und ein
  // versehentliches Loeschen soll es nicht mitnehmen. `?deleteFiles=1` ist die
  // ausdrueckliche Variante.
  const deleteFiles = new URL(req.url).searchParams.get("deleteFiles") === "1";
  try {
    if (!deleteBot(identity, id, { deleteFiles })) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, filesKept: !deleteFiles });
  } catch (error) {
    return botErrorResponse(error);
  }
}
