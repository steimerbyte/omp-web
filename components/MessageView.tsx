"use client";

import { memo, useState, useRef, useEffect, useMemo } from "react";
import { GitBranch } from "lucide-react";
import { vs, vscDarkPlus } from "react-syntax-highlighter/dist/cjs/styles/prism";
import { CodeHighlighter } from "./CodeHighlighterLazy";
import { MarkdownBody } from "./MarkdownBody";
import { copyText } from "@/lib/clipboard";
import { useI18n } from "@/hooks/useI18n";
import { useTheme } from "@/hooks/useTheme";
import { parseCompactionSummary } from "@/lib/compaction-summary";
import { getAssistantErrorMessage, isHiddenAssistantBlock } from "@/lib/message-display";
import { useDisplaySettings } from "@/hooks/useDisplaySettings";
import { useShowHiddenMessages } from "@/hooks/useShowHiddenMessages";
import { useIsMobile } from "@/hooks/useIsMobile";
import { parseUnifiedPatch, type SplitDiffCell } from "@/lib/patch";
import { normalizeCustomPanelLines, parseAnsiLine, stripAnsi } from "@/lib/ansi";
import { TurnWrittenFiles } from "./TurnWrittenFiles";
import { PresentFiles } from "./PresentFiles";
import { unwrapPresentFilesDetails } from "@/lib/present-files";
import { isMCPToolName, toolDisplayName, xdDeviceName } from "@/lib/tool-names";
import { MAX_ATTACHED_IMAGE_BYTES, getBase64DecodedByteLength } from "@/lib/image-attachments";
import { motion } from "motion/react";
import { PULSE_TRANSITION } from "./motion/animations";
import { useAnimationMode } from "./motion/hooks";
import type { WrittenFile } from "@/lib/turn-written-files";
import type {
  AgentMessage,
  UserMessage,
  AssistantMessage,
  CustomMessage,
  ToolResultMessage,
  BashExecutionMessage,
  AssistantContentBlock,
  TextContent,
  ImageContent,
  ToolCallContent,
  ThinkingContent,
} from "@/lib/types";

/**
 * Der Takt der Hover-Zustände an den Nachrichten-Aktionen.
 *
 * Die Zustände werden per `style` gesetzt, also kann keine Klasse den Übergang
 * tragen; die Zeiten und die Kurve kommen als CSS-Tokens. Vorher stand hier
 * sechs Mal `0.12s` und zwei Mal `0.15s` — vier verschiedene Werte für eine
 * Aktion (Farbe, Deckkraft, Chevron).
 */
const HOVER_TRANSITION =
  "opacity var(--duration-hover) var(--ease-standard), color var(--duration-hover) var(--ease-standard)";
const CHEVRON_TRANSITION = "transform var(--duration-hover) var(--ease-standard)";

// CJK chars ~1 token each (GLM/DeepSeek/GPT-o200k); other chars ~4 chars/token.
const CJK_PATTERN = /[\u3000-\u30ff\u3400-\u9fff\uf900-\ufaff\u{20000}-\u{2fa1f}\uac00-\ud7af]/u;
function estimateTokens(text: string): number {
  let cjk = 0;
  let rest = 0;
  for (const ch of text) {
    if (CJK_PATTERN.test(ch)) cjk++;
    else rest++;
  }
  return cjk + rest / 4;
}

interface TokenEstimateCacheEntry {
  text: string;
  tokens: number;
}

function getTokenEstimateText(block: AssistantContentBlock): string | null {
  if (block.type === "text") return block.text;
  if (block.type === "thinking") return block.thinking;
  if (block.type === "toolCall") return JSON.stringify(block.input ?? {}) ?? "";
  return null;
}

function isHighSurrogate(codeUnit: number): boolean {
  return codeUnit >= 0xd800 && codeUnit <= 0xdbff;
}

function isLowSurrogate(codeUnit: number): boolean {
  return codeUnit >= 0xdc00 && codeUnit <= 0xdfff;
}

function estimateUpdatedTokens(previous: TokenEstimateCacheEntry | undefined, text: string): number {
  if (!previous || !text.startsWith(previous.text)) return estimateTokens(text);

  let baseTokens = previous.tokens;
  let suffixStart = previous.text.length;
  // A streamed delta can complete a surrogate pair that was counted as two
  // non-CJK code points in the previous update.
  if (
    suffixStart > 0
    && suffixStart < text.length
    && isHighSurrogate(previous.text.charCodeAt(suffixStart - 1))
    && isLowSurrogate(text.charCodeAt(suffixStart))
  ) {
    baseTokens -= 1 / 4;
    suffixStart--;
  }
  return baseTokens + estimateTokens(text.slice(suffixStart));
}

const MAX_THINKING_CACHE_ENTRIES = 100;
const thinkingContentCache = new Map<string, Promise<string>>();

// Messages larger than this skip markdown rendering entirely. react-markdown +
// KaTeX + syntax highlighting on multi-hundred-KB payloads (e.g. pasted HAR or
// log dumps) freezes the browser main thread.
const MAX_MARKDOWN_CHARS = 100_000;

