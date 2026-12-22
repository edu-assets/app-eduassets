# Do JavaScript ao React — a evolução do eduAssets

Este documento conta como o app do eduAssets foi construído em três fases: a primeira versão em JavaScript puro, a mudança manual para TypeScript e a migração para React com a assistência do Claude Code, a ferramenta de programação com IA da Anthropic. Datas, commits e números vêm do histórico Git dos repositórios.

## Resumo

| Fase | Período | Base do app | Como foi feita |
|---|---|---|---|
| 1. JavaScript | 25/06 a 04/08/2026 | HTML, CSS e JavaScript puro | Escrita à mão, tela por tela |
| 2. TypeScript | 05/08 a 07/08/2026 | TypeScript e Vite, sem framework | Migração manual, módulo por módulo |
| 3. React | 22/12/2026 | React 19, Tailwind CSS 4, TypeScript e Vite | Com a assistência do Claude Code, com plano, testes e revisão |

Tamanho do código do app em cada marco, sem contar testes:

| Marco | Commit | Interface e lógica | CSS | `index.html` |
|---|---|---|---|---|
| Antes do TypeScript | `c4f1260^` | 85 arquivos `.js`, 3,8 mil linhas | 6,5 mil linhas | 2,2 mil linhas |
| TypeScript concluído | `b5c5131` | 86 arquivos `.ts`, 4,7 mil linhas | 6,6 mil linhas | — |
| Antes do React (1.10.0) | `6b79867^` | 177 arquivos `.ts`, 19,6 mil linhas | 14,1 mil linhas | 2,7 mil linhas |
| React concluído | `910cc1e` | 191 arquivos (`.ts` e `.tsx`), 18,1 mil linhas | 12,3 mil linhas | 49 linhas |

## Fase 1 — A primeira versão em JavaScript

O projeto nasceu para substituir as folhas de papel do empréstimo de notebooks e tablets em uma escola estadual. O primeiro commit é de 25/06/2026.

- **Começo pela interface.** A barra lateral, o formulário de empréstimo e os painéis de Devolução, Controle e Dashboard vieram primeiro, em HTML e CSS, entre 25/06 e o início de julho.
- **Sem framework e sem build.** Um único `index.html` guardava todas as telas, e o JavaScript mostrava e escondia painéis. As bibliotecas externas vinham de CDN.
- **API em seguida.** Em 20/07 o projeto foi reorganizado e ganhou o backend com Express, Prisma e PostgreSQL. A integração do app com a API entrou em 22/07.
- **Organização por funcionalidade.** Em 24 e 25/07 o código passou a ficar em pastas por área (empréstimo, devolução, controle, cadastros), estrutura que existe até hoje.
- **Regras de verdade.** No fim de julho vieram o login de administrador, o modo convidado e o bloqueio de empréstimo sem estoque.

**O que essa fase ensinou.** Dava para entregar rápido, mas os erros só apareciam no navegador. Um campo com nome trocado ou um valor nulo passava despercebido até alguém clicar na tela.

## Fase 2 — A mudança manual para TypeScript

Entre 05/08 e 07/08/2026, todo o app foi convertido à mão, sem parar o desenvolvimento e sem mudar o comportamento das telas.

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

- **De dentro para fora.** As funções compartilhadas foram primeiro; as telas, depois. Arquivos `.js` e `.ts` conviveram durante a troca.
- **Tipos do domínio.** Empréstimo, item, equipamento e ocorrência ganharam tipos próprios, usados por todas as telas.
- **Menos surpresa.** A conversão expôs conversões implícitas e elementos que podiam não existir na página.

Sobre essa base vieram o login por cartão RFID (agosto), os testes automatizados com Vitest e os textos em português e inglês (25/08), a separação da documentação em repositório próprio e a versão 1.0.0 (outubro), os agendamentos (novembro) e as contas de professor (dezembro).

