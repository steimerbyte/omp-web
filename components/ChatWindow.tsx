"use client";
import { registerAbortHandler } from "@/hooks/useKeyboardShortcuts";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type {
  AgentMessage,
  AssistantContentBlock,
  AssistantMessage,
  BashExecutionMessage,
  BlockingExtensionUiRequest,
  CustomMessage,
  ExtensionUiRequest,
  SessionInfo,
  SessionTreeNode,
  ToolResultMessage,
  UserMessage,
} from "@/lib/types";
import { normalizeCustomPanelLines, parseAnsiLine } from "@/lib/ansi";
import { asBracketedPaste, toTerminalKeyData } from "@/lib/terminal-input";
import { countToolCallBlocks, getAssistantErrorMessage, getDisplayableAssistantBlocks, splitFinalAssistantBlocks, type DisplayOptions } from "@/lib/message-display";
import { extractTurnWrittenFiles, type WrittenFile } from "@/lib/turn-written-files";
import { MessageView } from "./MessageView";
import { CollapsibleMessage } from "./CollapsibleMessage";
import { isCollapsibleOutput, shouldCollapseOutput, shouldCollapseProcessGroup, summarizeCollapsedOutput, createOutputClock } from "@/lib/chat-collapse";
import { messagePresentsFiles, planHistoryCollapse } from "@/lib/history-collapse";
import { AnimatePresence, motion } from "motion/react";
import {
  DURATION_ENTER,
  DURATION_EXIT,
  EASE_EMPHASIZED,
  EASE_EXIT,
  EASE_STANDARD,
} from "./motion/animations";
import { Skeleton } from "./motion/Skeleton";
import { MarkdownBody } from "./MarkdownBody";
import { ChatInput, type ChatInputHandle } from "./ChatInput";
import { SubagentAgentButton } from "./SubagentPanel";
import { OmpWordmark } from "./OmpWordmark";
import { useI18n } from "@/hooks/useI18n";
import { useAgentSession, type AgentPhase, type NoticeItem } from "@/hooks/useAgentSession";
import { useSyncedDisplaySettings } from "@/hooks/useDisplaySettings";
import { useShowHiddenMessages } from "@/hooks/useShowHiddenMessages";
import { getDraft } from "@/lib/draft-store";
import { formatTokenCount } from "@/lib/format-tokens";
import { useDragDrop } from "@/hooks/useDragDrop";
import { useIsMobile } from "@/hooks/useIsMobile";
import type { GoalStatusInfo, SessionStatsInfo, VibeStatusInfo } from "@/lib/omp-types";
import {
  captureScrollDistance,
  getNextVisibleCount,
  getVisibleRenderWindow,
  restoreScrollTop,
  VISIBLE_PAGE_SIZE,
} from "@/lib/chat-lazy-load";

interface Props {
  session: SessionInfo | null;
  newSessionCwd: string | null;
  onAgentEnd?: () => void;
  onAttentionNeeded?: (request: BlockingExtensionUiRequest) => void;
  onSessionCreated?: (session: SessionInfo) => void;
  onSessionForked?: (newSessionId: string) => void;
  modelsRefreshKey?: number;
  chatInputRef?: React.RefObject<ChatInputHandle | null>;
  onBranchDataChange?: (tree: SessionTreeNode[], activeLeafId: string | null, onLeafChange: (leafId: string | null) => void) => void;
  onSystemPromptChange?: (prompt: string | null) => void;
  onSessionStatsChange?: (stats: SessionStatsInfo | null) => void;
  onSessionStatsPanelOpen?: () => void;
  onContextUsageChange?: (usage: { percent: number | null; contextWindow: number; tokens: number | null } | null) => void;
  onOpenFile?: (filePath: string) => void;
  /** Completion sound state + controls, owned by AppShell so tasks finishing in
   *  a non-active workspace can still ring. */
  soundEnabled?: boolean;
  onSoundToggle?: () => void;
  playDoneSound?: () => void;
  unlockAudio?: () => void;
}

function phaseLabel(phase: AgentPhase, t: (key: string, params?: Record<string, string | number>) => string): string | null {
  if (phase?.kind === "running_tools") {
    const names = phase.tools.map((t) => t.name);
    if (names.length === 0) return t("chat.runningTool");
    if (names.length === 1) return t("chat.runningNamedTool", { name: names[0] });
    if (names.length <= 3) return t("chat.runningTools", { names: names.join(", ") });
    return t("chat.runningToolsMore", { names: names.slice(0, 2).join(", "), count: names.length - 2 });
  }
  if (phase?.kind === "waiting_model") return t("chat.waitingModel");
  if (phase?.kind === "running_command") return t("chat.runningCommand");
  return null;
}

const CHAT_COLUMN_PADDING = 16;

/** Live-Zeile unter dem Transkript: mint Punkt als Signal, Label in Mono. */
function StatusStrip({ label }: { label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0" }}>
      <span className="os-live-dot" aria-hidden="true" />
      <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.8px", textTransform: "uppercase", color: "var(--text-dim)", flexShrink: 0 }}>
        RUNNING
      </span>
      <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
      <span style={{ flex: 1, height: 1, background: "var(--border)" }} />
    </div>
  );
}

function hasFinalAssistantAnswer(message: AgentMessage, options: DisplayOptions): boolean {
  if (message.role !== "assistant") return false;
  return splitFinalAssistantBlocks(message as AssistantMessage, options).answerBlocks.some((block) => (
    block.type === "image" || (block.type === "text" && block.text.trim().length > 0)
  ));
}

function findFinalAssistantIndex(messages: AgentMessage[], userIdx: number, endIdx: number, options: DisplayOptions): number {
  for (let candidateIdx = endIdx - 1; candidateIdx > userIdx; candidateIdx--) {
    if (hasFinalAssistantAnswer(messages[candidateIdx], options)) return candidateIdx;
  }
  for (let candidateIdx = endIdx - 1; candidateIdx > userIdx; candidateIdx--) {
    if (messages[candidateIdx]?.role === "assistant") return candidateIdx;
  }
  return -1;
}

function getUserInputText(message: AgentMessage): string | null {
  if (message.role !== "user") return null;
  if (typeof message.content === "string") {
    const text = message.content.trim();
    return text.length > 0 ? text : null;
  }
  const text = message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
  return text.length > 0 ? text : null;
}

function countToolCalls(messages: AgentMessage[], indices: number[], options: DisplayOptions): number {
  let count = 0;
  for (const idx of indices) {
    const msg = messages[idx];
    if (msg?.role !== "assistant") continue;
    count += countToolCallBlocks(getDisplayableAssistantBlocks(msg as AssistantMessage, options));
  }
  return count;
}

function hasDisplayableProcessMessage(message: AgentMessage, options: DisplayOptions): boolean {
  if (message.role === "assistant") {
    return getDisplayableAssistantBlocks(message as AssistantMessage, options).length > 0;
  }
  if (message.role !== "custom") return false;
  // A hidden notice must not leave an empty "Process (1 message)" row behind.
  return (message as CustomMessage).display !== false || options.showHiddenMessages === true;
}

// A user message normally anchors a turn (user prompt → process → final
// answer), and the process messages in between get folded into a collapsed
// ProcessDetailsGroup. When compaction fires mid-turn, omp drops the original
// user prompt and inserts a compaction summary (role "custom", customType
// "compaction") in its place; the agent then keeps producing tool calls and a
// final answer with no user message left to anchor them. Treat a compaction
// summary as an anchor too, otherwise every post-compaction message renders
// standalone and never collapses.
function isGroupAnchor(message: AgentMessage): boolean {
  if (message.role === "user") return true;
  return message.role === "custom" && (message as CustomMessage).customType === "compaction";
}

function withAssistantBlocks(
  message: AssistantMessage,
  content: AssistantContentBlock[],
  options: { omitUsage?: boolean } = {},
): AssistantMessage {
  const next = { ...message, content };
  if (options.omitUsage) next.usage = undefined;
  return next;
}