function formatMessageBytes(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} MB`;
  if (n >= 1_000) return `${Math.round(n / 1_000)} KB`;
  return `${n} B`;
}

/**
 * MarkdownBody with an oversized-content guard: huge messages render as a
 * click-to-reveal plain-text <pre> instead of running the markdown pipeline.
 */
function SafeMarkdownBody({ children, className, ...props }: React.ComponentProps<typeof MarkdownBody>) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const [showRaw, setShowRaw] = useState(false);

  if (children.length <= MAX_MARKDOWN_CHARS) {
    return <MarkdownBody className={className} {...props}>{children}</MarkdownBody>;
  }
  if (!showRaw) {
    return (
      <button
        onClick={() => setShowRaw(true)}
        style={{
          display: "block",
          width: "100%",
          minHeight: isMobile ? 44 : undefined,
          margin: "4px 0",
          padding: "7px 10px",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-control)",
          background: "var(--bg-subtle)",
          color: "var(--text-muted)",
          cursor: "pointer",
          fontFamily: "var(--font-mono)",
          fontSize: 11,
          textAlign: "left",
        }}
      >
        ⚠ {t("i18n.largeMessageReveal", { size: formatMessageBytes(children.length) })}
      </button>
    );
  }
  return (
    <div className={className} style={{ maxHeight: 420, overflow: "auto", fontSize: 12, lineHeight: 1.5 }}>
      <pre
        style={{
          margin: 0,
          padding: "8px 10px",
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
          fontFamily: "var(--font-mono)",
          color: "var(--text-muted)",
        }}
      >
        {children}
      </pre>
    </div>
  );
}

// Cap the user "sent" bubble's height so an abnormally long message does not
// push the conversation off screen; overflow scrolls inside the bubble.
const USER_BUBBLE_MAX_HEIGHT = 300;
// The user's message hangs at the column's right edge; the percentage keeps a
// gutter on a phone, where the fixed cap would exceed the column itself.
const USER_BUBBLE_MAX_WIDTH = "min(88%, 560px)";

function loadThinkingContent(sessionId: string, entryId: string, blockIndex: number): Promise<string> {
  const key = `${sessionId}:${entryId}:${blockIndex}`;
  const cached = thinkingContentCache.get(key);
  if (cached) {
    thinkingContentCache.delete(key);
    thinkingContentCache.set(key, cached);
    return cached;
  }

  const request = fetch(
    `/api/sessions/${encodeURIComponent(sessionId)}/entries/${encodeURIComponent(entryId)}/thinking?blockIndex=${blockIndex}`,
  ).then(async (response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json() as { thinking?: unknown };
    if (typeof data.thinking !== "string") throw new Error("Invalid thinking response");
    return data.thinking;
  }).catch((error) => {
    thinkingContentCache.delete(key);
    throw error;
  });

  thinkingContentCache.set(key, request);
  if (thinkingContentCache.size > MAX_THINKING_CACHE_ENTRIES) {
    const oldestKey = thinkingContentCache.keys().next().value;
    if (oldestKey) thinkingContentCache.delete(oldestKey);
  }
  return request;
}

interface Props {
  message: AgentMessage;
  isStreaming?: boolean;
  toolResults?: Map<string, ToolResultMessage>;
  modelNames?: Record<string, string>;
  cwd?: string;
  onOpenFile?: (filePath: string) => void;
  entryId?: string;
  onFork?: (entryId: string) => void;
  forking?: boolean;
  onNavigate?: (entryId: string) => void;
  prevAssistantEntryId?: string;
  onEditContent?: (message: UserMessage) => void;
  showTimestamp?: boolean;
  prevTimestamp?: number;
  sessionId?: string;
  /**
   * Files this turn wrote, derived by the caller from the whole turn's
   * successful write/edit tool calls. ChatWindow computes this because the
   * saved-message path splits tool calls into their own entries, leaving the
   * final answer text-only.
   */
  writtenFiles?: WrittenFile[];
}

function formatTime(ts?: number): string | null {
  if (!ts) return null;
  const d = new Date(ts);
  const now = new Date();
  const isToday = d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (isToday) return time;
  const date = d.toLocaleDateString([], { month: "short", day: "numeric", year: d.getFullYear() !== now.getFullYear() ? "numeric" : undefined });
  return `${date} ${time}`;
}

function haveSameRelevantToolResults(
  message: AgentMessage,
  previous: Map<string, ToolResultMessage> | undefined,
  next: Map<string, ToolResultMessage> | undefined,
): boolean {
  if (previous === next || message.role !== "assistant") return true;
  for (const block of (message as AssistantMessage).content ?? []) {
    if (block.type === "toolCall" && previous?.get(block.toolCallId) !== next?.get(block.toolCallId)) {
      return false;
    }
  }
  return true;
}

export const MessageView = memo(function MessageView({ message, isStreaming, toolResults, modelNames, cwd, onOpenFile, entryId, onFork, forking, onNavigate, prevAssistantEntryId, onEditContent, showTimestamp, prevTimestamp, sessionId, writtenFiles }: Props) {
  const showHiddenMessages = useShowHiddenMessages();
  if (message.role === "user") {
    return <UserMessageView message={message as UserMessage} cwd={cwd} onOpenFile={onOpenFile} entryId={entryId} onFork={onFork} forking={forking} onNavigate={onNavigate} prevAssistantEntryId={prevAssistantEntryId} onEditContent={onEditContent} />;
  }
  if (message.role === "assistant") {
    return <AssistantMessageView message={message as AssistantMessage} isStreaming={isStreaming} toolResults={toolResults} modelNames={modelNames} cwd={cwd} onOpenFile={onOpenFile} showTimestamp={showTimestamp} prevTimestamp={prevTimestamp} sessionId={sessionId} entryId={entryId} writtenFiles={writtenFiles} />;
  }
  if (message.role === "toolResult") {
    // Rendered inline under its toolCall — skip standalone rendering if paired
    return null;
  }
  if (message.role === "custom") {
    if ((message as CustomMessage).customType === "compaction") {
      return <CompactionMessageView message={message as CustomMessage} />;
    }
    // A background task's arrival is prose the user should read, not a JSON
    // `details` dump behind a toggle.
    if ((message as CustomMessage).customType === "async-result") {
      return <BackgroundResultView message={message as CustomMessage} cwd={cwd} onOpenFile={onOpenFile} />;
    }
    // The harness marks context-only notices with `display: false`. An absent
    // field (sessions written before the flag existed) stays visible: only an
    // explicit false hides it.
    if ((message as CustomMessage).display === false && !showHiddenMessages) return null;
    return <CustomMessageView message={message as CustomMessage} cwd={cwd} onOpenFile={onOpenFile} />;
  }
  if (message.role === "bashExecution") {
    return <BashExecutionView message={message as BashExecutionMessage} sessionId={sessionId} />;
  }
  return null;
}, (prev, next) => {
  return prev.message === next.message
    && prev.isStreaming === next.isStreaming
    && haveSameRelevantToolResults(prev.message, prev.toolResults, next.toolResults)
    && prev.modelNames === next.modelNames
    && prev.cwd === next.cwd
    && prev.onOpenFile === next.onOpenFile
    && prev.entryId === next.entryId
    && prev.onFork === next.onFork
    && prev.forking === next.forking
    && prev.onNavigate === next.onNavigate
    && prev.prevAssistantEntryId === next.prevAssistantEntryId
    && prev.onEditContent === next.onEditContent
    && prev.showTimestamp === next.showTimestamp
    && prev.prevTimestamp === next.prevTimestamp
    && prev.sessionId === next.sessionId;
});

function UserMessageView({ message, cwd, onOpenFile, entryId, onFork, forking, onNavigate, prevAssistantEntryId, onEditContent }: {
  message: UserMessage;
  cwd?: string;
  onOpenFile?: (filePath: string) => void;
  entryId?: string;
  onFork?: (entryId: string) => void;
  forking?: boolean;
  onNavigate?: (entryId: string) => void;
  prevAssistantEntryId?: string;
  onEditContent?: (message: UserMessage) => void;
}) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const [hovered, setHovered] = useState(false);
  const [copied, setCopied] = useState(false);

  const content =
    typeof message.content === "string"
      ? message.content
      : message.content
          .filter((b): b is TextContent => b.type === "text")
          .map((b) => b.text)
          .join("\n");

  const imageBlocks: ImageContent[] =
    typeof message.content === "string"
      ? []
      : message.content.filter((b): b is ImageContent => b.type === "image");

  const time = formatTime(message.timestamp);
  const canFork = !!entryId && !!onFork;
  const canNavigate = !!prevAssistantEntryId && !!onNavigate;

  const copyContent = () => {
    copyText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div
      style={{ marginBottom: 22 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Abschnittslabel: // USER // links, Zeit rechts. Die Nachricht selbst
          haengt rechts, damit Nutzer- und Assistentenbeitrag auf einen Blick
          auseinanderliegen; das Label benennt den Sprecher. */}
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 8 }}>
        <span className="os-eyebrow" style={{ fontSize: 11, flexShrink: 0 }}>USER</span>
        <span style={{ flex: 1, alignSelf: "center", height: 1, background: "var(--border)" }} />
        {time && (
          <span className="os-num" style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-dim)", flexShrink: 0 }}>
            {time}
          </span>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
        {(imageBlocks.length > 0 || content) && (
          <div style={{
            minWidth: 0,
            maxWidth: USER_BUBBLE_MAX_WIDTH,
            maxHeight: USER_BUBBLE_MAX_HEIGHT,
            overflowY: "auto",
            padding: "10px 14px",
            background: "var(--user-bg)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-panel) var(--radius-panel) var(--radius-control) var(--radius-panel)",
          }}>
            {imageBlocks.length > 0 && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: content ? 8 : 0 }}>
                {imageBlocks.map((img, i) => {
                  const src = renderableImageSource(img);
                  // Ein fehlender Blob-Verweis oder ein zu grosser Datenblock ist
                  // ein Text, kein kaputtes Bild.
                  if (!src) return <UnavailableImage key={i} t={t} />;
                  return (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={i}
                      src={src}
                      alt=""
                      style={{ maxWidth: 240, maxHeight: 240, borderRadius: "var(--radius-control)", objectFit: "contain", display: "block", border: "1px solid var(--border)" }}
                    />
                  );
                })}
              </div>
            )}
            {content && <SafeMarkdownBody className="markdown-user-message" cwd={cwd} onOpenFile={onOpenFile}>{content}</SafeMarkdownBody>}
          </div>
        )}
      </div>

      {/* Bottom row: action buttons */}
      <div style={{
        display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end",
        gap: 8, marginTop: 6,
        opacity: isMobile || hovered ? 1 : 0,
        pointerEvents: isMobile || hovered ? "auto" : "none",
        transition: HOVER_TRANSITION,
      }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: isMobile ? 4 : 3, marginRight: "auto" }}>
          <button
            onClick={copyContent}
             title={t("i18n.copyMessage")}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
              padding: isMobile ? "0 10px" : "0 8px",
              height: isMobile ? 44 : 28,
              minWidth: isMobile ? 44 : undefined,
              background: "none", border: "none",
              borderRadius: "var(--radius-control)",
              color: copied ? "var(--accent)" : "var(--text-dim)",
              cursor: "pointer",
              fontFamily: "var(--font-mono)",
              fontSize: 11, fontWeight: 500, letterSpacing: "0.5px",
              textTransform: "uppercase",
              whiteSpace: "nowrap",
              transition: HOVER_TRANSITION,
            }}
            onMouseEnter={(e) => { if (!copied) e.currentTarget.style.color = "var(--text)"; }}
            onMouseLeave={(e) => { if (!copied) e.currentTarget.style.color = "var(--text-dim)"; }}
          >
            {copied ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            )}
             {copied ? t("i18n.copied") : t("i18n.copy")}
          </button>
          {canNavigate && (
            <button
              onClick={() => { onNavigate!(prevAssistantEntryId!); onEditContent?.(message); }}
               title={t("i18n.editFromHereTitle")}
              style={{
                display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
                padding: isMobile ? "0 10px" : "0 8px",
                height: isMobile ? 44 : 28,
                minWidth: isMobile ? 44 : undefined,
                background: "none", border: "none",
                borderRadius: "var(--radius-control)",
                color: "var(--text-dim)",
                cursor: "pointer",
                fontFamily: "var(--font-mono)",
                fontSize: 11, fontWeight: 500, letterSpacing: "0.5px",
                textTransform: "uppercase",
                whiteSpace: "nowrap",
                transition: HOVER_TRANSITION,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-dim)"; }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 10 20 15 15 20" />
                <path d="M4 4v7a4 4 0 0 0 4 4h12" />
              </svg>
               {t("i18n.editFromHere")}
            </button>
          )}
          {canFork && (
            <button
              onClick={() => { onFork!(entryId!); }}
              disabled={forking}
               title={forking ? t("i18n.creatingSession") : t("i18n.newSessionTitle")}
              style={{
                display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
                padding: isMobile ? "0 10px" : "0 8px",
                height: isMobile ? 44 : 28,
                minWidth: isMobile ? 44 : undefined,
                background: "none", border: "none",
                borderRadius: "var(--radius-control)",
                color: forking ? "var(--accent)" : "var(--text-dim)",
                cursor: forking ? "not-allowed" : "pointer",
                fontFamily: "var(--font-mono)",
                fontSize: 11, fontWeight: 500, letterSpacing: "0.5px",
                textTransform: "uppercase",
                whiteSpace: "nowrap",
                transition: HOVER_TRANSITION,
              }}
              onMouseEnter={(e) => { if (!forking) e.currentTarget.style.color = "var(--text)"; }}
              onMouseLeave={(e) => { if (!forking) e.currentTarget.style.color = "var(--text-dim)"; }}
            >
              <GitBranch size={12} strokeWidth={1.8} />
               {forking ? t("i18n.creating") : t("i18n.newSession")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function AssistantMessageView({
  message,
  isStreaming,
  toolResults,
  modelNames,
  cwd,
  onOpenFile,
  showTimestamp,
  prevTimestamp,
  sessionId,
  entryId,
  writtenFiles,
}: {
  message: AssistantMessage;
  isStreaming?: boolean;
  toolResults?: Map<string, ToolResultMessage>;
  modelNames?: Record<string, string>;
  cwd?: string;
  onOpenFile?: (filePath: string) => void;
  showTimestamp?: boolean;
  prevTimestamp?: number;
  sessionId?: string;
  entryId?: string;
  writtenFiles?: WrittenFile[];
}) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const { hideThinkingBlock } = useDisplaySettings();
  const time = showTimestamp ? formatTime(message.timestamp) : null;
  const blockItems = useMemo(() => (message.content ?? [])
    .map((block, originalIndex) => ({ block, originalIndex }))
    .filter(({ block }) => !isHiddenAssistantBlock(block, { isStreaming, hideThinking: hideThinkingBlock })), [message.content, isStreaming, hideThinkingBlock]);
  const blocks = useMemo(() => blockItems.map(({ block }) => block), [blockItems]);
  const providerError = getAssistantErrorMessage(message, { isStreaming });
  const [hovered, setHovered] = useState(false);
  const [copied, setCopied] = useState(false);
  const streamStartRef = useRef<number | null>(null);
  const [tps, setTps] = useState<number | null>(null);
  const [streamElapsed, setStreamElapsed] = useState<number | null>(null);
  const blockItemsRef = useRef(blockItems);
  blockItemsRef.current = blockItems;
  const tokenEstimateCacheRef = useRef<Map<number, TokenEstimateCacheEntry>>(new Map());
  const estimatedTokens = useMemo(() => {
    if (!isStreaming) {
      tokenEstimateCacheRef.current = new Map();
      return 0;
    }
    const nextCache = new Map<number, TokenEstimateCacheEntry>();
    let total = 0;
    for (const { block, originalIndex } of blockItems) {
      const text = getTokenEstimateText(block);
      if (text === null) continue;
      const tokens = estimateUpdatedTokens(tokenEstimateCacheRef.current.get(originalIndex), text);
      nextCache.set(originalIndex, { text, tokens });
      total += tokens;
    }
    tokenEstimateCacheRef.current = nextCache;
    return total;
  }, [blockItems, isStreaming]);
  const estimatedTokensRef = useRef(estimatedTokens);
  estimatedTokensRef.current = estimatedTokens;

  // Streaming-based timing for thinking blocks
  const blockStartTimesRef = useRef<Map<number, number>>(new Map());
  const [streamingDurations, setStreamingDurations] = useState<Map<number, number>>(new Map());

  // Thinking duration derived from file timestamps: time from prev message end to this message end
  // This is the total generation time (thinking + any text before first tool call)
  const thinkingDurationFromFile = useMemo<number | undefined>(() => {
    if (!message.timestamp || !prevTimestamp) return undefined;
    const secs = Math.round((message.timestamp - prevTimestamp) / 1000);
    return secs > 0 ? secs : undefined;
  }, [message.timestamp, prevTimestamp]);

  // Tool call durations derived from session file timestamps (accurate for completed messages)
  // assistant message timestamp = when generation ended = when tools started running
  // toolResult timestamp = when tool execution finished
  const toolCallDurations = useMemo<Map<string, number>>(() => {
    const map = new Map<string, number>();
    if (!toolResults || !message.timestamp) return map;
    for (const [callId, result] of toolResults) {
      if (result.timestamp && message.timestamp) {
        const secs = Math.round((result.timestamp - message.timestamp) / 1000);
        if (secs > 0) map.set(callId, secs);
      }
    }
    return map;
  }, [toolResults, message.timestamp]);

  const textContent = blocks
    .filter((b): b is TextContent => b.type === "text")
    .map((b) => b.text)
    .join("\n");

  const copyContent = () => {
    copyText(textContent).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  useEffect(() => {
    if (!isStreaming) {
      // Finalise any un-finished thinking block durations on stream end
      const now = new Date().getTime();
      setStreamingDurations((prev: Map<number, number>) => {
        const next = new Map(prev);
        for (const [idx, start] of blockStartTimesRef.current) {
          if (!next.has(idx)) next.set(idx, Math.round((now - start) / 1000));
        }
        return next;
      });
      streamStartRef.current = null;
      setTps(null);
      setStreamElapsed(null);
      return;
    }
    const tick = () => {
      const items = blockItemsRef.current;
      const now = Date.now();

      // Record start time for each block the first time we see it
      items.forEach(({ originalIndex }) => {
        if (!blockStartTimesRef.current.has(originalIndex)) blockStartTimesRef.current.set(originalIndex, now);
      });

      // When a non-last block has a successor already started, finalise its duration
      setStreamingDurations((prev: Map<number, number>) => {
        let changed = false;
        const next = new Map(prev);
        for (let i = 0; i < items.length - 1; i++) {
          const originalIndex = items[i].originalIndex;
          const nextOriginalIndex = items[i + 1].originalIndex;
          if (!next.has(originalIndex) && blockStartTimesRef.current.has(originalIndex)) {
            const start = blockStartTimesRef.current.get(originalIndex)!;
            const nextStart = blockStartTimesRef.current.get(nextOriginalIndex) ?? now;
            next.set(originalIndex, Math.round((nextStart - start) / 1000));
            changed = true;
          }
        }
        return changed ? next : prev;
      });

      const tokens = estimatedTokensRef.current;
      if (tokens === 0) return;
      if (streamStartRef.current === null) streamStartRef.current = now;
      const elapsed = (now - streamStartRef.current) / 1000;
      if (elapsed > 0) setStreamElapsed(elapsed);
      if (elapsed > 0.5) setTps(tokens / elapsed);
    };
    const id = setInterval(tick, 300);
    return () => clearInterval(id);
  }, [isStreaming]);

  if (blocks.length === 0 && !isStreaming && !providerError) return null;

  return (
    <div
      style={{ marginBottom: 22 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Abschnittslabel // AGENT //, Modell als Mono-Meta, alles Tabular. */}
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: 10,
          marginBottom: 8,
          minWidth: 0,
        }}
      >
        <span className="os-eyebrow" style={{ fontSize: 11, flexShrink: 0 }}>AGENT</span>
        {message.provider && (
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.6px", textTransform: "uppercase", color: "var(--text-dim)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flexShrink: 0, maxWidth: "40%" }}>
            {modelNames?.[`${message.provider}:${message.model}`] ?? modelNames?.[message.model] ?? message.model}
          </span>
        )}
        {isStreaming && (() => {
          const est = Math.round(estimatedTokens);
          if (est <= 0) return null;
          return (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--text-muted)", flexShrink: 0 }} title={t("i18n.estimatedTokens")}>
              <span className="os-num" style={{ display: "inline-flex", alignItems: "center", gap: 2, fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.4px" }}>
                <svg width="9" height="9" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="5" y1="1.5" x2="5" y2="8.5" /><polyline points="2 6 5 8.5 8 6" />
                </svg>
                {est}
              </span>
              {tps !== null && (
                <span className="os-num" style={{ fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.4px", color: tps >= 50 ? "var(--success)" : "var(--text-dim)" }}>
                  {tps.toFixed(1)} t/s
                </span>
              )}
            </span>
          );
        })()}
        <span style={{ flex: 1, alignSelf: "center", height: 1, background: "var(--border)" }} />
        {time && !isStreaming && (
          <span className="os-num" style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-dim)", flexShrink: 0 }}>{time}</span>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {blockItems.map(({ block, originalIndex }) => (
          <BlockView key={`${entryId ?? "stream"}-${originalIndex}`} block={block} toolResults={toolResults} isStreaming={isStreaming} streamingDuration={streamingDurations.get(originalIndex) ?? (block.type === "thinking" ? thinkingDurationFromFile : undefined)} toolCallDurations={toolCallDurations} cwd={cwd} onOpenFile={onOpenFile} sessionId={sessionId} entryId={entryId} blockIndex={originalIndex} />
        ))}
      </div>

      {isStreaming && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
          <span
            aria-hidden="true"
            style={{ display: "inline-block", width: 7, height: 13, background: "var(--accent)", animation: "none" }}
          />
          <span className="os-num" style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase", color: "var(--text-muted)" }}>
            STREAMING{streamElapsed !== null ? ` · ${streamElapsed.toFixed(1)} S` : ""}
          </span>
        </div>
      )}

      {providerError && (
        <div
          role="alert"
          style={{
            marginTop: blocks.length > 0 ? 8 : 0,
            padding: "7px 10px",
            border: "1px solid color-mix(in srgb, var(--danger) 30%, transparent)",
            borderRadius: "var(--radius-control)",
            background: "color-mix(in srgb, var(--danger) 7%, transparent)",
            color: "var(--danger)",
            fontFamily: "var(--font-mono)",
            fontSize: 12,
            lineHeight: 1.5,
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
          }}
        >
          Error: {providerError}
        </div>
      )}

      {writtenFiles && writtenFiles.length > 0 && (
        <TurnWrittenFiles files={writtenFiles} onOpenFile={onOpenFile} />
      )}

      <div style={{
        display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 6,
      }}>
        {message.usage && !isStreaming && (
          <div className="os-num" style={{ fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.4px", color: "var(--text-dim)" }}>
            {formatUsage(message.usage)}
          </div>
        )}
        {textContent && !isStreaming && (
          <button
            onClick={copyContent}
             title={t("i18n.copyMessage")}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
              padding: isMobile ? "0 10px" : "0 8px",
              height: isMobile ? 44 : 28,
              minWidth: isMobile ? 44 : undefined,
              background: "none", border: "none",
              borderRadius: "var(--radius-control)",
              color: copied ? "var(--accent)" : "var(--text-dim)",
              cursor: "pointer",
              fontFamily: "var(--font-mono)",
              fontSize: 11, fontWeight: 500, letterSpacing: "0.5px",
              textTransform: "uppercase",
              whiteSpace: "nowrap",
              opacity: isMobile || hovered ? 1 : 0,
              pointerEvents: isMobile || hovered ? "auto" : "none",
              transition: HOVER_TRANSITION,
            }}
            onMouseEnter={(e) => { if (!copied) e.currentTarget.style.color = "var(--text)"; }}
            onMouseLeave={(e) => { if (!copied) e.currentTarget.style.color = "var(--text-dim)"; }}
          >
            {copied ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            )}
             {copied ? t("i18n.copied") : t("i18n.copy")}
          </button>
        )}
      </div>
    </div>
  );
}

function BlockView({ block, toolResults, isStreaming, streamingDuration, toolCallDurations, cwd, onOpenFile, sessionId, entryId, blockIndex }: { block: AssistantContentBlock; toolResults?: Map<string, ToolResultMessage>; isStreaming?: boolean; streamingDuration?: number; toolCallDurations?: Map<string, number>; cwd?: string; onOpenFile?: (filePath: string) => void; sessionId?: string; entryId?: string; blockIndex: number }) {
  if (block.type === "text") {
    return <TextBlock block={block as TextContent} isStreaming={isStreaming} cwd={cwd} onOpenFile={onOpenFile} />;
  }
  if (block.type === "thinking") {
    return <ThinkingBlock block={block as ThinkingContent} duration={streamingDuration} sessionId={sessionId} entryId={entryId} blockIndex={blockIndex} />;
  }
  if (block.type === "toolCall") {
    const tc = block as ToolCallContent;
    const result = toolResults?.get(tc.toolCallId);
    const duration = toolCallDurations?.get(tc.toolCallId);
    return <ToolCallBlock block={tc} result={result} duration={duration} />;
  }
  return null;
}

function TextBlock({ block, isStreaming, cwd, onOpenFile }: { block: TextContent; isStreaming?: boolean; cwd?: string; onOpenFile?: (filePath: string) => void }) {
  return <SafeMarkdownBody className="markdown-answer [font-family:var(--font-serif)]" isStreaming={isStreaming} cwd={cwd} onOpenFile={onOpenFile}>{block.text}</SafeMarkdownBody>;
}

function ThinkingBlock({ block, duration, sessionId, entryId, blockIndex }: {
  block: ThinkingContent;
  duration?: number;
  sessionId?: string;
  entryId?: string;
  blockIndex: number;
}) {
  const { t } = useI18n();
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(block.deferred === true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!block.deferred) {
      setContent(null);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    if (!sessionId || !entryId) {
      setLoading(false);
      setError(t("i18n.thinkingUnavailable"));
      return () => {
        cancelled = true;
      };
    }

    setLoading(true);
    setError(null);
    void loadThinkingContent(sessionId, entryId, blockIndex)
      .then((value) => {
        if (!cancelled) setContent(value);
      })
      .catch((reason) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : String(reason));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [block.deferred, block.thinking, blockIndex, entryId, sessionId, t]);

  const text = block.deferred ? content : block.thinking;
  const hasText = typeof text === "string" && text.trim().length > 0;

  return (
    <div className="markdown-thinking" aria-label={t("i18n.thinking")} style={{ gap: 8, margin: "2px 0 12px" }}>
      <span className="os-eyebrow" style={{ fontSize: 11, flexShrink: 0, paddingTop: 1 }}>{t("chat.thinking")}</span>
      <div className="markdown-thinking-content">
        {loading ? (
          <span className="markdown-thinking-status">{t("i18n.loadingThinking")}</span>
        ) : error ? (
          <span className="markdown-thinking-error">{error}</span>
        ) : hasText ? (
          <MarkdownBody className="markdown-thinking-body">{text}</MarkdownBody>
        ) : (
          <span className="markdown-thinking-status">{t("chat.thinking")}</span>
        )}
      </div>
      {duration !== undefined && hasText && (
        <span className="markdown-thinking-duration os-num" style={{ fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.4px" }}>{duration}s</span>
      )}
    </div>
  );
}


// omp's /vibe director drives these five tools; their results carry a screen
// wall in `details`, which reads far better than the generic JSON card.
const VIBE_TOOL_NAMES = ["vibe_spawn", "vibe_send", "vibe_wait", "vibe_kill", "vibe_list"];

const VIBE_STATE_COLORS: Record<string, string> = {
  running: "var(--accent)",
  starting: "var(--warning)",
  idle: "var(--success)",
  dead: "var(--text-dim)",
};

interface VibeScreenRow {
  id: string;
  cli: string;
  state: string;
  killed: boolean;
  turns: number;
  queued: number;
  activity: string;
}

function firstLine(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.split(/\r?\n/).find((line) => line.trim().length > 0)?.trim() ?? "";
}

function readVibeScreens(details: Record<string, unknown> | null): VibeScreenRow[] {
  if (!details || !Array.isArray(details.screens)) return [];
  return details.screens.filter(isRecord).map((screen) => ({
    id: typeof screen.id === "string" ? screen.id : "?",
    // Show the recorded flavour; never invent one for a missing field.
    cli: typeof screen.cli === "string" ? screen.cli : "",
    state: typeof screen.state === "string" ? screen.state : "unknown",
    killed: screen.killed === true,
    turns: typeof screen.turns === "number" ? screen.turns : 0,
    queued: typeof screen.queued === "number" ? screen.queued : 0,
    activity: firstLine(screen.turnMessage) || firstLine(screen.lastActivity),
  }));
}

function VibeScreenWall({ screens }: { screens: VibeScreenRow[] }) {
  return (
    <div style={{ borderTop: "1px solid var(--border)" }}>
      {screens.map((screen) => {
        // Object.hasOwn: a state named "constructor" must not resolve a function.
        const stateColor = Object.hasOwn(VIBE_STATE_COLORS, screen.state)
          ? VIBE_STATE_COLORS[screen.state]
          : "var(--text-dim)";
        return (
          <div
            key={screen.id}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 10px", fontFamily: "var(--font-mono)", fontSize: 11, minWidth: 0 }}
          >
            <span style={{ color: "var(--text-muted)", fontWeight: 600, flexShrink: 0 }}>{screen.id}</span>
            {screen.cli && (
              <span style={{ padding: "0 5px", borderRadius: "var(--radius-control)", border: "1px solid var(--border)", color: "var(--text-dim)", fontSize: 11, letterSpacing: "0.4px", flexShrink: 0 }}>{screen.cli}</span>
            )}
            <span style={{ color: stateColor, flexShrink: 0 }}>{screen.killed ? `${screen.state} · killed` : screen.state}</span>
            <span style={{ color: "var(--text-dim)", flexShrink: 0 }}>{screen.turns}t{screen.queued > 0 ? `+${screen.queued}q` : ""}</span>
            <span style={{ color: "var(--text-dim)", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "right" }}>{screen.activity}</span>
          </div>
        );
      })}
    </div>
  );
}

function VibeToolCard({ block, result, duration }: { block: ToolCallContent; result?: ToolResultMessage; duration?: number }) {
  const isMobile = useIsMobile();
  const [expanded, setExpanded] = useState(false);
  const isError = result?.isError ?? false;
  const details = isRecord(result?.details) ? result.details : null;
  const screens = readVibeScreens(details);
  const spawned = details && isRecord(details.spawned) ? details.spawned : null;
  const spawnedId = spawned && typeof spawned.id === "string" ? spawned.id : null;
  const spawnedCli = spawned && typeof spawned.cli === "string" ? spawned.cli : null;
  const hiddenKilled = details && Array.isArray(details.hiddenKilled) ? details.hiddenKilled.length : 0;
  const running = screens.filter((screen) => screen.state === "running" || screen.state === "starting").length;
  const summary = [
    `${screens.length} ${screens.length === 1 ? "session" : "sessions"}`,
    running > 0 ? `${running} running` : null,
    hiddenKilled > 0 ? `${hiddenKilled} killed` : null,
  ].filter(Boolean).join(" · ");
  const text = result ? getMessageText(result.content) : "";
  const inputText = JSON.stringify(block.input ?? {}, null, 2);

  return (
    <div
      style={{
        borderRadius: "var(--radius-control)",
        overflow: "hidden",
        fontSize: 12,
        border: `1px solid ${isError ? "var(--danger)" : "var(--border)"}`,
        background: "var(--bg-subtle)",
      }}
    >
      {/* Same affordance as the generic card: a pending call must still show its prompt/message. */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          width: "100%",
          minHeight: isMobile ? 44 : undefined,
          padding: "5px 10px",
          background: "none",
          border: "none",
          color: "var(--text-muted)",
          cursor: "pointer",
          fontSize: 11.5,
          textAlign: "left",
          minWidth: 0,
        }}
      >
        <ToolBlockIcon toolName={block.toolName} input={block.input} isError={isError} />
        <span style={{ color: isError ? "var(--danger)" : "var(--text)", fontFamily: "var(--font-mono)", fontWeight: 500, fontSize: 11.5, flexShrink: 0 }}>
          {block.toolName}
        </span>
        <span style={{ color: "var(--text-dim)", fontFamily: "var(--font-mono)", fontSize: 11.5, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {summary}
        </span>
        {duration !== undefined && (
          <span className="os-num" style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-dim)", flexShrink: 0 }}>{duration}s</span>
        )}
        <span
          className="os-num"
          style={{
            flexShrink: 0,
            fontFamily: "var(--font-mono)",
            fontSize: 11,
            fontWeight: 500,
            letterSpacing: "0.8px",
            color: isError ? "var(--danger)" : result ? "var(--accent)" : "var(--warning)",
          }}
        >
          {isError ? "ERR" : result ? "OK" : "RUN"}
        </span>
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="var(--text-dim)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, transform: expanded ? "rotate(180deg)" : "none", transition: CHEVRON_TRANSITION }}>
          <polyline points="2 3.5 5 6.5 8 3.5" />
        </svg>
      </button>

      {spawnedId && (
        <div style={{ borderTop: "1px solid var(--border)", padding: "4px 10px", fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-dim)", minWidth: 0 }}>
          spawned{" "}
          <span style={{ color: "var(--text-muted)", fontWeight: 600 }}>{spawnedId}</span>
          {spawnedCli ? ` · ${spawnedCli}` : ""}
        </div>
      )}

      {screens.length > 0 && <VibeScreenWall screens={screens} />}

      {text.trim().length > 0 && <PreformattedText text={text} isError={isError} />}

      {expanded && <PreformattedText text={inputText} />}
    </div>
  );
}

function TaskBatchList({ items }: { items: { name: string; agent: string; task: string }[] }) {
  return (
    <div style={{ borderTop: "1px solid var(--border)" }}>
      {items.map((item, index) => (
        <div
          key={`${index}-${item.name}`}
          style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "4px 10px", fontFamily: "var(--font-mono)", fontSize: 11, minWidth: 0 }}
        >
          <span style={{ color: "var(--text-muted)", fontWeight: 600, flexShrink: 0 }}>{item.name || `#${index + 1}`}</span>
          {item.agent && <span style={{ color: "var(--text-dim)", flexShrink: 0 }}>{item.agent}</span>}
          <span style={{ color: "var(--text-dim)", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.task}</span>
        </div>
      ))}
    </div>
  );
}

