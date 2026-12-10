import assert from "node:assert/strict";
import test from "node:test";

async function loadSubject() {
  return import("./history-collapse.ts");
}

/** 22 Nachrichten, 11 Turns: gerade Indizes sind user, ungerade assistant. */
function conversation(length = 22) {
  return Array.from({ length }, (_, index) => ({
    role: index % 2 === 0 ? "user" : "assistant",
    content: [],
  }));
}

function rows(length, presentsFiles = []) {
  return Array.from({ length }, (_, index) => ({
    lastMessageIdx: index,
    presentsFiles: presentsFiles.includes(index),
  }));
}

test("die Schwelle ist acht Nachrichten", async () => {
  const { HISTORY_KEEP } = await loadSubject();
  assert.equal(HISTORY_KEEP, 8);
});

test("22 Nachrichten: die letzten acht bleiben, 14 aeltere sind versteckt", async () => {
  const { planHistoryCollapse } = await loadSubject();
  const messages = conversation();
  const plan = planHistoryCollapse(rows(22), messages);

  assert.equal(plan.cut, 14);
  assert.equal(plan.hiddenCount, 14);
  assert.equal(plan.hasHead, true);
  assert.equal(plan.hidden[13], true);
  assert.equal(plan.hidden[14], false);
});

test("zwei aeltere Datei-Nachrichten bleiben stehen — der Kopf zaehlt 12", async () => {
  const { planHistoryCollapse } = await loadSubject();
  const plan = planHistoryCollapse(rows(22, [6, 9]), conversation());

  assert.equal(plan.hiddenCount, 12);
  assert.equal(plan.hidden[6], false, "Bild-Nachricht bleibt sichtbar");
  assert.equal(plan.hidden[9], false, "Dateikarten-Nachricht bleibt sichtbar");
  assert.equal(plan.hidden[7], true);
});

test("bleiben alle aelteren Nachrichten wegen Dateien stehen, gibt es keinen Kopf", async () => {
  const { planHistoryCollapse } = await loadSubject();
  const older = Array.from({ length: 14 }, (_, index) => index);
  const plan = planHistoryCollapse(rows(22, older), conversation());

  assert.equal(plan.hiddenCount, 0);
  assert.equal(plan.hasHead, false);
});

test("acht oder weniger Nachrichten klappen gar nichts", async () => {
  const { planHistoryCollapse } = await loadSubject();
  for (const length of [0, 1, 7, 8]) {
    const plan = planHistoryCollapse(rows(length), conversation(length));
    assert.equal(plan.cut, 0, `length=${length}`);
    assert.equal(plan.hiddenCount, 0, `length=${length}`);
    assert.equal(plan.hasHead, false, `length=${length}`);
  }
});

test("die Grenze rundet auf den Turn-Anfang zurueck, nie mitten in einen Turn", async () => {
  const { planHistoryCollapse, historyStartMessage } = await loadSubject();

  // keep=7 faellt auf eine assistant-Nachricht; der Turn beginnt eine davor.
  assert.equal(historyStartMessage(conversation(22), 7), 14);

  // Ein einzelner langer Turn wird nicht halbiert: 10 Nachrichten, keep=8.
  const longTurn = Array.from({ length: 10 }, () => ({ role: "assistant", content: [] }));
  longTurn[0] = { role: "user", content: [] };
  assert.equal(historyStartMessage(longTurn, 8), 0);

  // Eine Compaction-Summary zaehlt nicht; die Grenze landet auf dem ersten
  // user-Anker danach.
  const withCompaction = [
    { role: "custom", customType: "compaction", content: "", display: true },
    ...conversation(9),
  ];
  assert.equal(historyStartMessage(withCompaction, 8), 1);

  // Ersetzt die Summary den User (Turn ohne user-Nachricht), bleibt alles stehen.
  const compactionTurn = [
    { role: "custom", customType: "compaction", content: "", display: true },
    ...Array.from({ length: 9 }, () => ({ role: "assistant", content: [] })),
  ];
  assert.equal(historyStartMessage(compactionTurn, 8), 0);
});

