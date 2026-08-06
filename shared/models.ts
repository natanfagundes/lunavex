export type FileNodeType = 'file' | 'directory';

export interface FileNode {
  name: string;
  path: string;
  type: FileNodeType;
  children?: FileNode[];
}

export type SupportedTheme = 'lunavex-dark' | 'lunavex-light';
export type BottomPanelTab = 'terminal' | 'output' | 'problems';

export interface AppSettings {
  pythonPath: string;
  fontSize: number;
  theme: SupportedTheme;
  autoSave: boolean;
  tabSize: number;
  wordWrap: boolean;
  shell: string;
  minimap: boolean;
}

export interface OpenTab {
  path: string;
  name: string;
  language: string;
  content: string;
  savedContent: string;
}

export interface Problem {
  id: string;
  path?: string;
  line?: number;
  column?: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
  source: string;
}

export type PythonRunEvent =
  | { type: 'start'; command: string; startedAt: string }
  | { type: 'stdout'; data: string }
  | { type: 'stderr'; data: string }
  | { type: 'exit'; code: number | null; signal: string | null; durationMs: number }
  | { type: 'error'; message: string };

export interface PythonRunRequest {
  filePath: string;
  projectPath: string;
  pythonPath?: string;
}

export interface TerminalStartRequest {
  cwd: string;
  shell?: string;
  cols: number;
  rows: number;
}

export type TerminalEvent =
  | { type: 'data'; data: string }
  | { type: 'exit'; exitCode: number; signal?: number }
  | { type: 'error'; message: string };

export interface FileChangedEvent {
  rootPath: string;
  path?: string;
  event: 'changed' | 'renamed' | 'root-missing';
}

export interface FileMetadata {
  modifiedAt: number;
  size: number;
}