/** Plain pre-wrapped text: React already escapes it, so nothing is JSON-quoted. */
function PreformattedText({ text, isError }: { text: string; isError?: boolean }) {
  return (
    <pre
      style={{
        margin: 0,
        padding: "8px 10px",
        borderTop: "1px solid var(--border)",
        background: "var(--tool-bg)",
        color: isError ? "var(--danger)" : "var(--text-muted)",
        fontSize: 11.5,
        lineHeight: 1.55,
        maxHeight: 320,
        overflow: "auto",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
      }}
    >
      {text}
    </pre>
  );
}

function readTaskItems(input: unknown): { name: string; agent: string; task: string }[] | null {
  if (!isRecord(input) || !Array.isArray(input.tasks)) return null;
  const items = input.tasks.filter(isRecord).map((item) => ({
    name: typeof item.name === "string" ? item.name.trim() : "",
    agent: typeof item.agent === "string" ? item.agent : "",
    // The TUI's taskPreviewText: `task` only when it is a non-empty string,
    // otherwise the brief path (`??` would keep "" and hide the file).
    task: firstLine(item.task) || firstLine(item.taskFile),
  }));
  return items.length > 0 ? items : null;
}

function ToolCallBlock({ block, result, duration }: { block: ToolCallContent; result?: ToolResultMessage; duration?: number }) {
  const isMobile = useIsMobile();
  const normalizedToolName = block.toolName.toLowerCase();
  const isVibeTool = VIBE_TOOL_NAMES.some((name) => normalizedToolName === name || normalizedToolName.endsWith(`.${name}`));
  const taskItems = normalizedToolName === "task" || normalizedToolName.endsWith(".task")
    ? readTaskItems(block.input)
    : null;
  const isEditTool = normalizedToolName === "edit" ||
    normalizedToolName.startsWith("edit_") ||
    normalizedToolName.endsWith(".edit") ||
    normalizedToolName.endsWith("_edit") ||
    normalizedToolName.includes("str_replace") ||
    normalizedToolName.includes("replace_editor");
  const [expanded, setExpanded] = useState(isEditTool);
  const inputStr = JSON.stringify(block.input, null, 2);
  const isTodoTool = normalizedToolName === "todo" || normalizedToolName.endsWith(".todo") || normalizedToolName.endsWith("_todo");
  const isBashTool = normalizedToolName === "bash" || normalizedToolName.startsWith("bash ") || normalizedToolName.endsWith(".bash") || normalizedToolName.endsWith("_bash");
  const resultDiff = result && !result.isError ? getResultDiff(result) : null;
  // `present_files` carries its card data in `result.details`, which omp-web
  // already persists and streams. Recognized here rather than through the
  // extension's `renderResult`, because omp-web does not evaluate that hook —
  // the same way `todo` is handled below, so the card reads its data from the
  // one channel the transcript actually carries. `unwrapPresentFilesDetails`
  // also accepts the `xdev.inner` wrapper that a call made through the `xd://`
  // bridge lands in, so cards in transcripts recorded that way still render.
  const presentDetails = result && !result.isError
    ? unwrapPresentFilesDetails(result.details)
    : null;
  const todoPhases = isTodoTool ? getTodoPreviewPhases(block, result) : null;
  const diffStats = resultDiff
    ? resultDiff.text.split(/\r?\n/).reduce(
        (stats, line) => {
          if (line.startsWith("+") && !line.startsWith("+++")) stats.added += 1;
          if (line.startsWith("-") && !line.startsWith("---")) stats.removed += 1;
          return stats;
        },
        { added: 0, removed: 0 },
      )
    : null;

  const resultText = result ? getMessageText(result.content) : null;
  const resultIsEmpty = resultText === null ? false : (resultText.trim() === "(no output)" || resultText.trim() === "");
  const isError = result?.isError ?? false;

  if (isBashTool) {
    return (
      <ConsoleOutputPreview
        command={isRecord(block.input) && typeof block.input.command === "string" ? block.input.command : ""}
        output={resultText ?? ""}
        pending={!result}
        isError={isError}
        duration={duration}
        local={normalizedToolName.includes("(local)")}
      />
    );
  }

  if (isTodoTool && todoPhases) {
    return <TodoChecklistPreview phases={todoPhases} />;
  }

  if (presentDetails) {
    return <PresentFiles details={presentDetails} />;
  }

  if (isVibeTool) {
    return <VibeToolCard block={block} result={result} duration={duration} />;
  }

  const hasStructuredPreview = Boolean(todoPhases || resultDiff);
  const headerPreview = taskItems
    ? `${taskItems.length} ${taskItems.length === 1 ? "task" : "tasks"}`
    : getStructuredToolPreview(block, todoPhases);
  const toolStatus = result ? (isError ? "ERR" : "OK") : "RUN";

  return (
    <div
      style={{
        borderRadius: "var(--radius-control)",
        overflow: "hidden",
        fontSize: 12,
        border: isError ? "1px solid color-mix(in srgb, var(--danger) 45%, transparent)" : "1px solid var(--border)",
        background: isError ? "color-mix(in srgb, var(--danger) 5%, transparent)" : "var(--bg-subtle)",
      }}
    >

      <button
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          width: "100%",
          minHeight: isMobile ? 44 : undefined,
          padding: "5px 10px",
          background: "none",
          border: "none",
          color: "var(--text-muted)",
          cursor: "pointer",
          fontSize: 11.5,
          textAlign: "left",
          minWidth: 0,
        }}
      >
        <ToolBlockIcon toolName={block.toolName} input={block.input} isError={isError} />


        <span style={{ color: isError ? "var(--danger)" : "var(--text)", fontFamily: "var(--font-mono)", fontWeight: 500, fontSize: 11.5, flexShrink: 0 }}>
          {toolDisplayName(block.toolName, block.input)}
        </span>
        <span style={{ color: "var(--text-dim)", fontFamily: "var(--font-mono)", fontSize: 11.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, minWidth: 0 }}>
          {headerPreview}
        </span>
        {diffStats && (
          <span
            title={`${diffStats.added} lines added, ${diffStats.removed} lines removed`}
            aria-label={`${diffStats.added} lines added, ${diffStats.removed} lines removed`}
            style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0, fontFamily: "var(--font-mono)", fontSize: 11, fontVariantNumeric: "tabular-nums" }}
          >
            <span style={{ color: "var(--success)" }}>+{diffStats.added}</span>
            <span style={{ color: "var(--danger)" }}>−{diffStats.removed}</span>
          </span>
        )}
        {duration !== undefined && (
          <span className="os-num" style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-dim)", flexShrink: 0 }}>{duration}s</span>
        )}
        <span
          className="os-num"
          style={{
            flexShrink: 0,
            fontFamily: "var(--font-mono)",
            fontSize: 11,
            fontWeight: 500,
            letterSpacing: "0.8px",
            color: toolStatus === "OK" ? "var(--accent)" : toolStatus === "RUN" ? "var(--warning)" : "var(--danger)",
          }}
        >
          {toolStatus}
        </span>
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="var(--text-dim)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, transform: expanded ? "rotate(180deg)" : "none", transition: CHEVRON_TRANSITION }}>
          <polyline points="2 3.5 5 6.5 8 3.5" />
        </svg>
      </button>

      {resultDiff && (
        <div style={{ maxHeight: expanded ? 560 : 260, overflowY: "auto", overflowX: "hidden", borderTop: "1px solid var(--border)" }}>
          <PairedDiffResult diff={resultDiff} />
        </div>
      )}

      {taskItems && <TaskBatchList items={taskItems} />}

      {result && isError && (
        <PairedResult text={resultText ?? ""} isEmpty={resultIsEmpty} isError />
      )}

      {/* Batch task cards keep the raw call reachable even if a result ever carried a diff. */}
      {expanded && (!hasStructuredPreview || taskItems !== null) && (
        <pre
          style={{
            margin: 0,
            padding: "8px 10px",
            color: "var(--text-muted)",
            fontSize: 11.5,
            lineHeight: 1.55,
            overflow: "auto",
            background: "var(--tool-bg)",
            borderTop: "1px solid var(--border)",
            whiteSpace: "pre-wrap",
            wordBreak: "break-all",
          }}
        >
          {inputStr}
        </pre>
      )}

      {expanded && result && !hasStructuredPreview && !isError && (
        <PairedResult
          text={resultText ?? ""}
          isEmpty={resultIsEmpty}
          isError={false}
        />
      )}
    </div>
  );
}
type ToolIconKind = "read" | "write" | "glob" | "grep" | "edit" | "bash" | "todo" | "eval" | "task" | "browser" | "image" | "mcp" | "generic";

