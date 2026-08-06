import {
  ChevronDown,
  ChevronRight,
  File,
  FileCode2,
  FileJson2,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { FileNode } from '../../../shared/models';
import { useAppStore } from '../../store/appStore';
import { extension, fileName, parentPath } from '../../utils/paths';

function iconFor(node: FileNode, expanded: boolean) {
  if (node.type === 'directory') return expanded ? <FolderOpen size={15} /> : <Folder size={15} />;
  if (extension(node.path) === '.json') return <FileJson2 size={15} />;
  if (['.py', '.js', '.ts', '.html', '.css'].includes(extension(node.path))) {
    return <FileCode2 size={15} />;
  }
  return <File size={15} />;
}

function findNode(nodes: FileNode[], targetPath: string | null): FileNode | undefined {
  if (!targetPath) return undefined;
  for (const node of nodes) {
    if (node.path === targetPath) return node;
    const child = node.children && findNode(node.children, targetPath);
    if (child) return child;
  }
  return undefined;
}

type ExplorerDialog =
  | { action: 'create-file'; title: string; value: string }
  | { action: 'create-directory'; title: string; value: string }
  | { action: 'rename'; title: string; value: string }
  | { action: 'delete'; title: string; value: string };

interface TreeNodeProps {
  node: FileNode;
  depth: number;
  expanded: Set<string>;
  toggle: (path: string) => void;
}

function TreeNode({ node, depth, expanded, toggle }: TreeNodeProps) {
  const selectedPath = useAppStore((state) => state.selectedPath);
  const selectPath = useAppStore((state) => state.selectPath);
  const openFile = useAppStore((state) => state.openFile);
  const isExpanded = expanded.has(node.path);

  const activate = (): void => {
    selectPath(node.path);
    if (node.type === 'directory') toggle(node.path);
    else void openFile(node.path);
  };

  return (
    <div>
      <button
        className={`tree-row ${selectedPath === node.path ? 'selected' : ''}`}
        style={{ paddingLeft: 8 + depth * 13 }}
        title={node.path}
        onClick={activate}
      >
        <span className="tree-chevron">
          {node.type === 'directory' ? (
            isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />
          ) : null}
        </span>
        <span className={`tree-icon ${node.type}`}>{iconFor(node, isExpanded)}</span>
        <span className="tree-name">{node.name}</span>
      </button>
      {node.type === 'directory' && isExpanded &&
        node.children?.map((child) => (
          <TreeNode key={child.path} node={child} depth={depth + 1} expanded={expanded} toggle={toggle} />
        ))}
    </div>
  );
}

export function FileExplorer() {
  const projectPath = useAppStore((state) => state.projectPath);
  const fileTree = useAppStore((state) => state.fileTree);
  const selectedPath = useAppStore((state) => state.selectedPath);
  const chooseFolder = useAppStore((state) => state.chooseFolder);
  const refreshTree = useAppStore((state) => state.refreshTree);
  const selectPath = useAppStore((state) => state.selectPath);
  const openFile = useAppStore((state) => state.openFile);
  const reportError = useAppStore((state) => state.reportError);
  const applyRenamedPath = useAppStore((state) => state.applyRenamedPath);
  const removePath = useAppStore((state) => state.removePath);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<ExplorerDialog | null>(null);
  const selectedNode = useMemo(() => findNode(fileTree, selectedPath), [fileTree, selectedPath]);

  const targetDirectory = (): string | null => {
    if (selectedNode?.type === 'directory') return selectedNode.path;
    if (selectedNode?.type === 'file') return parentPath(selectedNode.path);
    return projectPath;
  };

  const requestCreateFile = async (): Promise<void> => {
    const parent = targetDirectory();
    if (!parent) {
      await chooseFolder();
      return;
    }
    setDialog({ action: 'create-file', title: 'Novo arquivo', value: 'main.py' });
  };

  const createFile = async (name: string): Promise<void> => {
    const parent = targetDirectory();
    if (!parent) return;
    try {
      const newPath = await window.ide.files.createFile(parent, name);
      setExpanded((current) => new Set(current).add(parent));
      await refreshTree();
      selectPath(newPath);
      await openFile(newPath);
    } catch (error) {
      reportError(error instanceof Error ? error.message : 'Não foi possível criar o arquivo.');
    }
  };

  const requestCreateDirectory = async (): Promise<void> => {
    const parent = targetDirectory();
    if (!parent) {
      await chooseFolder();
      return;
    }
    setDialog({ action: 'create-directory', title: 'Nova pasta', value: 'nova-pasta' });
  };

  const createDirectory = async (name: string): Promise<void> => {
    const parent = targetDirectory();
    if (!parent) return;
    try {
      const newPath = await window.ide.files.createDirectory(parent, name);
      setExpanded((current) => new Set(current).add(parent));
      await refreshTree();
      selectPath(newPath);
    } catch (error) {
      reportError(error instanceof Error ? error.message : 'Não foi possível criar a pasta.');
    }
  };

  const requestRename = (): void => {
    if (!selectedNode) return;
    setDialog({ action: 'rename', title: 'Renomear item', value: selectedNode.name });
  };

  const rename = async (name: string): Promise<void> => {
    if (!selectedNode) return;
    if (!name || name === selectedNode.name) return;
    try {
      const newPath = await window.ide.files.rename(selectedNode.path, name);
      applyRenamedPath(selectedNode.path, newPath);
      await refreshTree();
    } catch (error) {
      reportError(error instanceof Error ? error.message : 'Não foi possível renomear o item.');
    }
  };

  const requestRemove = (): void => {
    if (!selectedNode) return;
    setDialog({ action: 'delete', title: 'Excluir item', value: selectedNode.name });
  };

  const remove = async (): Promise<void> => {
    if (!selectedNode) return;
    try {
      await window.ide.files.delete(selectedNode.path);
      removePath(selectedNode.path);
      await refreshTree();
    } catch (error) {
      reportError(error instanceof Error ? error.message : 'Não foi possível excluir o item.');
    }
  };

  const submitDialog = async (value: string): Promise<void> => {
    const action = dialog?.action;
    setDialog(null);
    if (!action) return;
    if (action === 'create-file') await createFile(value);
    else if (action === 'create-directory') await createDirectory(value);
    else if (action === 'rename') await rename(value);
    else await remove();
  };

  useEffect(() => {
    const listener = (): void => void requestCreateFile();
    window.addEventListener('lunavex:new-file', listener);
    return () => window.removeEventListener('lunavex:new-file', listener);
  });

  if (!projectPath) {
    return (
      <aside className="explorer-panel">
        <div className="panel-heading">EXPLORADOR</div>
        <div className="empty-explorer">
          <FolderOpen size={30} />
          <p>Nenhuma pasta aberta</p>
          <button className="primary-button" onClick={() => void chooseFolder()}>Abrir pasta</button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="explorer-panel">
      <div className="panel-heading explorer-heading">
        <span>EXPLORADOR</span>
        <div className="explorer-actions">
          <button title="Novo arquivo" onClick={() => void requestCreateFile()}><FilePlus2 size={14} /></button>
          <button title="Nova pasta" onClick={() => void requestCreateDirectory()}><FolderPlus size={14} /></button>
          <button title="Renomear" disabled={!selectedNode} onClick={requestRename}><Pencil size={14} /></button>
          <button title="Excluir" disabled={!selectedNode} onClick={requestRemove}><Trash2 size={14} /></button>
          <button title="Atualizar" onClick={() => void refreshTree()}><RefreshCw size={14} /></button>
        </div>
      </div>
      <div className="project-root" title={projectPath}>
        <ChevronDown size={14} /> <strong>{fileName(projectPath).toUpperCase()}</strong>
      </div>
      <div className="file-tree">
        {fileTree.length ? fileTree.map((node) => (
          <TreeNode
            key={node.path}
            node={node}
            depth={0}
            expanded={expanded}
            toggle={(path) => setExpanded((current) => {
              const next = new Set(current);
              if (next.has(path)) next.delete(path); else next.add(path);
              return next;
            })}
          />
        )) : <div className="tree-empty">A pasta está vazia.</div>}
      </div>
      {dialog && (
        <ExplorerActionDialog
          key={`${dialog.action}:${dialog.value}`}
          dialog={dialog}
          cancel={() => setDialog(null)}
          submit={submitDialog}
        />
      )}
    </aside>
  );
}

interface ExplorerActionDialogProps {
  dialog: ExplorerDialog;
  cancel: () => void;
  submit: (value: string) => Promise<void>;
}

function ExplorerActionDialog({ dialog, cancel, submit }: ExplorerActionDialogProps) {
  const [value, setValue] = useState(dialog.value);
  const deleting = dialog.action === 'delete';

  return (
    <div className="explorer-dialog-backdrop" onMouseDown={cancel}>
      <form
        className="explorer-dialog"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          if (deleting || value.trim()) void submit(value.trim());
        }}
      >
        <h3>{dialog.title}</h3>
        {deleting ? (
          <p>Excluir <strong>{dialog.value}</strong>? Essa ação não pode ser desfeita.</p>
        ) : (
          <label>
            <span>Nome</span>
            <input
              autoFocus
              value={value}
              onChange={(event) => setValue(event.target.value)}
              onFocus={(event) => {
                const dot = event.currentTarget.value.lastIndexOf('.');
                event.currentTarget.setSelectionRange(0, dot > 0 ? dot : event.currentTarget.value.length);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') cancel();
              }}
            />
          </label>
        )}
        <div className="explorer-dialog-actions">
          <button type="button" onClick={cancel}>Cancelar</button>
          <button
            type="submit"
            className={deleting ? 'delete-button' : 'primary-button'}
            disabled={!deleting && !value.trim()}
          >
            {deleting ? 'Excluir' : 'Confirmar'}
          </button>
        </div>
      </form>
    </div>
  );
}