// Every turn starts folded — except the newest foldable row of the transcript,
// which the rule keeps open. The children are the expensive part (a measured
// long session had 8 expanded tool histories at 88 % of the first view's
// nodes), so a historical turn is one click away; the newest one is not
// historical, and a turn that ended without a final answer exists only here.
// The running turn is unaffected because the live tail renders ungrouped.
function ProcessDetailsGroup({ collapsed, onToggle, messageCount, toolCallCount, children, t }: { collapsed: boolean; onToggle: () => void; messageCount: number; toolCallCount: number; children: ReactNode; t: (key: string, params?: Record<string, string | number>) => string }) {
  const isMobile = useIsMobile();
  const expanded = !collapsed;
  const parts = [t("chat.processDetails"), `${messageCount} ${t(messageCount === 1 ? "chat.message" : "chat.messages")}`];
  if (toolCallCount > 0) parts.push(`${toolCallCount} ${t(toolCallCount === 1 ? "chat.toolCall" : "chat.toolCalls")}`);

  return (
    <div style={{ marginBottom: 14 }}>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          width: "auto",
          minHeight: isMobile ? 44 : 30,
          padding: isMobile ? "0 10px" : "4px 10px",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-control)",
          background: "var(--bg-subtle)",
          color: "var(--text-muted)",
          cursor: "pointer",
          fontFamily: "var(--font-mono)",
          fontSize: 11,
          fontWeight: 500,
          letterSpacing: "0.6px",
          textTransform: "uppercase",
          textAlign: "left",
        }}
        title={expanded ? t("chat.collapseProcess") : t("chat.expandProcess")}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, transform: expanded ? "rotate(90deg)" : "none", transition: "transform var(--duration-hover) var(--ease-standard)" }}>
          <polyline points="4 2.5 7.5 6 4 9.5" />
        </svg>
        <span className="os-num" style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {parts.join(" · ")}
        </span>
      </button>
      {expanded && (
        <div style={{ marginTop: 8 }}>
          {children}
        </div>
      )}
    </div>
  );
}

