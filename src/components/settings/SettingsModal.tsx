import { Settings, X } from 'lucide-react';
import { useState } from 'react';
import type { AppSettings } from '../../../shared/models';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  platform: NodeJS.Platform;
  close: () => void;
  save: (settings: Partial<AppSettings>) => Promise<void>;
}

export function SettingsModal({ open, settings, platform, close, save }: SettingsModalProps) {
  const [draft, setDraft] = useState(settings);
  if (!open) return null;
  const shells = platform === 'win32' ? ['powershell.exe', 'pwsh.exe', 'cmd.exe'] : ['bash', 'zsh', 'sh'];

  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <section className="settings-modal" role="dialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}>
        <header>
          <div><Settings size={19} /><h2>Configurações</h2></div>
          <button onClick={close} aria-label="Fechar"><X size={18} /></button>
        </header>
        <div className="settings-grid">
          <label className="wide">
            <span>Caminho do Python</span>
            <input
              value={draft.pythonPath}
              placeholder={platform === 'win32' ? 'Ex.: C:\\Python313\\python.exe' : 'Ex.: /usr/bin/python3'}
              onChange={(event) => setDraft({ ...draft, pythonPath: event.target.value })}
            />
            <small>Deixe vazio para detectar python ou python3 automaticamente.</small>
          </label>
          <label>
            <span>Tema</span>
            <select value={draft.theme} onChange={(event) => setDraft({ ...draft, theme: event.target.value as AppSettings['theme'] })}>
              <option value="lunavex-dark">Lunavex Dark</option>
              <option value="lunavex-light">Lunavex Light</option>
            </select>
          </label>
          <label>
            <span>Tamanho da fonte</span>
            <input type="number" min={10} max={32} value={draft.fontSize} onChange={(event) => setDraft({ ...draft, fontSize: Number(event.target.value) })} />
          </label>
          <label>
            <span>Tamanho da tabulação</span>
            <select value={draft.tabSize} onChange={(event) => setDraft({ ...draft, tabSize: Number(event.target.value) })}>
              <option value={2}>2 espaços</option>
              <option value={4}>4 espaços</option>
              <option value={8}>8 espaços</option>
            </select>
          </label>
          <label>
            <span>Shell</span>
            <select value={draft.shell} onChange={(event) => setDraft({ ...draft, shell: event.target.value })}>
              {shells.map((shell) => <option key={shell} value={shell}>{shell}</option>)}
            </select>
          </label>
          <label className="toggle-setting">
            <span>Salvamento automático</span>
            <input type="checkbox" checked={draft.autoSave} onChange={(event) => setDraft({ ...draft, autoSave: event.target.checked })} />
          </label>
          <label className="toggle-setting">
            <span>Quebra automática de linha</span>
            <input type="checkbox" checked={draft.wordWrap} onChange={(event) => setDraft({ ...draft, wordWrap: event.target.checked })} />
          </label>
          <label className="toggle-setting">
            <span>Mostrar minimapa</span>
            <input type="checkbox" checked={draft.minimap} onChange={(event) => setDraft({ ...draft, minimap: event.target.checked })} />
          </label>
        </div>
        <footer>
          <button onClick={close}>Cancelar</button>
          <button className="primary-button" onClick={() => void save(draft).then(close)}>Salvar configurações</button>
        </footer>
      </section>
    </div>
  );
}
