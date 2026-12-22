"use client";

import React, { useRef, useState, useCallback, useEffect, useImperativeHandle, useMemo, forwardRef, KeyboardEvent } from "react";
import type { BuiltinSlashCommandResult, CompactResultInfo, QueuedMessages } from "@/hooks/useAgentSession";
import type { ModelRoleAssignment, SkillsResponse } from "@/lib/api-types";
import type { ContextUsage, SlashCommandInfo } from "@/lib/omp-types";
import type { TextContent, UserMessage } from "@/lib/types";
import {
  clearDraft,
  getDraft,
  mergeRestoredSubmissionDraft,
  mergeRestoredSubmissionText,
  rekeyDraft as rekeyStoredDraft,
  setDraft,
  type ChatDraftImage,
} from "@/lib/draft-store";
import {
  MAX_ATTACHED_IMAGE_BYTES,
  MAX_ATTACHED_IMAGES,
  isBase64ImageWithinLimits,
} from "@/lib/image-attachments";
import { downscaleImageFile } from "@/lib/image-downscale";
import {
  buildEntriesFromFiles, buildAtInsertText, extractAtQuery, filterFileEntries,
  type AtQueryMatch, type FileIndexEntry,
} from "@/lib/file-fuzzy";
import {
  MAX_CHAT_UPLOAD_LABEL,
  appendUploadReferences,
  formatFileSize,
  uploadFileToCwd,
  type UploadedFile,
} from "@/lib/file-upload-client";
import { FolderIcon, getFileIcon } from "./FileIcons";
import { formatTokenCount } from "@/lib/format-tokens";
import { useIsMobile } from "@/hooks/useIsMobile";
import { usePopupPlacement } from "@/hooks/usePopupPlacement";
import { computePopupPlacement, preferredPopupHeight, POPUP_GAP_PX, type PopupSide } from "@/lib/popup-placement";
import { Pressable } from "./motion/Pressable";
import { Spin } from "./motion/Enter";
import { Skeleton } from "./motion/Skeleton";
import { ThinkingDots } from "./motion/ThinkingDots";
import { Kbd } from "@/components/ui/kbd";
import { useI18n } from "@/hooks/useI18n";
import { useQuickPhrases } from "@/hooks/useQuickPhrases";
import { quickPhraseCaption } from "@/lib/quick-phrases";
import { classifyEnter, createEnterGestureState, type EnterGestureState } from "@/lib/chat-input-enter";
import { describeModelSwitchFailure, type ModelSwitchFailure } from "@/lib/model-switch-queue";
import { PRESET_DEFAULT, PRESET_FULL } from "@/lib/tool-presets";

export interface AttachedImage {
  data: string;   // base64, no prefix
  mimeType: string;
  previewUrl: string; // object URL for display
}

interface ModelOption {
  provider: string;
  modelId: string;
  name: string;
}

interface Props {
  onSend: (message: string, images?: AttachedImage[]) => void;
  onAbort: () => void;
  onSteer?: (message: string, images?: AttachedImage[]) => void;
  onFollowUp?: (message: string, images?: AttachedImage[]) => void;
  onPromptWithStreamingBehavior?: (message: string, behavior: "steer" | "followUp", images?: AttachedImage[]) => void;
  isStreaming: boolean;
  /**
   * Whether an agent is working right now.
   *
   * `isStreaming` is the busy state of the whole surface — it is also true
   * while a shell command runs. The working indicator is about the agent, so it
   * gets its own flag instead of guessing from the busy state.
   */
  isAgentRunning?: boolean;
  model?: { provider: string; modelId: string } | null;
  isAutoModelSelection?: boolean;
  modelNames?: Record<string, string>;
  modelList?: { id: string; name: string; provider: string }[];
  modelError?: string | null;
  /** Diagnostics from resolving `enabledModels`, e.g. a pattern that matched nothing. */
  modelScopeWarnings?: string[];
  onModelChange?: (provider: string, modelId: string) => void;
  /** omp's model roles (default/smol/slow/plan/commit/…) with their assignments. */
  modelRoles?: ModelRoleAssignment[];
  onRoleModelChange?: (role: string) => void;
  modelSwitching?: boolean;
  /** Ein gescheiterter Wechsel; wird im Composer gezeigt, nicht als Notiz. */
  modelSwitchError?: ModelSwitchFailure | null;
  onDismissModelSwitchError?: () => void;
  onCompact?: () => void;
  onAbortCompaction?: () => void;
  isCompacting?: boolean;
  compactError?: string | null;
  compactResult?: CompactResultInfo | null;
  toolPreset?: "none" | "default" | "full";
  onToolPresetChange?: (preset: "none" | "default" | "full") => void;
  /** Vibe mode runs on a reduced toolset; applying a preset would overwrite it. */
  vibeEnabled?: boolean;
  thinkingLevel?: "auto" | "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
  effectiveThinkingLevel?: string;
  onThinkingLevelChange?: (level: "auto" | "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max") => void;
  availableThinkingLevels?: string[] | null;
  thinkingLevelMap?: Record<string, string | null> | null;
  retryInfo?: { attempt: number; maxAttempts: number; errorMessage?: string } | null;
  queuedMessages?: QueuedMessages | null;
  inputHistory?: string[];
  onRecallQueue?: () => void;
  slashCommands?: SlashCommandInfo[];
  slashCommandsLoading?: boolean;
  onLoadSlashCommands?: () => Promise<SlashCommandInfo[]> | SlashCommandInfo[];
  onBuiltinCommand?: (message: string) => Promise<BuiltinSlashCommandResult>;
  soundEnabled?: boolean;
  onSoundToggle?: () => void;
  onAudioUnlock?: () => void;
  draftKey?: string;
  /** Session working directory — enables the @ file autocomplete menu */
  cwd?: string | null;
  contextUsage?: ContextUsage | null;
}

export interface ChatInputHandle {
  /** Focus the composer and put the caret at the end (prefilled drafts). */
  focus: () => void;
  insertText: (text: string) => void;
  insertIfEmpty: (text: string) => void;
  replaceMessage: (message: UserMessage) => void;
  prependText: (text: string) => void;
  /** Bilder und andere Dateien aus Zwischenablage oder Drag-and-drop. */
  addFiles: (files: File[]) => void;
  rekeyDraft: (previousKey: string, nextKey: string) => void;
  restoreSubmission: (text: string, images?: ChatDraftImage[], targetDraftKey?: string) => void;
}

const TOOL_PRESETS = ["off", "default", "full"] as const;
const TOOL_PRESET_MAP: Record<"off" | "default" | "full", "none" | "default" | "full"> = { off: "none", default: "default", full: "full" };
const DEFAULT_TOOL_LABEL = PRESET_DEFAULT.join(" · ");
const FULL_TOOL_ADDITIONS = PRESET_FULL.filter((name) => !PRESET_DEFAULT.includes(name)).join(" · ");
const COMPOSITION_END_ENTER_GRACE_MS = 100;

/** Offset a composer popup from the input on the side placement chose. */
function popupOffset(side: PopupSide): React.CSSProperties {
  return side === "above"
    ? { bottom: `calc(100% + ${POPUP_GAP_PX}px)` }
    : { top: `calc(100% + ${POPUP_GAP_PX}px)` };
}

const MODEL_FILTER_THRESHOLD = 8;
const MODEL_DROPDOWN_MAX_HEIGHT_PX = 460;
const MODEL_OPTION_COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function compareModelOptions(a: ModelOption, b: ModelOption): number {
  return MODEL_OPTION_COLLATOR.compare(a.name || a.modelId, b.name || b.modelId)
    || MODEL_OPTION_COLLATOR.compare(a.provider, b.provider)
    || MODEL_OPTION_COLLATOR.compare(a.modelId, b.modelId);
}

export function filterModelOptions(options: ModelOption[], query: string): ModelOption[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return options;

  return options.filter((option) => (
    `${option.name} ${option.modelId}`
      .toLocaleLowerCase()
      .includes(normalizedQuery)
  ));
}


/**
 * The "no dormancy info" case, shared so it has one identity.
 *
 * A fresh `{}` per render made the `useMemo` in `ChatInput` see a changed
 * dependency on every render, which defeated the whole memo chain below it and
 * is what the React Compiler reported as "This dependency may be modified
 * later". Frozen because nothing writes dormancy into it.
 */
const EMPTY_SKILL_DORMANCY: Record<string, boolean> = Object.freeze({});
const THINKING_LEVELS = ["auto", "off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;
const THINKING_LEVEL_DESC_KEYS: Record<typeof THINKING_LEVELS[number], string> = {
  auto: "chat.thinkingAuto", off: "chat.thinkingOff", minimal: "chat.thinkingMinimal", low: "chat.thinkingLow",
  medium: "chat.thinkingMedium", high: "chat.thinkingHigh", xhigh: "chat.thinkingXhigh", max: "chat.thinkingMax",
};

type LocalBuiltinSlashCommand = {
  name: string;
  descriptionKey: string;
  source: "builtin";
};

type SlashCommandPaletteItem = SlashCommandInfo | LocalBuiltinSlashCommand;

type SlashCommandSource = SlashCommandPaletteItem["source"];

const BUILTIN_SLASH_COMMANDS: LocalBuiltinSlashCommand[] = [
  { name: "compact", descriptionKey: "chat.commandCompact", source: "builtin" },
  { name: "reload", descriptionKey: "chat.commandReload", source: "builtin" },
  { name: "name", descriptionKey: "chat.commandName", source: "builtin" },
  { name: "session", descriptionKey: "chat.commandSession", source: "builtin" },
  { name: "copy", descriptionKey: "chat.commandCopy", source: "builtin" },
  { name: "vibe", descriptionKey: "chat.commandVibe", source: "builtin" },
];

const SLASH_SOURCES: SlashCommandSource[] = ["builtin", "extension", "custom", "mcp_prompt", "prompt", "file", "skill"];

const SLASH_SOURCE_GROUP_LABEL_KEYS: Record<SlashCommandSource, string> = {
  builtin: "chat.builtIn",
  extension: "chat.extensions",
  custom: "chat.customCommands",
  mcp_prompt: "chat.mcpPrompts",
  prompt: "chat.prompts",
  file: "chat.fileCommands",
  skill: "chat.skills",
};

const SLASH_SOURCE_ORDER: Record<SlashCommandSource, number> = {
  builtin: 0,
  extension: 1,
  custom: 2,
  mcp_prompt: 3,
  prompt: 4,
  file: 5,
  skill: 6,
};

function slashMatchRank(command: SlashCommandPaletteItem, query: string, t: (key: string) => string): number {
  const name = command.name.toLowerCase();
  const description = getSlashDescription(command, t).toLowerCase();
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(query)) return 2;
  if (description.includes(query)) return 3;
  return 4;
}

function getSlashDescription(command: SlashCommandPaletteItem, t: (key: string) => string): string {
  return "descriptionKey" in command ? t(command.descriptionKey) : command.description ?? "";
}

// Skill slash commands are named "skill:<skillName>"; look the skill up in the
// dormancy map fetched from /api/skills. Unknown skills are treated as active.
function isDormantSkillCommand(command: SlashCommandPaletteItem, dormancy: Record<string, boolean>): boolean {
  if (command.source !== "skill" || !command.name.startsWith("skill:")) return false;
  return dormancy[command.name.slice("skill:".length)] === true;
}

/** One entry of the palette, with the index it will be selected at. */
export interface SlashCommandLayoutItem {
  command: SlashCommandPaletteItem;
  index: number;
}

/** Commands of one source, in selection order. */
export interface SlashCommandGroup {
  source: SlashCommandSource;
  items: SlashCommandLayoutItem[];
}

export interface SlashCommandLayout {
  commands: SlashCommandPaletteItem[];
  groups: SlashCommandGroup[];
}

export function buildSlashCommandLayout(
  commands: SlashCommandPaletteItem[],
  dormancy: Record<string, boolean>,
): SlashCommandLayout {
  let index = 0;
  const groups = SLASH_SOURCES
    .map((source) => {
      const sourceCommands = commands.filter((command) => command.source === source);
      const orderedCommands = source === "skill"
        ? [
            ...sourceCommands.filter((command) => !isDormantSkillCommand(command, dormancy)),
            ...sourceCommands.filter((command) => isDormantSkillCommand(command, dormancy)),
          ]
        : sourceCommands;
      return {
        source,
        items: orderedCommands.map((command) => ({ command, index: index++ })),
      };
    })
    .filter((group) => group.items.length > 0);

  return {
    commands: groups.flatMap((group) => group.items.map(({ command }) => command)),
    groups,
  };
}

function imageToDraftImage(image: AttachedImage): ChatDraftImage {
  return { data: image.data, mimeType: image.mimeType };
}

function draftImageToAttachedImage(image: ChatDraftImage): AttachedImage {
  return {
    ...image,
    previewUrl: `data:${image.mimeType};base64,${image.data}`,
  };
}

function draftImagesToAttachedImages(images: ChatDraftImage[] | undefined): AttachedImage[] {
  return (images ?? [])
    .filter(isBase64ImageWithinLimits)
    .slice(0, MAX_ATTACHED_IMAGES)
    .map(draftImageToAttachedImage);
}

export function canRestoreUserMessage(
  value: string,
  attachedImageCount: number,
  pendingImageCount: number,
): boolean {
  return !value.trim() && attachedImageCount === 0 && pendingImageCount === 0;
}

export function getUserMessageText(message: UserMessage): string {
  if (typeof message.content === "string") return message.content;
  return message.content
    .filter((block): block is TextContent => block.type === "text")
    .map((block) => block.text)
    .join("\n");
}

export function getUserMessageDraftImages(message: UserMessage): ChatDraftImage[] {
  if (typeof message.content === "string") return [];
  return message.content.flatMap((block) => {
    if (block.type !== "image") return [];

    // Support both the current nested image format and older flat pi-ai entries.
    const flat = block as unknown as { data?: unknown; mimeType?: unknown };
    const data = block.source?.type === "base64" ? block.source.data : flat.data;
    const mimeType = block.source?.type === "base64" ? block.source.media_type : flat.mimeType;
    if (typeof data !== "string" || typeof mimeType !== "string") return [];

    const image = { data, mimeType };
    return isBase64ImageWithinLimits(image) ? [image] : [];
  });
}

/**
 * Turn one dropped or pasted file into an attachable image, or `null`.
 *
 * Shrink before the send, not after: a full-resolution photo is several MB of
 * base64, and a handful of them overflows the request body the transport
 * accepts. Downscaling here keeps the attachment instead of silently dropping
 * it once it no longer fits.
 *
 * A free function rather than an inline arrow because the React Compiler can
 * only reason about a body it can see end to end — see the note on
 * `processImageFiles`.
 */
async function prepareAttachment(file: File): Promise<AttachedImage | null> {
  const scaled = await downscaleImageFile(file);
  if (scaled.size > MAX_ATTACHED_IMAGE_BYTES) return null;
  return {
    data: await readFileAsBase64(scaled),
    mimeType: scaled.type,
    previewUrl: URL.createObjectURL(scaled),
  };
}

function revokeImagePreview(image: AttachedImage): void {
  if (image.previewUrl.startsWith("blob:")) {
    URL.revokeObjectURL(image.previewUrl);
  }
}

/** Read a file into the bare base64 payload the agent command carries. */
function readFileAsBase64(file: File): Promise<string> {
  const { promise, resolve, reject } = Promise.withResolvers<string>();
  const reader = new FileReader();
  reader.onload = () => {
    // A data URL reads back as "data:<mime>;base64,<payload>".
    const result = reader.result as string;
    resolve(result.slice(result.indexOf(",") + 1));
  };
  reader.onerror = () => reject(reader.error ?? new Error(`Could not read ${file.name}`));
  reader.readAsDataURL(file);
  return promise;
}

function QueuedMessageRow({ kind, text }: { kind: "steer" | "follow-up"; text: string }) {
  return (
    <div
      title={text}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "3px 10px",
        fontSize: 12,
        color: "var(--text-muted)",
        minWidth: 0,
      }}
    >
      <span
        style={{
          flexShrink: 0,
          fontSize: 11,
          fontWeight: 500,
          letterSpacing: "0.6px",
          textTransform: "uppercase",
          fontFamily: "var(--font-mono)",
          padding: "1px 6px",
          borderRadius: "var(--radius-control)",
          border: `1px solid ${kind === "steer" ? "color-mix(in srgb, var(--accent) 45%, transparent)" : "var(--border)"}`,
          color: kind === "steer" ? "var(--accent)" : "var(--text-dim)",
        }}
      >
        {kind}
      </span>
      <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{text}</span>
    </div>
  );
}