export function ChatWindow({ session, newSessionCwd, onAgentEnd, onAttentionNeeded, onSessionCreated, onSessionForked, modelsRefreshKey, chatInputRef, onBranchDataChange, onSystemPromptChange, onSessionStatsChange, onSessionStatsPanelOpen, onContextUsageChange, onOpenFile, soundEnabled = true, onSoundToggle, playDoneSound = () => {}, unlockAudio }: Props) {
  const { t } = useI18n();

  // Wrap onAgentEnd to play the completion sound. This is more reliable than
  // wrapping handleAgentEventRef because useAgentSession overwrites that ref
  // on every render (it syncs the latest callback), which would blow away an
  // externally-installed wrapper after the first re-render.
  const playDoneSoundRef = useRef(playDoneSound);
  playDoneSoundRef.current = playDoneSound;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const soundedExtensionDialogIdRef = useRef<string | null>(null);
  const wrappedOnAgentEnd = useCallback(() => {
    if (soundEnabledRef.current) {
      playDoneSoundRef.current();
    }
    onAgentEnd?.();
  }, [onAgentEnd]);

  // 稳定化 onEditContent 引用，配合 React.memo 防止历史消息重渲染
  const handleEditContent = useCallback((message: UserMessage) => {
    chatInputRef?.current?.replaceMessage(message);
  }, [chatInputRef]);

  const {
    loading, error, messages, entryIds, streamState,
    agentRunning, bashRunning, pendingBash, modelNames, modelList, modelError, modelScopeWarnings, modelThinkingLevels, modelThinkingLevelMaps, modelRoles, toolPreset, thinkingLevel,
    effectiveThinkingLevel,
    retryInfo, contextUsage, forkingEntryId,
    isCompacting, compactError, compactResult, displayModel: displayModelValue, modelSwitching,
    modelSwitchError, clearModelSwitchError, sessionStats,
    slashCommands, slashCommandsLoading, queuedMessages, subagents,
    notices, extensionDialog, extensionCustomUi, extensionWidgets, respondToExtensionUi, sendExtensionCustomInput,
    isAutoModelSelection,
    agentPhase,
    isNew,
    autoFollowPaused, resumeAutoFollow,
    goalStatus,
    vibeStatus,
    sessionIdRef, messagesEndRef, scrollContainerRef,
    handleSend, handleAbort, handleFork, handleNavigate, handleModelChange, handleRoleModelChange,
    handleCompact, handleSteer, handleFollowUp, handlePromptWithStreamingBehavior, handleAbortCompaction,
    handleRecallQueue,
    handleBuiltinSlashCommand,
    handleToolPresetChange, handleThinkingLevelChange, loadSlashCommands,
  } = useAgentSession({
    session, newSessionCwd, onAgentEnd: wrappedOnAgentEnd, onAttentionNeeded, onSessionCreated, onSessionForked,
    modelsRefreshKey, chatInputRef, onBranchDataChange, onSystemPromptChange, onSessionStatsPanelOpen,
  });
  const sessionBusy = agentRunning || bashRunning;
  // omp's render-affecting settings (hideThinkingBlock). Synced here once for
  // the whole transcript; MessageView reads the shared store directly.
  const { hideThinkingBlock } = useSyncedDisplaySettings(newSessionCwd ?? session?.cwd ?? null);
  const showHiddenMessages = useShowHiddenMessages();
  const displayOptions = useMemo<DisplayOptions>(
    () => ({ hideThinking: hideThinkingBlock, showHiddenMessages }),
    [hideThinkingBlock, showHiddenMessages],
  );

  // A prefilled draft is written by a panel before this component mounts (New
  // skill / Edit with AI in `SkillsManagerView`). `ChatInput` has no mount
  // autofocus by design, so focus once per new-chat draft — the caret lands at
  // the end, where the `{{topic}}` / `Change:` line waits.
  const draftKey = session?.id ?? (newSessionCwd ? `new:${newSessionCwd}` : undefined);
  const focusedDraftRef = useRef<string | null>(null);
  useEffect(() => {
    if (loading || !draftKey?.startsWith("new:")) return;
    if (focusedDraftRef.current === draftKey) return;
    if (!getDraft(draftKey)?.value) return;
    focusedDraftRef.current = draftKey;
    chatInputRef?.current?.focus();
  }, [draftKey, loading, chatInputRef]);

  useEffect(() => {
    if (!extensionDialog || soundedExtensionDialogIdRef.current === extensionDialog.id) return;
    soundedExtensionDialogIdRef.current = extensionDialog.id;
    playDoneSoundRef.current();
  }, [extensionDialog]);

  // Register the abort handler for the global Esc shortcut
  useEffect(() => {
    registerAbortHandler(sessionBusy ? handleAbort : null);
  }, [sessionBusy, handleAbort]);

  // --- Lazy-load historical messages ---
  // Only render the last N messages initially. When the user scrolls to the
  // top, load another page while keeping the scroll position stable.
  const [visibleCount, setVisibleCount] = useState(VISIBLE_PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const prevScrollDistanceRef = useRef<number | null>(null);

  // --- Collapsible outputs ---
  // Per entry id: the collapse decision the user picked by hand (true =
  // closed). It wins over the automatic rule in both directions and survives
  // streaming re-renders and growing `visibleCount`; ChatWindow remounts per
  // session, so no reset.
  const [outputOverrides, setOutputOverrides] = useState<Record<string, boolean>>({});
  // Der Anfang des Transkripts liegt hinter einem Kopf; der Klick gilt fuer
  // diese Session, weil ChatWindow pro Session neu mountet.
  const [historyOpen, setHistoryOpen] = useState(false);
  // Coarse clock for the age rule — one tick a minute, never per stream chunk.
  // It stands still while auto-follow is paused: a card that ages into
  // "collapsed" above the viewport would move the text the user is reading.
  // New outputs below still collapse by count; the browser's scroll anchoring
  // covers the height change, so there is no second scroll model here.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (autoFollowPaused) return;
    return createOutputClock(setNowMs);
  }, [autoFollowPaused]);

  // IntersectionObserver on the sentinel div at the top of the message list.
  // When it becomes visible, load the next page of older messages.
  useEffect(() => {
    const sentinel = sentinelRef.current;
    const container = scrollContainerRef.current;
    if (!sentinel || !container) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          // Save distance from top before prepending to restore scroll later
          prevScrollDistanceRef.current = captureScrollDistance(container.scrollHeight, container.scrollTop);
          setVisibleCount((prev) => getNextVisibleCount(prev));
        }
      },
      { root: container, threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleCount, messages.length, scrollContainerRef]);

  // After visibleCount increases (more messages prepended), restore the
  // scroll position so the viewport doesn't jump.
  useEffect(() => {
    if (prevScrollDistanceRef.current == null) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollTop = restoreScrollTop(container.scrollHeight, prevScrollDistanceRef.current);
    prevScrollDistanceRef.current = null;
  }, [visibleCount, scrollContainerRef]);
  // Push session stats up to AppShell for the top bar.
  // Compare scalar fields to avoid loops from new object identity each render.
  const statsKey = sessionStats
    ? [
      sessionStats.sessionId,
      sessionStats.sessionFile ?? "",
      sessionStats.sessionName ?? "",
      sessionStats.userMessages,
      sessionStats.assistantMessages,
      sessionStats.toolCalls,
      sessionStats.toolResults,
      sessionStats.totalMessages,
      sessionStats.tokens.input,
      sessionStats.tokens.output,
      sessionStats.tokens.cacheRead,
      sessionStats.tokens.cacheWrite,
      sessionStats.tokens.total,
      sessionStats.cost ?? 0,
      sessionStats.totalActiveMs ?? 0,
    ].join("|")
    : null;
  const sessionStatsRef = useRef(sessionStats);
  sessionStatsRef.current = sessionStats;
  useEffect(() => {
    onSessionStatsChange?.(sessionStatsRef.current);
  }, [statsKey, onSessionStatsChange]);
  useEffect(() => () => { onSessionStatsChange?.(null); }, [onSessionStatsChange]);

  // Push context usage up to AppShell as well.
  const ctxKey = contextUsage
    ? `${contextUsage.percent ?? "null"}|${contextUsage.contextWindow}|${contextUsage.tokens ?? "null"}`
    : null;
  const contextUsageRef = useRef(contextUsage);
  contextUsageRef.current = contextUsage;
  useEffect(() => {
    onContextUsageChange?.(contextUsageRef.current);
  }, [ctxKey, onContextUsageChange]);
  useEffect(() => () => { onContextUsageChange?.(null); }, [onContextUsageChange]);


  const onDrop = useCallback((files: File[]) => {
    if (sessionBusy) return;
    chatInputRef?.current?.addFiles(files);
  }, [sessionBusy, chatInputRef]);

  const { isDragOver, handleDragEnter, handleDragOver, handleDragLeave, handleDrop } = useDragDrop(onDrop);

  // Stable Map identity: `messages` doesn't change during streaming updates
  // (the streaming message lives in streamState), so memoized MessageViews
  // skip re-rendering on every message_update event. An inline `new Map()`
  // here used to defeat MessageView's memo() on each streamed chunk.
  const toolResultsMap = useMemo(() => {
    const map = new Map<string, ToolResultMessage>();
    for (const msg of messages) {
      if (msg.role === "toolResult") {
        map.set((msg as ToolResultMessage).toolCallId, msg as ToolResultMessage);
      }
    }
    return map;
  }, [messages]);
  const inputHistory = useMemo(() => {
    const seen = new Set<string>();
    const history: string[] = [];
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const text = getUserInputText(messages[i]);
      if (!text || seen.has(text)) continue;
      seen.add(text);
      history.push(text);
      if (history.length >= 50) break;
    }
    return history.reverse();
  }, [messages]);

  const isMobile = useIsMobile();
  const isEmptyNew = isNew && messages.length === 0 && !streamState.isStreaming && !sessionBusy;
  const liveStatusLabel = (agentRunning && agentPhase ? phaseLabel(agentPhase, t) : null)
    ?? (streamState.isStreaming ? t("chat.thinking") : null)
    ?? (bashRunning ? t("chat.runningCommand") : null);
  const messageCwd = session?.cwd ?? newSessionCwd ?? undefined;

  const availableThinkingLevels = displayModelValue
    ? (modelThinkingLevels[`${displayModelValue.provider}:${displayModelValue.modelId}`] ?? null)
    : null;

  const currentThinkingLevelMap = displayModelValue
    ? (modelThinkingLevelMaps[`${displayModelValue.provider}:${displayModelValue.modelId}`] ?? null)
    : null;

  const chatInputElement = (
    <ChatInput
      ref={chatInputRef}
      onSend={handleSend}
      onAbort={handleAbort}
      onSteer={agentRunning ? handleSteer : undefined}
      onFollowUp={agentRunning ? handleFollowUp : undefined}
      onPromptWithStreamingBehavior={agentRunning ? handlePromptWithStreamingBehavior : undefined}
      isStreaming={sessionBusy}
      isAgentRunning={agentRunning}
      model={displayModelValue}
      isAutoModelSelection={isAutoModelSelection}
      modelNames={modelNames}
      modelList={modelList}
      modelError={modelError}
      modelScopeWarnings={modelScopeWarnings}
      onModelChange={handleModelChange}
      modelRoles={modelRoles}
      onRoleModelChange={handleRoleModelChange}
      modelSwitching={modelSwitching}
      modelSwitchError={modelSwitchError}
      onDismissModelSwitchError={clearModelSwitchError}
      onCompact={session || isNew ? handleCompact : undefined}
      onAbortCompaction={handleAbortCompaction}
      isCompacting={isCompacting}
      compactError={compactError}
      compactResult={compactResult}
      toolPreset={toolPreset}
      onToolPresetChange={session || isNew ? handleToolPresetChange : undefined}
      vibeEnabled={Boolean(vibeStatus?.enabled)}
      thinkingLevel={thinkingLevel}
      effectiveThinkingLevel={effectiveThinkingLevel}
      onThinkingLevelChange={session || isNew ? handleThinkingLevelChange : undefined}
      availableThinkingLevels={availableThinkingLevels}
      thinkingLevelMap={currentThinkingLevelMap}
      retryInfo={retryInfo}
      queuedMessages={queuedMessages}
      contextUsage={contextUsage}
      inputHistory={inputHistory}
      onRecallQueue={handleRecallQueue}
      slashCommands={slashCommands}
      slashCommandsLoading={slashCommandsLoading}
      onLoadSlashCommands={loadSlashCommands}
      onBuiltinCommand={handleBuiltinSlashCommand}
      soundEnabled={soundEnabled}
      onSoundToggle={onSoundToggle}
      onAudioUnlock={unlockAudio}
      draftKey={draftKey}
      cwd={session?.cwd ?? newSessionCwd}
    />
  );

  const aboveEditorWidgets = extensionWidgets.filter((widget) => widget.placement !== "belowEditor");
  const belowEditorWidgets = extensionWidgets.filter((widget) => widget.placement === "belowEditor");

  if (loading) {
    return (
      <div
        className="flex h-full flex-col items-center justify-center gap-[10px] px-6"
        role="status"
        aria-label={t("chat.loadingSession")}
      >
        <Skeleton width="100%" height={13} />
        <Skeleton width="92%" height={13} />
        <Skeleton width="64%" height={13} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center text-[var(--danger)]">
        {error}
      </div>
    );
  }

  return (
    <div
      className="relative flex h-full min-w-0 flex-col overflow-hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {isDragOver && !sessionBusy && (
        <motion.div
          className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center"
          style={{ background: "color-mix(in srgb, var(--accent) 6%, transparent)" }}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: DURATION_ENTER, ease: EASE_STANDARD }}
        >
          <div className="os-corner-ticks pointer-events-none flex flex-col items-center justify-center gap-2" style={{ width: 280, height: 160, border: "1px solid var(--border-strong)", background: "color-mix(in srgb, var(--bg-panel) 92%, transparent)" }}>
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="var(--text-muted)" strokeWidth="1.2" aria-hidden="true">
              <rect x="3" y="3" width="22" height="22" />
              <path d="M14 8v12M8 14h12" />
            </svg>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.8px", textTransform: "uppercase", color: "var(--text-muted)" }}>
              drop to attach
            </span>
          </div>
        </motion.div>
      )}

      {extensionDialog && (
        <ExtensionDialog
          request={extensionDialog}
          onRespond={respondToExtensionUi}
        />
      )}

      {extensionCustomUi && (
        <ExtensionCustomPanel
          request={extensionCustomUi}
          onInput={sendExtensionCustomInput}
        />
      )}

      {isEmptyNew ? (
        /* Mobil haelt der Leerzustand den Composer unten: zentriert sitzt das
           Feld bei offener Tastatur mittig im sichtbaren Bereich und springt
           beim Fokus um die halbe Hoehe. Desktop bleibt zentriert. */
        <div
          className="dot-field flex flex-1 flex-col items-center overflow-y-auto px-4 py-8"
          style={isMobile ? { justifyContent: "flex-end", paddingBottom: 0, backgroundImage: "none" } : { justifyContent: "center", backgroundImage: "none" }}
        >
          <div className="w-full max-w-[760px]">
            <div className="mb-3" style={{ border: "1px solid var(--border-strong)", borderRadius: "var(--radius-panel)", background: "var(--bg-panel)", boxShadow: "var(--shadow-1)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 34, padding: "6px 12px", borderBottom: "1px solid var(--border)", background: "var(--bg-subtle)" }}>
                <span className="os-eyebrow" style={{ fontSize: 11, flexShrink: 0 }}>{"// NEW SESSION //"}</span>
                <span style={{ flex: 1, height: 1, background: "var(--border)" }} />
                <span className="os-num" style={{ minWidth: 0, flexShrink: 1, overflow: "hidden", textOverflow: "ellipsis", fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.4px", color: "var(--text-dim)", whiteSpace: "nowrap" }}>
                  web v{process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0"} · omp v{process.env.NEXT_PUBLIC_OMP_VERSION ?? "0.0.0"}
                </span>
              </div>
              <div style={{ padding: "20px 18px" }}>
                <OmpWordmark />
              </div>
            </div>
            <NoticeShelf notices={notices} align="right" />
            {chatInputElement}
          </div>
        </div>
      ) : (
      <>
      <div className="relative flex min-w-0 flex-1 overflow-hidden">
        <div
          style={{
            position: "absolute",
            top: 12,
            left: 0,
            right: 0,
            zIndex: 40,
            padding: `0 ${CHAT_COLUMN_PADDING}px`,
            pointerEvents: "none",
          }}
        >
          <div style={{ maxWidth: 760, margin: "0 auto" }}>
            <NoticeShelf notices={notices} floating align="right" />
          </div>
        </div>
        <div ref={scrollContainerRef} className="chat-session-scroll min-w-0 flex-1 overflow-x-hidden overflow-y-auto pt-4 [scrollbar-width:none]">
          <div style={{ minWidth: 0, padding: `0 ${CHAT_COLUMN_PADDING}px` }}>
            <div id="chat-history" style={{ width: "100%", minWidth: 0, maxWidth: 760, margin: "0 auto" }}>
              <ExtensionWidgets widgets={aboveEditorWidgets} />

            {(() => {
              // Anchor for live-tail detection: the last user message, or a
              // compaction summary when compaction has replaced it mid-turn.
              let lastAnchorIdx = -1;
              for (let i = messages.length - 1; i >= 0; i--) {
                if (isGroupAnchor(messages[i])) { lastAnchorIdx = i; break; }
              }

              const renderMessage = (idx: number, options: { keyPrefix?: string; messageOverride?: AgentMessage; showTimestamp?: boolean; writtenFiles?: WrittenFile[] } = {}): ReactNode => {
                const msg = options.messageOverride ?? messages[idx];
                const prevAssistantEntryId =
                  msg.role === "user" && idx > 0 && messages[idx - 1].role === "assistant"
                    ? entryIds[idx - 1]
                    : undefined;
                const keyPrefix = options.keyPrefix ?? "message";
                let showTimestamp = false;
                if (msg.role === "assistant") {
                  showTimestamp = true;
                  for (let j = idx + 1; j < messages.length; j++) {
                    const r = messages[j].role;
                    if (r === "user") break;
                    if (r === "assistant") { showTimestamp = false; break; }
                  }
                  // Hide on the currently-streaming tail (the streaming bubble owns the live timestamp)
                  if (showTimestamp && streamState.isStreaming && idx === messages.length - 1) {
                    showTimestamp = false;
                  }
                }
                if (options.showTimestamp !== undefined) showTimestamp = options.showTimestamp;
                return (
                  <MessageView
                    key={`${keyPrefix}-view-${idx}`}
                    message={msg}
                    toolResults={toolResultsMap}
                    modelNames={modelNames}
                    cwd={messageCwd}
                    onOpenFile={onOpenFile}
                    entryId={entryIds[idx]}
                    onFork={sessionBusy || isNew || (idx === 0 && msg.role === "user") ? undefined : handleFork}
                    forking={forkingEntryId === entryIds[idx]}
                    onNavigate={sessionBusy ? undefined : handleNavigate}
                    prevAssistantEntryId={sessionBusy ? undefined : prevAssistantEntryId}
                    onEditContent={handleEditContent}
                    showTimestamp={showTimestamp}
                    prevTimestamp={idx > 0 ? (messages[idx - 1] as AgentMessage & { timestamp?: number }).timestamp : undefined}
                    sessionId={session?.id ?? sessionIdRef.current ?? undefined}
                    writtenFiles={options.writtenFiles}
                  />
                );
              };

              // A rendered node plus, when it can be folded, the message the
              // summary is derived from. `outputsAfter` is counted over this
              // list — live tail included — so the newest three outputs of the
              // transcript stay open and everything older is one click away.
              // A process group is a foldable row too (`foldableAfter`), but
              // takes no output slot: it is not a summary card.
              const rendered: {
                node: ReactNode;
                output?: { key: string; message: AgentMessage };
                group?: { key: string; messageCount: number; toolCallCount: number; children: ReactNode };
                /** Message window this row covers, for the history cut. */
                firstMessageIdx: number;
                lastMessageIdx: number;
                /** The row shows a file the user was presented with. */
                presentsFiles: boolean;
              }[] = [];
              const pushMessage = (
                renderIdx: number,
                node: ReactNode,
                message: AgentMessage = messages[renderIdx],
                extras?: { presentsFiles?: boolean; firstMessageIdx?: number; lastMessageIdx?: number },
              ) => {
                rendered.push({
                  node,
                  output: isCollapsibleOutput(message)
                    ? { key: entryIds[renderIdx] ?? `message-${renderIdx}`, message }
                    : undefined,
                  firstMessageIdx: extras?.firstMessageIdx ?? renderIdx,
                  lastMessageIdx: extras?.lastMessageIdx ?? renderIdx,
                  presentsFiles: extras?.presentsFiles ?? messagePresentsFiles(message, toolResultsMap),
                });
              };
              for (let idx = 0; idx < messages.length;) {
                const msg = messages[idx];
                if (!isGroupAnchor(msg)) {
                  pushMessage(idx, renderMessage(idx));
                  idx += 1;
                  continue;
                }

                const userIdx = idx;
                let endIdx = userIdx + 1;
                while (endIdx < messages.length && !isGroupAnchor(messages[endIdx])) endIdx += 1;

                const finalAssistantIdx = findFinalAssistantIndex(messages, userIdx, endIdx, displayOptions);

                if (finalAssistantIdx === -1) {
                  for (let renderIdx = userIdx; renderIdx < endIdx; renderIdx++) {
                    pushMessage(renderIdx, renderMessage(renderIdx));
                  }
                  idx = endIdx;
                  continue;
                }

                const isLiveTail = (sessionBusy || streamState.isStreaming) && endIdx === messages.length && userIdx === lastAnchorIdx;
                if (isLiveTail) {
                  for (let renderIdx = userIdx; renderIdx < endIdx; renderIdx++) {
                    pushMessage(renderIdx, renderMessage(renderIdx));
                  }
                  idx = endIdx;
                  continue;
                }

                const processIndices: number[] = [];
                for (let processIdx = userIdx + 1; processIdx < finalAssistantIdx; processIdx++) {
                  processIndices.push(processIdx);
                }
                const visibleProcessIndices = processIndices.filter((processIdx) => hasDisplayableProcessMessage(messages[processIdx], displayOptions));
                const finalAssistant = messages[finalAssistantIdx] as AssistantMessage;
                const finalSplit = splitFinalAssistantBlocks(finalAssistant, displayOptions);
                const finalProcessMessage = finalSplit.processBlocks.length > 0
                  ? withAssistantBlocks(finalAssistant, finalSplit.processBlocks, { omitUsage: true })
                  : null;
                const finalAnswerMessage = finalSplit.answerBlocks.length > 0 || getAssistantErrorMessage(finalAssistant)
                  ? withAssistantBlocks(finalAssistant, finalSplit.answerBlocks)
                  : null;

                // Each tool call is stored as its own assistant entry, so the
                // final answer alone carries no record of what the turn wrote.
                // Decide once per turn whether it presents a file: the history
                // exception then covers every row of the turn (the file card
                // can sit in its process group, its answer, or both).
                const turnContent: AssistantContentBlock[] = [];
                for (let i = userIdx + 1; i <= finalAssistantIdx; i++) {
                  const m = messages[i];
                  if (m?.role === "assistant") {
                    for (const b of (m as AssistantMessage).content ?? []) turnContent.push(b);
                  }
                }
                const turnWrittenFiles = extractTurnWrittenFiles(turnContent, toolResultsMap, messageCwd);
                let turnPresentsFiles = turnWrittenFiles.length > 0;
                for (let i = userIdx; !turnPresentsFiles && i < endIdx; i++) {
                  turnPresentsFiles = messagePresentsFiles(messages[i], toolResultsMap);
                }
                pushMessage(userIdx, renderMessage(userIdx), undefined, { presentsFiles: turnPresentsFiles });

                const processCount = visibleProcessIndices.length + (finalProcessMessage ? 1 : 0);
                if (processCount > 0) {
                  // The group's open state comes from the rule, so the group
                  // itself is rendered below, after the foldable count.
                  rendered.push({
                    node: null,
                    group: {
                      key: `process-group-${userIdx}-${finalAssistantIdx}`,
                      messageCount: processCount,
                      toolCallCount: countToolCalls(messages, visibleProcessIndices, displayOptions) + countToolCallBlocks(finalSplit.processBlocks),
                      children: (
                        <>
                          {visibleProcessIndices.map((processIdx) => renderMessage(processIdx, { keyPrefix: "process" }))}
                          {finalProcessMessage && renderMessage(finalAssistantIdx, { keyPrefix: "process-final", messageOverride: finalProcessMessage, showTimestamp: false })}
                        </>
                      ),
                    },
                    firstMessageIdx: userIdx + 1,
                    lastMessageIdx: finalAssistantIdx,
                    presentsFiles: turnPresentsFiles,
                  });
                }

                if (finalAnswerMessage) {
                  pushMessage(finalAssistantIdx, renderMessage(finalAssistantIdx, { messageOverride: finalAnswerMessage, writtenFiles: turnWrittenFiles }), finalAnswerMessage, {
                    presentsFiles: turnPresentsFiles,
                    firstMessageIdx: finalAssistantIdx,
                  });
                }
                for (let renderIdx = finalAssistantIdx + 1; renderIdx < endIdx; renderIdx++) {
                  pushMessage(renderIdx, renderMessage(renderIdx));
                }
                idx = endIdx;
              }
              // Count collapsible cards after each item, newest first; cards
              // inside a ProcessDetailsGroup are not part of this list and take
              // no slot. `foldableAfter` counts groups too: it names the newest
              // foldable row, and the rule keeps that one open. The visible
              // window is a suffix, so its numbers are the same as if only
              // mounted items counted.
              const outputsAfter = new Array<number>(rendered.length);
              const foldableAfter = new Array<number>(rendered.length);
              let seenOutputs = 0;
              let seenFoldables = 0;
              for (let i = rendered.length - 1; i >= 0; i--) {
                outputsAfter[i] = seenOutputs;
                foldableAfter[i] = seenFoldables;
                if (rendered[i].output) seenOutputs += 1;
                if (rendered[i].output || rendered[i].group) seenFoldables += 1;
              }
              const { startIndex, hasMore } = getVisibleRenderWindow(rendered.length, visibleCount);
              const windowRows = rendered.slice(startIndex);
              const loadedFirstMessage = windowRows[0]?.firstMessageIdx ?? 0;
              const historyPlan = planHistoryCollapse(windowRows, messages.slice(loadedFirstMessage), { offset: loadedFirstMessage });
              return (
                <>
                  {hasMore && (historyOpen || !historyPlan.hasHead) && (
                     <div ref={sentinelRef} className="py-3 text-center text-xs text-text-muted">
                       {t("chat.loadEarlier", { count: startIndex })}
                     </div>
                  )}
                  {historyPlan.hasHead && (
                    <div style={{ display: "flex", marginBottom: 10 }}>
                      <button
                        type="button"
                        aria-expanded={historyOpen}
                        aria-controls="chat-history"
                        onClick={() => setHistoryOpen((open) => !open)}
                        style={{
                          display: "flex", alignItems: "center", gap: 8, width: "100%",
                          minHeight: isMobile ? 44 : 36, padding: "0 10px",
                          background: "var(--bg-panel)", border: "1px solid var(--border)",
                          borderRadius: "var(--radius-control)", color: "var(--text-muted)",
                          fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.06em",
                          cursor: "pointer", textAlign: "left",
                        }}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, transform: historyOpen ? "rotate(180deg)" : undefined }}>
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                        <span>{t(historyPlan.hiddenCount === 1 ? "chat.hiddenMessage" : "chat.hiddenMessages", { count: historyPlan.hiddenCount })}</span>
                        <span style={{ marginLeft: "auto", fontSize: 11, color: "var(--text-dim)", textTransform: "uppercase" }}>
                          {historyOpen ? t("chat.hideOlder") : t("chat.showOlder")}
                        </span>
                      </button>
                    </div>
                  )}
                  {windowRows.map((item, offset) => {
                    if (!historyOpen && historyPlan.hidden[offset]) return null;
                    const index = startIndex + offset;
                    const firstOfFileRun = item.presentsFiles && (offset === 0 || !windowRows[offset - 1].presentsFiles);
                    const fileNote = offset < historyPlan.cut && firstOfFileRun ? (
                      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 4 }}>
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--success)", border: "1px solid color-mix(in srgb, var(--success) 35%, transparent)", borderRadius: "var(--radius-control)", padding: "2px 6px" }}>
                          {t("chat.fileMessage")}
                        </span>
                      </div>
                    ) : null;
                    let body: ReactNode;
                    if (item.group) {
                      const group = item.group;
                      const override = outputOverrides[group.key];
                      const collapsed = override === undefined
                        ? shouldCollapseProcessGroup({ foldableAfter: foldableAfter[index] })
                        : override;
                      body = (
                        <div key={group.key}>
                          <ProcessDetailsGroup
                            collapsed={collapsed}
                            onToggle={() => setOutputOverrides((prev) => ({ ...prev, [group.key]: !collapsed }))}
                            messageCount={group.messageCount}
                            toolCallCount={group.toolCallCount}
                            t={t}
                          >
                            {group.children}
                          </ProcessDetailsGroup>
                        </div>
                      );
                    } else {
                      const output = item.output;
                      if (!output) {
                        body = item.node;
                      } else {
                        const collapsed = shouldCollapseOutput({
                          outputsAfter: outputsAfter[index],
                          ageMs: typeof output.message.timestamp === "number" ? nowMs - output.message.timestamp : null,
                          hasUserOverride: outputOverrides[output.key] !== undefined,
                          userOverride: outputOverrides[output.key] ?? false,
                        });
                        const summary = summarizeCollapsedOutput(output.message, { t });
                        const meta: string[] = [];
                        if (summary.toolNames.length > 0) {
                          meta.push(`${summary.toolNames.slice(0, 3).join(", ")}${summary.toolNames.length > 3 ? "…" : ""}`);
                        }
                        body = (
                          <CollapsibleMessage
                            key={`output-${output.key}`}
                            id={`output-${output.key.replace(/[^\w-]/g, "-")}`}
                            open={!collapsed}
                            onToggle={() => setOutputOverrides((prev) => ({ ...prev, [output.key]: !collapsed }))}
                            label={summary.label}
                            preview={summary.preview}
                            meta={meta}
                            timestamp={output.message.timestamp}
                          >
                            {item.node}
                          </CollapsibleMessage>
                        );
                      }
                    }
                    return fileNote
                      ? <Fragment key={`file-note-${index}`}>{fileNote}{body}</Fragment>
                      : body;
                  })}
                </>
              );
            })()}
            {streamState.isStreaming && streamState.streamingMessage && (
              <MessageView message={streamState.streamingMessage as AgentMessage} isStreaming modelNames={modelNames} cwd={messageCwd} onOpenFile={onOpenFile} />
            )}

            {/* "Agent schreibt": solange Tokens kommen, laeuft der Phasentext
             *  nicht mehr (Bedingung oben), deshalb sitzt hier der eigene
             *  Indikator. Ohne ihn ist ein Stream ohne Bash unsichtbar. */}

            {pendingBash && (
              <MessageView
                message={{
                  role: "bashExecution",
                  command: pendingBash.command,
                  output: "",
                  excludeFromContext: pendingBash.excludeFromContext,
                } as BashExecutionMessage}
                sessionId={session?.id ?? sessionIdRef.current ?? undefined}
              />
            )}


            <div ref={messagesEndRef} />
            </div>
          </div>
        </div>
        {sessionBusy && autoFollowPaused && (
          <button
            type="button"
            onClick={resumeAutoFollow}
            aria-label={t("chat.jumpToBottom")}
            title={t("chat.jumpToBottom")}
            style={{
              position: "absolute",
              bottom: 16,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 40,
              display: "flex",
              alignItems: "center",
              gap: 6,
              minHeight: isMobile ? 44 : 32,
              padding: isMobile ? "0 14px" : "6px 12px",
              borderRadius: "var(--radius-control)",
              border: "1px solid var(--border-strong)",
              background: "var(--bg-panel)",
              color: "var(--text-muted)",
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: "0.6px",
              textTransform: "uppercase",
              fontFamily: "var(--font-mono)",
              cursor: "pointer",
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 5v14" />
              <path d="m19 12-7 7-7-7" />
            </svg>
            {t("chat.jumpToBottom")}
          </button>
        )}
      </div>

      <div className="relative">
        <div
          style={{
            padding: `0 ${CHAT_COLUMN_PADDING}px`,
          }}
        >
          <div style={{ maxWidth: 760, margin: "0 auto" }}>
            {!pendingBash && liveStatusLabel && <StatusStrip label={liveStatusLabel} />}
            <GoalBar goal={goalStatus} t={t} />
            {/* Die Zeile ueber dem Composer: Vibe-Leiste links, der eine
                Einstieg in laufende Hintergrundarbeit rechts. Der Platzhalter
                haelt den Knopf auch dann am rechten Rand, wenn es keine
                Vibe-Leiste gibt. */}
            {vibeStatus?.enabled || subagents.length > 0 ? (
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <VibeBar vibe={vibeStatus} t={t} />
                </div>
                <SubagentAgentButton
                  sessionId={session?.id ?? null}
                  cwd={session?.cwd}
                  subagents={subagents}
                  vibeWorkers={vibeStatus?.enabled ? vibeStatus.workers : 0}
                />
              </div>
            ) : null}
            <ExtensionWidgets widgets={belowEditorWidgets} />
          </div>
        </div>
        {chatInputElement}
      </div>
      </>
      )}
    </div>
  );
}