const TOOL_ICON_COLORS: Record<ToolIconKind, string> = {
  read: "var(--accent)",
  write: "var(--warning)",
  glob: "var(--accent-hover)",
  grep: "var(--accent)",
  edit: "var(--warning)",
  bash: "var(--success)",
  todo: "var(--warning)",
  eval: "var(--accent-hover)",
  task: "var(--accent)",
  browser: "var(--accent-hover)",
  image: "var(--success)",
  mcp: "var(--violet)",
  generic: "var(--text-dim)",
};

function toolNameHasPart(toolName: string, part: string): boolean {
  const normalized = toolName.trim().toLowerCase();
  return normalized === part ||
    normalized.endsWith(`.${part}`) ||
    normalized.endsWith(`_${part}`) ||
    normalized.split(/[.\s:_-]+/).includes(part);
}

function getToolIconKind(toolName: string, input?: Record<string, unknown>): ToolIconKind {
  const normalized = toolName.trim().toLowerCase();
  const device = xdDeviceName(toolName, input);
  if (isMCPToolName(normalized) || (device !== null && isMCPToolName(device.toLowerCase()))) return "mcp";
  if (normalized.includes("str_replace") || normalized.includes("replace_editor") || toolNameHasPart(normalized, "edit")) return "edit";
  if (toolNameHasPart(normalized, "read") || toolNameHasPart(normalized, "cat")) return "read";
  if (toolNameHasPart(normalized, "write") || toolNameHasPart(normalized, "save")) return "write";
  if (toolNameHasPart(normalized, "glob") || toolNameHasPart(normalized, "find")) return "glob";
  if (toolNameHasPart(normalized, "grep") || toolNameHasPart(normalized, "search")) return "grep";
  if (toolNameHasPart(normalized, "bash") || toolNameHasPart(normalized, "shell") || toolNameHasPart(normalized, "exec")) return "bash";
  if (toolNameHasPart(normalized, "todo")) return "todo";
  if (toolNameHasPart(normalized, "eval")) return "eval";
  if (toolNameHasPart(normalized, "task") || toolNameHasPart(normalized, "agent")) return "task";
  if (toolNameHasPart(normalized, "vibe")) return "task";
  if (toolNameHasPart(normalized, "browser") || toolNameHasPart(normalized, "web_search") || toolNameHasPart(normalized, "fetch")) return "browser";
  if (toolNameHasPart(normalized, "image") || toolNameHasPart(normalized, "inspect_image")) return "image";
  return "generic";
}

