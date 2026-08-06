import { describe, expect, it } from 'vitest';
import { buildPythonCandidates, RunGuard } from '../electron/ipc/processes';

describe('gerenciamento do processo Python', () => {
  it('prioriza o caminho configurado e mantém fallbacks seguros', () => {
    const candidates = buildPythonCandidates('C:\\Python313\\python.exe');
    expect(candidates.map((candidate) => candidate.command)).toEqual([
      'C:\\Python313\\python.exe',
      'python',
      'python3',
    ]);
    expect(candidates.every((candidate) => Array.isArray(candidate.prefixArgs))).toBe(true);
  });

  it('impede duas execuções simultâneas e libera depois do encerramento', () => {
    const guard = new RunGuard();
    guard.acquire();
    expect(guard.isActive).toBe(true);
    expect(() => guard.acquire()).toThrow('Já existe');
    guard.release();
    expect(() => guard.acquire()).not.toThrow();
  });
});
