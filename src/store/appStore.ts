import { create } from 'zustand';
import { DEFAULT_SETTINGS } from '../../shared/constants';
import type {
  AppSettings,
  BottomPanelTab,
  FileNode,
  OpenTab,
  Problem,
  PythonRunEvent,
} from '../../shared/models';
import { languageFromPath, fileName, isSameOrChild, replacePathPrefix } from '../utils/paths';
import {
  hasUnsavedTabs,
  isTabDirty,
  markTabSaved,
  openOrActivateTab,
  removeTab,
  updateTabContent,
} from './tabState';

interface AppState {
  projectPath: string | null;
  fileTree: FileNode[];
  tabs: OpenTab[];
  activePath: string | null;
  selectedPath: string | null;
  settings: AppSettings;
  output: string[];
  problems: Problem[];
  isRunning: boolean;
  bottomTab: BottomPanelTab;
  bottomVisible: boolean;
  terminalRevision: number;
  error: string | null;
  toast: string | null;
  chooseFolder(): Promise<void>;
  refreshTree(): Promise<void>;
  openFile(path: string): Promise<void>;
  selectPath(path: string | null): void;
  setActivePath(path: string): void;
  updateActiveContent(content: string): void;
  saveActive(): Promise<boolean>;
  saveActiveAs(): Promise<boolean>;
  closeTab(path: string, confirmDirty?: boolean): boolean;
  closeActiveTab(): void;
  applyRenamedPath(oldPath: string, newPath: string): void;
  removePath(targetPath: string): void;
  runActive(): Promise<void>;
  stopRun(): Promise<void>;
  handleRunEvent(event: PythonRunEvent): void;
  setBottom(tab: BottomPanelTab, visible?: boolean): void;
  toggleBottom(): void;
  restartTerminal(): void;
  clearOutput(): void;
  setSettings(settings: AppSettings): void;
  updateSettings(patch: Partial<AppSettings>): Promise<void>;
  setDocumentProblems(path: string, problems: Problem[]): void;
  reportError(message: string): void;
  clearError(): void;
  notify(message: string): void;
}

function errorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw.replace(/^Error invoking remote method '[^']+': Error: /u, '');
}