function ToolBlockIcon({ toolName, input, isError }: { toolName: string; input?: Record<string, unknown>; isError: boolean }) {
  const kind = getToolIconKind(toolName, input);
  const color = isError ? "var(--danger)" : TOOL_ICON_COLORS[kind];

  return (
    <span
      aria-hidden="true"
      data-tool-icon={kind}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 14,
        height: 14,
        flexShrink: 0,
        color,
      }}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round">
        <ToolIconGlyph kind={kind} />
      </svg>
    </span>
  );
}

function ToolIconGlyph({ kind }: { kind: ToolIconKind }) {
  switch (kind) {
    case "read":
      return (
        <>
          <path d="M2.75 1.75h5.5l3 3v7.5h-8.5V1.75Z" />
          <path d="M8.25 1.75v3h3" />
          <path d="M4.2 9.1c1.1-1.4 3.6-1.4 4.7 0-1.1 1.4-3.6 1.4-4.7 0Z" />
          <circle cx="6.55" cy="9.1" r="0.7" fill="currentColor" stroke="none" />
        </>
      );
    case "write":
      return (
        <>
          <path d="M2.75 1.75h5.5l3 3v7.5h-8.5V1.75Z" />
          <path d="M8.25 1.75v3h3" />
          <path d="M6.55 6.25v4.15m-1.7-1.55 1.7 1.7 1.7-1.7" />
        </>
      );
    case "glob":
      return (
        <>
          <path d="M1.75 4.5A1.25 1.25 0 0 1 3 3.25h2.25l1.35 1.35h4.4A1.25 1.25 0 0 1 12.25 5.85v5.1A1.25 1.25 0 0 1 11 12.2H3a1.25 1.25 0 0 1-1.25-1.25V4.5Z" />
          <path d="M9 7.1v3.8M7.1 9h3.8M7.65 7.65l2.7 2.7m0-2.7-2.7 2.7" />
        </>
      );
    case "grep":
      return (
        <>
          <circle cx="5.9" cy="5.9" r="3.25" />
          <path d="m8.35 8.35 3.25 3.25" />
          <path d="M4.6 5.2h2.5M4.6 6.8h1.7" />
        </>
      );
    case "edit":
      return (
        <>
          <path d="M2.75 1.75h5.5l3 3v7.5h-8.5V1.75Z" />
          <path d="M8.25 1.75v3h3" />
          <path d="m4.45 10.55 4.75-4.75 1.45 1.45-4.75 4.75-1.95.5.5-1.95Z" />
          <path d="m8.45 6.55 1.45 1.45" />
        </>
      );
    case "bash":
      return (
        <>
          <rect x="1.5" y="2.1" width="11" height="9.8" rx="1.3" />
          <path d="m4 5.2 1.8 1.8L4 8.8M7.2 8.8h2.3" />
        </>
      );
    case "todo":
      return (
        <>
          <path d="M5.5 3.25h7M5.5 7h7M5.5 10.75h7" />
          <path d="m1.5 3.1 1 1 1.7-1.9M1.5 6.85l1 1 1.7-1.9M1.5 10.6l1 1 1.7-1.9" />
        </>
      );
    case "eval":
      return (
        <>
          <path d="m5 2.5-3 4.5 3 4.5M9 2.5l3 4.5-3 4.5M7.8 2 6.2 12" />
        </>
      );
    case "task":
      return (
        <>
          <circle cx="3.1" cy="3.2" r="1.25" />
          <circle cx="10.9" cy="3.2" r="1.25" />
          <circle cx="10.9" cy="10.8" r="1.25" />
          <path d="M4.35 3.2h2.1a2.9 2.9 0 0 1 2.9 2.9v3.45" />
          <path d="M9.35 3.2h-1.1" />
        </>
      );
    case "browser":
      return (
        <>
          <circle cx="7" cy="7" r="5.2" />
          <path d="M1.9 7h10.2M7 1.8c1.45 1.4 2.2 3.15 2.2 5.2S8.45 10.8 7 12.2C5.55 10.8 4.8 9.05 4.8 7S5.55 3.2 7 1.8Z" />
        </>
      );
    case "image":
      return (
        <>
          <rect x="1.75" y="2.25" width="10.5" height="9.5" rx="1.15" />
          <circle cx="4.8" cy="5.1" r="1" />
          <path d="m2.6 10 2.6-2.7 1.8 1.8 1.45-1.45 2.95 2.95" />
        </>
      );
    case "mcp":
      return (
        <>
          <path d="M8.35 4.15a0.5 0.5 0 0 0 0 0.7l0.8 0.8a0.5 0.5 0 0 0 0.7 0l1.89-1.89a3 3 0 0 1-3.97 3.97l-3.46 3.46a1.06 1.06 0 0 1-1.5-1.5l3.46-3.46a3 3 0 0 1 3.97-3.97l-1.88 1.88z" />
        </>
      );
    case "generic":
      return (
        <>
          <rect x="1.75" y="2" width="10.5" height="10" rx="1.3" />
          <path d="M4.35 5h5.3M4.35 7.35h3.8M4.35 9.7h4.6" />
        </>
      );
  }
}

type TodoPreviewStatus = "pending" | "in_progress" | "completed" | "abandoned" | "blocked";

interface TodoPreviewTask {
  content: string;
  status: TodoPreviewStatus;
  blocker?: string;
}

interface TodoPreviewPhase {
  name: string;
  tasks: TodoPreviewTask[];
}

