import { FileCode2, X } from 'lucide-react';
import type { OpenTab } from '../../../shared/models';
import { isTabDirty } from '../../store/tabState';

interface EditorTabsProps {
  tabs: OpenTab[];
  activePath: string | null;
  onActivate: (path: string) => void;
  onClose: (path: string) => void;
}

export function EditorTabs({ tabs, activePath, onActivate, onClose }: EditorTabsProps) {
  return (
    <div className="editor-tabs" role="tablist" aria-label="Arquivos abertos">
      {tabs.map((tab) => (
        <button
          type="button"
          role="tab"
          aria-selected={tab.path === activePath}
          className={`editor-tab ${tab.path === activePath ? 'active' : ''}`}
          key={tab.path}
          title={tab.path}
          onClick={() => onActivate(tab.path)}
        >
          <FileCode2 size={14} />
          <span>{tab.name}</span>
          {isTabDirty(tab) && <span className="dirty-dot" title="Alterações não salvas" />}
          <span
            className="tab-close"
            role="button"
            tabIndex={0}
            aria-label={`Fechar ${tab.name}`}
            onClick={(event) => {
              event.stopPropagation();
              onClose(tab.path);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') onClose(tab.path);
            }}
          >
            <X size={13} />
          </span>
        </button>
      ))}
    </div>
  );
}
