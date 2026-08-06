# Lunavex IDE

Lunavex é uma IDE desktop enxuta para desenvolvimento em Python, construída com Electron, React,
TypeScript, Vite, Monaco Editor e xterm.js. O projeto entrega um MVP funcional para Windows e mantém
as dependências de plataforma isoladas para permitir suporte futuro a Linux e macOS.

## Funcionalidades

- Explorador de arquivos em árvore com criar, renomear, excluir, atualizar e seleção visual.
- Abas múltiplas, indicador de alteração, confirmação antes de descartar conteúdo e salvar como.
- Monaco Editor com Python, JSON, texto, Markdown, JavaScript, TypeScript, HTML e CSS.
- Localizar/substituir, desfazer/refazer, atalhos, indentação, minimapa e quebra de linha configurável.
- Execução segura do arquivo Python ativo, saída em tempo real, duração, código de saída e interrupção.
- Terminal interativo xterm.js/node-pty iniciado na raiz do projeto.
- Painel inferior com Terminal, Saída e Problemas.
- Paleta de comandos, abertura rápida de arquivos e menus de aplicação.
- Tema escuro/claro, salvamento automático e configurações locais.
- Detecção de alterações externas e mensagens de erro visíveis.
- Base de serviço de linguagem pronta para evolução para Pyright/LSP.

## Requisitos

- Windows 10 ou 11 x64.
- Node.js 20 ou superior e npm.
- Python 3 para executar arquivos Python; a edição funciona sem Python instalado.
- Em máquinas sem binário pré-compilado para `node-pty`, Visual Studio Build Tools com o workload de C++.

O Electron inclui o Chromium e o Node usados em execução. O Node instalado na máquina é necessário
somente para desenvolver e gerar o instalador.

## Instalação

```powershell
git clone <url-do-repositorio>
cd IDE
npm install
```

Se o PowerShell bloquear `npm.ps1`, use `npm.cmd install` e os equivalentes `npm.cmd run ...`.
O `postinstall` recompila dependências nativas para a versão do Electron.

## Desenvolvimento

```powershell
npm run dev
```

Esse comando inicia o Vite em `127.0.0.1:5173`, compila o processo principal/preload e abre o Electron.
Alterações no renderer têm hot reload. Depois de alterar arquivos em `electron/`, reinicie o comando.

Comandos úteis:

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run electron:build
```

## Build e instalador

`npm run build` valida TypeScript, gera o renderer em `dist/` e os bundles Electron CommonJS em
`dist-electron/`. `npm run electron:build` também cria o instalador NSIS x64 em `release/`.

O instalador se chama `Lunavex-IDE-<versão>-<arquitetura>.exe`, permite escolher o diretório e pode
criar atalhos na área de trabalho e no menu Iniciar. O ícone provisório é gerado de forma reproduzível
por `scripts/generate-icon.mjs` antes do build.

## Uso

1. Clique em **Abrir pasta** e escolha o workspace.
2. Clique em um arquivo da árvore para abri-lo.
3. Edite e pressione `Ctrl+S`.
4. Com um `.py` ativo, pressione `F5` ou **Executar**.
5. Veja stdout/stderr na aba **Saída** e use **Parar** ou `Shift+F5` quando necessário.
6. Use o terminal na aba **Terminal**; ele inicia na pasta aberta.

As opções ficam em **Configurações** e são persistidas em `settings.json` dentro do diretório
`userData` do Electron.

## Atalhos

| Atalho | Ação |
| --- | --- |
| `Ctrl+O` | Abrir pasta |
| `Ctrl+S` | Salvar |
| `Ctrl+Shift+S` | Salvar como |
| `Ctrl+P` | Abrir arquivo rapidamente |
| `Ctrl+F` / `Ctrl+H` | Localizar / substituir no Monaco |
| ``Ctrl+` `` | Mostrar ou ocultar terminal |
| `F5` / `Shift+F5` | Executar / parar |
| `Ctrl+W` | Fechar aba |
| `Ctrl+Shift+P` | Abrir paleta de comandos |

Desfazer, refazer, seleção múltipla e demais comandos nativos do editor seguem os atalhos do Monaco.

## Estrutura

```text
src/
├── components/
│   ├── command-palette/
│   ├── editor/
│   ├── explorer/
│   ├── layout/
│   ├── output/
│   ├── settings/
│   ├── tabs/
│   └── terminal/
├── hooks/
├── services/
├── store/
├── types/
├── utils/
├── App.tsx
└── main.tsx
electron/
├── ipc/
│   ├── fileOperations.ts
│   ├── files.ts
│   ├── processes.ts
│   ├── settings.ts
│   └── terminal.ts
├── security/pathPolicy.ts
├── main.ts
└── preload.ts
shared/
├── constants.ts
├── ipc-types.ts
└── models.ts
tests/
docs/LSP.md
```