export const useAppStore = create<AppState>((set, get) => ({
  projectPath: null,
  fileTree: [],
  tabs: [],
  activePath: null,
  selectedPath: null,
  settings: DEFAULT_SETTINGS,
  output: [],
  problems: [],
  isRunning: false,
  bottomTab: 'terminal',
  bottomVisible: true,
  terminalRevision: 0,
  error: null,
  toast: null,

  async chooseFolder() {
    if (hasUnsavedTabs(get().tabs) && !window.confirm('Há arquivos não salvos. Abrir outra pasta mesmo assim?')) {
      return;
    }
    try {
      const projectPath = await window.ide.files.chooseFolder();
      if (!projectPath) return;
      const fileTree = await window.ide.files.listTree(projectPath);
      set({
        projectPath,
        fileTree,
        tabs: [],
        activePath: null,
        selectedPath: projectPath,
        problems: [],
        terminalRevision: get().terminalRevision + 1,
        error: null,
      });
    } catch (error) {
      get().reportError(errorMessage(error));
    }
  },

  async refreshTree() {
    const projectPath = get().projectPath;
    if (!projectPath) return;
    try {
      const fileTree = await window.ide.files.listTree(projectPath);
      set({ fileTree });
    } catch (error) {
      get().reportError(errorMessage(error));
    }
  },

  async openFile(path) {
    const existing = get().tabs.find((tab) => tab.path === path);
    if (existing) {
      set({ activePath: path, selectedPath: path });
      return;
    }
    try {
      const { content } = await window.ide.files.read(path);
      const incoming: OpenTab = {
        path,
        name: fileName(path),
        language: languageFromPath(path),
        content,
        savedContent: content,
      };
      set((state) => ({
        tabs: openOrActivateTab(state.tabs, incoming),
        activePath: path,
        selectedPath: path,
        error: null,
      }));
    } catch (error) {
      get().reportError(errorMessage(error));
    }
  },

  selectPath: (selectedPath) => set({ selectedPath }),
  setActivePath: (activePath) => set({ activePath, selectedPath: activePath }),
  updateActiveContent(content) {
    const activePath = get().activePath;
    if (!activePath) return;
    set((state) => ({ tabs: updateTabContent(state.tabs, activePath, content) }));
  },

  async saveActive() {
    const tab = get().tabs.find((item) => item.path === get().activePath);
    if (!tab) return false;
    try {
      await window.ide.files.write(tab.path, tab.content);
      set((state) => ({ tabs: markTabSaved(state.tabs, tab.path, tab.content), error: null }));
      get().notify(`${tab.name} salvo`);
      return true;
    } catch (error) {
      get().reportError(errorMessage(error));
      return false;
    }
  },

  async saveActiveAs() {
    const tab = get().tabs.find((item) => item.path === get().activePath);
    if (!tab) return false;
    try {
      const newPath = await window.ide.files.saveAs(tab.content, tab.path);
      if (!newPath) return false;
      set((state) => ({
        tabs: state.tabs.map((item) =>
          item.path === tab.path
            ? {
                ...item,
                path: newPath,
                name: fileName(newPath),
                language: languageFromPath(newPath),
                savedContent: item.content,
              }
            : item,
        ),
        activePath: newPath,
      }));
      await get().refreshTree();
      return true;
    } catch (error) {
      get().reportError(errorMessage(error));
      return false;
    }
  },

  closeTab(path, confirmDirty = true) {
    const tab = get().tabs.find((item) => item.path === path);
    if (!tab) return true;
    if (confirmDirty && isTabDirty(tab) && !window.confirm(`${tab.name} possui alterações não salvas. Fechar?`)) {
      return false;
    }
    set((state) => removeTab(state.tabs, state.activePath, path));
    return true;
  },
  closeActiveTab() {
    const activePath = get().activePath;
    if (activePath) get().closeTab(activePath);
  },

  applyRenamedPath(oldPath, newPath) {
    set((state) => ({
      tabs: state.tabs.map((tab) => {
        const updatedPath = replacePathPrefix(tab.path, oldPath, newPath);
        return updatedPath === tab.path
          ? tab
          : { ...tab, path: updatedPath, name: fileName(updatedPath), language: languageFromPath(updatedPath) };
      }),
      activePath: state.activePath
        ? replacePathPrefix(state.activePath, oldPath, newPath)
        : state.activePath,
      selectedPath: newPath,
    }));
  },

  removePath(targetPath) {
    const affected = get().tabs.filter((tab) => isSameOrChild(tab.path, targetPath));
    let tabs = get().tabs;
    let activePath = get().activePath;
    for (const tab of affected) ({ tabs, activePath } = removeTab(tabs, activePath, tab.path));
    set({ tabs, activePath, selectedPath: get().projectPath });
  },

  async runActive() {
    const state = get();
    const tab = state.tabs.find((item) => item.path === state.activePath);
    if (!tab || !state.projectPath) {
      get().reportError('Abra um arquivo Python antes de executar.');
      return;
    }
    if (tab.language !== 'python') {
      get().reportError('O arquivo ativo não é um arquivo Python (.py).');
      return;
    }
    if (state.isRunning) {
      get().reportError('Já existe um processo Python em execução.');
      return;
    }
    if (isTabDirty(tab) && !(await state.saveActive())) return;
    set({ output: [], isRunning: true, bottomVisible: true, bottomTab: 'output', error: null });
    try {
      await window.ide.python.run({
        filePath: tab.path,
        projectPath: state.projectPath,
        pythonPath: state.settings.pythonPath || undefined,
      });
    } catch (error) {
      set({ isRunning: false });
      get().reportError(errorMessage(error));
    }
  },

  async stopRun() {
    try {
      await window.ide.python.stop();
    } catch (error) {
      get().reportError(errorMessage(error));
    }
  },

  handleRunEvent(event) {
    if (event.type === 'start') {
      set((state) => ({
        isRunning: true,
        output: [
          ...state.output,
          `[${new Date(event.startedAt).toLocaleTimeString()}] $ ${event.command}\n`,
        ],
      }));
    } else if (event.type === 'stdout' || event.type === 'stderr') {
      set((state) => ({ output: [...state.output, event.data] }));
    } else if (event.type === 'exit') {
      set((state) => ({
        isRunning: false,
        output: [
          ...state.output,
          `\n[Processo encerrado com código ${event.code ?? 'nulo'} em ${(event.durationMs / 1000).toFixed(2)}s${event.signal ? `; sinal ${event.signal}` : ''}]\n`,
        ],
      }));
    } else {
      set((state) => ({ isRunning: false, output: [...state.output, `\n[Erro] ${event.message}\n`] }));
      get().reportError(event.message);
    }
  },

  setBottom: (bottomTab, visible = true) => set({ bottomTab, bottomVisible: visible }),
  toggleBottom: () => set((state) => ({ bottomVisible: !state.bottomVisible })),
  restartTerminal: () => set((state) => ({ terminalRevision: state.terminalRevision + 1 })),
  clearOutput: () => set({ output: [] }),
  setSettings: (settings) => set({ settings }),
  async updateSettings(patch) {
    try {
      const settings = await window.ide.settings.update(patch);
      set({ settings });
    } catch (error) {
      get().reportError(errorMessage(error));
    }
  },
  setDocumentProblems(path, problems) {
    set((state) => ({
      problems: [...state.problems.filter((problem) => problem.path !== path), ...problems],
    }));
  },
  reportError: (error) => set({ error }),
  clearError: () => set({ error: null }),
  notify(message) {
    set({ toast: message });
    window.setTimeout(() => {
      if (get().toast === message) set({ toast: null });
    }, 2_000);
  },
}));