function ModelNoticeBanner({ tone, title, body }: { tone: "error" | "warning"; title: string; body: string }) {
  const color = tone === "error" ? "var(--danger)" : "var(--warning)";
  return (
    <div
      role="alert"
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 8,
        maxHeight: 120,
        marginBottom: 8,
        padding: "7px 10px",
        overflowY: "auto",
        border: `1px solid color-mix(in srgb, ${color} 30%, transparent)`,
        borderRadius: "var(--radius-control)",
        background: `color-mix(in srgb, ${color} 7%, transparent)`,
        color,
        fontSize: 11,
        lineHeight: 1.45,
      }}
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ flexShrink: 0, marginTop: 1 }}
        aria-hidden="true"
      >
        <path d="M10.3 2.9 1.8 17a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 2.9a2 2 0 0 0-3.4 0Z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600 }}>{title}</div>
        <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{body}</div>
      </div>
    </div>
  );
}

export function ModelErrorBanner({ error }: { error?: string | null }) {
  const { t } = useI18n();
  if (!error) return null;
  return <ModelNoticeBanner tone="error" title={t("chat.modelErrorTitle")} body={error} />;
}

/**
 * Warum der letzte Modellwechsel nicht geklappt hat.
 *
 * Steht im Composer und nicht in der Notiz-Leiste: die Notiz verschwindet nach
 * fuenf Sekunden, der Zustand („das Modell ist weiterhin das alte") bleibt. Der
 * Text kommt aus dem Katalog, die Serverantwort wird angehaengt.
 */
export function ModelSwitchErrorBanner({
  failure,
  onDismiss,
}: {
  failure?: ModelSwitchFailure | null;
  onDismiss: () => void;
}) {
  const { t } = useI18n();
  if (!failure) return null;
  return (
    <div role="alert" style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 8 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <ModelNoticeBanner
          tone="error"
          title={t("chat.modelSwitchFailedTitle")}
          body={describeModelSwitchFailure(failure, t)}
        />
      </div>
      <button
        type="button"
        onClick={onDismiss}
        title={t("chat.dismiss")}
        className="max-sm:min-w-[44px] max-sm:min-h-[44px]"
        style={{
          flexShrink: 0,
          width: 22,
          height: 22,
          padding: 0,
          border: "none",
          borderRadius: "var(--radius-control)",
          background: "transparent",
          color: "var(--text-muted)",
          cursor: "pointer",
          lineHeight: 1,
        }}
      >
        ×
      </button>
    </div>
  );
}

/** Surfaces `enabledModels` patterns that matched nothing, so a typo is visible (#307). */
export function ModelScopeWarningBanner({ warnings }: { warnings?: string[] }) {
  if (!warnings || warnings.length === 0) return null;
  return (
    <ModelNoticeBanner
      tone="warning"
      title={warnings.length > 1 ? "Model scope warnings" : "Model scope warning"}
      body={warnings.join("\n")}
    />
  );
}