test("das geladene Fenster zaehlt mit seinem Offset", async () => {
  const { planHistoryCollapse } = await loadSubject();
  const all = conversation();
  const offset = 10;
  const windowRows = rows(22).slice(offset).map((row) => ({
    ...row,
    lastMessageIdx: row.lastMessageIdx,
  }));
  const plan = planHistoryCollapse(windowRows, all.slice(offset), { offset });

  // Dieselbe Grenze (Message 14) wie ueber die volle Liste.
  assert.equal(plan.cut, 4);
  assert.equal(plan.hiddenCount, 4);
});

test("user und assistant zaehlen, Tool-Ergebnisse und Summaries nicht", async () => {
  const { isCountedHistoryMessage } = await loadSubject();
  assert.equal(isCountedHistoryMessage({ role: "user", content: "" }), true);
  assert.equal(isCountedHistoryMessage({ role: "assistant", content: [] }), true);
  assert.equal(isCountedHistoryMessage({ role: "toolResult", toolCallId: "x", content: [] }), false);
  assert.equal(isCountedHistoryMessage({ role: "bashExecution", command: "ls", output: "" }), false);
});

const PRESENT_DETAILS = {
  items: [{ abs: "/tmp/shot.png", name: "shot.png", kind: "image", sizeBytes: 1024 }],
};

test("eine Datei-Nachricht ist ein Bild im Inhalt", async () => {
  const { messagePresentsFiles } = await loadSubject();
  assert.equal(
    messagePresentsFiles({ role: "user", content: [{ type: "image", data: "AAAA", mimeType: "image/png" }] }),
    true,
  );
  assert.equal(messagePresentsFiles({ role: "user", content: "nur Text" }), false);
});

test("ein present_files-Ergebnis mit Karten ist eine Datei-Nachricht", async () => {
  const { messagePresentsFiles } = await loadSubject();
  const message = {
    role: "assistant",
    content: [{ type: "toolCall", toolCallId: "call-1", toolName: "present_files", input: {} }],
  };
  const results = new Map([
    ["call-1", { role: "toolResult", toolCallId: "call-1", content: [], details: PRESENT_DETAILS }],
  ]);

  assert.equal(messagePresentsFiles(message, results), true);
  assert.equal(messagePresentsFiles(message), false, "ohne Ergebnis keine Karte");
});

test("ein fehlgeschlagenes oder leeres present_files-Ergebnis zeigt nichts", async () => {
  const { messagePresentsFiles } = await loadSubject();
  const message = {
    role: "assistant",
    content: [{ type: "toolCall", toolCallId: "call-1", toolName: "present_files", input: {} }],
  };
  const failed = new Map([
    ["call-1", { role: "toolResult", toolCallId: "call-1", content: [], isError: true, details: PRESENT_DETAILS }],
  ]);
  const empty = new Map([
    ["call-1", { role: "toolResult", toolCallId: "call-1", content: [], details: { items: [] } }],
  ]);

  assert.equal(messagePresentsFiles(message, failed), false);
  assert.equal(messagePresentsFiles(message, empty), false);
});

test("geschriebene Dateien des Turns zaehlen als Datei-Nachricht", async () => {
  const { messagePresentsFiles } = await loadSubject();
  assert.equal(messagePresentsFiles({ role: "assistant", content: [] }, null, [{}]), true);
  assert.equal(messagePresentsFiles({ role: "assistant", content: [] }, null, []), false);
});

test("das xdev.inner-Wrapper-Format wird auch erkannt", async () => {
  const { messagePresentsFiles } = await loadSubject();
  const message = {
    role: "assistant",
    content: [{ type: "toolCall", toolCallId: "call-1", toolName: "write", input: {} }],
  };
  const results = new Map([
    ["call-1", { role: "toolResult", toolCallId: "call-1", content: [], details: { xdev: { inner: PRESENT_DETAILS } } }],
  ]);
  assert.equal(messagePresentsFiles(message, results), true);
});
