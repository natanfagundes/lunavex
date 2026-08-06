import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import { useEffect, useRef } from 'react';
import { useAppStore } from '../../store/appStore';

export function IntegratedTerminal() {
  const containerRef = useRef<HTMLDivElement>(null);
  const projectPath = useAppStore((state) => state.projectPath);
  const shell = useAppStore((state) => state.settings.shell);
  const revision = useAppStore((state) => state.terminalRevision);
  const reportError = useAppStore((state) => state.reportError);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !projectPath) return;
    const terminal = new Terminal({
      cursorBlink: true,
      convertEol: true,
      fontSize: 13,
      fontFamily: "'Cascadia Mono', Consolas, monospace",
      theme: {
        background: '#0d1016',
        foreground: '#d7dae0',
        cursor: '#9a83ff',
        selectionBackground: '#5948a866',
        black: '#171a22',
        brightBlack: '#667085',
        green: '#60d394',
        cyan: '#4fd1c5',
        blue: '#76a7ff',
        magenta: '#b69cff',
        red: '#ff7b86',
        yellow: '#f5c76b',
      },
      scrollback: 5_000,
    });
    const fitAddon = new FitAddon();
    terminal.loadAddon(fitAddon);
    terminal.open(container);

    const fit = (): void => {
      try {
        fitAddon.fit();
        if (terminal.cols > 0 && terminal.rows > 0) {
          window.ide.terminal.resize(terminal.cols, terminal.rows);
        }
      } catch {
        // O painel pode estar temporariamente sem dimensões durante o redimensionamento.
      }
    };
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    const input = terminal.onData((data) => window.ide.terminal.write(data));
    const unsubscribe = window.ide.terminal.onEvent((event) => {
      if (event.type === 'data') terminal.write(event.data);
      else if (event.type === 'exit') terminal.writeln(`\r\n[Terminal encerrado: ${event.exitCode}]`);
      else {
        terminal.writeln(`\r\n[Erro] ${event.message}`);
        reportError(event.message);
      }
    });
    fit();
    void window.ide.terminal
      .start({ cwd: projectPath, shell, cols: terminal.cols || 100, rows: terminal.rows || 28 })
      .then(() => terminal.focus())
      .catch((error: unknown) => reportError(error instanceof Error ? error.message : String(error)));

    const clear = (): void => terminal.clear();
    window.addEventListener('lunavex:clear-terminal', clear);
    return () => {
      window.removeEventListener('lunavex:clear-terminal', clear);
      observer.disconnect();
      input.dispose();
      unsubscribe();
      terminal.dispose();
      void window.ide.terminal.stop();
    };
  }, [projectPath, reportError, revision, shell]);

  if (!projectPath) return <div className="terminal-placeholder">Abra uma pasta para iniciar o terminal.</div>;
  return <div className="terminal-container" ref={containerRef} />;
}
