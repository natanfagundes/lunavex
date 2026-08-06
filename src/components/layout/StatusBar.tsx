import { Braces, CircleAlert, GitBranch, Radio } from 'lucide-react';
import { useAppStore } from '../../store/appStore';

export function StatusBar() {
  const tabs = useAppStore((state) => state.tabs);
  const activePath = useAppStore((state) => state.activePath);
  const settings = useAppStore((state) => state.settings);
  const problems = useAppStore((state) => state.problems);
  const running = useAppStore((state) => state.isRunning);
  const active = tabs.find((tab) => tab.path === activePath);
  return (
    <footer className="statusbar">
      <div><GitBranch size={13} /> local</div>
      <div><CircleAlert size={13} /> {problems.length}</div>
      {running && <div className="status-running"><Radio size={13} /> Python em execução</div>}
      <span className="status-spacer" />
      <div>Espaços: {settings.tabSize}</div>
      <div>UTF-8</div>
      <div><Braces size={13} /> {active?.language ?? 'Nenhum arquivo'}</div>
    </footer>
  );
}
