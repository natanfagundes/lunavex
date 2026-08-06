import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { PathPolicy, PathSecurityError, sanitizeEntryName } from '../electron/security/pathPolicy';

const temporaryDirectories: string[] = [];

function temporaryDirectory(): string {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'lunavex-policy-'));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe('PathPolicy', () => {
  it('permite somente a raiz escolhida e seus descendentes', () => {
    const root = temporaryDirectory();
    const nested = path.join(root, 'src');
    mkdirSync(nested);
    writeFileSync(path.join(nested, 'main.py'), 'print("ok")');
    const policy = new PathPolicy();
    policy.addRoot(root);

    expect(policy.assertAllowed(path.join(nested, 'main.py'))).toContain('main.py');
    expect(() => policy.assertAllowed(path.join(root, '..', 'outside.py'))).toThrow(PathSecurityError);
  });

  it('bloqueia traversal e nomes inseguros', () => {
    expect(sanitizeEntryName('arquivo.py')).toBe('arquivo.py');
    expect(() => sanitizeEntryName('../segredo.py')).toThrow(PathSecurityError);
    expect(() => sanitizeEntryName('nome?.py')).toThrow(PathSecurityError);
    expect(() => sanitizeEntryName('arquivo.')).toThrow(PathSecurityError);
  });

  it('autoriza somente o arquivo escolhido por Salvar como, não a pasta inteira', () => {
    const outsideDirectory = temporaryDirectory();
    const selected = path.join(outsideDirectory, 'exportado.py');
    const sibling = path.join(outsideDirectory, 'segredo.py');
    const policy = new PathPolicy();
    policy.addFile(selected);
    expect(policy.assertAllowed(selected)).toBe(selected);
    expect(() => policy.assertAllowed(sibling)).toThrow(PathSecurityError);
  });
});