function getTodoPreviewPhases(block: ToolCallContent, result?: ToolResultMessage): TodoPreviewPhase[] | null {
  const details = result?.details;
  if (isRecord(details) && Array.isArray(details.phases)) {
    const phases = details.phases.flatMap((phase): TodoPreviewPhase[] => {
      if (!isRecord(phase) || typeof phase.name !== "string" || !Array.isArray(phase.tasks)) return [];
      const tasks = phase.tasks.flatMap((task): TodoPreviewTask[] => {
        if (!isRecord(task) || typeof task.content !== "string" || !isTodoPreviewStatus(task.status)) return [];
        return [{ content: task.content, status: task.status, blocker: typeof task.blocker === "string" ? task.blocker : undefined }];
      });
      return tasks.length > 0 ? [{ name: phase.name, tasks }] : [];
    });
    if (phases.length > 0) return phases;
  }

  const input = block.input;
  if (!isRecord(input) || !Array.isArray(input.list)) return null;
  const phases = input.list.flatMap((phase): TodoPreviewPhase[] => {
    if (!isRecord(phase) || typeof phase.phase !== "string" || !Array.isArray(phase.items)) return [];
    const tasks = phase.items
      .filter((item): item is string => typeof item === "string")
      .map((content) => ({ content, status: "pending" as const }));
    return tasks.length > 0 ? [{ name: phase.phase, tasks }] : [];
  });
  return phases.length > 0 ? phases : null;
}

function isTodoPreviewStatus(value: unknown): value is TodoPreviewStatus {
  return value === "pending" || value === "in_progress" || value === "completed" || value === "abandoned" || value === "blocked";
}

