import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildFileTree, readTextFile, writeTextFile } from '../electron/ipc/fileOperations';

let root: string;

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'lunavex-files-'));
});

afterEach(async () => {
  await fs.rm(root, { recursive: true, force: true });
});

describe('operações de arquivos', () => {
  it('cria a árvore com pastas primeiro e ignora diretórios pesados', async () => {
    await fs.mkdir(path.join(root, 'src'));
    await fs.mkdir(path.join(root, 'node_modules'));
    await fs.writeFile(path.join(root, 'z.py'), 'print(1)');
    await fs.writeFile(path.join(root, 'src', 'a.py'), 'print(2)');
    await fs.writeFile(path.join(root, 'node_modules', 'hidden.js'), '');

    const tree = await buildFileTree(root);
    expect(tree.map((node) => node.name)).toEqual(['src', 'z.py']);
    expect(tree[0].children?.[0].name).toBe('a.py');
  });

  it('grava e lê UTF-8 preservando o conteúdo', async () => {
    const filePath = path.join(root, 'olá.py');
    const content = 'mensagem = "Olá, mundo"\n';
    const written = await writeTextFile(filePath, content);
    const read = await readTextFile(filePath);
    expect(read.content).toBe(content);
    expect(read.metadata.size).toBe(written.size);
    expect(read.metadata.modifiedAt).toBeGreaterThan(0);
  });

  it('recusa arquivo binário', async () => {
    const filePath = path.join(root, 'binário.dat');
    await fs.writeFile(filePath, Buffer.from([1, 0, 2]));
    await expect(readTextFile(filePath)).rejects.toThrow('binários');
  });
});
