import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import path from 'node:path';
import type { WebContents } from 'electron';
import { ipcMain } from 'electron';
import { IPC } from '../../shared/ipc-types';
import type { PythonRunEvent, PythonRunRequest } from '../../shared/models';
import type { PathPolicy } from '../security/pathPolicy';

interface PythonCandidate {
  command: string;
  prefixArgs: string[];
}

export function buildPythonCandidates(configuredPath?: string): PythonCandidate[] {
  const candidates: PythonCandidate[] = [];
  if (configuredPath?.trim()) candidates.push({ command: configuredPath.trim(), prefixArgs: [] });
  candidates.push({ command: 'python', prefixArgs: [] }, { command: 'python3', prefixArgs: [] });
  return candidates.filter(
    (candidate, index, all) =>
      all.findIndex((item) => item.command.toLowerCase() === candidate.command.toLowerCase()) === index,
  );
}

export class RunGuard {
  private active = false;

  acquire(): void {
    if (this.active) throw new Error('Já existe um arquivo Python em execução. Interrompa-o primeiro.');
    this.active = true;
  }

  release(): void {
    this.active = false;
  }

  get isActive(): boolean {
    return this.active;
  }
}

async function interpreterWorks(candidate: PythonCandidate): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = spawn(candidate.command, [...candidate.prefixArgs, '--version'], {
      stdio: 'ignore',
      windowsHide: true,
    });
    const timeout = setTimeout(() => {
      probe.kill();
      resolve(false);
    }, 2_500);
    probe.once('error', () => {
      clearTimeout(timeout);
      resolve(false);
    });
    probe.once('exit', (code) => {
      clearTimeout(timeout);
      resolve(code === 0);
    });
  });
}

export class PythonProcessManager {
  private child: ChildProcessWithoutNullStreams | undefined;
  private readonly guard = new RunGuard();

  async run(request: PythonRunRequest, emit: (event: PythonRunEvent) => void): Promise<void> {
    this.guard.acquire();
    try {
      const candidates = buildPythonCandidates(request.pythonPath);
      let selected: PythonCandidate | undefined;
      for (const candidate of candidates) {
        if (await interpreterWorks(candidate)) {
          selected = candidate;
          break;
        }
      }
      if (!selected) {
        throw new Error(
          'Python não foi encontrado. Instale o Python ou informe o executável em Configurações.',
        );
      }

      const args = [...selected.prefixArgs, request.filePath];
      const startedAt = Date.now();
      emit({
        type: 'start',
        command: [selected.command, ...args].map(formatDisplayArgument).join(' '),
        startedAt: new Date(startedAt).toISOString(),
      });
      this.child = spawn(selected.command, args, {
        cwd: request.projectPath,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1' },
        shell: false,
        windowsHide: true,
      });
      this.child.stdout.setEncoding('utf8');
      this.child.stderr.setEncoding('utf8');
      this.child.stdout.on('data', (data: string) => emit({ type: 'stdout', data }));
      this.child.stderr.on('data', (data: string) => emit({ type: 'stderr', data }));
      this.child.once('error', (error) => {
        emit({ type: 'error', message: `Falha ao iniciar o processo Python: ${error.message}` });
        this.child = undefined;
        this.guard.release();
      });
      this.child.once('exit', (code, signal) => {
        emit({ type: 'exit', code, signal, durationMs: Date.now() - startedAt });
        this.child = undefined;
        this.guard.release();
      });
    } catch (error) {
      this.guard.release();
      throw error;
    }
  }

  async stop(): Promise<void> {
    const child = this.child;
    if (!child || !this.guard.isActive) return;
    if (process.platform === 'win32' && child.pid) {
      await new Promise<void>((resolve) => {
        const killer = spawn('taskkill.exe', ['/pid', String(child.pid), '/T', '/F'], {
          shell: false,
          windowsHide: true,
          stdio: 'ignore',
        });
        killer.once('exit', () => resolve());
        killer.once('error', () => {
          child.kill('SIGTERM');
          resolve();
        });
      });
    } else {
      child.kill('SIGTERM');
    }
  }
}

function formatDisplayArgument(argument: string): string {
  return /\s/u.test(argument) ? `"${argument.replaceAll('"', '\\"')}"` : argument;
}

function isRunRequest(value: unknown): value is PythonRunRequest {
  if (!value || typeof value !== 'object') return false;
  const request = value as Partial<PythonRunRequest>;
  return (
    typeof request.filePath === 'string' &&
    typeof request.projectPath === 'string' &&
    (request.pythonPath === undefined || typeof request.pythonPath === 'string')
  );
}

export function registerProcessHandlers(
  sender: WebContents,
  policy: PathPolicy,
  manager: PythonProcessManager,
): void {
  ipcMain.handle(IPC.python.run, async (_event, request: unknown) => {
    if (!isRunRequest(request)) throw new TypeError('Solicitação de execução inválida.');
    const filePath = policy.assertAllowed(request.filePath);
    const projectPath = policy.assertAllowed(request.projectPath);
    if (path.extname(filePath).toLowerCase() !== '.py') {
      throw new Error('Somente arquivos Python (.py) podem ser executados.');
    }
    await manager.run({ ...request, filePath, projectPath }, (event) => {
      if (!sender.isDestroyed()) sender.send(IPC.python.event, event);
    });
  });
  ipcMain.handle(IPC.python.stop, () => manager.stop());
}