export const ChatInput = forwardRef<ChatInputHandle, Props>(function ChatInput({
  onSend, onAbort, onSteer, onFollowUp, isStreaming, isAgentRunning, model, isAutoModelSelection, modelNames, modelList, modelError, modelScopeWarnings, onModelChange,
  modelRoles, onRoleModelChange, modelSwitching, modelSwitchError, onDismissModelSwitchError,
  onCompact, onAbortCompaction, isCompacting, compactError, compactResult, toolPreset, onToolPresetChange, vibeEnabled,
  thinkingLevel, effectiveThinkingLevel, onThinkingLevelChange, availableThinkingLevels, thinkingLevelMap,
  retryInfo, queuedMessages, inputHistory = [], onRecallQueue,
  slashCommands, slashCommandsLoading, onLoadSlashCommands,
  onBuiltinCommand,
  soundEnabled, onSoundToggle, onAudioUnlock,
  onPromptWithStreamingBehavior,
  draftKey,
  cwd,
  contextUsage,
}: Props, ref) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  // Modul-Store statt Prop-Kette: der Settings-Dialog schreibt hier hinein und
  // der Composer dieser Instanz liest, ohne dass ein Reload dazwischenliegt.
  const { phrases: quickPhrases } = useQuickPhrases();
  const [value, setValue] = useState(() => (draftKey ? getDraft(draftKey)?.value ?? "" : ""));
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false);
  const [modelDropdownRect, setModelDropdownRect] = useState<{ top: number; bottom: number; left: number; width: number } | null>(null);
  const [modelFilter, setModelFilter] = useState("");
  const [toolDropdownOpen, setToolDropdownOpen] = useState(false);
  const [thinkingDropdownOpen, setThinkingDropdownOpen] = useState(false);
  const [controlsMenuOpen, setControlsMenuOpen] = useState(false);
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>(() => (
    draftKey ? draftImagesToAttachedImages(getDraft(draftKey)?.images) : []
  ));
  /**
   * Dateien, die bereits im Arbeitsordner liegen. Anders als Bilder sind sie
   * kein Teil der Nachricht: der Server hat sie geschrieben, der Composer haelt
   * nur die Referenz. Ein Entfernen des Chips loescht deshalb nichts auf der
   * Platte — der Pfad verschwindet nur aus der Nachricht.
   */
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const trimmedValue = value.trimStart();
  const bashMode = attachedImages.length === 0 && trimmedValue.startsWith("!");
  const bashExcluded = bashMode && trimmedValue.startsWith("!!");
  // Fokus-React-State statt `:focus-within`: die Bar ist inline gestylt, und
  // die Regel in globals.css gehoert nicht diesem Bauteil.
  const [composerFocused, setComposerFocused] = useState(false);
  const [slashMenuOpen, setSlashMenuOpen] = useState(false);
  const [slashActiveIndex, setSlashActiveIndex] = useState(0);
  const [atQuery, setAtQuery] = useState<AtQueryMatch | null>(null);
  const [atMenuOpen, setAtMenuOpen] = useState(false);
  const [atActiveIndex, setAtActiveIndex] = useState(0);
  const [historyMenuOpen, setHistoryMenuOpen] = useState(false);
  const [historyActiveIndex, setHistoryActiveIndex] = useState(0);
  const [fileIndex, setFileIndex] = useState<{ cwd: string; entries: FileIndexEntry[]; truncated: boolean } | null>(null);
  const [fileIndexLoading, setFileIndexLoading] = useState(false);
  const [atServerResult, setAtServerResult] = useState<{ cwd: string; query: string; matches: FileIndexEntry[] } | null>(null);
  const [skillDormancyState, setSkillDormancyState] = useState<{
    cwd: string;
    values: Record<string, boolean>;
  } | null>(null);
  // The `{}` fallback is a fresh object on every render, which made the
  // `useMemo` below see a changed dependency on every render and defeat the
  // whole chain. A shared frozen empty record is the same value by identity.
  const skillDormancy = useMemo(
    () => (cwd && skillDormancyState?.cwd === cwd ? skillDormancyState.values : EMPTY_SKILL_DORMANCY),
    [cwd, skillDormancyState],
  );

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const modelDropdownPanelRef = useRef<HTMLDivElement>(null);
  const toolDropdownRef = useRef<HTMLDivElement>(null);
  const thinkingDropdownRef = useRef<HTMLDivElement>(null);
  const controlsMenuRef = useRef<HTMLDivElement>(null);
  const historyMenuRef = useRef<HTMLDivElement>(null);
  const composerAnchorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileUploadInputRef = useRef<HTMLInputElement>(null);
  const isComposingRef = useRef(false);
  const lastCompositionEndAtRef = useRef(0);
  /**
   * Der Zeitpunkt des letzten Enter — die ganze Erinnerung, die der Doppel-
   * Enter braucht. Die Regel selbst steht in `lib/chat-input-enter.ts`; hier
   * liegt nur der Zustand zwischen zwei Tastendruecken.
   */
  const enterGestureRef = useRef<EnterGestureState>(createEnterGestureState());
  // Ein Absenden pro Anschlag: das Feld wird erst nach dem Netzaufruf geleert,
  // also muss der laufende Absende-Vorgang selbst den zweiten abweisen.
  const queuedSendRef = useRef(false);
  const slashCommandsRequestedRef = useRef(false);
  const slashItemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const atItemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const historyItemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const fileIndexMetaRef = useRef<{ cwd: string; fetchedAt: number } | null>(null);
  const fileIndexFetchingRef = useRef<string | null>(null);
  const draftKeyRef = useRef(draftKey);
  const valueRef = useRef(value);
  const attachedImagesRef = useRef(attachedImages);
  const uploadedFilesRef = useRef(uploadedFiles);
  const pendingImageCountRef = useRef(0);
  valueRef.current = value;
  attachedImagesRef.current = attachedImages;
  uploadedFilesRef.current = uploadedFiles;

  /**
   * Fuegt Text an der Cursorposition ein.
   *
   * Aus dem Imperativ-Handle herausgezogen, weil die Quick-Phrases-Knoepfe
   * dieselbe Routine brauchen, aber den Handle des Composers nicht erreichen
   * koennen — sie werden innerhalb derselben Komponente gerendert. Der Handle
   * delegiert nur noch hierher, damit @-Erwaehnungen und das
   * set_editor_text-Events unveraendert denselben Code nehmen.
   *
   * `valueRef` wird bewusst mitgepflegt: der Snapshot haelt den Wert fuer
   * Send und Draft-Restore synchron, auch wenn der State noch nicht geflusht
   * ist (siehe Kommentar beim Restore-Pfad weiter oben).
   */
  const insertTextAtCursor = useCallback((text: string) => {
    const ta = textareaRef.current;
    if (!ta) {
      setValue((v) => v + (v ? " " : "") + text);
      return;
    }
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? ta.value.length;
    const before = ta.value.slice(0, start);
    const after = ta.value.slice(end);
    const sep = before.length > 0 && !before.endsWith(" ") ? " " : "";
    const newVal = before + sep + text + after;
    valueRef.current = newVal;
    setValue(newVal);
    setAtQuery(null);
    requestAnimationFrame(() => {
      if (!ta) return;
      const pos = start + sep.length + text.length;
      ta.setSelectionRange(pos, pos);
      ta.focus({ preventScroll: true });
      ta.style.height = "auto";
      ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
    });
  }, []);

  useImperativeHandle(ref, () => ({
    focus() {
      const ta = textareaRef.current;
      if (!ta) return;
      ta.focus({ preventScroll: true });
      const end = ta.value.length;
      ta.setSelectionRange(end, end);
      ta.style.height = "auto";
      ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
    },
    insertIfEmpty(text: string) {
      const ta = textareaRef.current;
      const current = ta ? ta.value : value;
      if (current.trim()) return;
      valueRef.current = text;
      setValue(text);
      setAtQuery(null);
      requestAnimationFrame(() => {
        if (!ta) return;
        ta.focus({ preventScroll: true });
        ta.style.height = "auto";
        ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
      });
    },
    replaceMessage(message: UserMessage) {
      const ta = textareaRef.current;
      const current = ta ? ta.value : value;
      if (!canRestoreUserMessage(current, attachedImagesRef.current.length, pendingImageCountRef.current)) return;

      const restoredText = getUserMessageText(message);
      const restoredImages = draftImagesToAttachedImages(getUserMessageDraftImages(message));
      valueRef.current = restoredText;
      attachedImagesRef.current = restoredImages;
      setValue(restoredText);
      setAtQuery(null);
      setHistoryMenuOpen(false);
      setAttachedImages((prev) => {
        prev.forEach(revokeImagePreview);
        return restoredImages;
      });
      requestAnimationFrame(() => {
        if (!ta) return;
        ta.focus({ preventScroll: true });
        ta.style.height = "auto";
        ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
      });
    },
    prependText(text: string) {
      if (!text.trim()) return;
      const ta = textareaRef.current;
      const current = ta ? ta.value : value;
      // Mirrors the TUI's queue restore: queued text first, then whatever
      // the user already typed, separated by a blank line.
      const combined = [text, current].filter((t) => t.trim()).join("\n\n");
      valueRef.current = combined;
      setValue(combined);
      setAtQuery(null);
      requestAnimationFrame(() => {
        if (!ta) return;
        ta.focus({ preventScroll: true });
        ta.setSelectionRange(combined.length, combined.length);
        ta.style.height = "auto";
        ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
      });
    },
    rekeyDraft(previousKey: string, nextKey: string) {
      if (previousKey === nextKey) return;
      if (draftKeyRef.current !== previousKey) {
        rekeyStoredDraft(previousKey, nextKey);
        return;
      }

      const currentDraft = {
        value: valueRef.current,
        images: attachedImagesRef.current.map(imageToDraftImage),
      };
      const moved = rekeyStoredDraft(previousKey, nextKey, currentDraft) ?? { value: "", images: [] };
      const unchanged = moved.value === currentDraft.value
        && moved.images.length === currentDraft.images.length
        && moved.images.every((image, index) => (
          image.data === currentDraft.images[index]?.data
          && image.mimeType === currentDraft.images[index]?.mimeType
        ));
      draftKeyRef.current = nextKey;
      if (unchanged) return;

      const movedImages = draftImagesToAttachedImages(moved.images);
      valueRef.current = moved.value;
      attachedImagesRef.current = movedImages;
      setValue(moved.value);
      setAttachedImages((current) => {
        current.forEach(revokeImagePreview);
        return movedImages;
      });
      setAtQuery(null);
      setHistoryMenuOpen(false);
    },
    restoreSubmission(text: string, images?: ChatDraftImage[], targetDraftKey?: string) {
      if (!text.trim() && !images?.length) return;

      // clearInput is queued before the submission handler runs. Compose with
      // that queued state so a fast rejection cannot observe stale DOM text and
      // then get overwritten by the clear.
      const currentDraftKey = draftKeyRef.current;
      const destinationDraftKey = targetDraftKey ?? currentDraftKey;
      const targetsCurrentComposer = destinationDraftKey === currentDraftKey;
      const storedDraft = !targetsCurrentComposer && destinationDraftKey
        ? getDraft(destinationDraftKey)
        : null;
      const restoredDraft = mergeRestoredSubmissionDraft(
        text,
        images,
        targetsCurrentComposer ? valueRef.current : (storedDraft?.value ?? ""),
        targetsCurrentComposer
          ? attachedImagesRef.current.map(imageToDraftImage)
          : (storedDraft?.images ?? []),
      );
      // The first optimistic message switches ChatWindow out of its empty-state
      // layout and remounts this component. Persist synchronously so recovery is
      // not lost if this instance is the one being unmounted.
      if (destinationDraftKey) setDraft(destinationDraftKey, restoredDraft);
      if (!targetsCurrentComposer) return;
      const restoredImages = images?.length
        ? [
            ...draftImagesToAttachedImages(images).slice(
              0,
              Math.max(0, MAX_ATTACHED_IMAGES - attachedImagesRef.current.length),
            ),
            ...attachedImagesRef.current,
          ].slice(0, MAX_ATTACHED_IMAGES)
        : attachedImagesRef.current;
      // Session promotion can rekey this composer before React flushes the
      // functional updates below, so update the imperative snapshot first.
      valueRef.current = restoredDraft.value;
      attachedImagesRef.current = restoredImages;
      setValue((current) => {
        const restored = mergeRestoredSubmissionText(text, current);
        valueRef.current = restored;
        return restored;
      });
      setAtQuery(null);
      setHistoryMenuOpen(false);
      if (images?.length) {
        setAttachedImages((current) => {
          const available = Math.max(0, MAX_ATTACHED_IMAGES - current.length);
          const restored = draftImagesToAttachedImages(images)
            .slice(0, available);
          const next = restored.length > 0 ? [...restored, ...current] : current;
          attachedImagesRef.current = next;
          return next;
        });
      }
      requestAnimationFrame(() => {
        const ta = textareaRef.current;
        if (!ta) return;
        ta.focus({ preventScroll: true });
        ta.setSelectionRange(ta.value.length, ta.value.length);
        ta.style.height = "auto";
        ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
      });
    },
    insertText: insertTextAtCursor,
    addFiles(files: File[]) {
      // Eine Trennlinie fuer beide Wege: Bilder gehen den Weg mit
      // Downscale und Datenblock, alles andere in den Arbeitsordner und als
      // @-Erwaehnung in die Nachricht.
      const images = files.filter((file) => file.type.startsWith("image/"));
      const others = files.filter((file) => !file.type.startsWith("image/"));
      if (images.length > 0) void processImageFiles(images);
      if (others.length > 0) void processUploadFiles(others);
    },
  }));

  // Created once and never rebuilt. `handleDrop` and the paste handler both
  // list `processImageFiles` as a dependency, so a new function per render would
  // rebuild those on every keystroke.
  //
  // A `useCallback` was the original form and the React Compiler rejected it
  // with "memoized in source but not in compilation output" — it cannot
  // preserve a memo over a body that commits state (`setAttachedImages`) and
  // writes two refs, and it then skips optimizing this whole component. Every
  // value the body touches is a ref or a setter, all stable for the lifetime of
  // the component, so building the closure once at mount reads exactly the same
  // state at call time. That is the same late binding the refs express, stated
  // once instead of per render.
  const processImageFilesRef = useRef<((files: File[]) => Promise<void>) | null>(null);
  if (processImageFilesRef.current === null) {
    processImageFilesRef.current = async (files: File[]) => {
      const remaining = Math.max(
        0,
        MAX_ATTACHED_IMAGES - attachedImagesRef.current.length - pendingImageCountRef.current,
      );
      const imageFiles = files
        .filter((f) => f.type.startsWith("image/"))
        .slice(0, remaining);
      if (!imageFiles.length) return;
      pendingImageCountRef.current += imageFiles.length;
      try {
        const prepared = await Promise.all(imageFiles.map(prepareAttachment));
        const usable = prepared.filter((image): image is AttachedImage => image !== null);
        setAttachedImages((prev) => {
          const accepted = usable.slice(0, Math.max(0, MAX_ATTACHED_IMAGES - prev.length));
          usable.slice(accepted.length).forEach(revokeImagePreview);
          const next = [...prev, ...accepted];
          attachedImagesRef.current = next;
          return next;
        });
      } finally {
        pendingImageCountRef.current -= imageFiles.length;
      }
    };
  }
  const processImageFiles = processImageFilesRef.current;

  const removeImage = useCallback((index: number) => {
    setAttachedImages((prev) => {
      const next = [...prev];
      const [removed] = next.splice(index, 1);
      if (removed) revokeImagePreview(removed);
      attachedImagesRef.current = next;
      return next;
    });
  }, []);

  /**
   * Chip entfernen, Datei behalten: der Server hat sie bereits in den
   * Arbeitsordner geschrieben, und ein Anhang, den man versehentlich anfasst,
   * darf keine Datei loeschen. Deshalb gibt es hier keinen DELETE-Aufruf.
   */
  const removeUploadedFile = useCallback((index: number) => {
    setUploadedFiles((prev) => {
      const next = prev.filter((_, position) => position !== index);
      uploadedFilesRef.current = next;
      return next;
    });
  }, []);

  const clearUploadedFiles = useCallback(() => {
    uploadedFilesRef.current = [];
    setUploadedFiles([]);
    setUploadError(null);
  }, []);

  /**
   * Die gewaehlten Dateien nacheinander hochladen.
   *
   * Ein Request je Datei: die Groessengrenze gilt pro Datei, und ein
   * Fehlschlag nimmt die anderen Anhaenge nicht mit. Der Chip zeigt den Namen
   * aus der Antwort der Route — der Client vergibt keinen.
   */
  // Wie `processImageFiles` bewusst kein `useCallback`: der Koerper setzt
  // State, und ein Memo darueber lehnt der React Compiler ab. Jeder Aufrufer
  // ist ein Inline-Handler (Paste, Drop, Datei-Input, Handle) — dort kostet
  // eine neue Identitaet je Render nichts.
  const processUploadFiles = async (files: File[]) => {
    if (!cwd) {
      setUploadError(t("chat.attachFileNoCwd"));
      return;
    }
    setUploadError(null);
    for (const file of files) {
      const result = await uploadFileToCwd(cwd, file);
      if (!result.ok) {
        setUploadError(
          result.kind === "tooLarge"
            ? t("chat.uploadTooLarge", { size: MAX_CHAT_UPLOAD_LABEL })
            : result.kind === "conflict"
              ? t("chat.uploadConflict", { name: result.name ?? file.name })
              : result.kind === "forbidden"
                ? t("chat.uploadForbidden")
                : t("chat.uploadFailed", { error: result.error }),
        );
        continue;
      }
      setUploadedFiles((prev) => {
        const next = [...prev, result.file];
        uploadedFilesRef.current = next;
        return next;
      });
    }
  };

  const clearImages = useCallback(() => {
    attachedImagesRef.current = [];
    setAttachedImages((prev) => {
      prev.forEach(revokeImagePreview);
      return [];
    });
  }, []);

  const clearInput = useCallback(() => {
    valueRef.current = "";
    setValue("");
    setAtQuery(null);
    setHistoryMenuOpen(false);
    if (draftKey) clearDraft(draftKey);
    if (draftKeyRef.current && draftKeyRef.current !== draftKey) clearDraft(draftKeyRef.current);
    clearImages();
    clearUploadedFiles();
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [clearImages, clearUploadedFiles, draftKey]);

  useEffect(() => {
    if (!draftKey || draftKeyRef.current !== draftKey) return;
    setDraft(draftKey, {
      value,
      images: attachedImages.map(imageToDraftImage),
    });
  }, [attachedImages, draftKey, value]);

  useEffect(() => {
    const previousDraftKey = draftKeyRef.current;
    if (previousDraftKey === draftKey) return;

    if (previousDraftKey) {
      setDraft(previousDraftKey, {
        value: valueRef.current,
        images: attachedImagesRef.current.map(imageToDraftImage),
      });
    }

    const draft = draftKey ? getDraft(draftKey) : null;
    draftKeyRef.current = draftKey;
    const nextValue = draft?.value ?? "";
    const nextImages = draftImagesToAttachedImages(draft?.images);
    valueRef.current = nextValue;
    attachedImagesRef.current = nextImages;
    setValue(nextValue);
    setAtQuery(null);
    setHistoryMenuOpen(false);
    setAttachedImages((prev) => {
      prev.forEach(revokeImagePreview);
      return nextImages;
    });
  }, [draftKey]);

  // Anhaenge gehoeren zu einer Sitzung: nach einem Wechsel des Arbeitsordners
  // (oder der Sitzung) wäre der relative Pfad im Chip falsch. Die Chips fallen
  // weg, die Dateien bleiben im alten Ordner liegen.
  useEffect(() => {
    clearUploadedFiles();
  }, [cwd, draftKey, clearUploadedFiles]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    if (value) ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
  }, [value]);

  useEffect(() => {
    return () => {
      attachedImagesRef.current.forEach(revokeImagePreview);
    };
  }, []);

  /**
   * Slash text is a command, never prose. Both submit paths ask the same
   * handler before sending: the client answers its own commands (vibe, goal,
   * fork, compact, …) without the server's command list, and a turn that is
   * still running must not downgrade them to a prompt. Returns true when the
   * submission was consumed.
   */
  const runBuiltinCommand = useCallback(async (
    msg: string,
    sendPrompt: (prompt: string) => void,
  ): Promise<boolean> => {
    if (!msg.startsWith("/") || !onBuiltinCommand) return false;
    const result = await onBuiltinCommand(msg);
    if (!result.handled) return false;
    if (!result.error) {
      clearInput();
      if (result.prompt) sendPrompt(result.prompt);
    }
    return true;
  }, [clearInput, onBuiltinCommand]);

  const handleSend = useCallback(async () => {
    const msg = value.trim();
    const files = uploadedFiles;
    if (!msg && !attachedImages.length && !files.length) return;
    if (isStreaming) return;
    // Dasselbe Fenster wie in `sendQueued`: das Feld wird erst nach
    // `runBuiltinCommand` geleert, und ein zweiter Anschlag darin schickte den
    // Text ein zweites Mal.
    if (queuedSendRef.current) return;
    queuedSendRef.current = true;
    onAudioUnlock?.();
    try {
      if (!attachedImages.length && !files.length && await runBuiltinCommand(msg, onSend)) return;
      // Der Agent bekommt den Pfad als Text: die Datei liegt bereits im
      // Arbeitsordner, in dem er laeuft.
      const outgoing = appendUploadReferences(msg, files);
      clearInput();
      onSend(outgoing, attachedImages.length ? attachedImages : undefined);
    } finally {
      queuedSendRef.current = false;
    }
  }, [value, attachedImages, uploadedFiles, isStreaming, runBuiltinCommand, onSend, clearInput, onAudioUnlock]);

  const slashQuery = value.startsWith("/") && !/\s/.test(value.slice(1))
    ? value.slice(1).toLowerCase()
    : null;

  // Memoized for the same reason as the layout below: this filtered and sorted
  // list is rebuilt on every render, including every keystroke, and it is the
  // input to the memo that follows.
  const filteredSlashCommands = useMemo(() => {
    if (slashQuery === null) return [];
    const commands = [...(isStreaming ? [] : BUILTIN_SLASH_COMMANDS), ...(slashCommands ?? [])];
    const seenNames = new Set<string>();
    return [...commands]
      .filter((command) => {
        const name = command.name.toLowerCase();
        const description = getSlashDescription(command, t).toLowerCase();
        return name.includes(slashQuery) || description.includes(slashQuery);
      })
      .sort((a, b) => {
        const rankDelta = slashMatchRank(a, slashQuery, t) - slashMatchRank(b, slashQuery, t);
        if (rankDelta !== 0) return rankDelta;
        return SLASH_SOURCE_ORDER[a.source] - SLASH_SOURCE_ORDER[b.source]
          || MODEL_OPTION_COLLATOR.compare(a.name, b.name);
      })
      .filter((command) => {
        const normalizedName = command.name.toLowerCase();
        if (seenNames.has(normalizedName)) return false;
        seenNames.add(normalizedName);
        return true;
      });
  }, [isStreaming, slashCommands, slashQuery, t]);
  // Memoized, because it is a pure function of two inputs and its result was
  // being rebuilt on every render: `displayedSlashCommands` is a brand-new
  // array each time, so every `useCallback` downstream listed a dependency
  // that had already changed before the render ended — which is what made the
  // React Compiler report "This dependency may be modified later" and skip
  // optimizing `getNextSlashIndex`, `handleKeyDown` and this component
  // entirely. Same inputs now yield the same object, which is also fewer
  // allocations on every keystroke in the composer.
  const {
    commands: displayedSlashCommands,
    groups: groupedSlashCommands,
  } = useMemo(
    () => buildSlashCommandLayout(filteredSlashCommands, skillDormancy),
    [filteredSlashCommands, skillDormancy],
  );

  const slashCommandCountLabel = filteredSlashCommands.length === 1
    ? t(slashQuery ? "chat.match" : "chat.command")
    : t(slashQuery ? "chat.matches" : "chat.commands", { count: filteredSlashCommands.length });
  const hasInputText = Boolean(value.trim());
  const canQueueStreamingMessage = hasInputText && attachedImages.length === 0;

  // ── @ file autocomplete ──────────────────────────────────────────────────
  // Recomputed from the text before the caret on every change/caret move.
  // Disabled entirely when there is no cwd (new session without a directory).
  const updateAtQuery = useCallback((text: string, cursor: number | null) => {
    if (!cwd) {
      setAtQuery(null);
      return;
    }
    const pos = cursor ?? text.length;
    setAtQuery(extractAtQuery(text.slice(0, pos)));
  }, [cwd]);

  const atQueryText = atQuery?.query ?? null;
  const atLocalMatches: FileIndexEntry[] = React.useMemo(() => (
    atQueryText !== null && fileIndex && fileIndex.cwd === cwd
      ? filterFileEntries(fileIndex.entries, atQueryText)
      : []
  ), [atQueryText, fileIndex, cwd]);

  // When the client index is truncated (repo larger than the index cap),
  // local filtering cannot see deep files, so queries are also ranked
  // server-side against the full listing. Local matches render immediately
  // and are replaced when the (debounced) server result for the current
  // query arrives; stale responses are ignored via the query/cwd tag.
  const needsServerSearch = Boolean(atQueryText && fileIndex?.truncated && fileIndex.cwd === cwd);
  useEffect(() => {
    if (!needsServerSearch || !cwd || !atQueryText) return;
    const fetchCwd = cwd;
    const query = atQueryText;
    const timer = setTimeout(() => {
      fetch(`/api/file-index?cwd=${encodeURIComponent(fetchCwd)}&q=${encodeURIComponent(query)}`)
        .then((res) => {
          if (!res.ok) throw new Error(`file search failed: ${res.status}`);
          return res.json() as Promise<{ matches?: FileIndexEntry[] }>;
        })
        .then((data) => setAtServerResult({ cwd: fetchCwd, query, matches: data.matches ?? [] }))
        .catch(() => {
          // Keep showing local matches; the next keystroke retries.
        });
    }, 150);
    return () => clearTimeout(timer);
  }, [needsServerSearch, atQueryText, cwd]);

  const serverResultInUse = needsServerSearch
    && atServerResult !== null
    && atServerResult.cwd === cwd
    && atServerResult.query === atQueryText;
  const atMatches: FileIndexEntry[] = serverResultInUse ? atServerResult.matches : atLocalMatches;

  // Open/reset the menu whenever the @token appears or changes (mirrors the
  // slash menu: Escape closes it, the next keystroke re-opens it).
  const atTokenKey = atQuery === null ? null : `${atQuery.start}:${atQuery.quoted ? 1 : 0}:${atQuery.query}`;
  useEffect(() => {
    if (atTokenKey === null) {
      setAtMenuOpen(false);
      setAtActiveIndex(0);
      return;
    }
    setAtMenuOpen(true);
    setAtActiveIndex(0);
  }, [atTokenKey]);

  // Fetch the file index when the menu opens. The server caches per cwd for
  // ~10s, so re-opening refreshes cheaply; while typing nothing refetches.
  const atTokenActive = atQuery !== null;

  // The composer is not always near the bottom of the window — a fresh session
  // centres it — so these popups pick their side and height from the space
  // actually left around it instead of always opening upwards at a fixed vh.
  const historyPlacement = usePopupPlacement(composerAnchorRef, historyMenuOpen, { viewportFraction: 0.44, cap: 360 });
  const slashPlacement = usePopupPlacement(composerAnchorRef, slashMenuOpen, { viewportFraction: 0.56, cap: 460 });
  const atPlacement = usePopupPlacement(composerAnchorRef, atMenuOpen, { viewportFraction: 0.48, cap: 400 });
  useEffect(() => {
    if (!atTokenActive || !cwd) return;
    const meta = fileIndexMetaRef.current;
    if (meta && meta.cwd === cwd && Date.now() - meta.fetchedAt < 10_000) return;
    if (fileIndexFetchingRef.current === cwd) return;
    fileIndexFetchingRef.current = cwd;
    const fetchCwd = cwd;
    setFileIndexLoading(true);
    fetch(`/api/file-index?cwd=${encodeURIComponent(fetchCwd)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`file index failed: ${res.status}`);
        return res.json() as Promise<{ files?: string[]; truncated?: boolean }>;
      })
      .then((data) => {
        setFileIndex({ cwd: fetchCwd, entries: buildEntriesFromFiles(data.files ?? []), truncated: !!data.truncated });
        fileIndexMetaRef.current = { cwd: fetchCwd, fetchedAt: Date.now() };
      })
      .catch(() => {
        // Leave any previous index in place; next open retries.
        fileIndexMetaRef.current = null;
      })
      .finally(() => {
        fileIndexFetchingRef.current = null;
        setFileIndexLoading(false);
      });
  }, [atTokenActive, cwd]);

  const applyAtCompletion = useCallback((entry: FileIndexEntry) => {
    if (!atQuery) return;
    const ta = textareaRef.current;
    const cursor = ta?.selectionStart ?? value.length;
    const before = value.slice(0, atQuery.start);
    let after = value.slice(cursor);
    // Completing inside a quoted token (@"my dir/… with the caret before the
    // closing quote): the replacement carries its own closing quote, so drop
    // the old one right after the caret (mirrors the TUI's applyCompletion).
    if (atQuery.quoted && after.startsWith('"')) {
      after = after.slice(1);
    }
    const insert = buildAtInsertText(entry.path, entry.isDir, atQuery.quoted);
    const newValue = before + insert.text + after;
    const newPos = before.length + insert.cursorOffset;
    setValue(newValue);
    // setValue alone does not fire onChange — re-derive the token here. Files
    // end with a space (token closes, menu hides); directories end with "/"
    // before the caret (token stays open for drill-down into the directory).
    setAtQuery(extractAtQuery(newValue.slice(0, newPos)));
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      el.setSelectionRange(newPos, newPos);
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
    });
  }, [atQuery, value]);

  useEffect(() => {
    if (atActiveIndex >= atMatches.length) {
      setAtActiveIndex(Math.max(0, atMatches.length - 1));
    }
  }, [atMatches.length, atActiveIndex]);

  useEffect(() => {
    atItemRefs.current.length = atMatches.length;
  }, [atMatches.length]);

  useEffect(() => {
    if (!atMenuOpen) return;
    atItemRefs.current[atActiveIndex]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [atActiveIndex, atMenuOpen]);

  useEffect(() => {
    if (historyActiveIndex >= inputHistory.length) {
      setHistoryActiveIndex(Math.max(0, inputHistory.length - 1));
    }
  }, [inputHistory.length, historyActiveIndex]);

  useEffect(() => {
    historyItemRefs.current.length = inputHistory.length;
  }, [inputHistory.length]);

  useEffect(() => {
    if (!historyMenuOpen) return;
    historyItemRefs.current[historyActiveIndex]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [historyActiveIndex, historyMenuOpen]);

  const applyHistoryInput = useCallback((text: string) => {
    setValue(text);
    setHistoryMenuOpen(false);
    setHistoryActiveIndex(0);
    setAtQuery(null);
    requestAnimationFrame(() => {
      const ta = textareaRef.current;
      if (!ta) return;
      ta.focus({ preventScroll: true });
      ta.setSelectionRange(text.length, text.length);
      ta.style.height = "auto";
      ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
    });
  }, []);

  const applySlashCommand = useCallback((command: SlashCommandPaletteItem) => {
    const nextValue = `/${command.name} `;
    setValue(nextValue);
    setSlashMenuOpen(false);
    setSlashActiveIndex(0);
    requestAnimationFrame(() => {
      const ta = textareaRef.current;
      if (!ta) return;
      ta.focus({ preventScroll: true });
      ta.setSelectionRange(nextValue.length, nextValue.length);
      ta.style.height = "auto";
      ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
    });
  }, []);

  const sendQueued = useCallback(async (mode: "steer" | "followup") => {
    // `valueRef`, wie in `classifyEnter`: `value` ist der Stand des letzten
    // Renderns, und ein Anschlag im selben Frame sieht dort noch den Text, den
    // `clearInput` laengst aus dem Feld genommen hat. Genau daraus wird die
    // eigene Nachricht ein zweites Mal abgeschickt (als Steer in den laufenden
    // Turn), waehrend ein abgebrochener Turn zwischen beiden im Transkript
    // steht.
    const msg = valueRef.current.trim();
    if (!msg && !attachedImages.length) return;
    if (attachedImages.length) return;
    // `runBuiltinCommand` haengt an einem Netzaufruf, und erst danach wird das
    // Feld geleert. Ein zweiter Anschlag in diesem Fenster fand den Text noch
    // vor und schickte ihn ein zweites Mal — als Steer in denselben Turn.
    if (queuedSendRef.current) return;
    queuedSendRef.current = true;
    onAudioUnlock?.();
    const streamingBehavior = mode === "steer" ? "steer" : "followUp";
    // A running turn is the window where a slash command used to reach the
    // model as prose: Enter routes here instead of handleSend. Same handler,
    // same rule — the command's own prompt is what may still be sent.
    const sendPrompt = (prompt: string) => {
      if (onPromptWithStreamingBehavior) onPromptWithStreamingBehavior(prompt, streamingBehavior);
      else onSend(prompt);
    };
    let consumed: boolean;
    try {
      consumed = await runBuiltinCommand(msg, sendPrompt);
    } finally {
      queuedSendRef.current = false;
    }
    if (consumed) return;
    // Auch hier die Referenzen: sonst ginge eine gesteuerte Nachricht ohne den
    // Anhang hinaus, obwohl der Chip einen verspricht.
    const outgoing = appendUploadReferences(msg, uploadedFiles);
    clearInput();
    if (mode === "steer" && onSteer) {
      onSteer(outgoing, attachedImages.length ? attachedImages : undefined);
    } else if (mode === "followup" && onFollowUp) {
      onFollowUp(outgoing, attachedImages.length ? attachedImages : undefined);
    }
  }, [attachedImages, uploadedFiles, onSteer, onFollowUp, onSend, runBuiltinCommand, onPromptWithStreamingBehavior, clearInput, onAudioUnlock]);

  const getNextSlashIndex = useCallback((direction: "up" | "down" | "left" | "right") => {
    const lastIndex = displayedSlashCommands.length - 1;
    if (lastIndex < 0) return 0;

    if (direction === "left") return Math.max(0, slashActiveIndex - 1);
    if (direction === "right") return Math.min(lastIndex, slashActiveIndex + 1);

    const currentNode = slashItemRefs.current[slashActiveIndex];
    if (!currentNode) {
      return direction === "down"
        ? Math.min(lastIndex, slashActiveIndex + 1)
        : Math.max(0, slashActiveIndex - 1);
    }

    const currentRect = currentNode.getBoundingClientRect();
    const currentX = currentRect.left + currentRect.width / 2;
    const currentY = currentRect.top + currentRect.height / 2;
    let bestIndex = -1;
    let bestScore = Number.POSITIVE_INFINITY;

    for (let index = 0; index <= lastIndex; index += 1) {
      if (index === slashActiveIndex) continue;
      const node = slashItemRefs.current[index];
      if (!node) continue;
      const rect = node.getBoundingClientRect();
      const candidateY = rect.top + rect.height / 2;
      const verticalDelta = candidateY - currentY;
      if (direction === "down" ? verticalDelta <= 4 : verticalDelta >= -4) continue;

      const candidateX = rect.left + rect.width / 2;
      const score = Math.abs(verticalDelta) * 1000 + Math.abs(candidateX - currentX);
      if (score < bestScore) {
        bestIndex = index;
        bestScore = score;
      }
    }

    if (bestIndex >= 0) return bestIndex;
    return direction === "down"
      ? Math.min(lastIndex, slashActiveIndex + 1)
      : Math.max(0, slashActiveIndex - 1);
  }, [displayedSlashCommands.length, slashActiveIndex]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      const nativeEvent = e.nativeEvent;
      const recentlyComposed = Date.now() - lastCompositionEndAtRef.current < COMPOSITION_END_ENTER_GRACE_MS;
      const isComposing =
        isComposingRef.current ||
        nativeEvent.isComposing ||
        nativeEvent.keyCode === 229;

      if (e.key === "Enter" && !e.shiftKey && (isComposing || recentlyComposed)) {
        if (recentlyComposed) e.preventDefault();
        return;
      }

      if (historyMenuOpen && !isComposing) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setHistoryActiveIndex((i) => Math.min(Math.max(0, inputHistory.length - 1), i + 1));
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setHistoryActiveIndex((i) => Math.max(0, i - 1));
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setHistoryMenuOpen(false);
          return;
        }
        if ((e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) && inputHistory[historyActiveIndex]) {
          e.preventDefault();
          applyHistoryInput(inputHistory[historyActiveIndex]);
          return;
        }
      }

      if (slashMenuOpen && slashQuery !== null) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setSlashActiveIndex(getNextSlashIndex("down"));
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setSlashActiveIndex(getNextSlashIndex("up"));
          return;
        }
        if (e.key === "ArrowRight") {
          e.preventDefault();
          setSlashActiveIndex(getNextSlashIndex("right"));
          return;
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          setSlashActiveIndex(getNextSlashIndex("left"));
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setSlashMenuOpen(false);
          return;
        }
        if ((e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) && displayedSlashCommands[slashActiveIndex]) {
          e.preventDefault();
          applySlashCommand(displayedSlashCommands[slashActiveIndex]);
          return;
        }
      }

      // @ file menu — skip while composing so IME candidate navigation
      // (arrows/Enter/Tab) is never intercepted.
      if (atMenuOpen && atQuery !== null && !isComposing) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setAtActiveIndex((i) => Math.min(Math.max(0, atMatches.length - 1), i + 1));
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setAtActiveIndex((i) => Math.max(0, i - 1));
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setAtMenuOpen(false);
          return;
        }
        if ((e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) && atMatches[atActiveIndex]) {
          e.preventDefault();
          applyAtCompletion(atMatches[atActiveIndex]);
          return;
        }
      }

      if (e.key === "ArrowUp" && !isComposing && !isStreaming && inputHistory.length > 0 && value.trim().length === 0) {
        e.preventDefault();
        setSlashMenuOpen(false);
        setAtMenuOpen(false);
        setHistoryActiveIndex(inputHistory.length - 1);
        setHistoryMenuOpen(true);
        return;
      }

      // Esc stops the agent when no slash/@/history menu or IME composition is active.
      if (e.key === "Escape" && !isComposing && isStreaming && onAbort) {
        e.preventDefault();
        onAbort();
        return;
      }

      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();

        /**
         * Der Doppel-Enter: zwei Anschlaege in schneller Folge sind **eine**
         * Geste. Die Entscheidung selbst steht in `lib/chat-input-enter.ts`;
         * hier wird sie nur angewandt.
         *
         * Gelesen wird `valueRef`, nicht `value`. Das ist der Unterschied, an
         * dem die Geste sonst scheitert: `value` kommt aus dem Abschluss des
         * letzten Renderns, und zwei Anschlaege im selben Frame sehen beide
         * noch den alten Text. `clearInput` pflegt `valueRef` synchron, also
         * sieht der zweite Anschlag, dass das Feld schon leer ist.
         *
         * Was das erste Enter getan hat, bleibt unangetastet: laeuft ein Turn,
         * schickt `sendQueued` den Text als Steer; ohne Turn sendet
         * `handleSend`. In beiden Faellen ist das Feld danach leer, und der
         * zweite Anschlag findet nichts mehr vor — er wird verbraucht und
         * nicht gesendet. Genau das verhindert zwei Fehler auf einmal: den
         * doppelten Versand im Leerlauf und den zweimaligen Steer waehrend
         * eines Turns.
         *
         * `gesture: true` faengt den einen Fall, in dem das Feld nach dem
         * ersten Anschlag **noch** Inhalt hat: `handleSend` wartet bei einem
         * Slash-Befehl auf `onBuiltinCommand`, bevor es leert. Ein zweiter
         * Anschlag in diesem Fenster ist trotzdem die Geste und nicht eine
         * zweite Eingabe.
         */
        const decided = classifyEnter(enterGestureRef.current, {
          nowMs: Date.now(),
          hasDraft: valueRef.current.trim().length > 0 || attachedImages.length > 0 || uploadedFiles.length > 0,
          disabled: false,
          // Zusammensetzung und Menues sind oben schon abgefangen.
          isComposing: false,
        });
        enterGestureRef.current = decided.state;
        if (decided.action.kind === "ignore") return;
        if (decided.gesture) return;

        if (isStreaming && (onSteer || onFollowUp)) {
          // Default Enter sends as steer if available, else followup
          sendQueued(onSteer ? "steer" : "followup");
        } else {
          handleSend();
        }
      }
    },
    [isStreaming, onSteer, onFollowUp, onAbort, slashMenuOpen, slashQuery, displayedSlashCommands, slashActiveIndex, applySlashCommand, sendQueued, handleSend, getNextSlashIndex, atMenuOpen, atQuery, atMatches, atActiveIndex, applyAtCompletion, historyMenuOpen, inputHistory, historyActiveIndex, applyHistoryInput, value, attachedImages, uploadedFiles.length]
  );

  const handleInput = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
  }, []);

  // Kein `useCallback`: der Handler haengt an `processUploadFiles` (cwd und
  // Katalog aendern sich), und ein Memo darueber kann der React Compiler nicht
  // erhalten. Eine neue Identitaet je Render ist an `onPaste` kostenlos.
  const handlePaste = (e: React.ClipboardEvent) => {
    // Jede Datei aus der Zwischenablage zaehlt, nicht nur Bilder: ein
    // kopierter PDF-Anhang wurde vorher stillschweigend verworfen.
    const items = Array.from(e.clipboardData?.items ?? []);
    const files = items
      .filter((item) => item.kind === "file")
      .map((item) => item.getAsFile())
      .filter((f): f is File => f !== null);
    if (!files.length) return;
    e.preventDefault();
    const images = files.filter((file) => file.type.startsWith("image/"));
    const others = files.filter((file) => !file.type.startsWith("image/"));
    if (images.length > 0) void processImageFiles(images);
    if (others.length > 0) void processUploadFiles(others);
  };

  useEffect(() => {
    if (slashQuery === null) {
      setSlashMenuOpen(false);
      setSlashActiveIndex(0);
      slashCommandsRequestedRef.current = false;
      return;
    }
    setSlashMenuOpen(true);
    setSlashActiveIndex(0);
    if (!slashCommandsRequestedRef.current && onLoadSlashCommands) {
      slashCommandsRequestedRef.current = true;
      Promise.resolve(onLoadSlashCommands()).catch(() => {
        slashCommandsRequestedRef.current = false;
      });
    }
  }, [slashQuery, onLoadSlashCommands]);

  // Lazy-load skill dormancy (disable-model-invocation) each time the slash
  // palette opens, so toggles made in the skills panel are reflected on the
  // next open. Failures degrade silently to the unannotated palette.
  useEffect(() => {
    if (!slashMenuOpen || !cwd) return;
    const requestCwd = cwd;
    let cancelled = false;
    setSkillDormancyState({ cwd: requestCwd, values: {} });
    fetch(`/api/skills?cwd=${encodeURIComponent(requestCwd)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`skills fetch failed: ${res.status}`);
        return res.json() as Promise<Partial<SkillsResponse>>;
      })
      .then((data) => {
        if (cancelled) return;
        const dormancy: Record<string, boolean> = {};
        for (const skill of data.skills ?? []) dormancy[skill.name] = skill.disableModelInvocation;
        setSkillDormancyState({ cwd: requestCwd, values: dormancy });
      })
      .catch(() => {
        if (!cancelled) setSkillDormancyState({ cwd: requestCwd, values: {} });
      });
    return () => {
      cancelled = true;
    };
  }, [slashMenuOpen, cwd]);

  useEffect(() => {
    if (slashActiveIndex >= displayedSlashCommands.length) {
      setSlashActiveIndex(Math.max(0, displayedSlashCommands.length - 1));
    }
  }, [displayedSlashCommands.length, slashActiveIndex]);

  useEffect(() => {
    slashItemRefs.current.length = displayedSlashCommands.length;
  }, [displayedSlashCommands.length]);

  useEffect(() => {
    if (!slashMenuOpen) return;
    slashItemRefs.current[slashActiveIndex]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [slashActiveIndex, slashMenuOpen]);

  // Build model options: prefer modelList (has provider info), fallback to modelNames
  const modelOptions: ModelOption[] = (() => {
    if (modelList && modelList.length > 0) {
      return modelList.map((m) => ({ provider: m.provider, modelId: m.id, name: m.name })).sort(compareModelOptions);
    }
    return Object.entries(modelNames ?? {}).map(([modelId, name]) => ({
      provider: model?.provider ?? "unknown",
      modelId,
      name,
    })).sort(compareModelOptions);
  })();
  const filteredModelOptions = filterModelOptions(modelOptions, modelFilter);
  const showModelFilter = modelOptions.length > MODEL_FILTER_THRESHOLD;

  // Group options by provider, preserving insertion order
  const modelsByProvider: { provider: string; options: ModelOption[] }[] = [];
  for (const opt of filteredModelOptions) {
    const group = modelsByProvider.find((g) => g.provider === opt.provider);
    if (group) group.options.push(opt);
    else modelsByProvider.push({ provider: opt.provider, options: [opt] });
  }

  // omp's roles, in omp's own order, minus the ones it hides from its selector
  // and the ones with nothing configured to switch to.
  const roleRows = (modelRoles ?? []).filter((role) => !role.hidden && role.resolved);
  const activeRole = model
    ? roleRows.find((role) => role.resolved?.provider === model.provider && role.resolved?.modelId === model.modelId)
    : undefined;

  // Ein Modell ohne Id (alte oder injizierte Sitzungen) darf nicht als
  // "undefined" durchschlagen: der Fallback ist Auto-Auswahl. Auch die
  // String-Form "undefined" (aus einer kaputten models.default-Aufloesung)
  // zaehlt als keine Id.
  const modelId = model && model.modelId && model.modelId !== "undefined" ? model.modelId : null;
  const displayModelName = model
    ? (modelOptions.find((o) => o.modelId === model.modelId && o.provider === model.provider)?.name
        ?? modelId ?? "AUTO")
    : null;
  const currentName = displayModelName;

  // Die drei Popups am Textfeld (Verlauf, Slash, @) sind Listen, die der
  // Editor per Pfeiltasten fuehrt. Dieselbe Reihenfolge wie in
  // `handleKeyDown`: Verlauf vor Slash vor @.
  const activeOptionId = historyMenuOpen && inputHistory.length > 0
    ? `chatinput-history-option-${historyActiveIndex}`
    : slashMenuOpen && slashQuery !== null && displayedSlashCommands[slashActiveIndex]
      ? `chatinput-slash-option-${slashActiveIndex}`
      : atMenuOpen && atQuery !== null && atMatches[atActiveIndex]
        ? `chatinput-at-option-${atActiveIndex}`
        : undefined;
  const openPopupIds = [
    historyMenuOpen && inputHistory.length > 0 ? "chatinput-history-list" : null,
    slashMenuOpen && slashQuery !== null ? "chatinput-slash-list" : null,
    atMenuOpen && atQuery !== null ? "chatinput-at-list" : null,
  ].filter((id): id is string => id !== null).join(" ");

  const compactSavedTokens = compactResult
    ? Math.max(0, compactResult.tokensBefore - compactResult.estimatedTokensAfter)
    : 0;
  const compactResultText = compactResult
    ? `${compactResult.reason && compactResult.reason !== "manual" ? `${compactResult.reason[0].toUpperCase()}${compactResult.reason.slice(1)} ` : t("chat.compacted")} ${formatTokenCount(compactResult.tokensBefore)} -> ${formatTokenCount(compactResult.estimatedTokensAfter)} tokens (${t("chat.tokensSaved", { saved: formatTokenCount(compactSavedTokens) })})`
    : null;
  const thinkingDisplayLabel = (() => {
    const lvl = thinkingLevel ?? "auto";
    if (lvl === "auto") {
      const effective = effectiveThinkingLevel && (thinkingLevelMap?.[effectiveThinkingLevel] ?? effectiveThinkingLevel);
      return effective ? `auto (${effective})` : "auto";
    }
    if (!thinkingLevelMap) return lvl;
    return thinkingLevelMap[lvl] ?? lvl;
  })();
  const toolPresetLocked = Boolean(vibeEnabled);
  const toolPresetLabel = toolPresetLocked
    ? t("chat.vibeLabel")
    : Object.entries(TOOL_PRESET_MAP).find(([, v]) => v === (toolPreset ?? "default"))?.[0] ?? "default";

  // Another client can turn vibe on while this menu is open; a locked trigger
  // must not keep a menu that unlocking would reveal again.
  useEffect(() => {
    if (toolPresetLocked) setToolDropdownOpen(false);
  }, [toolPresetLocked]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
        modelDropdownPanelRef.current && !modelDropdownPanelRef.current.contains(e.target as Node)
      ) {
        setModelDropdownOpen(false);
        setModelFilter("");
      }
      if (toolDropdownRef.current && !toolDropdownRef.current.contains(e.target as Node)) {
        setToolDropdownOpen(false);
      }
      if (thinkingDropdownRef.current && !thinkingDropdownRef.current.contains(e.target as Node)) {
        setThinkingDropdownOpen(false);
      }
      if (controlsMenuRef.current && !controlsMenuRef.current.contains(e.target as Node)) {
        setControlsMenuOpen(false);
      }
      if (historyMenuRef.current && !historyMenuRef.current.contains(e.target as Node) && !textareaRef.current?.contains(e.target as Node)) {
        setHistoryMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    if (!isMobile) setControlsMenuOpen(false);
  }, [isMobile]);



  return (
    <div
      style={{
        flexShrink: 0,
        background: "transparent",
        padding: "0 16px 8px",
      }}
    >
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: "none" }}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          processImageFiles(files);
          e.target.value = "";
        }}
      />
      {/* Anhaenge: kein `accept`, jede Datei ist erlaubt; die Grenze ist die
          Groesse, nicht die Endung. */}
      <input
        ref={fileUploadInputRef}
        type="file"
        multiple
        data-testid="composer-file-input"
        style={{ display: "none" }}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          void processUploadFiles(files);
          e.target.value = "";
        }}
      />
      {/* Mobil stapelt dieser Wrapper um: Textfeld als letztes Element, die
          Leisten darueber (`order`). Die Desktop-Reihenfolge bleibt, weil er
          dort kein Flex ist. */}
      <div style={{ maxWidth: 760, margin: "0 auto", ...(isMobile ? { display: "flex" as const, flexDirection: "column" as const } : {}) }}>
        <ModelErrorBanner error={modelError} />
        <ModelSwitchErrorBanner failure={modelSwitchError} onDismiss={() => onDismissModelSwitchError?.()} />
        <ModelScopeWarningBanner warnings={modelScopeWarnings} />
        {/* Queued steering / follow-up messages (delivered by omp on upcoming turns) */}
        {((queuedMessages?.steering.length ?? 0) + (queuedMessages?.followUp.length ?? 0)) > 0 && (
          <div style={{
            marginBottom: 8,
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-control)",
            background: "var(--bg-panel)",
            padding: "5px 0",
          }}>
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              padding: "2px 8px 4px 10px",
            }}>
              <span style={{
                fontSize: 11,
                fontFamily: "var(--font-mono)",
                color: "var(--text-dim)",
                textTransform: "uppercase",
                letterSpacing: 0.4,
              }}>
                {t("chat.queued", { count: (queuedMessages?.steering.length ?? 0) + (queuedMessages?.followUp.length ?? 0) })}
              </span>
              {onRecallQueue && (
                <button
                  onClick={onRecallQueue}
                   title={t("chat.recallTitle")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    minHeight: isMobile ? 44 : undefined,
                    padding: isMobile ? "0 12px" : "4px 12px",
                    fontSize: 12,
                    color: "var(--text)",
                    background: "transparent",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-control)",
                    cursor: "pointer",
                    transition: "background var(--duration-hover), border-color var(--duration-hover)",
                    whiteSpace: "nowrap",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "var(--bg-hover)";
                    e.currentTarget.style.borderColor = "color-mix(in srgb, var(--accent) 45%, var(--border))";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "transparent";
                    e.currentTarget.style.borderColor = "var(--border)";
                  }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 14 4 9 9 4" />
                    <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
                  </svg>
                   {t("chat.recall")}
                </button>
              )}
            </div>
            {queuedMessages?.steering.map((text, i) => (
              <QueuedMessageRow key={`steer-${i}`} kind="steer" text={text} />
            ))}
            {queuedMessages?.followUp.map((text, i) => (
              <QueuedMessageRow key={`followup-${i}`} kind="follow-up" text={text} />
            ))}
          </div>
        )}
        {/* Retry banner */}
        {retryInfo && (
          <div style={{
            marginBottom: 8, padding: "5px 10px",
            background: "color-mix(in srgb, var(--warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--warning) 25%, transparent)",
            borderRadius: "var(--radius-control)", fontSize: 12, color: "var(--warning)",
            display: "flex", alignItems: "center", gap: 6,
          }}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
             {t("chat.retrying", { attempt: retryInfo.attempt, max: retryInfo.maxAttempts })}{retryInfo.errorMessage && <span style={{ opacity: 0.7, marginLeft: 4 }}>— {retryInfo.errorMessage}</span>}
          </div>
        )}
        {compactResultText && (
          <div style={{
            marginBottom: 8, padding: "5px 10px",
            background: "color-mix(in srgb, var(--success) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--success) 24%, transparent)",
            borderRadius: "var(--radius-control)", fontSize: 12, color: "var(--success)",
            display: "flex", alignItems: "center", gap: 6,
          }}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {compactResultText}
          </div>
        )}
        {compactError && (
          <div
            role="alert"
            style={{
              marginBottom: 8,
              padding: "7px 10px",
              background: "color-mix(in srgb, var(--danger) 7%, transparent)",
              border: "1px solid color-mix(in srgb, var(--danger) 30%, transparent)",
              borderRadius: "var(--radius-control)",
              color: "var(--danger)",
              fontFamily: "var(--font-mono)",
              fontSize: 12,
              lineHeight: 1.5,
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
            }}
          >
            {compactError}
          </div>
        )}
        {uploadError && (
          <div
            role="alert"
            data-testid="composer-upload-error"
            style={{
              marginBottom: 8,
              padding: "7px 10px",
              background: "color-mix(in srgb, var(--danger) 7%, transparent)",
              border: "1px solid color-mix(in srgb, var(--danger) 30%, transparent)",
              borderRadius: "var(--radius-control)",
              color: "var(--danger)",
              fontFamily: "var(--font-mono)",
              fontSize: 12,
              lineHeight: 1.5,
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
            }}
          >
            {uploadError}
          </div>
        )}
        {/* Anhaenge: Bilder und Dateien in **einer** Zeile. Der Datei-Chip ist
            nur ein weiteres Kind desselben Flex-Containers — Name, Groesse und
            ein Entfernen, das den Pfad aus der naechsten Nachricht nimmt (die
            Datei bleibt auf der Platte). */}
        {(attachedImages.length > 0 || uploadedFiles.length > 0) && (
          <div style={{ display: "flex", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
            {attachedImages.map((img, i) => (
              <div key={i} style={{ position: "relative", flexShrink: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.previewUrl}
                  alt=""
                  style={{ width: 56, height: 56, objectFit: "cover", borderRadius: "var(--radius-control)", border: "1px solid var(--border)", display: "block" }}
                />
                <button
                  onClick={() => removeImage(i)}
                  style={{
                    position: "absolute", top: -14, right: -14,
                    width: 44, height: 44, borderRadius: "var(--radius-control)",
                    background: "transparent", border: "none",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    cursor: "pointer", padding: 0, color: "var(--text-muted)",
                  }}
                >
                  <span aria-hidden="true" style={{
                    width: 16, height: 16, borderRadius: "var(--radius-control)",
                    background: "var(--bg-panel)", border: "1px solid var(--border)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                    <svg width="8" height="8" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <line x1="1" y1="1" x2="7" y2="7" /><line x1="7" y1="1" x2="1" y2="7" />
                    </svg>
                  </span>
                </button>
              </div>
            ))}
            {uploadedFiles.length > 0 && (
              <div style={{ display: "contents" }} data-testid="composer-file-chips">
                {uploadedFiles.map((file, index) => (
                  <div
                    key={`${file.path}-${index}`}
                    title={file.path}
                    style={{
                      display: "flex", alignItems: "center", gap: 6,
                      maxWidth: 260, minWidth: 0,
                      padding: "4px 4px 4px 8px",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-control)",
                      background: "var(--bg-subtle)",
                      color: "var(--text)",
                      fontSize: 12,
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    <span style={{ display: "flex", flexShrink: 0 }}>{getFileIcon(file.name, 13)}</span>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {file.name}
                    </span>
                    <span className="os-num" style={{ color: "var(--text-dim)", flexShrink: 0, fontSize: 11, letterSpacing: "0.4px" }}>{formatFileSize(file.size)}</span>
                    <button
                      type="button"
                      aria-label={`${t("chat.removeFile")}: ${file.name}`}
                      onClick={() => removeUploadedFile(index)}
                      className="max-sm:min-w-[44px] max-sm:min-h-[44px]"
                      style={{
                        width: 16, height: 16, borderRadius: "var(--radius-control)",
                        background: "var(--bg-panel)", border: "1px solid var(--border)",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        cursor: "pointer", padding: 0, color: "var(--text-muted)",
                        flexShrink: 0,
                      }}
                    >
                      <svg width="8" height="8" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                        <line x1="1" y1="1" x2="7" y2="7" /><line x1="7" y1="1" x2="1" y2="7" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Quick phrases: ueber dem Eingabefeld, ein Klick fuegt den Text an
            der Cursorposition ein. Ohne Phrasen wird nichts gerendert — kein
            leerer Container, keine Trennlinie. Die Knoepfe brechen um, statt
            waagerecht zu scrollen; so bleibt jede Phrase ohne Wischgeste
            sichtbar (auch bei schmalem Chat neben offenem Explorer). */}
        {quickPhrases.length > 0 && (
          <div
            data-testid="composer-quick-phrases"
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              rowGap: "var(--s-xs)",
              columnGap: "var(--s-sm)",
              marginBottom: 8,
            }}
          >
            {quickPhrases.map((phrase, index) => (
              <Pressable
                key={`${index}-${phrase.text}`}
                type="button"
                title={phrase.text}
                onClick={() => insertTextAtCursor(phrase.text)}
                className="max-[900px]:min-h-[44px]"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flex: "0 1 auto",
                  maxWidth: "100%",
                  minHeight: isMobile ? 44 : 30,
                  padding: "0 10px",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-control)",
                  background: "var(--bg-subtle)",
                  color: "var(--text-muted)",
                  cursor: "pointer",
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                  fontWeight: 500,
                  letterSpacing: "0.5px",
                  lineHeight: 1.3,
                  textTransform: "uppercase",
                }}
                onMouseEnter={(event) => {
                  event.currentTarget.style.background = "var(--bg-hover)";
                  event.currentTarget.style.borderColor = "var(--border-strong)";
                  event.currentTarget.style.color = "var(--text)";
                }}
                onMouseLeave={(event) => {
                  event.currentTarget.style.background = "var(--bg-subtle)";
                  event.currentTarget.style.borderColor = "var(--border)";
                  event.currentTarget.style.color = "var(--text-muted)";
                }}
              >
                {quickPhraseCaption(phrase)}
              </Pressable>
            ))}
          </div>
        )}

        {/* Main input. Mobil ist dieser Container die letzte Zeile: die Leisten
            darunter (Kontext-Anzeige, Anhaenger/Modell) tragen `order: 1`, er
            selbst `order: 2`. Die `order` gehoert hierher, nicht an die Bar —
            die ist das einzige Kind und hat keine Geschwister im Wrapper. */}
        <div
          ref={composerAnchorRef}
          style={{ position: "relative", minWidth: 0, ...(isMobile ? { order: 2 } : {}) }}
        >
          {historyMenuOpen && inputHistory.length > 0 && (
            <div
              ref={historyMenuRef}
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                ...popupOffset(historyPlacement.side),
                zIndex: 120,
                background: "var(--bg-panel)",
                border: "1px solid var(--border-strong)",
                borderRadius: "var(--radius-panel)",
                boxShadow: "var(--shadow-1)",
                overflow: "hidden",
                maxHeight: historyPlacement.maxHeight,
              }}
            >
              <div
                title={t("chat.inputHistory")}
                style={{
                  height: 30,
                  padding: "0 10px",
                  borderBottom: "1px solid var(--border)",
                  display: "flex",
                  alignItems: "center",
                  color: "var(--text-dim)",
                }}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 12a9 9 0 1 0 3-6.7" />
                  <path d="M3 4v5h5" />
                  <path d="M12 7v5l3 2" />
                </svg>
              </div>
              <div
                id="chatinput-history-list"
                role="listbox"
                aria-label={t("chat.inputHistory")}
                style={{ maxHeight: Math.max(0, historyPlacement.maxHeight - 31), overflowY: "auto", padding: 4 }}
              >
                {inputHistory.map((item, index) => {
                  const active = index === historyActiveIndex;
                  return (
                    <button
                      key={`${index}:${item}`}
                      id={`chatinput-history-option-${index}`}
                      role="option"
                      aria-selected={active}
                      ref={(node) => {
                        historyItemRefs.current[index] = node;
                      }}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applyHistoryInput(item);
                      }}
                      onMouseEnter={() => setHistoryActiveIndex(index)}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 8,
                        minHeight: isMobile ? 44 : undefined,
                        padding: "7px 8px",
                        border: "none",
                        borderRadius: "var(--radius-control)",
                        background: active ? "var(--bg-selected)" : "none",
                        color: "var(--text)",
                        cursor: "pointer",
                        textAlign: "left",
                        fontSize: 12.5,
                        lineHeight: 1.45,
                      }}
                    >
                      <span style={{ flexShrink: 0, fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-dim)", paddingTop: 1 }}>
                        {index + 1}
                      </span>
                      <span style={{ minWidth: 0, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden", overflowWrap: "anywhere" }}>
                        {item}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {slashMenuOpen && slashQuery !== null && (
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                ...popupOffset(slashPlacement.side),
                zIndex: 120,
                background: "var(--bg-panel)",
                border: "1px solid var(--border-strong)",
                borderRadius: "var(--radius-panel)",
                boxShadow: "var(--shadow-1)",
                overflow: "hidden",
                maxHeight: slashPlacement.maxHeight,
              }}
            >
              <div
                style={{
                  padding: "8px 10px",
                  borderBottom: "1px solid var(--border)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  fontSize: 11,
                  color: "var(--text-dim)",
                }}
              >
                 <span>{slashCommandsLoading ? t("chat.loadingCommands") : t("chat.slashCommands", { label: slashCommandCountLabel })}</span>
                 <Kbd className="h-4 px-1 text-[11px]">{t("chat.tabEnter")}</Kbd>
              </div>
              <div
                id="chatinput-slash-list"
                role="listbox"
                aria-label={t("chat.slashCommands", { label: slashCommandCountLabel })}
                style={{ maxHeight: Math.max(0, slashPlacement.maxHeight - 34), overflowY: "auto", padding: 10 }}
              >
                {!slashCommandsLoading && filteredSlashCommands.length === 0 ? (
                  <div role="presentation" style={{ padding: "2px 2px 4px", fontSize: 12, color: "var(--text-dim)" }}>
                     {t("chat.noCommands")}
                  </div>
                ) : (
                  groupedSlashCommands.map((group) => (
                    <section
                      key={group.source}
                      role="group"
                      aria-label={t(SLASH_SOURCE_GROUP_LABEL_KEYS[group.source])}
                      style={{ marginBottom: 12 }}
                    >
                      <div
                        role="presentation"
                        style={{
                          position: "sticky",
                          top: -10,
                          zIndex: 1,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          padding: "4px 0 6px",
                          background: "var(--bg-panel)",
                          color: "var(--text-dim)",
                          fontFamily: "var(--font-mono)",
                          fontSize: 11,
                          fontWeight: 500,
                          letterSpacing: "0.6px",
                          textTransform: "uppercase",
                        }}
                      >
                           <span>{t(SLASH_SOURCE_GROUP_LABEL_KEYS[group.source])}</span>
                        <span style={{ fontFamily: "var(--font-mono)", fontWeight: 500 }}>{group.items.length}</span>
                      </div>
                      <div
                        role="presentation"
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                          gap: 8,
                        }}
                      >
                        {group.items.map(({ command, index }) => {
                          const active = index === slashActiveIndex;
                          const dormant = isDormantSkillCommand(command, skillDormancy);
                          return (
                            <button
                              key={`${command.source}:${command.name}`}
                              id={`chatinput-slash-option-${index}`}
                              role="option"
                              aria-selected={active}
                              ref={(node) => {
                                slashItemRefs.current[index] = node;
                              }}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                applySlashCommand(command);
                              }}
                              onMouseEnter={() => setSlashActiveIndex(index)}
                              style={{
                                width: "100%",
                                minWidth: 0,
                                minHeight: 58,
                                display: "flex",
                                flexDirection: "column",
                                gap: 4,
                                justifyContent: "center",
                                padding: "9px 10px",
                                border: "1px solid var(--border)",
                                borderLeft: active ? "2px solid var(--accent)" : "1px solid var(--border)",
                                borderRadius: "var(--radius-control)",
                                background: active ? "var(--bg-selected)" : "var(--bg-panel)",
                                color: "var(--text)",
                                cursor: "pointer",
                                textAlign: "left",
                                boxShadow: "none",
                              }}
                            >
                              <span style={{
                                fontSize: 13,
                                fontFamily: "var(--font-mono)",
                                overflowWrap: "anywhere",
                                wordBreak: "break-word",
                                color: dormant ? "var(--text-dim)" : undefined,
                              }}>
                                /{command.name}
                                {dormant && (
                                  <span style={{
                                    marginLeft: 6,
                                    padding: "0 4px",
                                    border: "1px solid var(--border)",
                                    borderRadius: "var(--radius-control)",
                                    fontSize: 11,
                                    color: "var(--text-dim)",
                                    whiteSpace: "nowrap",
                                  }}>
                                    {t("chat.dormant")}
                                  </span>
                                )}
                              </span>
                              {getSlashDescription(command, t) && (
                                <span style={{
                                  display: "-webkit-box",
                                  WebkitBoxOrient: "vertical",
                                  WebkitLineClamp: 2,
                                  overflow: "hidden",
                                  fontSize: 11,
                                  lineHeight: 1.35,
                                  color: "var(--text-dim)",
                                }}>
                                   {getSlashDescription(command, t)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  ))
                )}
              </div>
            </div>
          )}
          {atMenuOpen && atQuery !== null && (() => {
            const indexLoading = fileIndexLoading && (!fileIndex || fileIndex.cwd !== cwd);
             const matchCountLabel = atMatches.length === 1 ? t("chat.match") : t("chat.matches", { count: atMatches.length });
            // With a truncated index, local results are provisional — the
            // debounced server search over the full listing replaces them.
            const truncatedHint = fileIndex?.truncated && !serverResultInUse
               ? (atQuery.query ? t("chat.searchingAll") : t("chat.indexTruncated"))
              : "";
            return (
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  ...popupOffset(atPlacement.side),
                  zIndex: 120,
                  background: "var(--bg-panel)",
                  border: "1px solid var(--border-strong)",
                  borderRadius: "var(--radius-panel)",
                  boxShadow: "var(--shadow-1)",
                  overflow: "hidden",
                  maxHeight: atPlacement.maxHeight,
                }}
              >
                <div
                  style={{
                    padding: "8px 10px",
                    borderBottom: "1px solid var(--border)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    fontSize: 11,
                    color: "var(--text-dim)",
                  }}
                >
                  <span>
                    {indexLoading
                       ? t("chat.loadingFiles")
                       : t("chat.files", { label: matchCountLabel, hint: truncatedHint })}
                  </span>
                   <Kbd className="h-4 px-1 text-[11px]">{t("chat.tabEnter")}</Kbd>
                </div>
                <div
                  id="chatinput-at-list"
                  role="listbox"
                  aria-label={t("chat.files", { label: matchCountLabel, hint: "" })}
                  style={{ maxHeight: Math.max(atPlacement.maxHeight - 34, 0), overflowY: "auto", padding: 4 }}
                >
                  {!indexLoading && atMatches.length === 0 ? (
                    <div role="presentation" style={{ padding: "6px 8px", fontSize: 12, color: "var(--text-dim)" }}>
                       {needsServerSearch && !serverResultInUse ? t("chat.searching") : t("chat.noMatchingFiles")}
                    </div>
                  ) : (
                    atMatches.map((entry, index) => {
                      const active = index === atActiveIndex;
                      const name = entry.path.split("/").pop() ?? entry.path;
                      const dirPrefix = entry.path.slice(0, entry.path.length - name.length);
                      return (
                        <button
                          key={`${entry.isDir ? "d" : "f"}:${entry.path}`}
                          id={`chatinput-at-option-${index}`}
                          role="option"
                          aria-selected={active}
                          ref={(node) => {
                            atItemRefs.current[index] = node;
                          }}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            applyAtCompletion(entry);
                          }}
                          onMouseEnter={() => setAtActiveIndex(index)}
                          style={{
                            width: "100%",
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            minHeight: isMobile ? 44 : undefined,
                            padding: "6px 8px",
                            border: "none",
                            borderRadius: "var(--radius-control)",
                            background: active ? "var(--bg-selected)" : "none",
                            color: "var(--text)",
                            cursor: "pointer",
                            textAlign: "left",
                            fontSize: 12.5,
                            fontFamily: "var(--font-mono)",
                          }}
                        >
                          <span style={{ flexShrink: 0, display: "flex", alignItems: "center" }}>
                            {entry.isDir ? <FolderIcon size={14} /> : getFileIcon(name, 14)}
                          </span>
                          <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {dirPrefix && <span style={{ color: "var(--text-dim)" }}>{dirPrefix}</span>}
                            {name}
                            {entry.isDir && <span style={{ color: "var(--text-dim)" }}>/</span>}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })()}
          <div
            // `onFocus`/`onBlur` bubblen von den Kindern hierher; damit traegt
            // die ganze Bar den Fokuszustand, nicht nur das Textfeld.
            onFocus={() => setComposerFocused(true)}
            onBlur={() => setComposerFocused(false)}
            style={{
              minWidth: 0,
              display: "flex",
              gap: 8,
              alignItems: "center",
              background: bashMode ? "var(--tool-bg)" : "var(--bg-panel)",
              border: `1px solid ${composerFocused ? "var(--text)" : "var(--border-strong)"}`,
              borderRadius: "var(--radius-panel)",
              boxShadow: "var(--shadow-1)",
              padding: "10px 10px 10px 12px",
              outline: composerFocused ? "1px solid var(--text)" : "none",
              outlineOffset: 2,
              transition: "border-color var(--duration-hover), background var(--duration-hover), outline-color var(--duration-hover)",
            } as React.CSSProperties}
          >
          {/* The one working indicator. It is mounted while idle as well, so the
              bar keeps its box when an agent starts and stops. */}
          <ThinkingDots isWorking={isAgentRunning === true} style={{ alignSelf: "center" }} />
          <textarea
            ref={textareaRef}
            className="min-h-[24px] max-[900px]:min-h-[44px] min-[901px]:max-[999px]:min-h-[52px] min-[1000px]:max-[1220px]:min-h-[78px] min-[1221px]:min-h-[52px]"
            aria-label={t("chat.messagePlaceholder")}
            // Combobox ist die Rolle, die `aria-expanded`/`aria-controls`/
            // `aria-activedescendant` fuer ein Textfeld mit Listen-Popup kennt.
            role="combobox"
            aria-expanded={slashMenuOpen || atMenuOpen || historyMenuOpen}
            aria-controls={openPopupIds || undefined}
            aria-activedescendant={activeOptionId}
            value={value}
            onChange={(e) => {
              valueRef.current = e.target.value;
              setValue(e.target.value);
              setHistoryMenuOpen(false);
              updateAtQuery(e.target.value, e.target.selectionStart);
            }}
            onSelect={(e) => {
              const el = e.currentTarget;
              updateAtQuery(el.value, el.selectionStart);
            }}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => {
              isComposingRef.current = true;
            }}
            onCompositionEnd={(e) => {
              isComposingRef.current = false;
              lastCompositionEndAtRef.current = Date.now();
              const el = e.currentTarget;
              updateAtQuery(el.value, el.selectionStart);
            }}
            onInput={handleInput}
            onPaste={handlePaste}
            placeholder={
              isStreaming && (onSteer || onFollowUp)
                ? t("chat.steerPlaceholder")
                : isStreaming ? t("chat.agentPlaceholder")
                : t("chat.messagePlaceholder")
            }
            rows={1}
            style={{
              flex: 1,
              minWidth: 0,
              width: "100%",
              background: "none",
              border: "none",
              resize: "none",
              color: "var(--text)",
              fontSize: 14,
              lineHeight: 1.6,
              fontFamily: "inherit",
              maxHeight: 200,
              overflow: "auto",
            }}
          />

          {isStreaming ? (
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0, alignSelf: "flex-end" }}>
              {onSteer && (
                <button
                  onClick={() => sendQueued("steer")}
                  disabled={!canQueueStreamingMessage}
                  title={attachedImages.length ? t("chat.queueBlockedImages") : t("chat.steerHint")}
                  style={{
                    display: "flex", alignItems: "center", gap: 5,
                    padding: "0 10px",
                    height: isMobile ? 44 : 28,
                    background: canQueueStreamingMessage ? "color-mix(in srgb, var(--warning) 10%, transparent)" : "none",
                    border: "1px solid color-mix(in srgb, var(--warning) 35%, var(--border))",
                    borderRadius: "var(--radius-control)",
                    color: canQueueStreamingMessage ? "var(--warning)" : "var(--text-dim)",
                    cursor: canQueueStreamingMessage ? "pointer" : "not-allowed",
                    fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase",
                    transition: "background var(--duration-hover)",
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 1 L9 5 L5 9" /><line x1="1" y1="5" x2="9" y2="5" />
                  </svg>
                  {t("chat.steer")}
                </button>
              )}
              {onFollowUp && (
                <button
                  onClick={() => sendQueued("followup")}
                  disabled={!canQueueStreamingMessage}
                  title={attachedImages.length ? t("chat.queueBlockedImages") : t("chat.queueFollowUpHint")}
                  style={{
                    display: "flex", alignItems: "center", gap: 5,
                    padding: "0 10px",
                    height: isMobile ? 44 : 28,
                    background: canQueueStreamingMessage ? "var(--bg-subtle)" : "none",
                    border: "1px solid var(--border-strong)",
                    borderRadius: "var(--radius-control)",
                    color: canQueueStreamingMessage ? "var(--text)" : "var(--text-dim)",
                    cursor: canQueueStreamingMessage ? "pointer" : "not-allowed",
                    fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase",
                    transition: "background var(--duration-hover)",
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="5" y1="1" x2="5" y2="6" /><polyline points="2.5 3.5 5 1 7.5 3.5" />
                    <line x1="2" y1="9" x2="8" y2="9" />
                  </svg>
                  {t("chat.followUp")}
                </button>
              )}
            </div>
          ) : (
            <button
              onClick={handleSend}
              disabled={!value.trim() && !attachedImages.length && !uploadedFiles.length}
              className="os-btn-primary"
              style={{
                flexShrink: 0,
                alignSelf: "flex-end",
                display: "flex", alignItems: "center", gap: 6,
                height: isMobile ? 44 : 28,
                padding: "0 12px",
                fontSize: 12.5,
              }}
            >
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="2" y1="7" x2="11" y2="7" />
                <polyline points="7.5 3 12 7 7.5 11" />
              </svg>
              {t("chat.send")}
            </button>
          )}
          </div>
        </div>

        {/* Bash mode status label */}
        {bashMode && (
          <div className="px-2 py-1" style={{ color: bashExcluded ? "var(--text-muted)" : "var(--accent)", fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase", ...(isMobile ? { order: 1, marginBottom: 4 } : { marginTop: 4 }) }}>
             {t("chat.shell")} · {bashExcluded ? t("chat.outputLocal") : t("chat.outputModel")}
          </div>
        )}
        {isMobile && (
          <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            minWidth: 0,
            minHeight: 44,
            order: 1,
            marginBottom: 6,
          }}>
            <ContextUsageMeter usage={contextUsage} t={t} />
          </div>
        )}

        {/* Bottom bar: left | center (context) | right */}
        <div style={{
          ...(isMobile
            ? { order: 1, marginBottom: 8, gap: 6 }
            : { marginTop: 8, rowGap: "var(--s-xs)", columnGap: "var(--s-sm)" }),
          display: isMobile ? "grid" : "flex",
          gridTemplateColumns: isMobile ? "minmax(0, 1fr) auto" : undefined,
          flexWrap: isMobile ? undefined : "wrap",
          alignItems: "center",
        }}>

          {/* LEFT: attach + model selector (idle) or steer/followup toggle (streaming) */}
          <div style={{
            flex: isMobile ? "1 1 auto" : "0 1 auto",
            minWidth: 0,
            display: "flex",
            flexWrap: isMobile ? "nowrap" : "wrap",
            alignItems: "center",
            columnGap: isMobile ? 2 : "var(--s-xs)",
            rowGap: isMobile ? undefined : "var(--s-xs)",
          }}>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={t("chat.attachImage")}
              aria-label={t("chat.attachImage")}
              className="composer-attach-button"
              style={{
                flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
                width: 40, height: 40, padding: 0,
                background: "none", border: "none",
                borderRadius: "var(--radius-control)",
                color: attachedImages.length ? "var(--accent)" : "var(--text-muted)",
                cursor: "pointer",
                opacity: 1,
                transition: "background var(--duration-hover), color var(--duration-hover)",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "var(--bg-hover)";
                e.currentTarget.style.color = attachedImages.length ? "var(--accent)" : "var(--text)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "none";
                e.currentTarget.style.color = attachedImages.length ? "var(--accent)" : "var(--text-muted)";
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
            </button>
            {/* Dateianhang. Ohne Arbeitsordner gibt es kein Ziel — dann ist der
                Knopf aus und sagt im Tooltip, warum. */}
            <button
              type="button"
              onClick={() => {
                // Auch ohne `disabled` (programmatischer Klick, verlorenes
                // Attribut) gibt es ohne Ziel keinen Picker.
                if (!cwd) return;
                fileUploadInputRef.current?.click();
              }}
              disabled={!cwd}
              aria-label={t("chat.attachFile")}
              title={cwd ? t("chat.attachFile") : t("chat.attachFileNoCwd")}
              className="composer-attach-button"
              data-testid="composer-attach-file"
              style={{
                flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
                width: 40, height: 40, padding: 0,
                background: "none", border: "none",
                borderRadius: "var(--radius-control)",
                color: uploadedFiles.length ? "var(--accent)" : "var(--text-muted)",
                cursor: cwd ? "pointer" : "not-allowed",
                opacity: cwd ? 1 : 0.45,
                transition: "background var(--duration-hover), color var(--duration-hover)",
              }}
              onMouseEnter={(e) => {
                if (!cwd) return;
                e.currentTarget.style.background = "var(--bg-hover)";
                e.currentTarget.style.color = uploadedFiles.length ? "var(--accent)" : "var(--text)";
              }}
              onMouseLeave={(e) => {
                if (!cwd) return;
                e.currentTarget.style.background = "none";
                e.currentTarget.style.color = uploadedFiles.length ? "var(--accent)" : "var(--text-muted)";
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
            </button>
            {/* Model selector — visible and usable while a switch is in flight.
                A running turn does not lock it either: the SDK states
                "Active switches always take effect; if the current transcript is
                too large for the target model, the next prompt's
                compaction/error path owns that recovery" (agent-session.d.ts:
                1122-1130). A click while a switch is in flight is queued, last
                one wins. */}
            {onModelChange && (
                <div ref={dropdownRef} style={{ position: "relative", flex: isMobile ? "1 1 auto" : "0 1 auto", minWidth: 0 }}>
                  {modelOptions.length === 0 && !currentName && !modelError ? (
                    // Vor der ersten Modellliste haelt ein Platzhalter die
                    // 32-px-Zeile der unteren Leiste: sonst springt sie, sobald
                    // der Waehler geliefert wird.
                    <Skeleton width={isMobile ? "100%" : 160} height={40} radius={10} />
                  ) : (
                  <button
                    onClick={(e) => {
                      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                      setModelDropdownRect({ top: rect.top, bottom: rect.bottom, left: rect.left, width: rect.width });
                      setModelDropdownOpen((open) => {
                        if (open) setModelFilter("");
                        return !open;
                      });
                    }}
                    aria-busy={modelSwitching || undefined}
                    aria-haspopup="listbox"
                    aria-expanded={modelDropdownOpen}
                    style={{
                      display: "flex", alignItems: "center", gap: 6,
                      justifyContent: isMobile ? "flex-start" : undefined,
                      padding: isMobile ? "6px 8px" : "6px 10px",
                      height: isMobile ? 44 : 28,
                      width: isMobile ? "100%" : undefined,
                      minWidth: 0,
                      maxWidth: isMobile ? "100%" : 260,
                      overflow: "hidden",
                      background: modelDropdownOpen ? "var(--bg-selected)" : "var(--bg-subtle)",
                      border: "1px solid var(--border-strong)",
                      borderRadius: "var(--radius-control)",
                      color: "var(--text)",
                      cursor: "pointer",
                      fontFamily: "var(--font-mono)",
                      fontSize: 11,
                      fontWeight: 500,
                      letterSpacing: "0.6px",
                      textTransform: "uppercase",
                      transition: "background var(--duration-hover), color var(--duration-hover)",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "var(--bg-selected)";
                      e.currentTarget.style.color = "var(--text)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = modelDropdownOpen ? "var(--bg-selected)" : "var(--bg-subtle)";
                      e.currentTarget.style.color = "var(--text)";
                    }}
                    title={`${currentName ? `${currentName} — ` : ""}${modelSwitching ? t("chat.modelSwitching") : modelOptions.length > 0 ? t("chat.changeModel") : t("chat.noModels")}`}
                  >
                    {modelSwitching ? (
                      <Spin style={{ width: 13, height: 13, flexShrink: 0, display: "flex" }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                          <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                        </svg>
                      </Spin>
                    ) : (
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="4" y="4" width="16" height="16" rx="2" />
                        <rect x="9" y="9" width="6" height="6" />
                        <line x1="9" y1="1" x2="9" y2="4" /><line x1="15" y1="1" x2="15" y2="4" />
                        <line x1="9" y1="20" x2="9" y2="23" /><line x1="15" y1="20" x2="15" y2="23" />
                        <line x1="20" y1="9" x2="23" y2="9" /><line x1="20" y1="14" x2="23" y2="14" />
                        <line x1="1" y1="9" x2="4" y2="9" /><line x1="1" y1="14" x2="4" y2="14" />
                      </svg>
                    )}
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
                      {currentName ?? t(modelOptions.length > 0 ? "chat.selectModel" : "chat.noModels")}
                    </span>
                  </button>
                  )}
                  {modelDropdownOpen && modelDropdownRect && (() => {
                    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
                    // Opening upwards is the norm, but the composer is centred
                    // in a fresh session: fall back to below when the space
                    // above cannot hold the list.
                    const { side, maxHeight: maxH } = computePopupPlacement(
                      modelDropdownRect.top,
                      modelDropdownRect.bottom,
                      viewportHeight,
                      preferredPopupHeight(viewportHeight, 0.6, MODEL_DROPDOWN_MAX_HEIGHT_PX),
                      { gap: 6, prefer: "above" },
                    );
                    const sidePos: React.CSSProperties = side === "above"
                      ? { bottom: viewportHeight - modelDropdownRect.top + 6 }
                      : { top: modelDropdownRect.bottom + 6 };
                    // On mobile, pin to a small left margin and cap width to the
                    // viewport so long model names never push the panel off-screen.
                    const panelPos: React.CSSProperties = isMobile
                      ? { left: 8, right: 8, maxWidth: "calc(100vw - 16px)" }
                      : { left: modelDropdownRect.left, width: "max-content", minWidth: modelDropdownRect.width };
                    return (
                      <div ref={modelDropdownPanelRef} style={{
                      position: "fixed",
                      ...sidePos,
                      ...panelPos,
                      zIndex: 500, background: "var(--bg-panel)", border: "1px solid var(--border-strong)",
                      borderRadius: "var(--radius-panel)",
                      boxShadow: "var(--shadow-1)",
                      overflow: "hidden", maxHeight: maxH, display: "flex", flexDirection: "column",
                      }}>
                      {showModelFilter && (
                        <div style={{ padding: "6px 8px", borderBottom: "1px solid var(--border)", flexShrink: 0 }}>
                          <input
                            value={modelFilter}
                            onChange={(e) => setModelFilter(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") {
                                setModelFilter("");
                                setModelDropdownOpen(false);
                              }
                            }}
                            placeholder={t("chat.filterModels")}
                            aria-label={t("chat.filterModels")}
                            autoFocus
                            autoComplete="off"
                            spellCheck={false}
                            style={{
                              width: "100%",
                              minWidth: isMobile ? 0 : 220,
                              fontSize: 11,
                              fontFamily: "var(--font-mono)",
                              padding: "5px 8px",
                              border: "1px solid var(--border)",
                              borderRadius: "var(--radius-control)",
                              background: "var(--bg)",
                              color: "var(--text)",
                              boxSizing: "border-box",
                            }}
                          />
                        </div>
                      )}
                      <div
                        role="listbox"
                        aria-label={t("chat.changeModel")}
                        style={{ minHeight: 0, overflowY: "auto" }}
                      >
                        {/* omp assigns a model per scope of work; offer those first
                            so picking "Fast" or "Architect" stays one click, and
                            record the role so the transcript matches `/model`. */}
                        {roleRows.length > 0 && !modelFilter.trim() && onRoleModelChange && (
                          <div role="group" aria-label={t("chat.modelRoles")}>
                            <div role="presentation" style={{
                              padding: "6px 12px 4px",
                              fontFamily: "var(--font-mono)",
                              fontSize: 11, fontWeight: 500, color: "var(--text-dim)",
                              textTransform: "uppercase", letterSpacing: "0.6px",
                            }}>
                              {t("chat.modelRoles")}
                            </div>
                            {roleRows.map((role) => {
                              const isActive = activeRole?.role === role.role;
                              const resolvedName = role.resolved?.name ?? role.resolved?.modelId ?? "";
                              return (
                                <button
                                  key={role.role}
                                  role="option"
                                  aria-selected={isActive}
                                  onClick={() => {
                                    setModelDropdownOpen(false);
                                    setModelFilter("");
                                    onRoleModelChange(role.role);
                                  }}
                                  title={role.selector ?? resolvedName}
                                  style={{
                                    display: "flex", alignItems: "center", gap: 8,
                                    width: "100%", padding: "7px 12px", minHeight: isMobile ? 44 : undefined,
                                    background: isActive ? "var(--bg-selected)" : "none",
                                    border: "none",
                                    borderLeft: isActive ? "2px solid var(--accent)" : "2px solid transparent",
                                    color: isActive ? "var(--text)" : "var(--text-muted)",
                                    cursor: "pointer", fontSize: 12, textAlign: "left",
                                    whiteSpace: "nowrap",
                                  }}
                                  onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = "var(--bg-hover)"; }}
                                  onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = "none"; }}
                                >
                                  {isActive
                                    ? <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><polyline points="1.5 5 4 7.5 8.5 2.5" /></svg>
                                    : <span style={{ width: 10, flexShrink: 0 }} />}
                                  <span style={{
                                    flexShrink: 0,
                                    minWidth: 58,
                                    padding: "1px 6px",
                                    borderRadius: "var(--radius-control)",
                                    border: "1px solid var(--border)",
                                    background: "var(--bg-subtle)",
                                    color: isActive ? "var(--accent)" : "var(--text-dim)",
                                    fontFamily: "var(--font-mono)",
                                    fontSize: 11,
                                    fontWeight: 500,
                                    letterSpacing: "0.6px",
                                    textAlign: "center",
                                  }}>
                                    {role.tag ?? role.role.toUpperCase()}
                                  </span>
                                  <span style={{ fontWeight: isActive ? 600 : 500 }}>{role.name}</span>
                                  <span style={{
                                    marginLeft: "auto",
                                    paddingLeft: 12,
                                    color: "var(--text-dim)",
                                    fontSize: 11,
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                  }}>
                                    {resolvedName}
                                    {role.resolved?.thinkingLevel ? ` · ${role.resolved.thinkingLevel}` : ""}
                                  </span>
                                </button>
                              );
                            })}
                            <div role="presentation" style={{
                              padding: "6px 12px 4px",
                              fontFamily: "var(--font-mono)",
                              fontSize: 11, fontWeight: 500, color: "var(--text-dim)",
                              textTransform: "uppercase", letterSpacing: "0.6px",
                              borderTop: "1px solid var(--border)",
                            }}>
                              {t("chat.allModels")}
                            </div>
                          </div>
                        )}
                        {modelsByProvider.length === 0 ? (
                          <div role="presentation" style={{ padding: "8px 12px", color: "var(--text-dim)", fontSize: 12, whiteSpace: "nowrap" }}>
                            {modelFilter.trim() ? t("chat.noMatchingModels") : t("chat.noModels")}
                          </div>
                        ) : modelsByProvider.map((group, gi) => (
                          <div key={group.provider} role="group" aria-label={group.provider}>
                            {(modelsByProvider.length > 1) && (
                              <div role="presentation" style={{
                                padding: "6px 12px 4px",
                                fontFamily: "var(--font-mono)",
                                fontSize: 11, fontWeight: 500, color: "var(--text-dim)",
                                textTransform: "uppercase", letterSpacing: "0.6px",
                                borderTop: gi > 0 ? "1px solid var(--border)" : "none",
                              }}>
                                {group.provider}
                              </div>
                            )}
                            {group.options.map((opt) => {
                              const isActive = opt.modelId === model?.modelId && opt.provider === model?.provider;
                              return (
                                <button
                                  key={`${opt.provider}:${opt.modelId}`}
                                  role="option"
                                  aria-selected={isActive}
                                  onClick={() => {
                                    setModelDropdownOpen(false);
                                    setModelFilter("");
                                    if (!isActive || isAutoModelSelection) onModelChange(opt.provider, opt.modelId);
                                  }}
                                  style={{
                                    display: "flex", alignItems: "center", gap: 8,
                                    width: "100%", padding: "7px 12px", minHeight: isMobile ? 44 : undefined,
                                    background: isActive ? "var(--bg-selected)" : "none",
                                    border: "none",
                                    borderLeft: isActive ? "2px solid var(--accent)" : "2px solid transparent",
                                    color: isActive ? "var(--text)" : "var(--text-muted)",
                                    cursor: "pointer", fontSize: 12, textAlign: "left",
                                    fontWeight: isActive ? 600 : 400,
                                    whiteSpace: "nowrap",
                                  }}
                                  onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = "var(--bg-hover)"; }}
                                  onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = "none"; }}
                                >
                                  {isActive
                                    ? <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><polyline points="1.5 5 4 7.5 8.5 2.5" /></svg>
                                    : <span style={{ width: 10, flexShrink: 0 }} />}
                                  {opt.name}
                                </button>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                    );
                  })()}
                </div>
            )}
          </div>

          {/* RIGHT: thinking + tools preset + compact + sound (idle) | Stop + sound (streaming) */}
          <div ref={controlsMenuRef} style={{
            flex: isMobile ? "0 0 auto" : "1 1 auto",
            minWidth: 0,
            maxWidth: "100%",
            display: "flex",
            flexWrap: isMobile ? "nowrap" : "wrap",
            alignItems: "center",
            justifyContent: "flex-end",
            position: "relative",
            marginLeft: isMobile ? 0 : "auto",
            ...(isMobile ? null : { rowGap: "var(--s-xs)", columnGap: "var(--s-sm)" }),
          }}>
            {isMobile && (
              <button
                type="button"
                 title={controlsMenuOpen ? undefined : t("chat.moreControls")}
                 aria-label={t("chat.moreControls")}
                aria-expanded={controlsMenuOpen}
                aria-hidden={controlsMenuOpen || undefined}
                tabIndex={controlsMenuOpen ? -1 : undefined}
                onClick={() => {
                  setModelDropdownOpen(false);
                  setModelFilter("");
                  setControlsMenuOpen(true);
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 44,
                  height: 44,
                  padding: 0,
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-control)",
                  color: "var(--text-muted)",
                  cursor: controlsMenuOpen ? "default" : "pointer",
                  visibility: controlsMenuOpen ? "hidden" : "visible",
                  pointerEvents: controlsMenuOpen ? "none" : "auto",
                  transition: "background var(--duration-hover), color var(--duration-hover)",
                }}
                onMouseEnter={(e) => {
                  if (controlsMenuOpen) return;
                  e.currentTarget.style.background = "var(--bg-hover)";
                  e.currentTarget.style.color = "var(--text)";
                }}
                onMouseLeave={(e) => {
                  if (controlsMenuOpen) return;
                  e.currentTarget.style.background = "var(--bg-subtle)";
                  e.currentTarget.style.color = "var(--text-muted)";
                }}
              >
                {/* Ein Symbol statt des deutschen Wortes: "Weitere
                    Steuerelemente" war breiter als der Modellname, den es auf
                    390 px auf "DeepSeek…" drueckte. */}
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <line x1="4" y1="8" x2="20" y2="8" />
                  <line x1="4" y1="16" x2="20" y2="16" />
                  <circle cx="9" cy="8" r="2.2" fill="var(--bg-panel)" />
                  <circle cx="15" cy="16" r="2.2" fill="var(--bg-panel)" />
                </svg>
              </button>
            )}
            <div style={{
              display: isMobile ? (controlsMenuOpen ? "flex" : "none") : "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              flexWrap: isMobile ? "nowrap" : "wrap",
              minWidth: 0,
              columnGap: isMobile ? 1 : 2,
              rowGap: isMobile ? undefined : "var(--s-xs)",
              ...(isMobile ? {
                position: "absolute",
                right: 0,
                bottom: 0,
                zIndex: 60,
                padding: 1,
                width: "max-content",
                maxWidth: "calc(100vw - 32px)",
                border: "1px solid var(--border-strong)",
                borderRadius: "var(--radius-control)",
                background: "var(--bg-panel)",
                boxShadow: "var(--shadow-1)",
              } : null),
            }}>
            {!isStreaming && onThinkingLevelChange && (
              <div ref={thinkingDropdownRef} style={{ position: "relative" }}>
                <button
                  onClick={() => !isStreaming && setThinkingDropdownOpen((v) => !v)}
                  disabled={isStreaming}
                   title={t("chat.changeReasoning", { level: thinkingDisplayLabel })}
                   aria-label={t("chat.changeReasoningLabel")}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
                    padding: isMobile ? "0 6px" : "0 9px",
                    width: isMobile ? "auto" : undefined,
                    height: isMobile ? 44 : 28,
                    background: thinkingDropdownOpen ? "var(--bg-hover)" : "var(--bg-subtle)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-control)",
                    color: "var(--text-muted)",
                    cursor: isStreaming ? "not-allowed" : "pointer",
                    fontFamily: "var(--font-mono)",
                    fontSize: 11,
                    fontWeight: 500,
                    letterSpacing: "0.6px",
                    textTransform: "uppercase",
                    opacity: isStreaming ? 0.5 : 1,
                    transition: "background var(--duration-hover), color var(--duration-hover)",
                  }}
                  onMouseEnter={(e) => {
                    if (isStreaming) return;
                    e.currentTarget.style.background = "var(--bg-hover)";
                    e.currentTarget.style.color = "var(--text)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = thinkingDropdownOpen ? "var(--bg-hover)" : "var(--bg-subtle)";
                    e.currentTarget.style.color = "var(--text-muted)";
                  }}
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9.5 2A5.5 5.5 0 0 0 4 7.5c0 1.7.78 3.21 2 4.21V14a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1v-2.29c1.22-1 2-2.51 2-4.21A5.5 5.5 0 0 0 9.5 2z" />
                    <line x1="7" y1="18" x2="12" y2="18" />
                    <line x1="8" y1="21" x2="11" y2="21" />
                  </svg>
                  {(!isMobile || controlsMenuOpen) && <span style={{ whiteSpace: "nowrap" }}>{thinkingDisplayLabel}</span>}
                </button>
                {thinkingDropdownOpen && (
                  <div style={{
                    position: "absolute", bottom: "calc(100% + 6px)", right: 0,
                    zIndex: 100, background: "var(--bg-panel)", border: "1px solid var(--border-strong)",
                    borderRadius: "var(--radius-panel)",
                    boxShadow: "var(--shadow-1)",
                    overflow: "hidden", minWidth: 180,
                  }}>
                    {THINKING_LEVELS.filter((lvl) => {
                      if (!availableThinkingLevels) return true;
                      if (lvl === "auto") return true;
                      return availableThinkingLevels.includes(lvl);
                    }).map((lvl) => {
                      const isActive = (thinkingLevel ?? "auto") === lvl;
                       const desc = t(THINKING_LEVEL_DESC_KEYS[lvl]);
                      const mappedVal = (lvl !== "auto" && thinkingLevelMap) ? thinkingLevelMap[lvl] : undefined;
                      const displayLabel = (mappedVal != null && mappedVal !== lvl) ? mappedVal : lvl;
                      const showOriginal = mappedVal != null && mappedVal !== lvl;
                      return (
                        <button
                          key={lvl}
                          onClick={() => { setThinkingDropdownOpen(false); onThinkingLevelChange(lvl); }}
                          style={{
                            display: "flex", alignItems: "center", gap: 8,
                            width: "100%", padding: "7px 12px", minHeight: isMobile ? 44 : undefined,
                            background: isActive ? "var(--bg-selected)" : "none",
                            border: "none",
                            color: isActive ? "var(--text)" : "var(--text-muted)",
                            cursor: "pointer", fontSize: 12, textAlign: "left",
                            fontWeight: isActive ? 600 : 400,
                            whiteSpace: "nowrap",
                          }}
                          onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = "var(--bg-hover)"; }}
                          onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = "none"; }}
                        >
                          {isActive
                            ? <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><polyline points="1.5 5 4 7.5 8.5 2.5" /></svg>
                            : <span style={{ width: 10, flexShrink: 0 }} />}
                          <span style={{ flex: 1 }}>
                            {displayLabel}
                            {showOriginal && <span style={{ fontSize: 11, color: "var(--text-dim)", fontFamily: "var(--font-mono)", marginLeft: 5 }}>({lvl})</span>}
                          </span>
                          <span style={{ fontSize: 11, color: "var(--text-dim)", marginLeft: 8 }}>{desc}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            {!isStreaming && onToolPresetChange && (
              <div ref={toolDropdownRef} style={{ position: "relative" }}>
                <button
                  onClick={() => !toolPresetLocked && !isStreaming && setToolDropdownOpen((v) => !v)}
                  disabled={isStreaming || toolPresetLocked}
                   title={toolPresetLocked ? t("chat.vibeReadOnly") : `${t("chat.changeToolPreset")}: ${toolPresetLabel}`}
                   aria-label={toolPresetLocked ? t("chat.vibeLabel") : t("chat.changeToolPreset")}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
                    padding: isMobile ? "0 6px" : "0 9px",
                    width: isMobile ? "auto" : undefined,
                    height: isMobile ? 44 : 28,
                    background: toolDropdownOpen ? "var(--bg-hover)" : "var(--bg-subtle)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-control)",
                    color: "var(--text-muted)",
                    cursor: isStreaming || toolPresetLocked ? "not-allowed" : "pointer",
                    fontFamily: "var(--font-mono)",
                    fontSize: 11,
                    fontWeight: 500,
                    letterSpacing: "0.6px",
                    textTransform: "uppercase",
                    opacity: isStreaming || toolPresetLocked ? 0.5 : 1,
                    transition: "background var(--duration-hover), color var(--duration-hover)",
                  }}
                  onMouseEnter={(e) => {
                    if (isStreaming || toolPresetLocked) return;
                    e.currentTarget.style.background = "var(--bg-hover)";
                    e.currentTarget.style.color = "var(--text)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = toolDropdownOpen ? "var(--bg-hover)" : "var(--bg-subtle)";
                    e.currentTarget.style.color = "var(--text-muted)";
                  }}
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                  </svg>
                  {(!isMobile || controlsMenuOpen) && <span style={{ whiteSpace: "nowrap" }}>{toolPresetLabel}</span>}
                </button>
                {toolDropdownOpen && !toolPresetLocked && (
                  <div style={{
                    position: "absolute", bottom: "calc(100% + 6px)", right: 0,
                    zIndex: 100, background: "var(--bg-panel)", border: "1px solid var(--border-strong)",
                    borderRadius: "var(--radius-panel)",
                    boxShadow: "var(--shadow-1)",
                    overflow: "hidden", minWidth: 120,
                  }}>
                    {TOOL_PRESETS.map((lvl) => {
                      const preset = TOOL_PRESET_MAP[lvl];
                      const isActive = (toolPreset ?? "default") === preset;
                      const desc = lvl === "off"
                        ? t("chat.noTools")
                        : lvl === "default"
                          ? t("chat.builtInTools", { tools: DEFAULT_TOOL_LABEL })
                          : t("chat.allBuiltInTools", {
                            tools: `${DEFAULT_TOOL_LABEL} + ${FULL_TOOL_ADDITIONS}`,
                          });
                      return (
                        <button
                          key={lvl}
                          onClick={() => { setToolDropdownOpen(false); if (!isActive) onToolPresetChange(preset); }}
                          style={{
                            display: "flex", alignItems: "center", gap: 8,
                            width: "100%", padding: "7px 12px", minHeight: isMobile ? 44 : undefined,
                            background: isActive ? "var(--bg-selected)" : "none",
                            border: "none",
                            color: isActive ? "var(--text)" : "var(--text-muted)",
                            cursor: "pointer", fontSize: 12, textAlign: "left",
                            fontWeight: isActive ? 600 : 400,
                            whiteSpace: "nowrap",
                          }}
                          onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = "var(--bg-hover)"; }}
                          onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = "none"; }}
                        >
                          {isActive
                            ? <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><polyline points="1.5 5 4 7.5 8.5 2.5" /></svg>
                            : <span style={{ width: 10, flexShrink: 0 }} />}
                          <span style={{ flex: 1 }}>{lvl}</span>
                          <span style={{ fontSize: 11, color: "var(--text-dim)", marginLeft: 8 }}>{desc}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {!isStreaming && onCompact && (
              <div>
                <button
                  onClick={isCompacting ? onAbortCompaction : onCompact}
                  disabled={isStreaming && !isCompacting}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
                    padding: isMobile ? "0 6px" : "0 9px",
                    width: isMobile ? "auto" : undefined,
                    height: isMobile ? 44 : 28,
                    background: isCompacting ? "color-mix(in srgb, var(--danger) 8%, transparent)" : "var(--bg-subtle)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-control)",
                    color: isCompacting ? "var(--danger)" : "var(--text-muted)",
                    cursor: (isStreaming && !isCompacting) ? "not-allowed" : "pointer",
                    fontFamily: "var(--font-mono)",
                    fontSize: 11, fontWeight: 500, letterSpacing: "0.6px", textTransform: "uppercase",
                    opacity: (isStreaming && !isCompacting) ? 0.5 : 1,
                    transition: "background var(--duration-hover), color var(--duration-hover)",
                  }}
                  onMouseEnter={(e) => {
                    if (isStreaming && !isCompacting) return;
                    e.currentTarget.style.background = isCompacting ? "color-mix(in srgb, var(--danger) 16%, transparent)" : "var(--bg-hover)";
                    e.currentTarget.style.color = isCompacting ? "var(--danger)" : "var(--text)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = isCompacting ? "color-mix(in srgb, var(--danger) 8%, transparent)" : "var(--bg-subtle)";
                    e.currentTarget.style.color = isCompacting ? "var(--danger)" : "var(--text-muted)";
                  }}
                   title={isCompacting ? t("chat.stopCompaction") : t("chat.compactContext")}
                   aria-label={isCompacting ? t("chat.stopCompaction") : t("chat.compactContext")}
                >
                  {isCompacting ? (
                    <><svg width="10" height="10" viewBox="0 0 10 10" fill="none"><rect x="2" y="2" width="6" height="6" rx="1" fill="currentColor" /></svg>{(!isMobile || controlsMenuOpen) && <span style={{ whiteSpace: "nowrap" }}>{t("chat.compacting")}</span>}</>
                  ) : (
                    <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="4 14 10 14 10 20" /><polyline points="20 10 14 10 14 4" />
                      <line x1="10" y1="14" x2="3" y2="21" /><line x1="21" y1="3" x2="14" y2="10" />
                    </svg>{(!isMobile || controlsMenuOpen) && <span style={{ whiteSpace: "nowrap" }}>{t("chat.compact")}</span>}</>
                  )}
                </button>
              </div>
            )}

            {isStreaming && (
              <button
                onClick={onAbort}
                 title={t("chat.stopAgent")}
                style={{
                  display: "flex", alignItems: "center", gap: 6,
                  padding: "0 12px",
                  height: isMobile ? 44 : 28,
                  background: "color-mix(in srgb, var(--danger) 8%, transparent)",
                  border: "1px solid color-mix(in srgb, var(--danger) 30%, transparent)",
                  borderRadius: "var(--radius-control)",
                  color: "var(--danger)",
                  cursor: "pointer",
                  fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 500,
                  whiteSpace: "nowrap", letterSpacing: "0.6px", textTransform: "uppercase",
                  transition: "background var(--duration-hover)",
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "color-mix(in srgb, var(--danger) 16%, transparent)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "color-mix(in srgb, var(--danger) 8%, transparent)"; }}
              >
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                  <rect x="1.5" y="1.5" width="7" height="7" rx="1.5" fill="currentColor" />
                </svg>
                 {t("chat.stop")}
              </button>
            )}

            {onSoundToggle !== undefined && (
              <button
                onClick={onSoundToggle}
                 title={soundEnabled ? t("chat.disableSound") : t("chat.enableSound")}
                 aria-label={soundEnabled ? t("chat.disableSound") : t("chat.enableSound")}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
                  width: isMobile ? 44 : 28,
                  height: isMobile ? 44 : 28,
                  padding: 0,
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-control)",
                  color: soundEnabled ? "var(--text-muted)" : "var(--text-dim)",
                  cursor: "pointer",
                  opacity: soundEnabled ? 1 : 0.55,
                  transition: "background var(--duration-hover), color var(--duration-hover), opacity var(--duration-hover)",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "var(--bg-hover)";
                  e.currentTarget.style.color = "var(--text)";
                  e.currentTarget.style.opacity = "1";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "var(--bg-subtle)";
                  e.currentTarget.style.color = soundEnabled ? "var(--text-muted)" : "var(--text-dim)";
                  e.currentTarget.style.opacity = soundEnabled ? "1" : "0.55";
                }}
              >
                {soundEnabled ? (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                ) : (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <line x1="23" y1="9" x2="17" y2="15" />
                    <line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                )}
              </button>
            )}
            {isMobile && controlsMenuOpen && (
              <button
                type="button"
                 title={t("chat.collapseControls")}
                 aria-label={t("chat.collapseControls")}
                aria-expanded={true}
                onClick={() => {
                  setToolDropdownOpen(false);
                  setThinkingDropdownOpen(false);
                  setControlsMenuOpen(false);
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 44,
                  height: 44,
                  padding: 0,
                  marginLeft: 0,
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-control)",
                  color: "var(--text)",
                  cursor: "pointer",
                  transition: "background var(--duration-hover), color var(--duration-hover)",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "var(--bg-selected)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "var(--bg-subtle)";
                }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
            </div>
          </div>
          {/* Letztes Kind der Leiste: rechts hinter den Steuerelementen. Die
              rechte Gruppe schiebt sich mit `marginLeft: auto` selbst nach
              rechts, der Zaehler steht damit buendig am Rand — ohne eigene
              zentrierte Zeile, die dem Modellnamen Breite nahm. */}
          {!isMobile && <ContextUsageMeter usage={contextUsage} t={t} />}

        </div>
      </div>
    </div>
  );
});

const CONTEXT_WARNING_PERCENT = 70;
const CONTEXT_CRITICAL_PERCENT = 90;

function getContextPercent(usage: ContextUsage): number | null {
  if (typeof usage.percent === "number" && Number.isFinite(usage.percent)) return usage.percent;
  if (
    typeof usage.tokens === "number"
    && Number.isFinite(usage.tokens)
    && Number.isFinite(usage.contextWindow)
    && usage.contextWindow > 0
  ) {
    return (usage.tokens / usage.contextWindow) * 100;
  }
  return null;
}

function ContextUsageMeter({
  usage,
  t,
}: {
  usage?: ContextUsage | null;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  const contextWindow = usage && Number.isFinite(usage.contextWindow) && usage.contextWindow > 0
    ? usage.contextWindow
    : null;
  const tokens = usage && typeof usage.tokens === "number" && Number.isFinite(usage.tokens)
    ? Math.max(0, usage.tokens)
    : null;
  const percent = usage ? getContextPercent(usage) : null;
  const level = percent !== null && percent >= CONTEXT_CRITICAL_PERCENT
    ? "critical"
    : percent !== null && percent >= CONTEXT_WARNING_PERCENT
      ? "warning"
      : "normal";
  const color = level === "critical"
    ? "var(--danger)"
    : level === "warning"
      ? "var(--warning)"
      : "var(--text-muted)";
  // Unbekannte Werte werden nicht als "?" gerendert: die Leiste zeigt nur,
  // was sie weis, und laesst den Rest weg.
  const usedLabel = tokens === null ? null : formatTokenCount(tokens);
  const limitLabel = contextWindow === null ? null : formatTokenCount(contextWindow);
  const percentLabel = percent === null ? null : `${percent.toFixed(0)}%`;
  const progress = percent === null ? 0 : Math.min(100, Math.max(0, percent));
  const status = level === "critical"
    ? t("chat.contextUsageCritical")
    : level === "warning"
      ? t("chat.contextUsageWarning")
      : null;
  const title = t("chat.contextUsageTitle", {
    used: usedLabel ?? "?",
    limit: limitLabel ?? "?",
    percent: percentLabel ?? "?",
  });

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={status ? `${title}. ${status}` : title}
      title={title}
      data-context-level={level}
      data-context-available={usage ? "true" : "false"}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        flexShrink: 0,
        minWidth: 0,
        maxWidth: "100%",
        marginLeft: "auto",
        color,
        fontFamily: "var(--font-mono)",
        fontSize: 11,
        fontWeight: 500,
        letterSpacing: "0.4px",
        textTransform: "uppercase",
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ color: "var(--text-dim)", letterSpacing: "0.4px" }}>
        {t("chat.contextUsageLabel")}
      </span>
      <span
        aria-hidden="true"
        style={{
          display: "block",
          width: 58,
          height: 4,
          flex: "0 1 58px",
          overflow: "hidden",
          borderRadius: "var(--radius-control)",
          background: "var(--bg-subtle)",
          boxShadow: "inset 0 0 0 1px var(--border)",
        }}
      >
        {/* Der Füllstand fährt `transform: scaleX`, nicht `width`: eine Breite
            ist eine Layout-Eigenschaft, und jede Änderung hätte die Leiste (und
            alles daneben) neu gemessen. Die Fläche selbst ist immer 100 % breit
            und wird nur beschnitten — die Prozentzahl, die auf dem Schirm
            ankommt, bleibt dieselbe. Kein eigener Radius mehr: der Radius der
            Spur schneidet die Enden, ein skalierter Radius würde zu einer
            Ellipse gequetscht. */}
        <span
          style={{
            display: "block",
            width: "100%",
            height: "100%",
            transform: `scaleX(${progress / 100})`,
            transformOrigin: "left center",
            background: color,
            transition:
              "transform var(--duration-hover) var(--ease-standard), background-color var(--duration-hover) var(--ease-standard)",
          }}
        />
      </span>
      {level !== "normal" && (
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 1.2 11 10.5H1L6 1.2Z" />
          <path d="M6 4.2v3" />
          <path d="M6 9h.01" />
        </svg>
      )}
      {usedLabel !== null && limitLabel !== null && (
        <span>{usedLabel} / {limitLabel}</span>
      )}
      {percentLabel !== null && (
        <span>{percentLabel}</span>
      )}
    </div>
  );
}
