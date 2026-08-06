import { ChevronDown, CircleStop, FolderOpen, Play, Save, Settings } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AppCommand, CommandId } from '../../types/commands';

interface TopBarProps {
  commands: AppCommand[];
  execute: (command: CommandId) => void;
  running: boolean;
  projectName?: string;
}

const menus: Array<{ label: string; commands: CommandId[] }> = [
  { label: 'Arquivo', commands: ['open-folder', 'new-file', 'save', 'save-as', 'close-tab'] },
  { label: 'Exibir', commands: ['quick-open', 'command-palette', 'toggle-terminal'] },
  { label: 'Executar', commands: ['run', 'stop'] },
  { label: 'Terminal', commands: ['toggle-terminal', 'restart-terminal', 'clear-terminal'] },
];

export function TopBar({ commands, execute, running, projectName }: TopBarProps) {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (event: MouseEvent): void => {
      if (!barRef.current?.contains(event.target as Node)) setOpenMenu(null);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const run = (id: CommandId): void => {
    setOpenMenu(null);
    execute(id);
  };

  return (
    <header className="topbar" ref={barRef}>
      <div className="brand-mark" aria-label="Lunavex IDE"><img src="./lunavex-logo.png" alt="" /></div>
      <nav className="main-menu" aria-label="Menu principal">
        {menus.map((menu) => (
          <div className="menu-group" key={menu.label}>
            <button
              className={`menu-trigger ${openMenu === menu.label ? 'active' : ''}`}
              onClick={() => setOpenMenu(openMenu === menu.label ? null : menu.label)}
            >
              {menu.label} <ChevronDown size={12} />
            </button>
            {openMenu === menu.label && (
              <div className="menu-popover">
                {menu.commands.map((id) => {
                  const command = commands.find((item) => item.id === id);
                  return command ? (
                    <button key={id} disabled={command.disabled} onClick={() => run(id)}>
                      <span>{command.label}</span>
                      {command.shortcut && <kbd>{command.shortcut}</kbd>}
                    </button>
                  ) : null;
                })}
              </div>
            )}
          </div>
        ))}
      </nav>
      <div className="window-title">{projectName ? `${projectName} — ` : ''}Lunavex IDE</div>
      <div className="topbar-actions">
        <button title="Abrir pasta (Ctrl+O)" onClick={() => execute('open-folder')}>
          <FolderOpen size={16} />
        </button>
        <button title="Salvar (Ctrl+S)" onClick={() => execute('save')}>
          <Save size={16} />
        </button>
        {running ? (
          <button className="danger" title="Parar (Shift+F5)" onClick={() => execute('stop')}>
            <CircleStop size={16} /> Parar
          </button>
        ) : (
          <button className="run" title="Executar (F5)" onClick={() => execute('run')}>
            <Play size={16} fill="currentColor" /> Executar
          </button>
        )}
        <button title="Configurações" onClick={() => execute('settings')}>
          <Settings size={16} />
        </button>
      </div>
    </header>
  );
}
