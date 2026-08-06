import path from 'node:path';
import { ipcMain, type WebContents } from 'electron';
import * as pty from 'node-pty';
import { allowedShellsFor } from '../../shared/constants';
import { IPC } from '../../shared/ipc-types';
import type { TerminalEvent, TerminalStartRequest } from '../../shared/models';
import type { PathPolicy } from '../security/pathPolicy';

function dimensions(value: unknown, fallback: number, maximum: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
    ? Math.min(value, maximum)
    : fallback;
}

function resolveShell(requested?: string): string {
  const fallback = process.platform === 'win32' ? 'powershell.exe' : 'bash';
  if (!requested) return fallback;
  const shell = path.basename(requested).toLowerCase();
  return allowedShellsFor(process.platform).includes(shell) ? shell : fallback;
}

export class TerminalManager {
  private process: pty.IPty | undefined;

  start(request: TerminalStartRequest, emit: (event: TerminalEvent) => void): void {
    this.stop();
    const shell = resolveShell(request.shell);
    try {
      this.process = pty.spawn(shell, [], {
        name: 'xterm-256color',
        cols: dimensions(request.cols, 100, 500),
        rows: dimensions(request.rows, 28, 200),
        cwd: request.cwd,
        env: { ...process.env, TERM: 'xterm-256color' } as Record<string, string>,
      });
      this.process.onData((data) => emit({ type: 'data', data }));
      this.process.onExit(({ exitCode, signal }) => {
        emit({ type: 'exit', exitCode, signal });
        this.process = undefined;
      });
    } catch (error) {
      this.process = undefined;
      emit({
        type: 'error',
        message: `Não foi possível iniciar ${shell}: ${error instanceof Error ? error.message : 'erro desconhecido'}`,
      });
    }
  }

  write(data: string): void {
    if (typeof data !== 'string' || data.length > 65_536) return;
    this.process?.write(data);
  }

  resize(cols: number, rows: number): void {
    if (!this.process) return;
    this.process.resize(dimensions(cols, 100, 500), dimensions(rows, 28, 200));
  }

  stop(): void {
    this.process?.kill();
    this.process = undefined;
  }
}

function isStartRequest(value: unknown): value is TerminalStartRequest {
  if (!value || typeof value !== 'object') return false;
  const request = value as Partial<TerminalStartRequest>;
  return (
    typeof request.cwd === 'string' &&
    typeof request.cols === 'number' &&
    typeof request.rows === 'number' &&
    (request.shell === undefined || typeof request.shell === 'string')
  );
}

export function registerTerminalHandlers(
  sender: WebContents,
  policy: PathPolicy,
  manager: TerminalManager,
): void {
  ipcMain.handle(IPC.terminal.start, (_event, request: unknown) => {
    if (!isStartRequest(request)) throw new TypeError('Solicitação de terminal inválida.');
    manager.start({ ...request, cwd: policy.assertAllowed(request.cwd) }, (terminalEvent) => {
      if (!sender.isDestroyed()) sender.send(IPC.terminal.event, terminalEvent);
    });
  });
  ipcMain.on(IPC.terminal.write, (_event, data: unknown) => {
    if (typeof data === 'string') manager.write(data);
  });
  ipcMain.on(IPC.terminal.resize, (_event, cols: unknown, rows: unknown) => {
    if (typeof cols === 'number' && typeof rows === 'number') manager.resize(cols, rows);
  });
  ipcMain.handle(IPC.terminal.stop, () => manager.stop());
}
