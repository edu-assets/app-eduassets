# Do JavaScript ao React: a evolução do eduAssets

Construí o app do eduAssets em três fases. Escrevi a primeira versão em JavaScript puro, passei tudo para TypeScript à mão e, por fim, migrei para React com a assistência do Claude Code, a ferramenta de programação com IA da Anthropic. Neste documento conto o que fiz em cada fase e o que aprendi. Tirei as datas, os commits e os números do histórico Git dos repositórios.

## Resumo

| Fase | Período | Base do app | Como fiz |
|---|---|---|---|
| 1. JavaScript | 25/06 a 04/08/2026 | HTML, CSS e JavaScript puro | Escrevi à mão, tela por tela |
| 2. TypeScript | 05/08 a 07/08/2026 | TypeScript e Vite, sem framework | Migrei à mão, módulo por módulo |
| 3. React | 22/12/2026 | React 19, Tailwind CSS 4, TypeScript e Vite | Migrei com a assistência do Claude Code, com plano, testes e revisão |

Tamanho do código do app em cada marco, sem contar testes:

| Marco | Commit | Interface e lógica | CSS | `index.html` |
|---|---|---|---|---|
| Antes do TypeScript | `c4f1260^` | 85 arquivos `.js`, 3,8 mil linhas | 6,5 mil linhas | 2,2 mil linhas |
| TypeScript concluído | `b5c5131` | 86 arquivos `.ts`, 4,7 mil linhas | 6,6 mil linhas | 2,2 mil linhas |
| Antes do React (1.10.0) | `6b79867^` | 177 arquivos `.ts`, 19,6 mil linhas | 14,1 mil linhas | 2,7 mil linhas |
| React concluído | `910cc1e` | 191 arquivos (`.ts` e `.tsx`), 18,1 mil linhas | 12,3 mil linhas | 49 linhas |

## Fase 1: a primeira versão em JavaScript

Comecei o projeto para substituir as folhas de papel do empréstimo de notebooks e tablets em uma escola estadual. Fiz o primeiro commit em 25/06/2026.

- **Comecei pela interface.** Entre 25/06 e o início de julho montei, em HTML e CSS, a barra lateral, o formulário de empréstimo e os painéis de Devolução, Controle e Dashboard.
- **Não usei framework nem build.** Deixei todas as telas em um único `index.html`, e o JavaScript mostrava e escondia painéis. As bibliotecas externas vinham de CDN.
- **Depois veio a API.** Em 20/07 reorganizei o projeto e criei o backend com Express, Prisma e PostgreSQL. Liguei o app à API em 22/07.
- **Organizei por funcionalidade.** Em 24 e 25/07 separei o código em pastas por área (empréstimo, devolução, controle, cadastros). Uso essa estrutura até hoje.
- **Coloquei as regras de verdade.** No fim de julho fiz o login de administrador, o modo convidado e o bloqueio de empréstimo sem estoque.

**O que aprendi.** Eu entregava rápido, mas só descobria os erros no navegador. Um campo com nome trocado ou um valor nulo passava despercebido até alguém clicar na tela.

## Fase 2: a mudança para TypeScript, à mão

Entre 05/08 e 07/08/2026 converti o app inteiro à mão, sem parar o desenvolvimento e sem mudar o comportamento das telas.

| Passo | Commit |
|---|---|
| Estrutura do Vite e pasta de tipos | `c4f1260` |
| Funções utilitárias | `4bb9c1c`, `00da41f`, `c9c2f14` |
| Inicialização do app | `ccb9649` |
| Empréstimo | `4bc3969` |
| Devolução | `f200f09` |
| Controle | `a3a8d9b` |
| Cadastros | `bb1d6e7` |
| Demais telas | `1eba8f7` |
| Remoção do JavaScript antigo | `b5c5131` |

- **Fui de dentro para fora.** Converti primeiro as funções compartilhadas e depois as telas. Durante a troca, arquivos `.js` e `.ts` conviveram.
- **Criei os tipos do domínio.** Empréstimo, item, equipamento e ocorrência ganharam tipos próprios, que uso em todas as telas.
- **Achei problemas escondidos.** O compilador me mostrou conversões implícitas e elementos que podiam não existir na página.

