import type { editor, IDisposable, languages } from 'monaco-editor';
import type * as Monaco from 'monaco-editor';
import type { Problem } from '../../shared/models';
import { analyzePythonDocument } from './diagnostics';

export interface LanguageService {
  diagnostics(model: editor.ITextModel, filePath?: string): Promise<Problem[]>;
  register(monaco: typeof Monaco): IDisposable[];
}

const pythonSymbols = [
  ['print', 'Exibe valores no fluxo de saída.'],
  ['len', 'Retorna o número de itens de um objeto.'],
  ['range', 'Cria uma sequência imutável de números.'],
  ['enumerate', 'Produz pares de índice e valor de um iterável.'],
  ['open', 'Abre um arquivo e retorna um objeto de arquivo.'],
  ['str', 'Cria uma representação textual.'],
  ['int', 'Cria um número inteiro.'],
  ['list', 'Cria uma lista.'],
  ['dict', 'Cria um dicionário.'],
] as const;

export class BuiltinPythonLanguageService implements LanguageService {
  async diagnostics(model: editor.ITextModel, filePath = model.uri.fsPath): Promise<Problem[]> {
    return analyzePythonDocument(model.getValue(), filePath);
  }

  register(monaco: typeof Monaco): IDisposable[] {
    const completion = monaco.languages.registerCompletionItemProvider('python', {
      provideCompletionItems(model, position) {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn,
        };
        const suggestions: languages.CompletionItem[] = pythonSymbols.map(([label, detail]) => ({
          label,
          kind: monaco.languages.CompletionItemKind.Function,
          insertText: label,
          detail,
          range,
        }));
        return { suggestions };
      },
    });
    const hover = monaco.languages.registerHoverProvider('python', {
      provideHover(model, position) {
        const word = model.getWordAtPosition(position);
        const symbol = pythonSymbols.find(([label]) => label === word?.word);
        return symbol ? { contents: [{ value: `**${symbol[0]}** — ${symbol[1]}` }] } : null;
      },
    });
    return [completion, hover];
  }
}