/**
 * Goal mode runs a continuation loop between turns, so the operator needs to
 * see that it is on and how much budget is left without asking for it.
 */
function GoalBar({ goal, t }: { goal: GoalStatusInfo | null; t: (key: string, params?: Record<string, string | number>) => string }) {
  if (!goal) return null;
  const paused = !goal.enabled;
  const budget = goal.tokenBudget !== undefined
    ? t("chat.goalBudgetLeft", { left: formatTokenCount(Math.max(0, goal.tokenBudget - goal.tokensUsed)) })
    : t("chat.goalTokensUsed", { used: formatTokenCount(goal.tokensUsed) });
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        marginBottom: 8,
        padding: "5px 10px",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-control)",
        background: "var(--bg-subtle)",
        color: "var(--text-muted)",
        fontSize: 11,
        fontFamily: "var(--font-mono)",
        opacity: paused ? 0.7 : 1,
      }}
    >
      <span style={{ color: paused ? "var(--text-dim)" : "var(--accent)", fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase", flexShrink: 0, fontSize: 11 }}>
        {t("chat.goalLabel")}
      </span>
      <span style={{ minWidth: 0, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--text)" }}>
        {goal.objective}
      </span>
      <span style={{ flexShrink: 0, color: "var(--text-dim)", fontSize: 11, letterSpacing: "0.6px", textTransform: "uppercase" }}>
        {paused ? t("chat.goalPaused") : goal.status}
      </span>
      <span className="os-num" style={{ flexShrink: 0, color: "var(--text-dim)", fontSize: 11 }}>{budget}</span>
    </div>
  );
}

/**
 * Vibe mode replaces the session's toolset with read + the vibe controls, so
 * the operator needs to see that it is on and how many workers it drives.
 */
function VibeBar({ vibe, t }: { vibe: VibeStatusInfo | null; t: (key: string, params?: Record<string, string | number>) => string }) {
  if (!vibe?.enabled) return null;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "5px 10px",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-control)",
        background: "var(--bg-subtle)",
        color: "var(--text-muted)",
        fontSize: 11,
        fontFamily: "var(--font-mono)",
      }}
    >
      <span style={{ color: "var(--accent)", fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase", flexShrink: 0, fontSize: 11 }}>
        {t("chat.vibeLabel")}
      </span>
      <span className="os-num" style={{ flexGrow: 1, flexShrink: 0, whiteSpace: "nowrap", color: "var(--text)" }}>
        {vibe.workers === 1 ? t("chat.vibeWorkerOne") : t("chat.vibeWorkers", { count: vibe.workers })}
      </span>
      <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--text-dim)" }}>{t("chat.vibeReadOnly")}</span>
    </div>
  );
}

