import { Ban, RotateCw, Trash2, X } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { IntegratedTerminal } from '../terminal/IntegratedTerminal';

export function BottomPanel() {
  const active = useAppStore((state) => state.bottomTab);
  const output = useAppStore((state) => state.output);
  const problems = useAppStore((state) => state.problems);
  const setBottom = useAppStore((state) => state.setBottom);
  const toggleBottom = useAppStore((state) => state.toggleBottom);
  const restartTerminal = useAppStore((state) => state.restartTerminal);
  const clearOutput = useAppStore((state) => state.clearOutput);
  const openFile = useAppStore((state) => state.openFile);

  return (
    <section className="bottom-panel">
      <div className="bottom-tabs">
        <div className="bottom-tab-list">
          {(['terminal', 'output', 'problems'] as const).map((tab) => (
            <button className={active === tab ? 'active' : ''} key={tab} onClick={() => setBottom(tab)}>
              {tab === 'terminal' ? 'Terminal' : tab === 'output' ? 'Saída' : `Problemas (${problems.length})`}
            </button>
          ))}
        </div>
        <div className="bottom-actions">
          {active === 'terminal' && (
            <>
              <button title="Limpar terminal" onClick={() => window.dispatchEvent(new Event('lunavex:clear-terminal'))}>
                <Trash2 size={14} />
              </button>
              <button title="Reiniciar terminal" onClick={restartTerminal}><RotateCw size={14} /></button>
            </>
          )}
          {active === 'output' && <button title="Limpar saída" onClick={clearOutput}><Trash2 size={14} /></button>}
          <button title="Fechar painel" onClick={toggleBottom}><X size={15} /></button>
        </div>
      </div>
      <div className={`panel-content terminal-view ${active === 'terminal' ? 'active' : ''}`}>
        <IntegratedTerminal />
      </div>
      <pre className={`panel-content output-view ${active === 'output' ? 'active' : ''}`}>
        {output.length ? output.join('') : 'Execute um arquivo Python para ver a saída.'}
      </pre>
      <div className={`panel-content problems-view ${active === 'problems' ? 'active' : ''}`}>
        {problems.length === 0 ? (
          <div className="empty-problems"><Ban size={17} /> Nenhum problema detectado.</div>
        ) : problems.map((problem) => (
          <button
            key={problem.id}
            className={`problem-row ${problem.severity}`}
            onClick={() => problem.path && void openFile(problem.path)}
          >
            <span className="problem-severity">{problem.severity === 'error' ? '●' : '▲'}</span>
            <span>{problem.message}</span>
            <small>{problem.path}{problem.line ? `:${problem.line}` : ''} · {problem.source}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