## Arquitetura

O renderer React contém apenas interface e estado. Zustand mantém pasta, árvore, abas, arquivo ativo,
conteúdo, execução, painel e configurações em uma fonte única; o estado “alterado” é derivado da
comparação entre conteúdo atual e conteúdo salvo.

O preload publica somente o contrato `AppApi`. Arquivos, configurações, Python e pseudo-terminal têm
canais separados. Os contratos e modelos vivem em `shared/`, sem duplicação entre processos. A
interface de `LanguageService` desacopla o Monaco de uma implementação futura do Pyright; o roteiro
está em [docs/LSP.md](docs/LSP.md).

## Segurança

- `contextIsolation: true`, `nodeIntegration: false`, sandbox e `webSecurity` habilitados.
- Nenhum `require`, `fs`, `child_process` ou API Node completa é exposto ao React.
- O preload oferece uma lista explícita de métodos e remove listeners ao cancelar assinaturas.
- O processo principal valida tipos, nomes, extensões executáveis e limites de entrada.
- `PathPolicy` canonicaliza caminhos e restringe operações às pastas escolhidas.
- A árvore ignora links simbólicos, reduzindo fuga indireta do workspace.
- Python usa `spawn(executável, argumentos)`, `shell: false` e nunca concatena um comando executável.
- O terminal aceita somente shells de uma allowlist por plataforma.
- Novas janelas, navegação externa e permissões Chromium são negadas; uma CSP limita recursos.
- Exclusão exige confirmação no renderer e a pasta raiz do projeto não pode ser excluída.

Uma interface comprometida ainda deve ser considerada não confiável: por isso, toda autorização é
revalidada no processo principal, não apenas escondida na UI.

## Testes

`npm test` executa testes Vitest para:

- política de caminhos e sanitização de nomes;
- abertura, alteração, salvamento e fechamento de abas;
- detecção de conflito por alteração externa;
- montagem e ordenação da árvore;
- leitura, gravação UTF-8 e rejeição de binários;
- prioridade de intérpretes e bloqueio de execuções simultâneas;
- validação das configurações.

## Limitações do MVP

- A árvore é carregada até o limite de 5.000 entradas e ignora diretórios de build/dependências.
- Arquivos de texto são limitados a 10 MB; binários não são abertos.
- O watcher recursivo depende do suporte do sistema operacional; Windows é o alvo validado inicialmente.
- O terminal mantém uma sessão por janela.
- O diagnóstico Python atual cobre consistência de indentação. Pyright completo, depuração, Git,
  ambientes virtuais e notebooks ficam para as próximas versões.
- O build NSIS atual gera apenas x64; targets ARM64/Linux/macOS devem ser adicionados e testados nas
  respectivas plataformas.

## Próximos passos

1. Integrar `pyright-langserver` conforme `docs/LSP.md`.
2. Adicionar seleção de ambiente virtual e gerenciamento de dependências.
3. Implementar depuração via Debug Adapter Protocol.
4. Tornar a árvore preguiçosa para projetos muito grandes.
5. Adicionar Git, busca global, sessões persistidas e testes end-to-end do Electron.
6. Criar pipelines assinados para Windows, Linux e macOS.

## Solução de problemas

**Python não encontrado** — confirme `python --version` ou informe o caminho completo do executável em
Configurações. A IDE tenta primeiro o caminho configurado, depois `python` e `python3`.

**Terminal não inicia** — selecione outro shell permitido. No Windows, tente `powershell.exe`,
`pwsh.exe` ou `cmd.exe`. Execute `npm run postinstall` após trocar a versão do Electron.

**`node-pty` falha no `npm install`** — instale Visual Studio Build Tools/C++ e Python para node-gyp,
remova apenas `node_modules` e execute `npm install` novamente.

**Porta 5173 ocupada** — encerre o processo que usa a porta; o Vite usa `strictPort` para evitar abrir o
Electron no servidor errado.

**Arquivo não salva** — verifique se ele ainda existe, se permanece dentro da pasta aberta e se o
usuário tem permissão de gravação. A mensagem exibida pela IDE diferencia permissão e item ausente.

**Pasta movida ou removida** — reabra a pasta no menu Arquivo. Abas com conteúdo não salvo avisam antes
de serem descartadas.
