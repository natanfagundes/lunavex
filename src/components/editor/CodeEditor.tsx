import Editor, { loader, type BeforeMount, type OnMount } from '@monaco-editor/react';
import { FolderOpen } from 'lucide-react';
import { useCallback, useRef } from 'react';
import type { editor } from 'monaco-editor';
import type * as Monaco from 'monaco-editor';
import * as monacoApi from 'monaco-editor';
import cssWorker from 'monaco-editor/language/css/css.worker?worker';
import editorWorker from 'monaco-editor/editor/editor.worker?worker';
import htmlWorker from 'monaco-editor/language/html/html.worker?worker';
import jsonWorker from 'monaco-editor/language/json/json.worker?worker';
import typeScriptWorker from 'monaco-editor/language/typescript/ts.worker?worker';
import { useAppStore } from '../../store/appStore';
import { BuiltinPythonLanguageService } from '../../services/languageService';

const languageService = new BuiltinPythonLanguageService();
let languageServiceRegistered = false;

type MonacoGlobal = typeof globalThis & {
  MonacoEnvironment: {
    getWorker(workerId: string, label: string): Worker;
  };
};

(globalThis as MonacoGlobal).MonacoEnvironment = {
  getWorker(_workerId, label) {
    if (label === 'json') return new jsonWorker();
    if (label === 'css' || label === 'scss' || label === 'less') return new cssWorker();
    if (label === 'html' || label === 'handlebars' || label === 'razor') return new htmlWorker();
    if (label === 'typescript' || label === 'javascript') return new typeScriptWorker();
    return new editorWorker();
  },
};
loader.config({ monaco: monacoApi });

export function CodeEditor() {
  const tabs = useAppStore((state) => state.tabs);
  const activePath = useAppStore((state) => state.activePath);
  const settings = useAppStore((state) => state.settings);
  const updateContent = useAppStore((state) => state.updateActiveContent);
  const setProblems = useAppStore((state) => state.setDocumentProblems);
  const chooseFolder = useAppStore((state) => state.chooseFolder);
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);
  const activeTab = tabs.find((tab) => tab.path === activePath);

  const beforeMount: BeforeMount = useCallback((monaco) => {
    monaco.editor.defineTheme('lunavex-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6f7d92', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'b69cff' },
        { token: 'string', foreground: '9bd49b' },
        { token: 'number', foreground: 'efb080' },
      ],
      colors: {
        'editor.background': '#11141b',
        'editor.lineHighlightBackground': '#181c25',
        'editorCursor.foreground': '#8f78ff',
        'editor.selectionBackground': '#5948a866',
        'editorIndentGuide.background1': '#252a36',
      },
    });
    monaco.editor.defineTheme('lunavex-light', {
      base: 'vs',
      inherit: true,
      rules: [{ token: 'keyword', foreground: '6844c6' }],
      colors: { 'editor.background': '#f7f8fb', 'editorCursor.foreground': '#6844c6' },
    });
    if (!languageServiceRegistered) {
      languageService.register(monaco);
      languageServiceRegistered = true;
    }
  }, []);

  const onMount: OnMount = useCallback((instance, monaco) => {
    editorRef.current = instance;
    monacoRef.current = monaco;
    instance.focus();
    const model = instance.getModel();
    if (model?.getLanguageId() === 'python') {
      void languageService.diagnostics(model, activeTab?.path).then((problems) => {
        setProblems(activeTab?.path ?? model.uri.fsPath, problems);
        monaco.editor.setModelMarkers(
          model,
          'lunavex',
          problems.map((problem) => ({
            severity: monaco.MarkerSeverity.Warning,
            message: problem.message,
            startLineNumber: problem.line ?? 1,
            startColumn: problem.column ?? 1,
            endLineNumber: problem.line ?? 1,
            endColumn: (problem.column ?? 1) + 4,
          })),
        );
      });
    }
  }, [activeTab?.path, setProblems]);

  if (!activeTab) {
    return (
      <section className="welcome-editor">
        <div className="welcome-logo"><img src="./lunavex-logo.png" alt="" /></div>
        <h1>Lunavex</h1>
        <p>Uma bancada enxuta para transformar ideias em Python.</p>
        <button className="primary-button" onClick={() => void chooseFolder()}>
          <FolderOpen size={17} /> Abrir uma pasta
        </button>
        <div className="welcome-shortcuts">
          <span><kbd>Ctrl</kbd> + <kbd>P</kbd> Abrir arquivo rapidamente</span>
          <span><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> Paleta de comandos</span>
          <span><kbd>F5</kbd> Executar o arquivo Python</span>
        </div>
      </section>
    );
  }

  return (
    <Editor
      key={activeTab.path}
      path={activeTab.path}
      language={activeTab.language}
      value={activeTab.content}
      theme={settings.theme}
      beforeMount={beforeMount}
      onMount={onMount}
      onChange={(value, event) => {
        const content = value ?? '';
        updateContent(content);
        const model = editorRef.current?.getModel();
        if (activeTab.language === 'python' && model && !event.isFlush) {
          void languageService.diagnostics(model, activeTab.path).then((problems) => {
            setProblems(activeTab.path, problems);
            monacoRef.current?.editor.setModelMarkers(
              model,
              'lunavex',
              problems.map((problem) => ({
                severity: monacoRef.current?.MarkerSeverity.Warning ?? 4,
                message: problem.message,
                startLineNumber: problem.line ?? 1,
                startColumn: problem.column ?? 1,
                endLineNumber: problem.line ?? 1,
                endColumn: (problem.column ?? 1) + 4,
              })),
            );
          });
        }
      }}
      loading={<div className="editor-loading">Carregando editor…</div>}
      options={{
        automaticLayout: true,
        fontSize: settings.fontSize,
        fontFamily: "'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
        fontLigatures: true,
        tabSize: settings.tabSize,
        insertSpaces: true,
        detectIndentation: true,
        minimap: { enabled: settings.minimap },
        wordWrap: settings.wordWrap ? 'on' : 'off',
        lineNumbers: 'on',
        renderWhitespace: 'selection',
        smoothScrolling: true,
        cursorSmoothCaretAnimation: 'on',
        bracketPairColorization: { enabled: true },
        guides: { bracketPairs: true, indentation: true },
        padding: { top: 12 },
        scrollBeyondLastLine: false,
      }}
    />
  );
}
