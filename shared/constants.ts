import type { AppSettings } from './models';

export const APP_NAME = 'Lunavex IDE';

export const DEFAULT_SETTINGS: AppSettings = {
  pythonPath: '',
  fontSize: 14,
  theme: 'lunavex-dark',
  autoSave: false,
  tabSize: 4,
  wordWrap: false,
  shell: 'powershell.exe',
  minimap: true,
};

export const SUPPORTED_EXTENSIONS = new Set([
  '.py',
  '.json',
  '.txt',
  '.md',
  '.js',
  '.ts',
  '.html',
  '.css',
]);

export const IGNORED_DIRECTORIES = new Set([
  '.git',
  '.idea',
  '.vscode',
  '__pycache__',
  'node_modules',
  'dist',
  'dist-electron',
  'release',
]);

export const MAX_TREE_ENTRIES = 5_000;
export const MAX_TEXT_FILE_SIZE = 10 * 1024 * 1024;

export function allowedShellsFor(platform: string): string[] {
  return platform === 'win32' ? ['powershell.exe', 'pwsh.exe', 'cmd.exe'] : ['bash', 'zsh', 'sh'];
}
