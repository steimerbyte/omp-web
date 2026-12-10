import type { AgentMessage, ToolResultMessage } from "./types";
import { unwrapPresentFilesDetails } from "./present-files";

/**
 * Die Regel, nach der der Anfang eines Transkripts hinter einem Listenkopf
 * verschwindet.
 *
 * Die letzten {@link HISTORY_KEEP} Nachrichten bleiben immer sichtbar. Eine
 * Nachricht, die dem Nutzer eine Datei zeigt (Anhang, Bild, Dateikarte,
 * `present_files`), bleibt auch davor stehen: Sie ist der Grund, warum das
 * Transkript ueberhaupt geoeffnet wurde. Eine Nachricht ist hier eine user-
 * oder assistant-Nachricht; Tool-Ergebnisse und Compaction-Summaries zaehlen
 * nicht. Die Grenze wird auf den Turn-Anfang zurueckgerundet, damit keine
 * Antwort ohne ihre Frage stehen bleibt.
 */
export const HISTORY_KEEP = 8;

export interface HistoryRow {
  /** Position of the last message this row renders. */
  lastMessageIdx: number;
  /** The row shows a file the user was presented with. */
  presentsFiles: boolean;
}

export interface HistoryPlan {
  /** Rows before this index are hidden, unless they present a file. */
  cut: number;
  /** Per row: true when the head hides it. */
  hidden: boolean[];
  /** Number of hidden rows — the count on the head. */
  hiddenCount: number;
  /** False when there is nothing to hide, so no head is drawn. */
  hasHead: boolean;
}

export interface HistoryPlanOptions {
  keep?: number;
  /**
   * Message index of `messages[0]`. The rows carry indices into the whole
   * session, while `messages` may be the loaded window only (pagination).
   */
  offset?: number;
}

export function isCountedHistoryMessage(message: AgentMessage): boolean {
  return message.role === "user" || message.role === "assistant";
}

/**
 * Index of the first message that stays visible, or 0 when every counted
 * message fits into `keep`. The boundary backs up to the turn's user message:
 * a turn is never cut in half.
 */
export function historyStartMessage(messages: readonly AgentMessage[], keep = HISTORY_KEEP): number {
  if (!Number.isFinite(keep) || keep <= 0) return 0;
  let seen = 0;
  let start = 0;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (!isCountedHistoryMessage(messages[i])) continue;
    seen += 1;
    if (seen >= keep) {
      start = i;
      break;
    }
  }
  if (seen < keep) return 0;
  while (start > 0 && messages[start].role !== "user") start -= 1;
  return start;
}

/**
 * Was der Kopf verbirgt. `rows` muessen chronologisch sein und mit dem
 * geladenen Fenster beginnen; `messages` ist dieses Fenster, `offset` seine
 * Position in der ganzen Session. Reine Funktion, kein React, kein `fs`.
 */
export function planHistoryCollapse(
  rows: readonly HistoryRow[],
  messages: readonly AgentMessage[],
  options: HistoryPlanOptions = {},
): HistoryPlan {
  const keep = options.keep ?? HISTORY_KEEP;
  const offset = options.offset ?? 0;
  const start = offset + historyStartMessage(messages, keep);
  let cut = 0;
  if (start > offset) {
    const found = rows.findIndex((row) => row.lastMessageIdx >= start);
    cut = found < 0 ? 0 : found;
  }
  const hidden = rows.map((row, index) => index < cut && !row.presentsFiles);
  let hiddenCount = 0;
  for (const isHidden of hidden) if (isHidden) hiddenCount += 1;
  return { cut, hidden, hiddenCount, hasHead: hiddenCount > 0 };
}

/**
 * Ob eine Nachricht dem Nutzer eine Datei zeigt: ein Bild/Anhang im Inhalt,
 * ein `present_files`-Ergebnis an einem ihrer Tool-Aufrufe, oder die
 * Dateikarten der geschriebenen Dateien dieses Turns (`writtenFiles`, reicht
 * der Aufrufer fuer die Antwort durch).
 *
 * Die Details werden nicht vertraut: `unwrapPresentFilesDetails` akzeptiert
 * nur das dokumentierte Format und beide Wrapper (direkt und `xdev.inner`).
 */
export function messagePresentsFiles(
  message: AgentMessage,
  toolResults?: ReadonlyMap<string, ToolResultMessage> | null,
  writtenFiles?: readonly unknown[] | null,
): boolean {
  if (writtenFiles && writtenFiles.length > 0) return true;
  if (!("content" in message) || !Array.isArray(message.content)) return false;
  const blocks = message.content;
  if (blocks.some((block) => block.type === "image")) return true;
  if (!toolResults) return false;
  for (const block of blocks) {
    if (block.type !== "toolCall" || !block.toolCallId) continue;
    const result = toolResults.get(block.toolCallId);
    if (!result || result.isError) continue;
    const details = unwrapPresentFilesDetails(result.details);
    if (details && details.items.length > 0) return true;
  }
  return false;
}
