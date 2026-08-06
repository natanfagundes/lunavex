import { dialog, ipcMain, type BrowserWindow, type WebContents } from 'electron';
import { promises as fs, watch, type FSWatcher } from 'node:fs';
import path from 'node:path';
import { IPC } from '../../shared/ipc-types';
import type { FileChangedEvent } from '../../shared/models';
import { sanitizeEntryName, type PathPolicy } from '../security/pathPolicy';
import { buildFileTree, readTextFile, writeTextFile } from './fileOperations';

class ProjectWatcher {
  private watcher: FSWatcher | undefined;
  private timer: NodeJS.Timeout | undefined;

  start(rootPath: string, sender: WebContents): void {
    this.stop();
    try {
      this.watcher = watch(rootPath, { recursive: true }, (eventType, filename) => {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => {
          const event: FileChangedEvent = {
            rootPath,
            path: filename ? path.join(rootPath, filename.toString()) : undefined,
            event: eventType === 'rename' ? 'renamed' : 'changed',
          };
          if (!sender.isDestroyed()) sender.send(IPC.files.changed, event);
        }, 180);
      });
      this.watcher.on('error', () => {
        if (!sender.isDestroyed()) {
          sender.send(IPC.files.changed, { rootPath, event: 'root-missing' } satisfies FileChangedEvent);
        }
      });
    } catch {
      sender.send(IPC.files.changed, { rootPath, event: 'root-missing' } satisfies FileChangedEvent);
    }
  }

  stop(): void {
    clearTimeout(this.timer);
    this.watcher?.close();
    this.watcher = undefined;
  }
}

function friendlyFileError(error: unknown, action: string): Error {
  if (error instanceof Error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'EACCES' || code === 'EPERM') return new Error(`Sem permissão para ${action}.`);
    if (code === 'ENOENT') return new Error(`Não foi possível ${action}: o item não existe mais.`);
    if (code === 'EEXIST') return new Error(`Não foi possível ${action}: já existe um item com esse nome.`);
    return error;
  }
  return new Error(`Não foi possível ${action}.`);
}

export function registerFileHandlers(window: BrowserWindow, policy: PathPolicy): () => void {
  const watcher = new ProjectWatcher();

  ipcMain.handle(IPC.files.chooseFolder, async () => {
    const result = await dialog.showOpenDialog(window, { properties: ['openDirectory'] });
    if (result.canceled || !result.filePaths[0]) return null;
    const rootPath = policy.addRoot(result.filePaths[0]);
    watcher.start(rootPath, window.webContents);
    return rootPath;
  });

  ipcMain.handle(IPC.files.listTree, async (_event, rootPath: unknown) => {
    try {
      if (typeof rootPath !== 'string') throw new TypeError('Pasta inválida.');
      return await buildFileTree(policy.assertAllowed(rootPath));
    } catch (error) {
      throw friendlyFileError(error, 'listar a pasta');
    }
  });

  ipcMain.handle(IPC.files.read, async (_event, filePath: unknown) => {
    try {
      if (typeof filePath !== 'string') throw new TypeError('Arquivo inválido.');
      return await readTextFile(policy.assertAllowed(filePath));
    } catch (error) {
      throw friendlyFileError(error, 'abrir o arquivo');
    }
  });

  ipcMain.handle(IPC.files.write, async (_event, filePath: unknown, content: unknown) => {
    try {
      if (typeof filePath !== 'string' || typeof content !== 'string') {
        throw new TypeError('Dados inválidos para salvar o arquivo.');
      }
      return await writeTextFile(policy.assertAllowed(filePath), content);
    } catch (error) {
      throw friendlyFileError(error, 'salvar o arquivo');
    }
  });

  ipcMain.handle(
    IPC.files.saveAs,
    async (_event, content: unknown, suggestedPath: unknown): Promise<string | null> => {
      if (typeof content !== 'string') throw new TypeError('Conteúdo inválido.');
      const defaultPath = typeof suggestedPath === 'string' ? suggestedPath : undefined;
      const result = await dialog.showSaveDialog(window, { defaultPath });
      if (result.canceled || !result.filePath) return null;
      try {
        const target = policy.assertAllowed(policy.addFile(result.filePath));
        await writeTextFile(target, content);
        return target;
      } catch (error) {
        throw friendlyFileError(error, 'salvar o arquivo');
      }
    },
  );

  ipcMain.handle(IPC.files.createFile, async (_event, parentPath: unknown, name: unknown) => {
    try {
      if (typeof parentPath !== 'string' || typeof name !== 'string') throw new TypeError();
      const target = policy.assertAllowed(path.join(policy.assertAllowed(parentPath), sanitizeEntryName(name)));
      await fs.writeFile(target, '', { flag: 'wx' });
      return target;
    } catch (error) {
      throw friendlyFileError(error, 'criar o arquivo');
    }
  });

  ipcMain.handle(IPC.files.createDirectory, async (_event, parentPath: unknown, name: unknown) => {
    try {
      if (typeof parentPath !== 'string' || typeof name !== 'string') throw new TypeError();
      const target = policy.assertAllowed(path.join(policy.assertAllowed(parentPath), sanitizeEntryName(name)));
      await fs.mkdir(target);
      return target;
    } catch (error) {
      throw friendlyFileError(error, 'criar a pasta');
    }
  });

  ipcMain.handle(IPC.files.rename, async (_event, targetPath: unknown, newName: unknown) => {
    try {
      if (typeof targetPath !== 'string' || typeof newName !== 'string') throw new TypeError();
      const source = policy.assertAllowed(targetPath);
      const destination = policy.assertAllowed(path.join(path.dirname(source), sanitizeEntryName(newName)));
      await fs.rename(source, destination);
      return destination;
    } catch (error) {
      throw friendlyFileError(error, 'renomear o item');
    }
  });

  ipcMain.handle(IPC.files.delete, async (_event, targetPath: unknown) => {
    try {
      if (typeof targetPath !== 'string') throw new TypeError();
      const target = policy.assertAllowed(targetPath);
      if (policy.hasRoot(target)) throw new Error('A pasta raiz do projeto não pode ser excluída pela IDE.');
      await fs.rm(target, { recursive: true, force: false });
    } catch (error) {
      throw friendlyFileError(error, 'excluir o item');
    }
  });

  ipcMain.handle(IPC.files.exists, async (_event, targetPath: unknown) => {
    if (typeof targetPath !== 'string') return false;
    try {
      await fs.access(policy.assertAllowed(targetPath));
      return true;
    } catch {
      return false;
    }
  });

  return () => watcher.stop();
}
