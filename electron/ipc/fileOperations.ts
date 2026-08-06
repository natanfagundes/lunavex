import { promises as fs } from 'node:fs';
import path from 'node:path';
import { IGNORED_DIRECTORIES, MAX_TEXT_FILE_SIZE, MAX_TREE_ENTRIES } from '../../shared/constants';
import type { FileMetadata, FileNode } from '../../shared/models';

export async function buildFileTree(rootPath: string): Promise<FileNode[]> {
  let entryCount = 0;

  async function visit(directoryPath: string): Promise<FileNode[]> {
    const entries = await fs.readdir(directoryPath, { withFileTypes: true });
    const visible = entries
      .filter((entry) => !entry.isSymbolicLink())
      .filter((entry) => !(entry.isDirectory() && IGNORED_DIRECTORIES.has(entry.name)))
      .sort((a, b) => {
        if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      });

    const nodes: FileNode[] = [];
    for (const entry of visible) {
      entryCount += 1;
      if (entryCount > MAX_TREE_ENTRIES) {
        throw new Error(`A pasta tem mais de ${MAX_TREE_ENTRIES} itens visíveis. Abra uma subpasta menor.`);
      }
      const entryPath = path.join(directoryPath, entry.name);
      nodes.push(
        entry.isDirectory()
          ? { name: entry.name, path: entryPath, type: 'directory', children: await visit(entryPath) }
          : { name: entry.name, path: entryPath, type: 'file' },
      );
    }
    return nodes;
  }

  return visit(rootPath);
}

export async function readTextFile(filePath: string): Promise<{
  content: string;
  metadata: FileMetadata;
}> {
  const stat = await fs.stat(filePath);
  if (!stat.isFile()) throw new Error('O caminho selecionado não é um arquivo.');
  if (stat.size > MAX_TEXT_FILE_SIZE) {
    throw new Error('O arquivo excede o limite de 10 MB desta versão da IDE.');
  }
  const buffer = await fs.readFile(filePath);
  if (buffer.includes(0)) throw new Error('Arquivos binários não podem ser abertos no editor.');
  return {
    content: buffer.toString('utf8'),
    metadata: { modifiedAt: stat.mtimeMs, size: stat.size },
  };
}

export async function writeTextFile(filePath: string, content: string): Promise<FileMetadata> {
  if (typeof content !== 'string') throw new TypeError('O conteúdo do arquivo deve ser texto.');
  await fs.writeFile(filePath, content, { encoding: 'utf8', flag: 'w' });
  const stat = await fs.stat(filePath);
  return { modifiedAt: stat.mtimeMs, size: stat.size };
}
