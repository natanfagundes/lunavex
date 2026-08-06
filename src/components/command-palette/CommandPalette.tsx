import { Command, FileCode2, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FileNode } from '../../../shared/models';
import type { AppCommand, CommandId } from '../../types/commands';

export type PaletteMode = 'commands' | 'files' | null;

interface CommandPaletteProps {
  mode: PaletteMode;
  commands: AppCommand[];
  files: FileNode[];
  close: () => void;
  execute: (id: CommandId) => void;
  openFile: (path: string) => void;
}

function flattenFiles(nodes: FileNode[]): FileNode[] {
  return nodes.flatMap((node) =>
    node.type === 'file' ? [node] : flattenFiles(node.children ?? []),
  );
}

export function CommandPalette({ mode, commands, files, close, execute, openFile }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const items = useMemo(() => {
    const needle = query.toLocaleLowerCase();
    if (mode === 'commands') {
      return commands.filter((command) =>
        `${command.label} ${command.keywords ?? ''}`.toLocaleLowerCase().includes(needle),
      );
    }
    return flattenFiles(files).filter((file) => file.path.toLocaleLowerCase().includes(needle));
  }, [commands, files, mode, query]);

  useEffect(() => {
    if (!mode) return;
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [mode]);

  if (!mode) return null;
  const choose = (index: number): void => {
    const item = items[index];
    if (!item) return;
    close();
    if ('id' in item) execute(item.id);
    else openFile(item.path);
  };

  return (
    <div className="modal-backdrop palette-backdrop" onMouseDown={close}>
      <section className="command-palette" role="dialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}>
        <div className="palette-input-row">
          {mode === 'commands' ? <Command size={18} /> : <Search size={18} />}
          <input
            ref={inputRef}
            value={query}
            placeholder={mode === 'commands' ? 'Digite um comando…' : 'Abrir arquivo rapidamente…'}
            onChange={(event) => { setQuery(event.target.value); setSelected(0); }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') close();
              if (event.key === 'ArrowDown') { event.preventDefault(); setSelected((value) => Math.min(value + 1, items.length - 1)); }
              if (event.key === 'ArrowUp') { event.preventDefault(); setSelected((value) => Math.max(value - 1, 0)); }
              if (event.key === 'Enter') choose(selected);
            }}
          />
          <button onClick={close} aria-label="Fechar"><X size={16} /></button>
        </div>
        <div className="palette-results">
          {items.length === 0 && <div className="palette-empty">Nenhum resultado.</div>}
          {items.map((item, index) => (
            <button
              key={'id' in item ? item.id : item.path}
              className={index === selected ? 'selected' : ''}
              disabled={'disabled' in item && item.disabled}
              onMouseEnter={() => setSelected(index)}
              onClick={() => choose(index)}
            >
              {'id' in item ? <Command size={15} /> : <FileCode2 size={15} />}
              <span>{'id' in item ? item.label : item.name}</span>
              {'path' in item && <small>{item.path}</small>}
              {'shortcut' in item && item.shortcut && <kbd>{item.shortcut}</kbd>}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
