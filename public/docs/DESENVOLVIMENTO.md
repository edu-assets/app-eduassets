# Desenvolvimento e validação do frontend

Aqui explico como desenvolvo e valido a aplicação de navegador, que fica em [`edu-assets/app-eduassets`](https://github.com/edu-assets/app-eduassets). Mantenho o código da API separado, em [`edu-assets/api-eduassets`](https://github.com/edu-assets/api-eduassets), no diretório `backend/`, e o Markdown bilíngue canônico em [`edu-assets/docs-eduassets`](https://github.com/edu-assets/docs-eduassets).

## Requisitos

Use Node.js **22.12 ou mais recente** e npm. Uma API local/de teste em `127.0.0.1:3000` é necessária para fluxos autenticados e validações manuais completas.

## Instalação e configuração

```bash
npm ci
cp .env.example .env
```

No desenvolvimento local, deixe `VITE_API_BASE_URL` vazia para usar o proxy Vite. Fixei a origem do Markdown em um commit imutável no `src/core/docs/docsService.ts`; não é preciso uma variável de URL-base dos guias. O fallback local é usado somente se a requisição remota fixada falhar ou não tiver sucesso:

```env
VITE_API_BASE_URL=
VITE_RFID_BRIDGE_ENABLED=false
```

Execute a API separadamente a partir de `edu-assets/api-eduassets`. Builds de produção exigem `VITE_API_BASE_URL` apontando para a origem da API. Nunca inclua senha, token, URL de banco ou outro segredo em variável `VITE_*`; o Vite incorpora esses valores nos arquivos públicos do navegador. O frontend carrega o Markdown fixado por `raw.githubusercontent.com` e usa o fallback local somente se essa requisição falhar.

## Execução e verificações

```bash
npm run dev
npm run typecheck
npm test
npm run build
npm run preview
npm run icons      # recorta a fonte de ícones; rode depois de usar um ícone novo
npm run test:e2e   # testes no navegador (Playwright); rode npx playwright install chromium uma vez
```

O servidor Vite escuta na porta **5173** e encaminha as rotas de API configuradas, `/ready` e o caminho WebSocket suportado para a API local na porta 3000. O build de produção no Cloudflare usa a raiz `/`, o comando `npm run build` e o diretório `dist`, indicado em `wrangler.jsonc`. `public/_headers` é copiado para a saída. Uma rota nova da API precisa entrar no proxy de `vite.config.ts` (`src/tests/proxyVite.test.ts` confere). Esses comandos não fazem deploy nem se conectam a serviços de produção.

A CSP de `public/_headers` libera o script inline do `index.html` pelo hash; ao mudar o script, atualize o hash (`src/tests/cspScript.test.ts` confere).

## Desempenho

- Não ponha no carregamento inicial o que poucos usam: importe com `import()` no momento do uso, como o Excel, o PDF e o calendário.
- Rode `npm run icons` ao usar um ícone novo; sem isso, o teste da fonte falha.
- As listas chegam da memória da API. Uma tela nova deve ler dos stores em `src/core/state/`, sem pedir de novo o que eles já têm.

## Dependências

O workflow `Dependency audit` roda `npm audit --audit-level=high` uma vez por semana no app e na API. Deixei fora da CI para um aviso novo não travar uma correção. O Dependabot abre os pull requests: correções de segurança quando surgem e atualizações de rotina uma vez por mês.

## Versionamento

A versão canônica é o campo `version` do `package.json` do app. Para publicar uma versão, execute em `app/`:

```bash
npm run version:set -- X.Y.Z --date AAAA-MM-DD
npm run version:set -- --check
```

O primeiro comando atualiza os arquivos de pacote do app, da API e do site, as linhas de status dos READMEs e a data de release do README da documentação; o segundo verifica se todos concordam. O selo da versão em Sobre usa `__APP_VERSION__` (`define` do Vite) por meio de `src/core/version.ts`. Em seguida, atualize o changelog e, depois de fixar o commit da documentação, execute `npm run docs:sync -- --docs <caminho do clone da documentação>`.

## Estrutura e convenções

`src/app/` contém a casca React. `src/core/` contém serviços globais, cliente de API, autenticação, rotas, estado, localização e tema. `src/features/` é responsável pelas telas (componentes React); `src/shared/` contém UI e hooks reutilizáveis; `src/types/` centraliza contratos TypeScript. `src/core/docs/registry.ts` é a fonte única dos documentos exibidos em Sobre; o Markdown e os PDFs canônicos estão em `public/docs/` no repositório de documentação. Mantenho a cópia no frontend só como fallback; não edite por ela.

Estilize telas novas com os utilitários do Tailwind definidos em `src/styles/base/tema.css`, que só conhece as cores, as escalas e os breakpoints do projeto. Os componentes recorrentes mantêm as classes CSS. O `src/tests/designTokens.test.ts` recusa cores soltas, valores arbitrários (`p-[13px]`) e `style=`.

Não trate proteções de interface como autorização: a fronteira de segurança é o backend. Use fixtures sintéticas e nunca faça commit de `.env`, cookies, JWTs, dumps do banco ou dados pessoais reais.

## Referências

Consulte o [README do repositório frontend](https://github.com/edu-assets/app-eduassets/blob/main/README_PT.md), [Arquitetura](ARQUITETURA.md), [Referência da API](REFERENCIA_API.md), [Modelo de dados](MODELO_DE_DADOS.md) e [Guia de implantação](GUIA_IMPLANTACAO.md).
