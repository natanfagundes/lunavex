# Evolução para Pyright/LSP

O MVP já concentra os recursos de linguagem no contrato `LanguageService` em
`src/services/languageService.ts`. A implementação atual fornece autocomplete e hover para símbolos
Python comuns e diagnósticos seguros de indentação, exibidos no Monaco e no painel **Problemas**.

## Integração recomendada

Para obter análise semântica completa, a próxima versão deve adicionar `pyright` como dependência de
produção e iniciar `pyright-langserver --stdio` no processo principal do Electron. O renderer não deve
iniciar o servidor nem receber acesso a `child_process`.

1. Criar `electron/lsp/PyrightServer.ts` para controlar uma única instância por workspace.
2. Usar `spawn(executable, ['--stdio'], { cwd, shell: false })` e manter o executável fixado pelo
   aplicativo, sem aceitar comandos arbitrários do renderer.
3. Implementar o enquadramento JSON-RPC `Content-Length` no processo principal.
4. Acrescentar canais IPC específicos para `didOpen`, `didChange`, `didClose`, `completion`, `hover`,
   `definition`, `references` e `rename`.
5. Validar todo URI recebido com `PathPolicy` antes de encaminhá-lo ao servidor.
6. Traduzir `publishDiagnostics` para `monaco.editor.setModelMarkers`.
7. Implementar os providers do Monaco dentro de uma nova classe `PyrightLanguageService`, mantendo o
   contrato já usado pelo editor.

## Sincronização de documentos

Cada aba deve enviar `textDocument/didOpen` uma única vez, `didChange` com uma versão crescente e
`didClose` ao ser fechada. Respostas antigas devem ser descartadas comparando a versão do documento.
O servidor deve receber URIs `file://` canônicos e nunca caminhos fornecidos sem validação.

## Recursos mapeados

| LSP | Monaco |
| --- | --- |
| `textDocument/publishDiagnostics` | `editor.setModelMarkers` |
| `textDocument/completion` | `registerCompletionItemProvider` |
| `textDocument/hover` | `registerHoverProvider` |
| `textDocument/definition` | `registerDefinitionProvider` |
| `textDocument/references` | `registerReferenceProvider` |
| `textDocument/rename` | `registerRenameProvider` |

Essa separação mantém o servidor sob as mesmas regras de isolamento e validação usadas por arquivos,
terminal e execução Python.
