import type { Problem } from '../../shared/models';

export function analyzePythonDocument(source: string, filePath: string): Problem[] {
  const problems: Problem[] = [];
  const lines = source.split(/\r?\n/u);
  let indentationStyle: 'tabs' | 'spaces' | undefined;

  lines.forEach((line, index) => {
    const indentation = line.match(/^[\t ]+/u)?.[0];
    if (!indentation || line.trim().length === 0) return;
    const currentStyle = indentation.includes('\t') ? 'tabs' : 'spaces';
    if (!indentationStyle) indentationStyle = currentStyle;
    if (indentation.includes('\t') && indentation.includes(' ')) {
      problems.push({
        id: `${filePath}:${index + 1}:mixed-indentation`,
        path: filePath,
        line: index + 1,
        column: 1,
        severity: 'warning',
        message: 'A indentação desta linha mistura tabulações e espaços.',
        source: 'Lunavex',
      });
    } else if (indentationStyle !== currentStyle) {
      problems.push({
        id: `${filePath}:${index + 1}:inconsistent-indentation`,
        path: filePath,
        line: index + 1,
        column: 1,
        severity: 'warning',
        message: 'A indentação não segue o padrão usado no restante do arquivo.',
        source: 'Lunavex',
      });
    }
  });
  return problems;
}
