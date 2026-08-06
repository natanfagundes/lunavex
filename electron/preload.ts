import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IPC, type AppApi } from '../shared/ipc-types';
import type { FileChangedEvent, PythonRunEvent, TerminalEvent } from '../shared/models';

function subscribe<T>(channel: string, listener: (value: T) => void): () => void {
  const wrapped = (_event: IpcRendererEvent, value: T): void => listener(value);
  ipcRenderer.on(channel, wrapped);
  return () => ipcRenderer.removeListener(channel, wrapped);
}

const api: AppApi = {
  platform: process.platform,
  files: {
    chooseFolder: () => ipcRenderer.invoke(IPC.files.chooseFolder),
    listTree: (rootPath) => ipcRenderer.invoke(IPC.files.listTree, rootPath),
    read: (filePath) => ipcRenderer.invoke(IPC.files.read, filePath),
    write: (filePath, content) => ipcRenderer.invoke(IPC.files.write, filePath, content),
    saveAs: (content, suggestedPath) =>
      ipcRenderer.invoke(IPC.files.saveAs, content, suggestedPath),
    createFile: (parentPath, name) =>
      ipcRenderer.invoke(IPC.files.createFile, parentPath, name),
    createDirectory: (parentPath, name) =>
      ipcRenderer.invoke(IPC.files.createDirectory, parentPath, name),
    rename: (targetPath, newName) => ipcRenderer.invoke(IPC.files.rename, targetPath, newName),
    delete: (targetPath) => ipcRenderer.invoke(IPC.files.delete, targetPath),
    exists: (targetPath) => ipcRenderer.invoke(IPC.files.exists, targetPath),
    onChanged: (listener) => subscribe<FileChangedEvent>(IPC.files.changed, listener),
  },
  python: {
    run: (request) => ipcRenderer.invoke(IPC.python.run, request),
    stop: () => ipcRenderer.invoke(IPC.python.stop),
    onEvent: (listener) => subscribe<PythonRunEvent>(IPC.python.event, listener),
  },
  terminal: {
    start: (request) => ipcRenderer.invoke(IPC.terminal.start, request),
    write: (data) => ipcRenderer.send(IPC.terminal.write, data),
    resize: (cols, rows) => ipcRenderer.send(IPC.terminal.resize, cols, rows),
    stop: () => ipcRenderer.invoke(IPC.terminal.stop),
    onEvent: (listener) => subscribe<TerminalEvent>(IPC.terminal.event, listener),
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC.settings.get),
    update: (patch) => ipcRenderer.invoke(IPC.settings.update, patch),
  },
};

contextBridge.exposeInMainWorld('ide', Object.freeze(api));
