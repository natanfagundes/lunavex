import fs from 'node:fs';
import path from 'node:path';

export class PathSecurityError extends Error {
  constructor(message = 'Acesso negado: o caminho está fora da pasta aberta.') {
    super(message);
    this.name = 'PathSecurityError';
  }
}

function normalizedForComparison(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  return process.platform === 'win32' ? resolved.toLocaleLowerCase() : resolved;
}

function isInside(rootPath: string, targetPath: string): boolean {
  const root = normalizedForComparison(rootPath);
  const target = normalizedForComparison(targetPath);
  const relative = path.relative(root, target);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

function realPathForValidation(targetPath: string): string {
  let current = path.resolve(targetPath);
  const missingSegments: string[] = [];

  while (!fs.existsSync(current)) {
    const parent = path.dirname(current);
    if (parent === current) break;
    missingSegments.unshift(path.basename(current));
    current = parent;
  }

  const canonicalParent = fs.existsSync(current) ? fs.realpathSync.native(current) : current;
  return path.join(canonicalParent, ...missingSegments);
}

export class PathPolicy {
  private readonly roots = new Set<string>();
  private readonly files = new Set<string>();

  addRoot(rootPath: string): string {
    if (typeof rootPath !== 'string' || rootPath.length === 0) {
      throw new PathSecurityError('A pasta selecionada é inválida.');
    }
    const resolved = fs.realpathSync.native(path.resolve(rootPath));
    const stat = fs.statSync(resolved);
    if (!stat.isDirectory()) throw new PathSecurityError('O caminho selecionado não é uma pasta.');
    this.roots.add(resolved);
    return resolved;
  }

  removeRoot(rootPath: string): void {
    this.roots.delete(path.resolve(rootPath));
  }

  addFile(filePath: string): string {
    if (typeof filePath !== 'string' || filePath.length === 0) {
      throw new PathSecurityError('O arquivo selecionado é inválido.');
    }
    const resolved = realPathForValidation(filePath);
    this.files.add(normalizedForComparison(resolved));
    return resolved;
  }

  assertAllowed(targetPath: string): string {
    if (typeof targetPath !== 'string' || targetPath.length === 0) {
      throw new PathSecurityError('O caminho informado é inválido.');
    }
    if (targetPath.includes('\0')) throw new PathSecurityError('O caminho contém caracteres inválidos.');

    const resolved = realPathForValidation(targetPath);
    const allowed =
      [...this.roots].some((root) => isInside(root, resolved)) ||
      this.files.has(normalizedForComparison(resolved));
    if (!allowed) throw new PathSecurityError();
    return resolved;
  }

  hasRoot(rootPath: string): boolean {
    const resolved = path.resolve(rootPath);
    return [...this.roots].some((root) => isInside(root, resolved) && isInside(resolved, root));
  }
}

export function sanitizeEntryName(name: string): string {
  if (typeof name !== 'string') throw new PathSecurityError('O nome deve ser um texto.');
  const cleaned = name.trim();
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    throw new PathSecurityError('Informe um nome válido.');
  }
  const hasControlCharacter = [...cleaned].some((character) => character.charCodeAt(0) < 32);
  if (cleaned !== path.basename(cleaned) || /[<>:"/\\|?*]/u.test(cleaned) || hasControlCharacter) {
    throw new PathSecurityError('O nome contém caracteres não permitidos.');
  }
  if (/[. ]$/u.test(cleaned)) {
    throw new PathSecurityError('O nome não pode terminar com ponto ou espaço.');
  }
  return cleaned;
}
