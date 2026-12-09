"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { BotCreateInput, BotPatchInput, BotView } from "@/lib/bots";

/**
 * Modul-Store fuer die Bots, nach dem Muster von `useQuickPhrases`.
 *
 * Der Zustand liegt ausserhalb von React, weil zwei Stellen in verschiedenen
 * Teilbaeumen ihn brauchen: der Bots-Abschnitt zeigt die Liste, und die
 * Projektliste der Seitenleiste muss Sitzungen aus einem Bot-Home dort
 * herausfiltern. Ein Store haelt beide synchron, ohne dass die Liste zweimal
 * geladen wird.
 *
 * ### Laden
 *
 * `loadBots()` ist single-flight: solange ein Abruf laeuft, bekommt jeder
 * weitere Aufrufer dasselbe Versprechen. Ein fehlgeschlagener Abruf setzt
 * `error` und laesst die zuletzt gesehene Liste stehen — ein Serverausfall
 * soll die Oberflaeche nicht leeren. `loaded` bleibt dann stehen; ein
 * spaeterer Aufruf versucht es erneut.
 *
 * ### Schreiben
 *
 * Anlegen, Aendern und Loeschen antworten mit dem neuen Stand bzw. bestaetigen
 * das Loeschen; die Liste wird daraus fortgeschrieben. Ein Fehler wird
 * geworfen und nicht in `error` abgelegt: der Dialog, der ihn ausgeloest hat,
 * zeigt ihn an seiner Stelle.
 */

export interface BotsStatus {
  bots: BotView[];
  loaded: boolean;
  error: string | null;
}

const EMPTY: BotView[] = [];
const INITIAL: BotsStatus = { bots: EMPTY, loaded: false, error: null };

const listeners = new Set<() => void>();
let state: BotsStatus = INITIAL;
let pending: Promise<void> | null = null;

function emit(): void {
  listeners.forEach((cb) => cb());
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot(): BotsStatus {
  return state;
}

function getServerSnapshot(): BotsStatus {
  return INITIAL;
}

/** Die Liste aus einer Antwort lesen. Alles ausser `{ bots: [...] }` ist ein Fehler. */
async function readBots(response: Response): Promise<BotView[]> {
  const body: unknown = await response.json();
  if (typeof body !== "object" || body === null || !("bots" in body) || !Array.isArray(body.bots)) {
    throw new Error("unexpected response shape");
  }
  return body.bots;
}

/** Den Fehlertext einer abgelehnten Anfrage lesen; sonst bleibt der Statuscode. */
async function rejection(response: Response): Promise<Error> {
  const body: unknown = await response.json().catch(() => null);
  const text = typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
    ? body.error
    : null;
  return new Error(text ?? `HTTP ${response.status}`);
}

export function loadBots(): Promise<void> {
  if (pending !== null) return pending;
  pending = (async () => {
    try {
      const response = await fetch("/api/bots", { cache: "no-store" });
      if (!response.ok) throw await rejection(response);
      state = { bots: await readBots(response), loaded: true, error: null };
      emit();
    } catch (error) {
      state = { ...state, error: error instanceof Error ? error.message : String(error) };
      emit();
    } finally {
      pending = null;
    }
  })();
  return pending;
}

export async function createBot(input: BotCreateInput): Promise<BotView> {
  const response = await fetch("/api/bots", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await rejection(response);
  const bot = (await response.json()) as BotView;
  state = { bots: [...state.bots, bot], loaded: true, error: null };
  emit();
  return bot;
}

export async function updateBot(id: string, patch: BotPatchInput): Promise<BotView> {
  const response = await fetch(`/api/bots/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!response.ok) throw await rejection(response);
  const bot = (await response.json()) as BotView;
  state = { bots: state.bots.map((entry) => (entry.id === bot.id ? bot : entry)), loaded: true, error: null };
  emit();
  return bot;
}

export async function deleteBot(id: string, deleteFiles = false): Promise<void> {
  const response = await fetch(`/api/bots/${encodeURIComponent(id)}${deleteFiles ? "?deleteFiles=1" : ""}`, {
    method: "DELETE",
  });
  if (!response.ok) throw await rejection(response);
  state = { bots: state.bots.filter((entry) => entry.id !== id), loaded: true, error: null };
  emit();
}

/** Der Zustand inklusive Lade- und Fehlerstatus. Der erste Abruf haengt am Hook. */
export function useBots(): BotsStatus {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    void loadBots();
  }, []);

  return snapshot;
}