Sobre essa base fiz o login por cartão RFID (agosto), os testes automatizados com Vitest e os textos em português e inglês (25/08), a separação da documentação em repositório próprio e a versão 1.0.0 (outubro), os agendamentos (novembro) e as contas de professor (dezembro).

**Onde parei de render.** O código cresceu quatro vezes. Em cada tela eu ainda montava HTML em texto, religava os eventos e atualizava os elementos manualmente. Um erro em um painel podia derrubar os outros.

## Fase 3: a migração para React com o Claude Code

Em 22/12/2026 migrei o app inteiro para React 19 e Tailwind CSS 4. Eu já tinha usado o Claude Code antes, por exemplo na criação do site (outubro) e em ajustes de desempenho da API (novembro). Nesta fase ele escreveu a maior parte do código, seguindo um plano que aprovei.

### Quem fez o quê

| Eu | Claude Code |
|---|---|
| Defini o escopo, a hora de migrar e o que não podia mudar | Mediu a base e propôs o plano por etapas |
| Aprovei o plano, as regras de negócio e os limites | Reescreveu as telas, com agentes trabalhando em paralelo |
| Defini o padrão visual e critiquei as telas nas versões anteriores | Escreveu e rodou os testes, comparou fotos das telas e auditou o resultado |
| Decido quando publicar | Registrou cada etapa em um commit próprio |

### Como a migração andou

1. **Fotografar antes** (`6615ccb`). Testes de navegador e fotos de referência das telas da 1.10.0, nos perfis administrador, professor e convidado, em computador e celular, nos temas claro e escuro.
2. **Fundação** (`6b79867`). React, janelas, campos e listas comuns, sem tocar nas regras em `src/core`.
3. **Tela por tela.** Início (`070b1eb`), Configurações (`4ec4f40`), Exportar (`74a12f0`), Dashboard (`238ed64`), Devoluções (`77b19c9`), Cadastros (`4b51db6`), Ocorrências (`a1d06dc`) e Emprestar (`663d52c`). Primeiro mudava a marcação, com o mesmo CSS.
4. **Troca do app** (`71637f7`). O React passou a montar o app inteiro, e o código antigo saiu.
5. **Tailwind por último** (`66b3b7d`). O layout das páginas virou utilitários, presos às mesmas cores, espaços e tamanhos de letra de antes.
6. **Auditoria** (`28444c1`, `cdef5d1`). Cinco revisões por área encontraram erros da migração e defeitos antigos de contraste, corte e toque. As correções entraram em dois commits próprios.

Entre o primeiro e o último commit da migração passaram cerca de duas horas. O planejamento, as regras e os testes de unidade vieram antes e não estão nessa conta.

### O que mantive

Mantive as regras de negócio, os textos, os endereços das telas e a identidade visual. Reaproveitei como estava a lógica que não dependia da tela. Só consegui isso porque já tinha organizado o código por funcionalidade e criado os tipos nas fases anteriores.

### O que melhorou

- **Falhas isoladas.** Um erro em um painel mostra um aviso só naquele lugar.
- **Menos código de tela.** O `index.html` caiu de 2,7 mil para 49 linhas.
- **Atalhos e telas pequenas.** Defeitos da versão anterior apareceram e foram corrigidos no caminho.
- **Base para novas funções.** Na mesma versão entraram edição de empréstimo, convites, atividade, relatório de uso e lembretes, já em React (veja o [Changelog](CHANGELOG.md)).

## O que levo de cada fase

- **JavaScript puro** foi a escolha certa para eu descobrir o que a escola precisava.
- **TypeScript à mão** me ensinou o meu próprio sistema: para converter cada módulo, tive que entender cada dado que passava por ele.
- **A IA rendeu porque dei regras claras a ela.** O plano, os testes e o código bem separado deram ao Claude Code um alvo que eu podia conferir. Sem isso, a mesma velocidade só teria produzido erros mais depressa.
- **A responsabilidade continua minha.** Regras, limites de uso, privacidade e publicação são decisões minhas, e respondo por elas.

## Veja também

- [Arquitetura](ARQUITETURA.md)
- [Desenvolvimento](DESENVOLVIMENTO.md)
- [Changelog](CHANGELOG.md)
