const separatorPattern = /[\\/]/u;

export function fileName(filePath: string): string {
  return filePath.split(separatorPattern).pop() || filePath;
}

export function parentPath(filePath: string): string {
  const index = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  return index <= 0 ? filePath : filePath.slice(0, index);
}

export function extension(filePath: string): string {
  const name = fileName(filePath);
  const index = name.lastIndexOf('.');
  return index > 0 ? name.slice(index).toLowerCase() : '';
}

export function languageFromPath(filePath: string): string {
  const languages: Record<string, string> = {
    '.py': 'python',
    '.json': 'json',
    '.txt': 'plaintext',
    '.md': 'markdown',
    '.js': 'javascript',
    '.ts': 'typescript',
    '.html': 'html',
    '.css': 'css',
  };
  return languages[extension(filePath)] ?? 'plaintext';
}

export function isSameOrChild(candidate: string, parent: string): boolean {
  const normalize = (value: string): string => value.replaceAll('\\', '/').replace(/\/$/u, '').toLowerCase();
  const normalizedCandidate = normalize(candidate);
  const normalizedParent = normalize(parent);
  return normalizedCandidate === normalizedParent || normalizedCandidate.startsWith(`${normalizedParent}/`);
}

export function replacePathPrefix(candidate: string, oldPrefix: string, newPrefix: string): string {
  if (!isSameOrChild(candidate, oldPrefix)) return candidate;
  return `${newPrefix}${candidate.slice(oldPrefix.length)}`;
}