function ExtensionWidgets({ widgets }: { widgets: Array<{ key: string; lines: string[] }> }) {
  if (widgets.length === 0) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 10 }}>
      {widgets.map((widget) => (
        <div
          key={widget.key}
          style={{
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-control)",
            background: "var(--bg-panel)",
            overflow: "hidden",
          }}
        >
          <div style={{ padding: "4px 9px", borderBottom: "1px solid var(--border)", background: "var(--bg-subtle)", color: "var(--text-dim)", fontSize: 11, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase", fontFamily: "var(--font-mono)" }}>
            {widget.key}
          </div>
          <pre style={{ margin: 0, padding: "8px 9px", color: "var(--text-muted)", fontSize: 12, lineHeight: 1.55, whiteSpace: "pre-wrap", wordBreak: "break-word", fontFamily: "var(--font-mono)" }}>
            {widget.lines.join("\n")}
          </pre>
        </div>
      ))}
    </div>
  );
}

/**
 * Das Regal, auf dem Meldungen kurz erscheinen und dann wieder verschwinden.
 *
 * Frueher stand hier eine Item-Klasse mit einer Inline-`animation`, die
 * die Hoehe mit animierte — die Meldung verschwand also sichtbar, aber der
 * Platz unter ihr blieb fuer die Dauer des Ausblendens belegt. `AnimatePresence`
 * uebernimmt Ein- und Ausblenden ueber `initial`/`animate`/`exit`; die Hoehe
 * ist statisch, das Regal ist immer 60 px hoch.
 *
 * `notice.exiting` bleibt die Richtung: `useAgentSession` markiert die
 * aelteste Meldung als `exiting` und entfernt sie nach
 * `NOTICE_EXIT_ANIMATION_MS` aus dem Array, worauf `exit` uebernimmt.
 */
