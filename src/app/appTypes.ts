export type TimerState =
  | "idle"
  | "pendingStart"
  | "holding"
  | "ready"
  | "inspecting"
  | "running"
  | "finished";
export type StartHoldSource = "keyboard" | "pointer";
export type StartReturnState = "idle" | "inspecting" | "finished";
export type TimerSidePanelTab = "history" | "stats";
export type SolveInsightState =
  | { status: "idle"; solveId: null; text: null }
  | { status: "loading"; solveId: string; text: null }
  | { status: "ready"; solveId: string; text: string }
  | { status: "error"; solveId: string; text: null };

export type AppPage =
  | "timer"
  | "history"
  | "analysis"
  | "practice"
  | "help"
  | "learn"
  | "analyzer"
  | "scramble"
  | "feedback"
  | "friends"
  | "friend-profile"
  | "chat"
  | "login"
  | "settings"
  | "admin"
  | "reset-password";

export interface LocationInfo {
  page: AppPage;
  path: string;
  search: string;
  hash: string;
}

export interface UndoState {
  solveId: string;
  message: string;
}

export interface PointerStartCandidate {
  pointerId: number;
  startX: number;
  startY: number;
  returnState: StartReturnState;
  timeoutId: number;
}

export interface PendingInspectionPointer {
  pointerId: number;
  startX: number;
  startY: number;
}

export interface PostStopInputGuard {
  pointerId: number | null;
  timeoutId: number | null;
  waitingForRelease: boolean;
}

export interface WeakPhase {
  label: string;
  average: number;
  delta: number;
}

export interface CloudSyncResult {
  total: number;
  uploaded: number;
  skipped: number;
}

export interface CloudImportResult {
  total: number;
  imported: number;
  added: number;
}

export interface AccountHistorySyncResult {
  local: CloudSyncResult;
  account: CloudImportResult;
}

export interface LocalImportResult {
  imported: number;
  added: number;
  total: number;
}

export interface AppNavItem {
  key: AppPage;
  label: string;
  path: string;
}

export type MobilePrimaryNavKey = "timer" | "analyzer" | "learn" | "more";

export interface MobilePrimaryNavItem {
  key: MobilePrimaryNavKey;
  label: string;
  path?: string;
  icon: "timer" | "analyzer" | "learn" | "more";
}