**O limite dessa fase.** O código cresceu quatro vezes. Cada tela ainda montava HTML em texto, religava os eventos e atualizava os elementos manualmente. Um erro em um painel podia derrubar os outros.

## Fase 3 — A migração para React com o Claude Code

Em 22/12/2026 o app inteiro foi reescrito em React 19 e Tailwind CSS 4. O Claude Code já tinha apoiado o projeto antes, por exemplo na criação do site (outubro) e em ajustes de desempenho da API (novembro). Nesta fase ele escreveu a maior parte do código, seguindo um plano aprovado.

### Quem fez o quê

| Autor do projeto | Claude Code |
|---|---|
| Definiu o escopo, a hora de migrar e o que não podia mudar | Mediu a base e propôs o plano por etapas |
| Aprovou o plano, as regras de negócio e os limites | Reescreveu as telas, com agentes trabalhando em paralelo |
| Definiu o padrão visual e criticou as telas nas versões anteriores | Escreveu e rodou os testes, comparou fotos das telas e auditou o resultado |
| Decide quando publicar | Registrou cada etapa em um commit próprio |

### Como foi feito

1. **Fotografar antes** (`6615ccb`). Testes de navegador e fotos de referência das telas da 1.10.0, nos perfis administrador, professor e convidado, em computador e celular, nos temas claro e escuro.
2. **Fundação** (`6b79867`). React, janelas, campos e listas comuns, sem tocar nas regras em `src/core`.
3. **Tela por tela.** Início (`070b1eb`), Configurações (`4ec4f40`), Exportar (`74a12f0`), Dashboard (`238ed64`), Devoluções (`77b19c9`), Cadastros (`4b51db6`), Ocorrências (`a1d06dc`) e Emprestar (`663d52c`). Primeiro mudava a marcação, com o mesmo CSS.
4. **Troca do app** (`71637f7`). O app inteiro passou a ser montado pelo React, e o código antigo foi removido.
5. **Tailwind por último** (`66b3b7d`). O layout das páginas virou utilitários, presos às mesmas cores, espaços e tamanhos de letra de antes.
6. **Auditoria** (`28444c1`, `cdef5d1`). Cinco revisões por área encontraram erros da migração e defeitos antigos de contraste, corte e toque. As correções entraram em dois commits próprios.

Entre o primeiro e o último commit da migração passaram cerca de duas horas. O planejamento, as regras e os testes de unidade vieram antes e não estão nessa conta.

### O que não mudou

As regras de negócio, os textos, os endereços das telas e a identidade visual continuaram os mesmos. A lógica que não dependia da tela foi reaproveitada como estava: foi isso que a organização por funcionalidade e os tipos das fases anteriores permitiram.

### O que melhorou

- **Falhas isoladas.** Um erro em um painel mostra um aviso só naquele lugar.
- **Menos código de tela.** O `index.html` caiu de 2,7 mil para 49 linhas.
- **Atalhos e telas pequenas.** Defeitos da versão anterior foram achados e corrigidos no caminho.
- **Base para novas funções.** Na mesma versão entraram edição de empréstimo, convites, atividade, relatório de uso e lembretes, já em React (veja o [Changelog](CHANGELOG.md)).

## O que cada fase deixou de lição

- **JavaScript puro** foi a escolha certa para descobrir o que a escola precisava.
- **TypeScript à mão** ensinou o próprio sistema: converter cada módulo obrigou a entender cada dado que passava por ele.
- **IA rende mais com regras claras.** O plano, os testes e o código bem separado deram ao Claude Code um alvo verificável. Sem eles, a mesma velocidade só produziria erros mais depressa.
- **Quem decide continua responsável.** Regras, limites de uso, privacidade e publicação são decisões de uma pessoa, que responde por elas.

## Veja também

- [Arquitetura](ARQUITETURA.md)
- [Desenvolvimento](DESENVOLVIMENTO.md)
- [Changelog](CHANGELOG.md)