function NoticeShelf({ notices, floating = false, align = "left" }: { notices: NoticeItem[]; floating?: boolean; align?: "left" | "right" }) {
  if (notices.length === 0) return null;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: align === "right" ? "flex-end" : "stretch",
        marginBottom: floating ? 0 : 10,
      }}
    >
      <AnimatePresence initial={false}>
        {notices.map((notice, index) => {
          const color = notice.type === "error"
            ? "var(--danger)"
            : notice.type === "warning"
              ? "var(--warning)"
              : notice.type === "success"
                ? "var(--success)"
                : "var(--accent)";
          return (
            <motion.div
              key={notice.id}
              layout={false}
              initial={{ opacity: 0, y: -8 }}
              animate={notice.exiting ? { opacity: 0, y: -8 } : { opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={
                notice.exiting
                  ? { duration: DURATION_EXIT, ease: EASE_EXIT }
                  : { duration: DURATION_ENTER, ease: EASE_EMPHASIZED }
              }
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                height: 60,
                flexShrink: 0,
                marginBottom: index === notices.length - 1 ? 0 : 6,
                overflow: "hidden",
                borderRadius: 0,
                border: "1px solid color-mix(in srgb, var(--border) 70%, transparent)",
                borderLeft: `2px solid ${color}`,
                background: "var(--bg-panel)",
                color: "var(--text-muted)",
                width: "fit-content",
                maxWidth: "min(100%, 620px)",
                fontSize: 18,
                lineHeight: 1.45,
                transformOrigin: "top center",
                padding: "0 12px",
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  background: color,
                  flexShrink: 0,
                }}
              />
              <span style={{ padding: "14px 0", minWidth: 0, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: "var(--font-mono)", fontSize: 12, letterSpacing: "0.2px" }}>
                {notice.message}
              </span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

type ExtensionDialogRequest = Extract<
  ExtensionUiRequest,
  { method: "select" | "confirm" | "input" | "editor" | "ask" | "plan_review" }
>;

function ExtensionDialog({
  request,
  onRespond,
}: {
  request: ExtensionDialogRequest;
  onRespond: (request: ExtensionDialogRequest, response: { value: string } | { confirmed: boolean } | { cancelled: true }) => void;
}) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const [value, setValue] = useState(request.method === "editor" ? request.prefill ?? "" : "");
  const [selectedOptions, setSelectedOptions] = useState<Record<string, number[]>>({});
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});
  const [planFeedback, setPlanFeedback] = useState("");

  useEffect(() => {
    setValue(request.method === "editor" ? request.prefill ?? "" : "");
    setPlanFeedback("");
    setCustomAnswers({});
    if (request.method !== "ask") {
      setSelectedOptions({});
      return;
    }
    const recommended: Record<string, number[]> = {};
    for (const question of request.questions) {
      recommended[question.id] = question.recommended !== undefined
        && question.options[question.recommended] !== undefined
        ? [question.recommended]
        : [];
    }
    setSelectedOptions(recommended);
  }, [request]);

  const submitValue = () => {
    if (request.method === "confirm") {
      onRespond(request, { confirmed: true });
    } else {
      onRespond(request, { value });
    }
  };
  if (request.method === "ask") {
    const canSubmit = request.questions.every((question) =>
      (selectedOptions[question.id]?.length ?? 0) > 0
      || (customAnswers[question.id]?.trim().length ?? 0) > 0);
    const toggleOption = (questionId: string, optionIndex: number, multi: boolean) => {
      setSelectedOptions((current) => {
        const selected = current[questionId] ?? [];
        const next = multi
          ? selected.includes(optionIndex)
            ? selected.filter((index) => index !== optionIndex)
            : [...selected, optionIndex]
          : [optionIndex];
        return { ...current, [questionId]: next };
      });
    };
    const submitAnswers = () => {
      if (!canSubmit) return;
      onRespond(request, {
        value: JSON.stringify({
          kind: "submit",
          results: request.questions.map((question) => {
            const customInput = customAnswers[question.id]?.trim();
            return {
              id: question.id,
              question: question.question,
              options: question.options.map((option) => option.label),
              multi: question.multi ?? false,
              selectedOptions: (selectedOptions[question.id] ?? [])
                .map((index) => question.options[index]?.label)
                .filter((option): option is string => option !== undefined),
              ...(customInput ? { customInput } : {}),
            };
          }),
        }),
      });
    };

    return (
      <div
        onKeyDown={(event) => {
          if (event.key === "Escape") onRespond(request, { cancelled: true });
        }}
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 90,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
          background: "color-mix(in srgb, #000 26%, transparent)",
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("chat.agentQuestion")}
          style={{
            display: "flex",
            flexDirection: "column",
            width: "min(720px, 100%)",
            maxHeight: "min(780px, calc(100dvh - 32px))",
            overflow: "hidden",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-panel)",
            background: "var(--bg)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 14px", borderBottom: "1px solid var(--border)", background: "var(--bg-subtle)" }}>
            <span
              aria-hidden="true"
              style={{
                display: "grid",
                placeItems: "center",
                width: 24,
                height: 24,
                borderRadius: "var(--radius-control)",
                border: "1px solid var(--border)",
                background: "var(--bg-subtle)",
                color: "var(--text-muted)",
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                fontWeight: 500,
              }}
            >
              ?
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ color: "var(--text)", fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.8px", textTransform: "uppercase" }}>{t("chat.agentQuestion")}</div>
              <div style={{ marginTop: 1, color: "var(--text-dim)", fontSize: 11 }}>{t("chat.agentQuestionHint")}</div>
            </div>
          </div>

          <div style={{ overflowY: "auto", padding: 16 }}>
            <div style={{ display: "grid", gap: 14 }}>
              {request.questions.map((question, questionIndex) => {
                const selected = selectedOptions[question.id] ?? [];
                return (
                  <section
                    key={question.id}
                    style={{
                      padding: 14,
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-control)",
                      background: "var(--bg-panel)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 10 }}>
                      {question.header && (
                        <span style={{ color: "var(--text-muted)", fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.8px", textTransform: "uppercase" }}>
                          {question.header}
                        </span>
                      )}
                      {request.questions.length > 1 && (
                        <span style={{ marginLeft: "auto", color: "var(--text-dim)", fontSize: 11, fontVariantNumeric: "tabular-nums" }}>
                          {questionIndex + 1}/{request.questions.length}
                        </span>
                      )}
                    </div>
                    <div style={{ marginBottom: 10, color: "var(--text)", fontSize: 13, fontWeight: 600, lineHeight: 1.5 }}>
                      {question.question}
                    </div>
                    <div
                      role={question.multi ? "group" : "radiogroup"}
                      aria-label={question.question}
                      style={{ display: "grid", gap: 7 }}
                    >
                      {question.options.map((option, optionIndex) => {
                        const checked = selected.includes(optionIndex);
                        const recommended = question.recommended === optionIndex;
                        return (
                          <button
                            key={`${question.id}:${optionIndex}`}
                            type="button"
                            role={question.multi ? "checkbox" : "radio"}
                            aria-checked={checked}
                            onClick={() => toggleOption(question.id, optionIndex, question.multi ?? false)}
                            style={{
                              display: "grid",
                              gridTemplateColumns: "18px minmax(0, 1fr) auto",
                              alignItems: "start",
                              gap: 9,
                              width: "100%",
                              minHeight: isMobile ? 44 : undefined,
                              padding: "9px 10px",
                              border: `1px solid ${checked ? "color-mix(in srgb, var(--accent) 55%, var(--border))" : "var(--border)"}`,
                              borderLeft: checked ? "2px solid var(--accent)" : "1px solid var(--border)",
                              borderRadius: "var(--radius-control)",
                              background: checked ? "var(--bg-selected)" : "var(--bg)",
                              color: "var(--text)",
                              cursor: "pointer",
                              textAlign: "left",
                            }}
                          >
                            <span
                              aria-hidden="true"
                              style={{
                                display: "grid",
                                placeItems: "center",
                                width: 16,
                                height: 16,
                                marginTop: 1,
                                border: `1px solid ${checked ? "var(--accent)" : "var(--text-dim)"}`,
                                borderRadius: "var(--radius-control)",
                                background: checked ? "var(--accent)" : "transparent",
                                color: "var(--accent-fg, var(--bg))",
                                fontSize: 11,
                                lineHeight: 1,
                              }}
                            >
                              {checked && (question.multi ? (
                                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <polyline points="2 5.2 4.1 7.2 8 2.8" />
                                </svg>
                              ) : (
                                <span style={{ width: 5, height: 5, borderRadius: "var(--radius-control)", background: "currentColor" }} />
                              ))}
                            </span>
                            <span style={{ minWidth: 0 }}>
                              <span style={{ display: "block", fontSize: 12.5, fontWeight: checked ? 650 : 500 }}>{option.label}</span>
                              {option.description && (
                                <span style={{ display: "block", marginTop: 3, color: "var(--text-muted)", fontSize: 11, lineHeight: 1.45 }}>
                                  {option.description}
                                </span>
                              )}
                              {checked && option.preview && (
                                <span style={{ display: "block", marginTop: 8, padding: "7px 8px", borderLeft: "2px solid var(--accent)", background: "var(--bg-subtle)", color: "var(--text-muted)", fontSize: 11, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>
                                  {option.preview}
                                </span>
                              )}
                            </span>
                            {recommended && (
                              <span style={{ color: "var(--text-dim)", fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                                {t("chat.recommended")}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      value={customAnswers[question.id] ?? ""}
                      onChange={(event) => setCustomAnswers((current) => ({ ...current, [question.id]: event.target.value }))}
                      onKeyDown={(event) => {
                        if ((event.metaKey || event.ctrlKey) && event.key === "Enter") submitAnswers();
                      }}
                      placeholder={t("chat.customAnswer")}
                      aria-label={t("chat.customAnswer")}
                      style={{
                        width: "100%",
                        height: isMobile ? 44 : 34,
                        marginTop: 9,
                        padding: "0 10px",
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius-control)",
                        background: "var(--bg)",
                        color: "var(--text)",
                        fontFamily: "var(--font-mono)",
                        fontSize: 11,
                      }}
                    />
                  </section>
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 8, padding: "10px 16px", borderTop: "1px solid var(--border)", background: "var(--bg-panel)" }}>
            <button
              type="button"
              onClick={() => onRespond(request, { cancelled: true })}
              style={{ minHeight: isMobile ? 44 : 28, padding: "0 12px", border: "1px solid var(--border-strong)", borderRadius: "var(--radius-control)", background: "transparent", color: "var(--text-muted)", cursor: "pointer", fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase" }}
            >
              {t("chat.cancel")}
            </button>
            <button
              type="button"
              onClick={() => onRespond(request, { value: JSON.stringify({ kind: "chat" }) })}
              style={{ minHeight: isMobile ? 44 : 28, padding: "0 12px", border: "1px solid var(--border-strong)", borderRadius: "var(--radius-control)", background: "transparent", color: "var(--text)", cursor: "pointer", fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase" }}
            >
              {t("chat.chatAboutThis")}
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={submitAnswers}
              className="os-btn-primary"
              style={{
                minHeight: isMobile ? 44 : 28,
                padding: "0 12px",
                fontSize: 12,
                cursor: canSubmit ? "pointer" : "not-allowed",
                opacity: canSubmit ? 1 : 0.45,
              }}
            >
              {t("chat.submitAnswer")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (request.method === "plan_review") {
    return (
      <div
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 90,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
          background: "color-mix(in srgb, #000 30%, transparent)",
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`plan-review-${request.id}`}
          style={{
            display: "flex",
            flexDirection: "column",
            width: "min(820px, 100%)",
            height: "min(820px, calc(100dvh - 32px))",
            overflow: "hidden",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-panel)",
            background: "var(--bg)",
          }}
        >
          <div style={{ padding: "10px 16px 12px", borderBottom: "1px solid var(--border)", background: "var(--bg-subtle)" }}>
            <div style={{ color: "var(--text-dim)", fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.8px", textTransform: "uppercase" }}>
              {t("chat.planApproval")}
            </div>
            <div id={`plan-review-${request.id}`} style={{ marginTop: 2, color: "var(--text)", fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 300, letterSpacing: "-0.2px" }}>
              {request.title}
            </div>
            <div style={{ marginTop: 5, color: "var(--text-dim)", fontFamily: "var(--font-mono)", fontSize: 11, overflowWrap: "anywhere" }}>
              {request.planFilePath}
            </div>
          </div>

          <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "18px 20px" }}>
            <MarkdownBody>{request.planContent}</MarkdownBody>
          </div>

          <div style={{ padding: "12px 16px", borderTop: "1px solid var(--border)", background: "var(--bg-panel)" }}>
            <textarea
              value={planFeedback}
              onChange={(event) => setPlanFeedback(event.target.value)}
              placeholder={t("chat.planFeedback")}
              aria-label={t("chat.planFeedback")}
              style={{
                width: "100%",
                minHeight: 64,
                maxHeight: 150,
                padding: "9px 10px",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-control)",
                resize: "vertical",
                background: "var(--bg)",
                color: "var(--text)",
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                lineHeight: 1.5,
              }}
            />
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 8, marginTop: 9 }}>
              <button
                type="button"
                onClick={() => onRespond(request, {
                  value: JSON.stringify({ action: "refine", feedback: planFeedback.trim() }),
                })}
                style={{ minHeight: isMobile ? 44 : 28, padding: "0 12px", border: "1px solid var(--border-strong)", borderRadius: "var(--radius-control)", background: "transparent", color: "var(--text)", cursor: "pointer", fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase" }}
              >
                {t("chat.refinePlan")}
              </button>
              <button
                type="button"
                onClick={() => onRespond(request, { value: JSON.stringify({ action: "approve" }) })}
                className="os-btn-primary"
                style={{ minHeight: isMobile ? 44 : 28, padding: "0 12px", fontSize: 12, cursor: "pointer" }}
              >
                {t("chat.approvePlan")}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }


  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 90,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "color-mix(in srgb, #000 18%, transparent)",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        style={{
          width: "min(560px, 100%)",
          border: "1px solid var(--border-strong)",
          borderRadius: "var(--radius-panel)",
          boxShadow: "var(--shadow-2)",
          background: "var(--bg)",
          overflow: "hidden",
        }}
      >
        <div style={{ padding: "8px 14px", borderBottom: "1px solid var(--border)", background: "var(--bg-subtle)" }}>
          <div style={{ color: "var(--text)", fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.8px", textTransform: "uppercase" }}>{request.title}</div>
          <div style={{ marginTop: 1, color: "var(--text-dim)", fontSize: 11, fontFamily: "var(--font-mono)" }}>{t("chat.extensionRequest")}</div>
        </div>

        <div style={{ padding: 14 }}>
          {request.method === "confirm" && (
            <div style={{ color: "var(--text-muted)", fontSize: 13, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{request.message}</div>
          )}
          {request.method === "select" && (
            <div style={{ display: "grid", gap: 8 }}>
              {request.options.map((option) => (
                <button
                  key={option}
                  onClick={() => onRespond(request, { value: option })}
                  style={{
                    width: "100%",
                    minHeight: isMobile ? 44 : undefined,
                    padding: "9px 10px",
                    borderRadius: "var(--radius-control)",
                    border: "1px solid var(--border)",
                    background: "var(--bg-panel)",
                    color: "var(--text)",
                    cursor: "pointer",
                    textAlign: "left",
                    fontSize: 13,
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          )}
          {request.method === "input" && (
            <input
              autoFocus
              value={value}
              placeholder={request.placeholder}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitValue();
                if (e.key === "Escape") onRespond(request, { cancelled: true });
              }}
              style={{
                width: "100%",
                minHeight: isMobile ? 44 : undefined,
                padding: "9px 10px",
                borderRadius: "var(--radius-control)",
                border: "1px solid var(--border)",
                background: "var(--bg-subtle)",
                color: "var(--text)",
                fontSize: 13,
              }}
            />
          )}
          {request.method === "editor" && (
            <textarea
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") onRespond(request, { cancelled: true });
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submitValue();
              }}
              style={{
                width: "100%",
                minHeight: 220,
                padding: 10,
                borderRadius: "var(--radius-control)",
                border: "1px solid var(--border)",
                background: "var(--bg-subtle)",
                color: "var(--text)",
                resize: "vertical",
                fontSize: 13,
                lineHeight: 1.55,
                fontFamily: "var(--font-mono)",
              }}
            />
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, padding: "10px 14px", borderTop: "1px solid var(--border)", background: "var(--bg-panel)" }}>
          <button
            onClick={() => onRespond(request, { cancelled: true })}
            style={{
              minHeight: isMobile ? 44 : 28,
              padding: "0 12px",
              borderRadius: "var(--radius-control)",
              border: "1px solid var(--border-strong)",
              background: "transparent",
              color: "var(--text-muted)",
              cursor: "pointer",
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: "0.6px",
              textTransform: "uppercase",
            }}
          >
             {t("chat.cancel")}
          </button>
          {request.method === "confirm" ? (
            <button
              onClick={submitValue}
              className="os-btn-primary"
              style={{ minHeight: isMobile ? 44 : 28, padding: "0 12px", fontSize: 12, cursor: "pointer" }}
            >
               {t("chat.confirm")}
            </button>
          ) : request.method !== "select" ? (
            <button
              onClick={submitValue}
              className="os-btn-primary"
              style={{ minHeight: isMobile ? 44 : 28, padding: "0 12px", fontSize: 12, cursor: "pointer" }}
            >
               {t("chat.submit")}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

type ExtensionCustomRequest = Extract<ExtensionUiRequest, { method: "custom" }>;

function renderAnsiLine(line: string, keyPrefix: string): ReactNode[] {
  return parseAnsiLine(line).map((segment, index) => (
    Object.keys(segment.style).length > 0
      ? <span key={`${keyPrefix}-${index}`} style={segment.style}>{segment.text}</span>
      : segment.text
  ));
}

function ExtensionCustomPanel({
  request,
  onInput,
}: {
  request: ExtensionCustomRequest;
  onInput: (request: ExtensionCustomRequest, data: string) => void;
}) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const composingRef = useRef(false);
  const displayLines = normalizeCustomPanelLines(request.lines);

  useEffect(() => {
    inputRef.current?.focus();
  }, [request.id]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 95,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "color-mix(in srgb, #000 18%, transparent)",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(event) => {
          if (!(event.target as HTMLElement).closest("button")) inputRef.current?.focus();
        }}
        style={{
          position: "relative",
          width: "min(920px, 100%)",
          maxHeight: "min(760px, calc(100vh - 40px))",
          border: "1px solid var(--border-strong)",
          borderRadius: "var(--radius-panel)",
          boxShadow: "var(--shadow-2)",
          background: "var(--bg)",
          overflow: "hidden",
        }}
      >
        <textarea
          ref={inputRef}
           aria-label={t("chat.extensionInput")}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onKeyDown={(event) => {
            if (composingRef.current || event.nativeEvent.isComposing) return;
            const data = toTerminalKeyData(event);
            if (!data) return;
            event.preventDefault();
            event.stopPropagation();
            onInput(request, data);
          }}
          onInput={(event) => {
            if (composingRef.current || event.nativeEvent.isComposing) return;
            const text = event.currentTarget.value;
            event.currentTarget.value = "";
            if (text) onInput(request, text);
          }}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={(event) => {
            composingRef.current = false;
            const input = event.currentTarget;
            queueMicrotask(() => {
              const text = input.value;
              input.value = "";
              if (text) onInput(request, text);
            });
          }}
          onPaste={(event) => {
            event.preventDefault();
            const text = event.clipboardData.getData("text");
            if (text) onInput(request, asBracketedPaste(text));
          }}
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            padding: 0,
            border: 0,
            opacity: 0,
            pointerEvents: "none",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "5px 10px", borderBottom: "1px solid var(--border)", background: "var(--bg-subtle)" }}>
           <div style={{ color: "var(--text)", fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.8px", textTransform: "uppercase" }}>{t("chat.extensionPanel")}</div>
          <button
            onClick={() => onInput(request, "\x03")}
            style={{
              minHeight: isMobile ? 44 : 28,
              padding: isMobile ? "0 12px" : "3px 9px",
              borderRadius: "var(--radius-control)",
              border: "1px solid var(--border-strong)",
              background: "transparent",
              color: "var(--text-muted)",
              cursor: "pointer",
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: "0.6px",
              textTransform: "uppercase",
            }}
          >
             {t("chat.close")}
          </button>
        </div>
        <pre
          style={{
            margin: 0,
            padding: 14,
            maxHeight: "calc(min(760px, 100vh - 40px) - 48px)",
            overflow: "auto",
            background: "var(--tool-bg)",
            color: "var(--text)",
            fontFamily: "var(--font-mono)",
            fontSize: 13,
            lineHeight: 1.45,
            whiteSpace: "pre",
          }}
        >
          {(displayLines.length ? displayLines : [""]).map((line, index, allLines) => (
            <Fragment key={index}>
              {renderAnsiLine(line, `line-${index}`)}
              {index < allLines.length - 1 ? "\n" : null}
            </Fragment>
          ))}
        </pre>
      </div>
    </div>
  );
}
