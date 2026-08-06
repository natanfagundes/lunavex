import type {
  AppSettings,
  FileChangedEvent,
  FileMetadata,
  FileNode,
  PythonRunEvent,
  PythonRunRequest,
  TerminalEvent,
  TerminalStartRequest,
} from './models';

export interface FilesApi {
  chooseFolder(): Promise<string | null>;
  listTree(rootPath: string): Promise<FileNode[]>;
  read(filePath: string): Promise<{ content: string; metadata: FileMetadata }>;
  write(filePath: string, content: string): Promise<FileMetadata>;
  saveAs(content: string, suggestedPath?: string): Promise<string | null>;
  createFile(parentPath: string, name: string): Promise<string>;
  createDirectory(parentPath: string, name: string): Promise<string>;
  rename(targetPath: string, newName: string): Promise<string>;
  delete(targetPath: string): Promise<void>;
  exists(targetPath: string): Promise<boolean>;
  onChanged(listener: (event: FileChangedEvent) => void): () => void;
}

export interface PythonApi {
  run(request: PythonRunRequest): Promise<void>;
  stop(): Promise<void>;
  onEvent(listener: (event: PythonRunEvent) => void): () => void;
}

export interface TerminalApi {
  start(request: TerminalStartRequest): Promise<void>;
  write(data: string): void;
  resize(cols: number, rows: number): void;
  stop(): Promise<void>;
  onEvent(listener: (event: TerminalEvent) => void): () => void;
}

export interface SettingsApi {
  get(): Promise<AppSettings>;
  update(patch: Partial<AppSettings>): Promise<AppSettings>;
}

export interface AppApi {
  platform: NodeJS.Platform;
  files: FilesApi;
  python: PythonApi;
  terminal: TerminalApi;
  settings: SettingsApi;
}

export const IPC = {
  files: {
    chooseFolder: 'files:choose-folder',
    listTree: 'files:list-tree',
    read: 'files:read',
    write: 'files:write',
    saveAs: 'files:save-as',
    createFile: 'files:create-file',
    createDirectory: 'files:create-directory',
    rename: 'files:rename',
    delete: 'files:delete',
    exists: 'files:exists',
    changed: 'files:changed',
  },
  python: {
    run: 'python:run',
    stop: 'python:stop',
    event: 'python:event',
  },
  terminal: {
    start: 'terminal:start',
    write: 'terminal:write',
    resize: 'terminal:resize',
    stop: 'terminal:stop',
    event: 'terminal:event',
  },
  settings: {
    get: 'settings:get',
    update: 'settings:update',
  },
} as const;
