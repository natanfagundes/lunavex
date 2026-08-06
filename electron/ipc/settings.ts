import { app, ipcMain } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { allowedShellsFor, DEFAULT_SETTINGS } from '../../shared/constants';
import { IPC } from '../../shared/ipc-types';
import type { AppSettings } from '../../shared/models';

function defaultsForPlatform(): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    shell: process.platform === 'win32' ? 'powershell.exe' : 'bash',
  };
}

export function validateSettings(patch: Partial<AppSettings>, current: AppSettings): AppSettings {
  const next = { ...current };
  if (typeof patch.pythonPath === 'string' && patch.pythonPath.length <= 1_024) {
    next.pythonPath = patch.pythonPath.trim();
  }
  if (typeof patch.fontSize === 'number' && patch.fontSize >= 10 && patch.fontSize <= 32) {
    next.fontSize = Math.round(patch.fontSize);
  }
  if (patch.theme === 'lunavex-dark' || patch.theme === 'lunavex-light') next.theme = patch.theme;
  if (typeof patch.autoSave === 'boolean') next.autoSave = patch.autoSave;
  if ([2, 4, 8].includes(patch.tabSize ?? 0)) next.tabSize = patch.tabSize as number;
  if (typeof patch.wordWrap === 'boolean') next.wordWrap = patch.wordWrap;
  if (typeof patch.minimap === 'boolean') next.minimap = patch.minimap;
  if (
    typeof patch.shell === 'string' &&
    allowedShellsFor(process.platform).includes(path.basename(patch.shell).toLowerCase())
  ) {
    next.shell = path.basename(patch.shell).toLowerCase();
  }
  return next;
}

export class SettingsRepository {
  private readonly filePath = path.join(app.getPath('userData'), 'settings.json');

  async get(): Promise<AppSettings> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      return validateSettings(JSON.parse(raw) as Partial<AppSettings>, defaultsForPlatform());
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.warn('Não foi possível carregar as configurações:', error);
      }
      return defaultsForPlatform();
    }
  }

  async update(patch: Partial<AppSettings>): Promise<AppSettings> {
    const settings = validateSettings(patch, await this.get());
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    await fs.writeFile(this.filePath, JSON.stringify(settings, null, 2), 'utf8');
    return settings;
  }
}

export function registerSettingsHandlers(repository: SettingsRepository): void {
  ipcMain.handle(IPC.settings.get, () => repository.get());
  ipcMain.handle(IPC.settings.update, (_event, patch: unknown) => {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new TypeError('Configurações inválidas.');
    }
    return repository.update(patch as Partial<AppSettings>);
  });
}
