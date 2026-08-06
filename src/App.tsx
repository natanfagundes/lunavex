import { AlertCircle, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FileChangedEvent } from '../shared/models';
import { CommandPalette, type PaletteMode } from './components/command-palette/CommandPalette';
import { CodeEditor } from './components/editor/CodeEditor';
import { FileExplorer } from './components/explorer/FileExplorer';
import { BottomPanel } from './components/output/BottomPanel';
import { SettingsModal } from './components/settings/SettingsModal';
import { EditorTabs } from './components/tabs/EditorTabs';
import { StatusBar } from './components/layout/StatusBar';
import { TopBar } from './components/layout/TopBar';
import { useAutoSave } from './hooks/useAutoSave';
import { useResizable } from './hooks/useResizable';
import { useAppStore } from './store/appStore';
import { isTabDirty, markTabSaved } from './store/tabState';
import type { AppCommand, CommandId } from './types/commands';
import { fileName } from './utils/paths';

export default function App() {
  const state = useAppStore();
  const [palette, setPalette] = useState<PaletteMode>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const sidebar = useResizable({ initial: 270, min: 190, max: 520, direction: 'horizontal' });
  const bottom = useResizable({ initial: 285, min: 130, max: 600, direction: 'vertical', invert: true });
  useAutoSave();
  const { setSettings, reportError, handleRunEvent } = state;

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('smoke') !== '1') return;
    const path = window.ide.platform === 'win32' ? 'C:\\lunavex-smoke\\main.py' : '/tmp/lunavex-smoke/main.py';
    useAppStore.setState({
      tabs: [{
        path,
        name: 'main.py',
        language: 'python',
        content: 'print("Lunavex")\n',
        savedContent: 'print("Lunavex")\n',
      }],
      activePath: path,
    });
  }, []);

  const execute = useCallback((id: CommandId): void => {
    const current = useAppStore.getState();
    switch (id) {
      case 'open-folder': void current.chooseFolder(); break;
      case 'new-file': window.dispatchEvent(new Event('lunavex:new-file')); break;
      case 'save': void current.saveActive(); break;
      case 'save-as': void current.saveActiveAs(); break;
      case 'quick-open': setPalette('files'); break;
      case 'run': void current.runActive(); break;
      case 'stop': void current.stopRun(); break;
      case 'toggle-terminal': current.toggleBottom(); current.setBottom('terminal', !current.bottomVisible); break;
      case 'restart-terminal': current.setBottom('terminal'); current.restartTerminal(); break;
      case 'clear-terminal': current.setBottom('terminal'); window.dispatchEvent(new Event('lunavex:clear-terminal')); break;
      case 'toggle-theme': void current.updateSettings({ theme: current.settings.theme === 'lunavex-dark' ? 'lunavex-light' : 'lunavex-dark' }); break;
      case 'settings': setSettingsOpen(true); break;
      case 'close-tab': current.closeActiveTab(); break;
      case 'command-palette': setPalette('commands'); break;
    }
  }, []);

  const commands = useMemo<AppCommand[]>(() => [
    { id: 'open-folder', label: 'Abrir pasta', shortcut: 'Ctrl+O', keywords: 'projeto diretório' },
    { id: 'new-file', label: 'Criar arquivo', keywords: 'novo', disabled: !state.projectPath },
    { id: 'save', label: 'Salvar arquivo', shortcut: 'Ctrl+S', disabled: !state.activePath },
    { id: 'save-as', label: 'Salvar como…', shortcut: 'Ctrl+Shift+S', disabled: !state.activePath },
    { id: 'quick-open', label: 'Abrir arquivo rapidamente', shortcut: 'Ctrl+P', disabled: !state.projectPath },
    { id: 'run', label: 'Executar arquivo Python', shortcut: 'F5', disabled: state.isRunning || !state.activePath },
    { id: 'stop', label: 'Interromper execução', shortcut: 'Shift+F5', disabled: !state.isRunning },
    { id: 'toggle-terminal', label: 'Alternar terminal', shortcut: 'Ctrl+`' },
    { id: 'restart-terminal', label: 'Reiniciar terminal', disabled: !state.projectPath },
    { id: 'clear-terminal', label: 'Limpar terminal' },
    { id: 'toggle-theme', label: 'Alternar tema', keywords: 'claro escuro' },
    { id: 'settings', label: 'Abrir configurações', keywords: 'preferências' },
    { id: 'close-tab', label: 'Fechar aba', shortcut: 'Ctrl+W', disabled: !state.activePath },
    { id: 'command-palette', label: 'Abrir paleta de comandos', shortcut: 'Ctrl+Shift+P' },
  ], [state.activePath, state.isRunning, state.projectPath]);

  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme;
  }, [state.settings.theme]);

  useEffect(() => {
    void window.ide.settings.get().then(setSettings).catch((error: unknown) => {
      reportError(error instanceof Error ? error.message : String(error));
    });
    const unsubscribeRun = window.ide.python.onEvent(handleRunEvent);
    let refreshTimer = 0;
    const unsubscribeFiles = window.ide.files.onChanged((event: FileChangedEvent) => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => void useAppStore.getState().refreshTree(), 250);
      if (event.event === 'root-missing') {
        useAppStore.getState().reportError('A pasta do projeto foi removida, movida ou ficou indisponível.');
        return;
      }
      if (!event.path) return;
      const tab = useAppStore.getState().tabs.find((item) => item.path === event.path);
      if (!tab) return;
      if (isTabDirty(tab)) {
        useAppStore.getState().reportError(`${tab.name} foi alterado externamente e possui mudanças locais. Salve como outro arquivo ou recarregue a pasta.`);
        return;
      }
      void window.ide.files.read(tab.path).then(({ content }) => {
        const latest = useAppStore.getState().tabs.find((item) => item.path === tab.path);
        if (!latest || isTabDirty(latest) || latest.content === content) return;
        useAppStore.setState((current) => ({ tabs: markTabSaved(current.tabs, tab.path, content) }));
        useAppStore.getState().notify(`${tab.name} foi recarregado após alteração externa.`);
      }).catch(() => {
        useAppStore.getState().reportError(`${tab.name} foi removido ou movido fora da IDE.`);
      });
    });
    return () => {
      window.clearTimeout(refreshTimer);
      unsubscribeRun();
      unsubscribeFiles();
    };
  }, [handleRunEvent, reportError, setSettings]);

  useEffect(() => {
    const keydown = (event: KeyboardEvent): void => {
      const modifier = event.ctrlKey || event.metaKey;
      let command: CommandId | undefined;
      if (event.key === 'F5') command = event.shiftKey ? 'stop' : 'run';
      else if (modifier && event.code === 'Backquote') command = 'toggle-terminal';
      else if (modifier && event.key.toLowerCase() === 'o') command = 'open-folder';
      else if (modifier && event.key.toLowerCase() === 's') command = event.shiftKey ? 'save-as' : 'save';
      else if (modifier && event.key.toLowerCase() === 'p') command = event.shiftKey ? 'command-palette' : 'quick-open';
      else if (modifier && event.key.toLowerCase() === 'w') command = 'close-tab';
      if (command) {
        event.preventDefault();
        event.stopPropagation();
        execute(command);
      }
      if (event.key === 'Escape') setPalette(null);
    };
    window.addEventListener('keydown', keydown, true);
    const beforeUnload = (event: BeforeUnloadEvent): void => {
      if (useAppStore.getState().tabs.some(isTabDirty)) event.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('keydown', keydown, true);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [execute]);

  const projectName = state.projectPath ? fileName(state.projectPath) : undefined;
  return (
    <div className={`app ${sidebar.dragging || bottom.dragging ? 'resizing' : ''}`}>
      <TopBar commands={commands} execute={execute} running={state.isRunning} projectName={projectName} />
      <main className="workspace">
        <div className="sidebar-wrap" style={{ width: sidebar.size }}><FileExplorer /></div>
        <div className="resize-handle vertical" onPointerDown={sidebar.onPointerDown} />
        <section className="workbench">
          <EditorTabs tabs={state.tabs} activePath={state.activePath} onActivate={state.setActivePath} onClose={(path) => state.closeTab(path)} />
          <div className="editor-and-panel">
            <div className="editor-area"><CodeEditor /></div>
            <div className={`bottom-wrap ${state.bottomVisible ? '' : 'hidden'}`} style={{ height: state.bottomVisible ? bottom.size : 0 }}>
              {state.bottomVisible && <div className="resize-handle horizontal" onPointerDown={bottom.onPointerDown} />}
              <BottomPanel />
            </div>
          </div>
        </section>
      </main>
      <StatusBar />
      {palette && <CommandPalette mode={palette} commands={commands} files={state.fileTree} close={() => setPalette(null)} execute={execute} openFile={(path) => void state.openFile(path)} />}
      {settingsOpen && (
        <SettingsModal
          open
          settings={state.settings}
          platform={window.ide.platform}
          close={() => setSettingsOpen(false)}
          save={async (settings) => {
            const previousShell = state.settings.shell;
            await state.updateSettings(settings);
            if (settings.shell && settings.shell !== previousShell) state.restartTerminal();
          }}
        />
      )}
      {state.error && (
        <div className="error-toast" role="alert"><AlertCircle size={18} /><span>{state.error}</span><button onClick={state.clearError}><X size={16} /></button></div>
      )}
      {state.toast && <div className="success-toast">{state.toast}</div>}
    </div>
  );
}