function TodoChecklistPreview({ phases }: { phases: TodoPreviewPhase[] }) {
  const totalTasks = phases.reduce((sum, phase) => sum + phase.tasks.length, 0);
  const completedTasks = phases.reduce(
    (sum, phase) => sum + phase.tasks.filter((task) => task.status === "completed").length,
    0,
  );

  return (
    <div
      className="todo-checklist-preview"
      role="list"
      aria-label={`Todo ${totalTasks} tasks`}
      style={{ borderRadius: "var(--radius-control)", background: "var(--bg-subtle)", padding: "0 12px 10px" }}
    >
      <div className="todo-checklist-header" style={{ background: "transparent", margin: "0 0 8px", padding: 0, fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.6px", textTransform: "uppercase" }}>
        <svg className="todo-checklist-icon" width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true" style={{ color: "var(--text-dim)" }}>
          <path d="M5.5 3.25h7M5.5 7h7M5.5 10.75h7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          <path d="m1.5 3.1 1 1 1.7-1.9M1.5 6.85l1 1 1.7-1.9M1.5 10.6l1 1 1.7-1.9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="todo-checklist-title" style={{ color: "var(--text-muted)", fontWeight: 500, fontSize: 11, letterSpacing: "0.6px", textTransform: "uppercase" }}>Todo</span>
        <span className="todo-checklist-count os-num" style={{ fontSize: 11, fontWeight: 400 }}>{totalTasks} {totalTasks === 1 ? "task" : "tasks"}</span>
        {completedTasks > 0 && completedTasks < totalTasks && (
          <span className="todo-checklist-progress os-num" style={{ fontSize: 11 }}>{completedTasks}/{totalTasks}</span>
        )}
      </div>
      <div className="todo-checklist-body">
        {phases.map((phase, phaseIndex) => (
          <div key={`${phase.name}-${phaseIndex}`} className="todo-checklist-phase">
            {phases.length > 1 && <div className="todo-checklist-phase-name">{phase.name}</div>}
            {phase.tasks.map((task, taskIndex) => (
              <TodoChecklistRow key={`${task.content}-${taskIndex}`} task={task} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function TodoChecklistRow({ task }: { task: TodoPreviewTask }) {
  const completed = task.status === "completed";
  const abandoned = task.status === "abandoned";
  const active = task.status === "in_progress";
  const blocked = task.status === "blocked";
  const marker = completed ? "✓" : abandoned ? "×" : blocked ? "!" : active ? "›" : "";
  const statusClass = completed
    ? "is-completed"
    : abandoned
    ? "is-abandoned"
    : blocked
    ? "is-blocked"
    : active
    ? "is-active"
    : "is-pending";

  return (
    <div
      role="listitem"
      aria-label={`${task.status}: ${task.content}`}
      className={`todo-checklist-row ${statusClass}`}
    >
      <span aria-hidden="true" className="todo-checklist-marker" style={{ borderRadius: "var(--radius-control)" }}>
        {marker}
      </span>
      <span className="todo-checklist-content">
        {task.content}
        {blocked && task.blocker ? <span className="todo-checklist-blocker"> ({task.blocker})</span> : null}
      </span>
    </div>
  );
}

function ConsoleOutputPreview({
  command,
  output,
  pending,
  isError,
  duration,
  local,
}: {
  command: string;
  output: string;
  pending: boolean;
  isError: boolean;
  duration?: number;
  local?: boolean;
}) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const mode = useAnimationMode();
  const normalizedLines = normalizeCustomPanelLines(output.split(/\r?\n/));
  const outputLines = normalizedLines.length === 1 && normalizedLines[0] === "" ? [] : normalizedLines;
  const statusLabel = pending ? t("chat.runningCommand") : isError ? "failed" : "";

  return (
    <div className={`shell-output-preview${isError ? " is-error" : ""}`} style={{ borderRadius: "var(--radius-control)", boxShadow: "none", background: "var(--tool-bg)" }}>
      <div className="shell-command-line">
        <span className="shell-command-prompt" aria-hidden="true" style={{ fontSize: 12 }}>$</span>
        <CodeHighlighter
          className="shell-command-code"
          language="bash"
          style={isDark ? vscDarkPlus : vs}
          PreTag="span"
          CodeTag="span"
          wrapLongLines
          customStyle={{
            flex: 1,
            minWidth: 0,
            margin: 0,
            padding: 0,
            border: "none",
            overflow: "visible",
            background: "transparent",
            color: "var(--text)",
            fontFamily: "var(--font-mono)",
            fontSize: 13,
            lineHeight: 1.55,
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
          }}
          codeTagProps={{ style: { fontFamily: "var(--font-mono)" } }}
        >
          {command || " "}
        </CodeHighlighter>
        {local && <span className="shell-local-label">local</span>}
      </div>

      <div className="shell-output-panel">
        <div className="shell-output-divider">
          <span className="shell-output-label" style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase" }}>Output</span>
          {statusLabel && <span className={`shell-output-status${isError ? " is-error" : pending ? " is-pending" : ""}`} style={{ fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.8px", textTransform: "uppercase" }}>{statusLabel}</span>}
        </div>
        <div className="shell-output-body" aria-live={pending ? "polite" : undefined}>
          {outputLines.length === 0 && !pending && (
            <span className="shell-output-empty">{t("i18n.noOutput")}</span>
          )}
          {outputLines.map((line, lineIndex) => {
            const plainLine = stripAnsi(line).trimStart();
            const lineClass = isError || /^(?:error|fatal|failed|failure|✖|x\b)/i.test(plainLine)
              ? "is-error"
              : /^(?:warning|warn|!)/i.test(plainLine)
              ? "is-warning"
              : /^(?:success|passed|ok\b|✓|\+)/i.test(plainLine)
              ? "is-success"
              : "";
            return (
              <div key={lineIndex} className={`shell-output-line ${lineClass}`.trim()}>
                {parseAnsiLine(line).map((segment, segmentIndex) => (
                  Object.keys(segment.style).length > 0
                    ? <span key={segmentIndex} style={segment.style}>{segment.text}</span>
                    : <span key={segmentIndex}>{segment.text}</span>
                ))}
                {line === "" ? "\u00a0" : null}
              </div>
            );
          })}
          {pending && (
            <motion.span
              style={{ display: "inline-block", color: "var(--accent)" }}
              animate={mode === "off" ? undefined : { opacity: [1, 0.35, 1] }}
              transition={PULSE_TRANSITION}
              aria-label={t("chat.runningCommand")}
            >▋</motion.span>
          )}
        </div>
      </div>

      {duration !== undefined && (
        <div className="shell-output-footer">{duration}s</div>
      )}
    </div>
  );
}


function getStructuredToolPreview(block: ToolCallContent, phases: TodoPreviewPhase[] | null): string {
  if (phases) {
    const tasks = phases.flatMap((phase) => phase.tasks);
    const completed = tasks.filter((task) => task.status === "completed" || task.status === "abandoned").length;
    return `${completed}/${tasks.length} tasks`;
  }
  return getToolPreview(block);
}

interface ResultDiff {
  text: string;
}

function PairedDiffResult({ diff }: {
  diff: ResultDiff;
}) {
  return (
    <div
      style={{
        borderTop: "1px solid var(--border)",
        background: "var(--tool-bg)",
      }}
    >
      <SplitPatchView text={diff.text} />
    </div>
  );
}

function SplitPatchView({ text }: { text: string }) {
  const { t } = useI18n();
  const files = useMemo(() => parseUnifiedPatch(text), [text]);
  if (!files) return <PatchTextView text={text} />;
  const showFileHeaders = files.length > 1;

  return (
    <div style={{ background: "transparent" }}>
      {files.map((file, fileIndex) => (
        <div
          key={fileIndex}
          style={{
            minWidth: 0,
            borderTop: fileIndex === 0 ? "none" : "1px solid var(--border)",
            fontFamily: "var(--font-mono)",
            fontSize: 12,
            lineHeight: 1.55,
          }}
        >
          {showFileHeaders && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
                position: "sticky",
                top: 0,
                zIndex: 1,
                background: "var(--bg-panel)",
                borderBottom: "1px solid var(--border)",
              }}
            >
               <SplitDiffHeader title={file.oldPath || t("i18n.before")} side="left" />
               <SplitDiffHeader title={file.newPath || t("i18n.after")} side="right" />
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)" }}>
            {file.rows.map((row, rowIndex) => {
              if (row.type === "hunk") {
                return null;
              }

              return (
                <div key={rowIndex} style={{ display: "contents" }}>
                  <SplitDiffCellView cell={row.left} side="left" />
                  <SplitDiffCellView cell={row.right} side="right" />
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function SplitDiffHeader({ title, side }: { title: string; side: "left" | "right" }) {
  return (
    <div
      title={title}
      style={{
        padding: "5px 10px",
        color: "var(--text-dim)",
        fontFamily: "var(--font-mono)",
        fontSize: 11,
        letterSpacing: "0.6px",
        textTransform: "uppercase",
        borderRight: side === "left" ? "1px solid var(--border)" : "none",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      }}
    >
      {title}
    </div>
  );
}

function SplitDiffCellView({ cell, side }: { cell: SplitDiffCell; side: "left" | "right" }) {
  const bg =
    cell.type === "added"
      ? "color-mix(in srgb, var(--success) 12%, transparent)"
      : cell.type === "removed"
      ? "color-mix(in srgb, var(--danger) 13%, transparent)"
      : cell.type === "empty"
      ? "var(--bg-subtle)"
      : "transparent";
  const marker =
    cell.type === "added" ? "+" : cell.type === "removed" ? "-" : " ";
  const markerColor =
    cell.type === "added" ? "var(--success)" : cell.type === "removed" ? "var(--danger)" : "var(--text-dim)";

  return (
    <div
      style={{
        display: "flex",
        minWidth: 0,
        background: bg,
        borderRight: side === "left" ? "1px solid var(--border)" : "none",
      }}
    >
      <span
        style={{
          width: 42,
          padding: "0 6px",
          textAlign: "right",
          color: "var(--text-dim)",
          userSelect: "none",
          background: "var(--bg-panel)",
          borderRight: "1px solid var(--border)",
          flexShrink: 0,
        }}
      >
        {cell.lineNo ?? ""}
      </span>
      <span
        style={{
          width: 18,
          padding: "0 5px",
          color: markerColor,
          userSelect: "none",
          fontWeight: cell.type === "context" || cell.type === "empty" ? 400 : 700,
          flexShrink: 0,
        }}
      >
        {marker}
      </span>
      <span
        style={{
          flex: 1,
          minWidth: 0,
          padding: "0 10px 0 0",
          color: cell.type === "empty" ? "var(--text-dim)" : "var(--text)",
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
        }}
      >
        {cell.text || "\u00a0"}
      </span>
    </div>
  );
}

function PatchTextView({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);

  return (
    <div style={{ fontFamily: "var(--font-mono)", fontSize: 12, lineHeight: 1.55, minWidth: 0 }}>
      {lines.map((line, i) => {
        const kind =
          line.startsWith("@@") ? "hunk" :
          line.startsWith("+") && !line.startsWith("+++") ? "added" :
          line.startsWith("-") && !line.startsWith("---") ? "removed" :
          "context";
        const bg =
          kind === "added" ? "color-mix(in srgb, var(--success) 12%, transparent)" :
          kind === "removed" ? "color-mix(in srgb, var(--danger) 13%, transparent)" :
          kind === "hunk" ? "color-mix(in srgb, var(--text-muted) 12%, transparent)" :
          "transparent";
        const color =
          kind === "added" ? "var(--success)" :
          kind === "removed" ? "var(--danger)" :
          kind === "hunk" ? "var(--text-dim)" :
          "var(--text)";

        return (
          <div
            key={i}
            style={{
              display: "flex",
              background: bg,
              borderLeft: kind === "added"
                ? "3px solid var(--success)"
                : kind === "removed"
                ? "3px solid var(--danger)"
                : kind === "hunk"
                ? "3px solid var(--border-strong)"
                : "3px solid transparent",
            }}
          >
            <span
              style={{
                width: 48,
                padding: "0 8px",
                color: "var(--text-dim)",
                background: "var(--bg-panel)",
                borderRight: "1px solid var(--border)",
                textAlign: "right",
                userSelect: "none",
                flexShrink: 0,
              }}
            >
              {i + 1}
            </span>
            <span style={{ padding: "0 10px", whiteSpace: "pre-wrap", overflowWrap: "anywhere", color }}>
              {line || "\u00a0"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function getResultDiff(result: ToolResultMessage): ResultDiff | null {
  const details = (result as ToolResultMessage & { details?: unknown }).details;
  if (!isRecord(details)) return null;

  const patch = typeof details.patch === "string" ? details.patch : null;
  if (patch) return { text: patch };

  const diff = typeof details.diff === "string" ? details.diff : null;
  if (diff) return { text: diff };

  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function PairedResult({ text, isEmpty, isError }: {
  text: string;
  isEmpty: boolean;
  isError: boolean;
}) {
  const { t } = useI18n();
  return (
    <div
      style={{
        borderTop: `1px solid ${isError ? "color-mix(in srgb, var(--danger) 30%, transparent)" : "var(--border)"}`,
        background: isError ? "color-mix(in srgb, var(--danger) 4%, transparent)" : "var(--bg-subtle)",
      }}
    >
      <pre
        style={{
          margin: 0,
          padding: "8px 10px",
          color: isError ? "var(--danger)" : (isEmpty ? "var(--text-dim)" : "var(--text-muted)"),
          fontSize: 11.5,
          lineHeight: 1.55,
          overflow: "auto",
          maxHeight: 400,
          background: "var(--tool-bg)",
          whiteSpace: "pre-wrap",
          wordBreak: "break-all",
          fontStyle: isEmpty ? "italic" : "normal",
          opacity: isEmpty ? 0.6 : 1,
        }}
      >
         {isEmpty ? t("i18n.noOutput") : text}
      </pre>
    </div>
  );
}

function CompactionMessageView({ message }: { message: CustomMessage }) {
  const { t } = useI18n();
  const summary = getMessageText(message.content);
  const parsedSummary = useMemo(() => parseCompactionSummary(summary), [summary]);
  const time = formatTime(message.timestamp);

  return (
    <div style={{ marginBottom: 18 }}>
      <div
        style={{
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-control)",
          overflow: "hidden",
          background: "var(--bg-panel)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "5px 10px",
            borderBottom: "1px solid var(--border)",
            background: "var(--bg-subtle)",
            color: "var(--text-muted)",
            fontFamily: "var(--font-mono)",
            fontSize: 11,
            fontWeight: 500,
            letterSpacing: "0.6px",
            textTransform: "uppercase",
          }}
        >
          <span>compaction</span>
          {time && <span className="os-num" style={{ marginLeft: "auto", color: "var(--text-dim)", fontSize: 11, letterSpacing: "0.4px" }}>{time}</span>}
        </div>

        <div style={{ padding: "12px 14px" }}>
          <div style={{ fontFamily: "var(--font-display)", color: "var(--text)", fontSize: 18, fontWeight: 300, lineHeight: 1.25, letterSpacing: "-0.2px" }}>
             {t("i18n.conversationCompacted")}
          </div>
          <div style={{ marginTop: 4, marginBottom: 10, color: "var(--text-muted)", fontSize: 12.5, lineHeight: 1.5 }}>
             {t("i18n.compactionDescription")}
          </div>
          {parsedSummary.body ? (
            <MarkdownBody className="markdown-compaction-message">{parsedSummary.body}</MarkdownBody>
          ) : (
             <span style={{ color: "var(--text-dim)", fontSize: 12 }}>{t("i18n.noSummary")}</span>
          )}
          <CompactionFileMetadata readFiles={parsedSummary.readFiles} modifiedFiles={parsedSummary.modifiedFiles} />
        </div>
      </div>
    </div>
  );
}

function CompactionFileMetadata({ readFiles, modifiedFiles }: { readFiles: string[]; modifiedFiles: string[] }) {
  const { t } = useI18n();
  const total = readFiles.length + modifiedFiles.length;
  if (total === 0) return null;

  const parts = [];
  if (readFiles.length > 0) parts.push(`${readFiles.length} read`);
  if (modifiedFiles.length > 0) parts.push(`${modifiedFiles.length} modified`);

  return (
    <details className="compaction-file-details">
       <summary>{t("i18n.fileContext", { details: parts.join(", ") })}</summary>
       {modifiedFiles.length > 0 && <CompactionFileList title={t("i18n.modifiedFiles")} files={modifiedFiles} />}
       {readFiles.length > 0 && <CompactionFileList title={t("i18n.readFiles")} files={readFiles} />}
    </details>
  );
}

function CompactionFileList({ title, files }: { title: string; files: string[] }) {
  return (
    <div className="compaction-file-section">
      <div className="compaction-file-title">{title}</div>
      <ul className="compaction-file-list">
        {files.map((file) => (
          <li key={file}>{file}</li>
        ))}
      </ul>
    </div>
  );
}

/** Inline image attachments of a custom message. */
function MessageImages({ images, marginBottom }: { images: ImageContent[]; marginBottom?: number }) {
  const { t } = useI18n();
  if (images.length === 0) return null;
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: marginBottom ?? 0 }}>
      {images.map((img, i) => {
        const src = renderableImageSource(img);
        if (!src) return <UnavailableImage key={i} t={t} />;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={i}
            src={src}
            alt=""
            style={{ maxWidth: 240, maxHeight: 240, borderRadius: "var(--radius-control)", objectFit: "contain", display: "block", border: "1px solid var(--border)" }}
          />
        );
      })}
    </div>
  );
}

/** Capture warnings recorded next to a background result, per job and globally. */
function getArtifactErrors(details: unknown): string[] {
  if (!isRecord(details)) return [];
  const errors: string[] = [];
  const collect = (meta: unknown) => {
    if (!isRecord(meta) || typeof meta.artifactError !== "string" || errors.includes(meta.artifactError)) return;
    errors.push(meta.artifactError);
  };
  collect(details.meta);
  if (Array.isArray(details.jobs)) {
    for (const job of details.jobs) if (isRecord(job)) collect(job.meta);
  }
  return errors;
}

function BackgroundResultView({ message, cwd, onOpenFile }: { message: CustomMessage; cwd?: string; onOpenFile?: (filePath: string) => void }) {
  const time = formatTime(message.timestamp);
  const text = getMessageText(message.content).trim();
  const images = getMessageImages(message.content);
  const artifactErrors = getArtifactErrors(message.details);

  return (
    <div style={{ marginBottom: 18 }}>
      <div
        style={{
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-control)",
          overflow: "hidden",
          background: "var(--bg-panel)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "5px 10px",
            background: "var(--bg-subtle)",
            borderBottom: "1px solid var(--border)",
            color: "var(--text-muted)",
            fontFamily: "var(--font-mono)",
            fontSize: 11,
            fontWeight: 500,
            letterSpacing: "0.6px",
            textTransform: "uppercase",
          }}
        >
          <span>Background result</span>
          {time && <span className="os-num" style={{ marginLeft: "auto", color: "var(--text-dim)", fontSize: 11, letterSpacing: "0.4px" }}>{time}</span>}
        </div>
        {(images.length > 0 || text.length > 0) && (
          <div style={{ borderTop: "1px solid var(--border)", padding: "6px 9px" }}>
            <MessageImages images={images} marginBottom={text ? 8 : 0} />
            {/* Markdown: rehype drops the <system-notice> wrapper the harness wraps around the body. */}
            {text.length > 0 && <MarkdownBody className="markdown-custom-message" cwd={cwd} onOpenFile={onOpenFile}>{text}</MarkdownBody>}
          </div>
        )}
        {artifactErrors.map((error) => (
          <div key={error} style={{ borderTop: "1px solid var(--border)", padding: "4px 10px", color: "var(--warning)", fontSize: 11 }}>
            Full output was not saved completely (artifact {error} failed)
          </div>
        ))}
      </div>
    </div>
  );
}

function CustomMessageView({ message, cwd, onOpenFile }: { message: CustomMessage; cwd?: string; onOpenFile?: (filePath: string) => void }) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const isHiddenDisplay = message.display === false;
  const [contentExpanded, setContentExpanded] = useState(!isHiddenDisplay);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = getMessageText(message.content);
  const images = getMessageImages(message.content);
  const hasDetails = message.details !== undefined;
  const detailsText = hasDetails ? safeJson(message.details) : "";
  const title = formatCustomType(message.customType);
  const time = formatTime(message.timestamp);

  const copyContent = () => {
    copyText(text || detailsText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div style={{ marginBottom: 18 }}>
      <div
        style={{
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-control)",
          overflow: "hidden",
          background: isHiddenDisplay ? "var(--bg-subtle)" : "var(--bg-panel)",
          opacity: isHiddenDisplay && !contentExpanded ? 0.82 : 1,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "5px 10px",
            borderBottom: "1px solid var(--border)",
            background: "var(--bg-subtle)",
            color: "var(--text-muted)",
            fontFamily: "var(--font-mono)",
            fontSize: 11,
            fontWeight: 500,
            letterSpacing: "0.6px",
            textTransform: "uppercase",
          }}
        >
          <span>{title}</span>
           {isHiddenDisplay && <span style={{ color: "var(--text-dim)", fontSize: 11 }}>{t("i18n.hiddenExtensionMessage")}</span>}
          {time && <span className="os-num" style={{ marginLeft: "auto", color: "var(--text-dim)", fontSize: 11, letterSpacing: "0.4px" }}>{time}</span>}
        </div>

        {contentExpanded ? (
          <div style={{ padding: "6px 9px" }}>
            <MessageImages images={images} marginBottom={text ? 8 : 0} />
             {text ? <MarkdownBody className="markdown-custom-message" cwd={cwd} onOpenFile={onOpenFile}>{text}</MarkdownBody> : <span style={{ color: "var(--text-dim)", fontSize: 12 }}>{t("i18n.noMessage")}</span>}
          </div>
        ) : (
          <button
            onClick={() => setContentExpanded(true)}
            style={{
              display: "flex",
              alignItems: "center",
              width: "100%",
              minHeight: isMobile ? 44 : undefined,
              padding: "8px 10px",
              border: "none",
              background: "transparent",
              color: "var(--text-dim)",
              cursor: "pointer",
              fontSize: 12,
              textAlign: "left",
            }}
          >
             {text ? previewText(text) : t("i18n.showExtensionMessage")}
          </button>
        )}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "4px 9px",
            borderTop: "1px solid var(--border)",
            background: "var(--bg-subtle)",
          }}
        >
          {text || detailsText ? (
            <button
              onClick={copyContent}
              style={{
                minHeight: isMobile ? 44 : undefined,
                padding: isMobile ? "0 8px" : "3px 7px",
                border: "none",
                background: "none",
                color: copied ? "var(--accent)" : "var(--text-dim)",
                cursor: "pointer",
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                letterSpacing: "0.6px",
                textTransform: "uppercase",
              }}
            >
               {copied ? t("i18n.copied") : t("i18n.copy")}
            </button>
          ) : null}
          {(hasDetails || isHiddenDisplay) && (
            <button
              onClick={() => {
                if (isHiddenDisplay) setContentExpanded((v) => !v);
                else setDetailsExpanded((v) => !v);
              }}
              style={{
                marginLeft: "auto",
                minHeight: isMobile ? 44 : undefined,
                padding: isMobile ? "0 8px" : "3px 7px",
                border: "none",
                background: "none",
                color: "var(--text-dim)",
                cursor: "pointer",
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                letterSpacing: "0.6px",
                textTransform: "uppercase",
              }}
            >
              {isHiddenDisplay
                 ? (contentExpanded ? t("i18n.collapse") : t("i18n.expand"))
                 : (detailsExpanded ? t("i18n.hideDetails") : t("i18n.showDetails"))}
            </button>
          )}
        </div>

        {hasDetails && ((isHiddenDisplay && contentExpanded) || (!isHiddenDisplay && detailsExpanded)) && (
          <pre
            style={{
              margin: 0,
              padding: "9px 10px",
              borderTop: "1px solid var(--border)",
              background: "var(--bg)",
              color: "var(--text-muted)",
              fontSize: 12,
              lineHeight: 1.5,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              maxHeight: 360,
              overflow: "auto",
              fontFamily: "var(--font-mono)",
            }}
          >
            {detailsText}
          </pre>
        )}
      </div>
    </div>
  );
}

function getMessageText(content: CustomMessage["content"] | UserMessage["content"]): string {
  if (typeof content === "string") return content;
  // A recorded message can carry a null/odd content; never throw in the transcript.
  if (!Array.isArray(content)) return "";
  return content
    .filter((b): b is TextContent => b.type === "text")
    .map((b) => b.text)
    .join("\n");
}

function getMessageImages(content: CustomMessage["content"] | UserMessage["content"]): ImageContent[] {
  if (!Array.isArray(content)) return [];
  return content.filter((b): b is ImageContent => b.type === "image");
}

function imageSource(img: ImageContent): string {
  const flat = img as unknown as { data?: string; mimeType?: string };
  if (img.source) {
    return img.source.type === "base64"
      ? `data:${img.source.media_type};base64,${img.source.data}`
      : img.source.url ?? "";
  }
  return flat.data ? `data:${flat.mimeType};base64,${flat.data}` : "";
}

/**
 * Die Quelle, die der Browser wirklich anzeigen kann — oder `null`.
 *
 * Zwei Faelle aus einem Transkript sind kein Bild: ein unaufgeloester
 * Blob-Verweis (`blob:sha256:…`; die Bytes liegen nicht in der Nachricht) und
 * ein Datenblock ueber der Grenze, die der Server pro Bild annimmt. Ein
 * `<img>` mit so einer Quelle zeigt nur ein kaputtes Bildsymbol; der Aufrufer
 * schreibt stattdessen `chat.imageUnavailable`.
 */
function renderableImageSource(img: ImageContent): string | null {
  const src = imageSource(img);
  if (!src) return null;
  if (!src.startsWith("data:")) return src;
  const marker = ";base64,";
  const at = src.indexOf(marker);
  if (at === -1) return src;
  const data = src.slice(at + marker.length);
  if (data.startsWith("blob:sha256:")) return null;
  const bytes = getBase64DecodedByteLength(data);
  return bytes !== null && bytes <= MAX_ATTACHED_IMAGE_BYTES ? src : null;
}

/** Der Platzhalter anstelle eines Bildes, dessen Bytes fehlen oder zu gross sind. */
function UnavailableImage({ t }: { t: (key: string) => string }) {
  return (
    <span
      role="img"
      aria-label={t("chat.imageUnavailable")}
      style={{ display: "inline-flex", alignItems: "center", padding: "3px 8px", border: "1px dashed var(--border)", borderRadius: "var(--radius-control)", color: "var(--text-dim)", fontFamily: "var(--font-mono)", fontSize: 11 }}
    >
      {t("chat.imageUnavailable")}
    </span>
  );
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function formatCustomType(type: string): string {
  return type || "extension";
}

function previewText(text: string): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return "Show extension message";
  return normalized.length > 140 ? `${normalized.slice(0, 140)}...` : normalized;
}


function getToolPreview(block: ToolCallContent): string {
  const input = block.input;
  if (!input || typeof input !== "object") return "";
  const keys = Object.keys(input);
  if (keys.length === 0) return "";

  const normalizedToolName = block.toolName.toLowerCase();
  if (isIntentToolName(normalizedToolName) && typeof input.i === "string") {
    const intent = input.i.trim();
    if (intent) return intent.slice(0, 120);
  }
  if (
    (normalizedToolName === "eval" || normalizedToolName.endsWith(".eval") || normalizedToolName.endsWith("_eval")) &&
    typeof input.title === "string"
  ) {
    const title = input.title.trim();
    if (title) return title.slice(0, 120);
  }

  // Common tool input patterns
  if ("command" in input) return String(input.command).slice(0, 120);
  if ("path" in input) return String(input.path).slice(0, 120);
  if ("file_path" in input) return String(input.file_path).slice(0, 120);
  if ("pattern" in input) return String(input.pattern).slice(0, 120);
  if ("query" in input) return String(input.query).slice(0, 120);

  const first = input[keys[0]];
  return String(first).slice(0, 120);
}



function isIntentToolName(toolName: string): boolean {
  return ["grep", "read", "write", "glob"].some((name) =>
    toolName === name || toolName.endsWith(`.${name}`) || toolName.endsWith(`_${name}`),
  );
}


function formatUsage(usage: {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  cost: { total: number };
}): string {
  const parts = [];
  if (usage.input) parts.push(`${usage.input.toLocaleString()} in`);
  if (usage.output) parts.push(`${usage.output.toLocaleString()} out`);
  if (usage.cacheRead) parts.push(`${usage.cacheRead.toLocaleString()} cache R`);
  if (usage.cacheWrite) parts.push(`${usage.cacheWrite.toLocaleString()} cache W`);
  if (usage.cost?.total) parts.push(`$${usage.cost.total.toFixed(4)}`);
  return parts.join(" · ");
}

function BashExecutionView({ message, sessionId }: { message: BashExecutionMessage; sessionId?: string }) {
  const isMobile = useIsMobile();
  const [fullOutput, setFullOutput] = useState<string | null>(null);
  const [loadingFull, setLoadingFull] = useState(false);
  const [fullError, setFullError] = useState<string | null>(null);

  const isPending = !message.output && message.exitCode === undefined && !message.cancelled;
  const isError = message.cancelled || (message.exitCode !== undefined && message.exitCode !== 0);
  const fullOutputUrl = sessionId && message.fullOutputPath
    ? `/api/agent/${encodeURIComponent(sessionId)}/bash-output?path=${encodeURIComponent(message.fullOutputPath)}`
    : null;
  const showFullButton = message.truncated && fullOutputUrl && fullOutput === null;
  const displayOutput = fullOutput ?? message.output;

  async function loadFullOutput() {
    if (!fullOutputUrl) return;
    setLoadingFull(true);
    setFullError(null);
    try {
      const res = await fetch(fullOutputUrl);
      const d = await res.json() as { success?: boolean; data?: { output?: string }; error?: string };
      if (d.success) {
        setFullOutput(d.data?.output ?? "");
      } else {
        setFullError(d.error ?? "failed");
      }
    } catch (e) {
      setFullError(String(e));
    } finally {
      setLoadingFull(false);
    }
  }

  // Reuse the terminal renderer so user-run bash matches agent-run shell output.
  // Synthesize an equivalent ToolCallContent + ToolResultMessage pair.
  const toolName = message.excludeFromContext ? "bash (local)" : "bash";
  const block: ToolCallContent = {
    type: "toolCall",
    toolCallId: `bash-${message.timestamp ?? ""}`,
    toolName,
    input: { command: message.command },
  };
  const result: ToolResultMessage | undefined = isPending
    ? undefined
    : {
        role: "toolResult",
        toolCallId: block.toolCallId,
        toolName,
        content: displayOutput ? [{ type: "text", text: displayOutput }] : [],
        isError,
        timestamp: message.timestamp,
      };

  return (
    <div style={{ margin: "6px 0" }}>
      <ToolCallBlock block={block} result={result} />
      {message.truncated && fullOutputUrl && (
        <div style={{ padding: "4px 10px", fontSize: 11, marginTop: -1, display: "flex", alignItems: "center", gap: 10 }}>
          {showFullButton && (
            <button
              onClick={loadFullOutput}
              disabled={loadingFull}
              style={{ display: "inline-flex", alignItems: "center", minHeight: isMobile ? 44 : undefined, background: "none", border: "none", color: "var(--text-muted)", cursor: loadingFull ? "default" : "pointer", fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.6px", textTransform: "uppercase", padding: 0, textDecoration: "underline", textUnderlineOffset: 3 }}
            >
              {loadingFull ? "loading…" : "view full output"}
            </button>
          )}
          <a
            href={`${fullOutputUrl}&download=1`}
            style={{ display: "inline-flex", alignItems: "center", minHeight: isMobile ? 44 : undefined, marginLeft: showFullButton ? 10 : 0, color: "var(--text-muted)", fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.6px", textTransform: "uppercase", textDecoration: "underline", textUnderlineOffset: 3 }}
          >
            download full output
          </a>
          {fullError && <span style={{ marginLeft: 6, color: "var(--text-dim)", fontFamily: "var(--font-mono)", fontSize: 11 }}>({fullError})</span>}
        </div>
      )}
    </div>
  );
}
