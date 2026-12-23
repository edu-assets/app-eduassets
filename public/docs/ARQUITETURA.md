# Arquitetura do eduAssets

## Fronteira do sistema e topologia

Dividi a aplicação em um frontend no navegador, uma API HTTP, um banco PostgreSQL acessado pelo Prisma e um caminho RFID opcional:

```text
Navegador (servidor Vite ou assets compilados)
        │ HTTP / JSON
        ▼
Aplicação Express (backend :3000)
        │ Prisma
        ▼
PostgreSQL

Caminho RFID opcional:
Leitor RFID (SPI ou Arduino serial) → bridge Python → POST /auth/rfid ──► backend
                                                                        │
                                                                        └─► WS /ws/rfid → abas locais

Navegador → API: POST /usuarios/:id/rfid-token
backend → POST 127.0.0.1:3001/provision → bridge Python → leitor RFID
```

Deixei o caminho RFID opcional; as configurações de implantação de referência definem `RFID_BRIDGE_ENABLED=false`, mas os endpoints são habilitados quando a variável é `true`. O login por senha continua sendo o caminho normal sem leitor; o Compose de produção força RFID desligado e o Nginx público bloqueia o WebSocket.

## Fronteiras de execução e portas

| Componente | Binding/configuração real | Responsabilidade |
|---|---|---|
| Backend | `PORT` ou `BACKEND_PORT` validados (nessa precedência), com padrão **3000**; `HOST` padrão `127.0.0.1` fora de produção e `0.0.0.0` quando `NODE_ENV=production` | API HTTP Express, health check, roteamento, autenticação e tratamento de upgrade WebSocket |
| Servidor de desenvolvimento Vite | **0.0.0.0:5173** | Serve o frontend e encaminha as rotas de API configuradas para `http://127.0.0.1:3000`; `/ws` é encaminhado com suporte WebSocket para `ws://127.0.0.1:3000` |
| Servidor de provisionamento RFID | **127.0.0.1:3001** | Endpoint HTTP local `/provision`, que enfileira a gravação de um token no leitor |
| WebSocket de login RFID | Caminho `/ws/rfid` no backend | Canal opcional de eventos do backend para abas do navegador; só é criado quando `RFID_BRIDGE_ENABLED=true` |

O proxy do Vite é configuração de desenvolvimento, não uma política de rede geral. Ele lista explicitamente as rotas da API (`/auth`, `/categorias`, `/equipamentos`, `/responsaveis`, `/usuarios`, `/emprestimos`, `/ocorrencias`, `/notificacoes`, `/auditoria`, `/relatorios`, `/grade-horaria`, `/conferencias`, `/sync`, `/health`, `/ready`) e encaminha `/ws` separadamente.

## Frontend

Mantenho o código do frontend separado, no repositório `edu-assets/app-eduassets`. É uma aplicação TypeScript que construí com React 19, Tailwind CSS 4 e Vite. O ponto de entrada é `src/main.tsx`:

1. Inicializa tema e internacionalização e monta o app inteiro (`src/app/App.tsx`) em uma única raiz React. Antes do carregamento completo dos estilos/scripts, um marcador síncrono oculta o conteúdo protegido: acesso direto a `#login` apresenta o gate imediatamente, enquanto `#app` fica oculto até resolver sessão/autorização de convidado.
2. Executa a inicialização da autenticação e as cargas iniciais de equipamentos, responsáveis, empréstimos e ocorrências com `Promise.allSettled`.
3. Uma falha em uma carga inicial mostra um toast de erro; as demais inicializações continuam de forma independente, para que uma falha de feature não interrompa todas as outras.
4. Inicializa o timeout de sessão, o listener RFID, as notificações, os atalhos de teclado e, por último, a navegação. Os painéis são componentes React que continuam montados: um formulário digitado, um filtro ou uma linha aberta sobrevivem à troca de tela.
5. A navegação usa rotas por hash (`#app/<painel>`, definidas em `core/layout/appRoutes.ts` e aplicadas por `core/layout/navigation.ts`): recarregar mantém o painel, voltar/avançar funcionam, o título do documento acompanha o painel e painéis exclusivos de administrador redirecionam. Após novo login, o app retorna ao painel anterior.

Organizei o frontend nestas camadas:

- **`core/`**: infraestrutura como cliente/configuração da API, stores de token e domínio, autenticação/timeout de sessão, layout, UI, espelho cliente da disponibilidade por janela (`utils/estoque.ts` e `state/disponibilidade.ts`, usado pelo formulário de **Novo empréstimo**) e listener RFID.
- **`app/`**: a casca (`App.tsx`, barra lateral e barra inferior do celular), que mostra um painel por vez.
- **`features/`**: componentes React de cada tela (início, autenticação, dashboard, empréstimos/devoluções, controle de equipamentos e cadastros, exportação, configuração, segurança, perfil e documentação) compostos por `App.tsx`. O resumo **Operações agora** do Início (`features/inicio/resumo.ts`) é calculado no cliente a partir dos stores de equipamentos, empréstimos e ocorrências já carregados, sem consulta adicional à API.
- **`shared/`**: componentes React, hooks e utilitários reutilizados pelas features, entre eles os avisos de formulário inline (`shared/forms/fieldErrors.ts`, instalado no boot: intercepta o evento `invalid` e substitui o balão nativo do navegador por uma mensagem tematizada abaixo do campo) e o estado de carregamento de botões (`shared/react/Botao.tsx`, que sobrepõe o indicador sem alterar o tamanho e desabilita o botão, evitando envio duplo). `shared/components/kitVisual.ts` aponta para o kit visual em `public/assets/kit` (ilustrações dos estados vazios, de erro e da 404, ícones de equipamento escolhidos pelo nome da categoria e avatares estáveis por id de usuário). A autoria (`shared/react/Autoria.tsx`) omite a linha quando o autor é nulo (registro anterior à autoria); só as exportações mantêm "—" na coluna.
- Não uso biblioteca global de estado. O estado de domínio é exposto por stores com funções `get...`, carga/mutação e `subscribe` para equipamentos, empréstimos, ocorrências, responsáveis, tema e i18n; os componentes leem esses stores com `useSyncExternalStore` (`shared/react/hooks.ts`).
- **Estilos**: `styles/base/variables.css` e `styles/base/semantic.css` guardam as cores, as escalas e os papéis. `styles/base/tema.css` expõe só esses nomes como utilitários do Tailwind (sem a paleta padrão e sem preflight); os componentes recorrentes continuam como classes CSS na camada `components`. Escrevi um teste unitário que recusa cores soltas, valores arbitrários e estilos inline.

### Estado e fluxo da API

- `apiClient` consulta `GET /auth/session-capabilities` (`no-store`) e envia `credentials: include`. Se a capability falha ou informa suporte falso, a operação de login por cookie falha fechado; o navegador não troca para Bearer.
- `tokenStore` é uma barreira de compatibilidade: remove a antiga chave `eduassets_token` do `localStorage`, `getToken()` sempre retorna `null` e `setToken()` rejeita JWTs. Preferências de tema/idioma usam chaves separadas e não são credenciais.
- Alterações autenticadas por cookie exigem `Origin` permitido no backend. O cliente lê `VITE_API_BASE_URL` por `apiConfig`, envia JSON, interpreta erros estruturados e emite `eduassets:sessao-expirada` após um HTTP 401.
- As leituras saem assim que o app abre, sem esperar a capability nem consultar `/ready`, e não levam `Content-Type`, o que evita a pergunta extra do navegador (preflight). Cada pedido tem prazo: 30 s para leitura e 100 s para gravação.
- Ao registrar um empréstimo, `loanStore` guarda a tentativa sem resposta (`envioSemResposta`). Se a pessoa reenviar o mesmo conteúdo, vai a mesma `chaveEnvio`, e a API devolve o empréstimo já criado.
- As abas abertas combinam a sessão por um `BroadcastChannel` (`core/auth/outrasAbas.ts`): entrar ou sair em uma recarrega as outras que mostravam outra pessoa.
- As aulas são calculadas no fuso da escola, que vem com a grade (`core/utils/gradeHoraria.ts`), e não no do aparelho.
- Em desenvolvimento, uma base de API vazia torna as requisições relativas, permitindo que o proxy do Vite as encaminhe. O build de produção do frontend falha se `VITE_API_BASE_URL` estiver vazio.
- O listener RFID conecta somente com `VITE_RFID_BRIDGE_ENABLED=true` e suporte a sessão por cookie confirmado; falha de capability não ativa modo legado. O navegador troca um código aleatório de uso único (validade de 30 segundos) por `/auth/rfid/session` e recebe sessão por cookie, sem JWT no armazenamento local.

### Arquivos do app

- O inglês, o leitor de documentos, o calendário, o Excel e o PDF são baixados só quando alguém usa. Se um deles não existir mais, porque saiu uma versão nova, `core/ui/novaVersao.ts` avisa e oferece **Recarregar**; nunca recarrega sozinho.
- A fonte de ícones tem só os ícones usados. `npm run icons` a recorta da fonte completa (`scripts/subset-icons.mjs`), e `src/tests/iconesFonte.test.ts` falha se faltar algum.
- `wrangler.jsonc` manda o Cloudflare responder 404 para um arquivo que não existe. Em `public/_headers`, `/assets/*` vale 5 minutos e depois é renovado em segundo plano. Não uso `immutable` porque o Cloudflare aplica o mesmo cabeçalho à resposta 404.

### Contrato de segurança para HTML

O React escapa os valores interpolados. O único HTML injetado é o dos documentos em Sobre, sanitizado antes (`core/docs/sanitize.ts`). O `index.html` tem um script inline, liberado na CSP de `public/_headers` pelo hash SHA-256; `src/tests/cspScript.test.ts` falha se o script mudar sem o hash.

## Backend

O backend é uma aplicação Node.js/Express em TypeScript estrito. `server.ts` carrega dotenv, cria um servidor HTTP em torno de `app`, anexa condicionalmente a bridge WebSocket RFID e escuta no host e na porta resolvidos.

### Pipeline da aplicação

`app.ts` monta o pipeline nesta ordem:

1. Headers de segurança do Helmet (`frameguard: deny`, política de recurso cross-origin `cross-origin`; CSP HTTP do backend é desabilitada nessa configuração).
2. CORS. O desenvolvimento local só é permissivo quando `NODE_ENV=development` e `HOST` é loopback. Fora desse caso, `CORS_ORIGIN` deve conter origens HTTP(S) exatas, sem path/query/fragment, separadas por vírgula ou o processo falha na inicialização. Produção também exige `TRUST_PROXY` explícito e validado.
3. Log de requisições.
4. `express.json({ limit: '100kb' })`.
5. Rate limiter global.
6. `/health` (liveness), `/ready` (prova de dependência de banco com timeout e resposta mínima), `/` e os routers da aplicação.
7. Handler de rota inexistente e handler centralizado de erros.

Os routers montados são `/auth`, `/categorias`, `/equipamentos`, `/responsaveis`, `/usuarios`, `/emprestimos`, `/ocorrencias` e `/notificacoes`, além de `/auditoria`, `/relatorios/uso`, `/grade-horaria`, `/conferencias` e `/sync`. GETs de categorias/equipamentos/empréstimos/ocorrências permitem auth opcional e aplicam DTOs minimizados a respostas anônimas; a listagem pública de empréstimos é paginada por cursor (padrão 50, máximo 100). Listagens de responsáveis/usuários exigem auth. Mutações têm autorização/validação na rota; a UI não é a fronteira de segurança.

### Autenticação e autorização

- O login por senha é `POST /auth/login`. O módulo JWT assina tokens HS256 com validade de **8 horas** e aceita somente HS256 na verificação. O payload contém `sub` numérico, `nivelAcesso` igual a `ADMINISTRADOR` ou `EDITOR` e `sessionVersion` não negativa.
- `JWT_SECRET` é obrigatório e deve ter pelo menos 32 caracteres; o processo falha durante a inicialização do módulo JWT se estiver ausente ou fraco.
- `requireAuth` aceita somente o cookie de sessão `HttpOnly` (sem `Authorization: Bearer`); valida o token, confirma usuário no PostgreSQL, compara `sessionVersion`, recusa sessões encerradas (`SessaoEncerrada`, por `jti`, com cópia em memória) e lê o nível atual. Mutações, login, sessão RFID e recuperação de senha exigem `Origin` permitido.
- `requireAdmin` compõe `requireAuth` e exige que o nível atual no banco seja `ADMINISTRADOR`. O router de usuários é exclusivo de administradores. Mutações de empréstimos e ocorrências exigem `requireAuth` e validação. Contas de professor (`EDITOR` com `Usuario.responsavelId`) passam ainda pelos middlewares de `lib/professor.ts`: o `POST /emprestimos` recebe o responsável e o solicitante do próprio usuário, as rotas com `:id` recusam registros de outras pessoas (`403`) e as listagens mascaram os registros alheios com o DTO do Modo Convidado. Senha atual incorreta em `PATCH /auth/senha` retorna erro de negócio sem encerrar a sessão.
- A inatividade é limitada a 30 minutos para administradores e 60 para contas de professor. O backend mantém a atividade em um `Map` na memória do processo, portanto o comportamento é consistente somente em uma instância do backend; escala horizontal exige estado compartilhado. O frontend também encerra a sessão de administrador após 30 minutos sem atividade e reage ao evento 401 do cliente da API. No frontend, a sessão de administrador mostra um aviso 2 minutos antes de expirar (com **Continuar conectado** e **Sair agora**); a atividade é compartilhada entre as abas e, enquanto o administrador está ativo, confirmada com o servidor no máximo uma vez por minuto. Editores podem ativar um limite opcional local (15, 30 ou 60 min; desligado por padrão); para professores o teto é de 60 min.
- `POST /auth/logout` encerra só a sessão do aparelho, gravando o `jti` em `SessaoEncerrada`; com `todos: true` incrementa `sessionVersion`, revogando todas, e apaga as inscrições push. Se a requisição falhar, o estado local da UI é limpo, mas a revogação no servidor não pode ser confirmada. Troca de senha reemite o cookie da sessão atual.
- `POST /auth/rfid` tem rate limit, valida entrada e não é uma rota de navegador autenticada por JWT. O cartão contém credencial opaca aleatória de 32 caracteres e apenas seu SHA-256 é persistido em `Usuario.rfidTokenHash`. O WebSocket local envia código aleatório de uso único com validade de 30 segundos e `/auth/rfid/session` o troca pelo cookie. O fluxo administrativo chama `POST /usuarios/:id/rfid-token`; o backend exige administrador/usuário existente, solicita a gravação à bridge local em `127.0.0.1:3001/provision` e persiste o hash somente após sucesso. `DELETE /usuarios/:id/rfid-token` revoga o vínculo apagando o hash. `rpi/rfid/rfid_reader.py` atende a variante SPI/MFRC522; `rpi/rfid/serial_rfid_reader.py` usa o firmware Arduino em `eduStation/firmware/arduino_rfid_bridge/arduino_rfid_bridge.ino`. A credencial física pode ser clonada, portanto mantenha o fluxo isolado e bloqueado na borda pública. A bridge exige origem loopback e comparação em tempo constante de `X-RFID-Bridge-Secret` com `RFID_BRIDGE_SECRET`.

### Persistência

`prisma.ts` exporta um `PrismaClient` único e o helper `runTransaction`. Os limites padrão de uma transação interativa são **15.000 ms de timeout** e **5.000 ms de espera máxima**; o chamador pode fornecer um nível de isolamento.

O datasource Prisma é PostgreSQL; `DATABASE_URL` é obrigatório fora de `NODE_ENV=test` e `DIRECT_URL` é opcional, com fallback a `DATABASE_URL` definido em `prisma.config.ts`. O schema contém `Categoria`, `Equipamento`, `Responsavel`, `Usuario`, `Emprestimo`, `ItemEmprestimo`, `Ocorrencia`, `AuditLog`, `PasswordResetToken`, `PushSubscription`, `SessaoEncerrada`, `GradeHoraria`, `Conferencia` e `ConferenciaItem`, além dos enums de acesso/status. A migration `20261022090000_stock_checks_and_fk_indexes` instala constraints SQL `CHECK` para quantidades e índices de disponibilidade/FKs; a migration `20261022110000_user_session_version` adiciona `Usuario.sessionVersion`. As ações de FK no SQL inicial são `ON DELETE RESTRICT` e `ON UPDATE CASCADE`; consulte migrations junto com o schema Prisma. A credencial RFID é armazenada somente como hash único opcional em `Usuario`.

Não uso políticas RLS no schema Prisma. Implementei a autorização no código da aplicação e nos middlewares de rota; o schema não deve ser interpretado como isolamento por linha.

### Listas em memória

O app relê as listas a cada mudança, em todas as abas abertas, e cada lista custa até oito consultas. Por isso `lib/leituras.ts` guarda na memória da API as listas que todas as telas mostram: equipamentos, categorias, responsáveis, ocorrências, empréstimos ativos e a primeira página do histórico. O banco é lido uma vez por mudança, com qualquer número de abas, e pode dormir nos períodos parados.

- Serve só para mostrar. Estoque, prazo e permissão são conferidos no banco, dentro da transação.
- Tudo é descartado quando uma transação termina (`lib/prisma.ts`) e quando uma mudança é publicada (`lib/changeFeed.ts`). Uma leitura que começou antes do descarte não é guardada.
- A memória guarda as linhas completas; a máscara de visitante e de professor é aplicada na saída.
- São no máximo 20 listas, por até 5 minutos. Busca, datas e páginas seguintes vão direto ao banco.
- Um dado alterado à mão no SQL Editor aparece em até 5 minutos.

A mesma peça guarda por 10 minutos as respostas de `POST /emprestimos` que vieram com `chaveEnvio`. A grade horária fica na memória até ser editada.

### Disponibilidade e agendamentos

Concentrei em `backend/src/services/disponibilidade.service.ts` a regra de reserva por janela de horário. Um pedido, imediato ou agendado, só passa se, em todo instante de `[início, devolução prevista)`, as unidades ocupadas somadas ao pedido não ultrapassarem a capacidade do modelo (total − quebrados − manutenções abertas). A verificação é uma varredura de linha do tempo (sweep-line) sobre as janelas dos empréstimos abertos, que ocupam unidades até a devolução prevista, e dos agendamentos. As linhas de `Equipamento` envolvidas são travadas em ordem crescente de `id`. A mesma regra é usada na criação de empréstimos e agendamentos, na alteração de totais e quebrados (`quantidade_reservada`), na confirmação de retirada, na edição de um agendamento e na resposta de `POST /ocorrencias` (`agendamentosAfetados`).

### Tarefas em segundo plano

Rodo a API em uma única instância. Ela mantém em memória os avisos de horário (`lib/lembretes.ts`, só com push configurado), relidos quando um empréstimo muda, sem consultar o banco a cada minuto. Se o envio falhar, o aviso é tentado de novo no minuto seguinte, dentro da tolerância. A retenção de nomes (`services/retencao.service.ts`) roda no início e uma vez por dia.

Um erro não tratado é registrado sem a mensagem, que pode levar dados, e o processo encerra com ordem para o Docker subir outro limpo.

## Bridge RFID e comportamento WebSocket

### WebSocket do backend

`rfidBridge.ts` cria um servidor `ws` com `noServer: true` e trata upgrades HTTP somente para `/ws/rfid`. Aceita apenas `127.0.0.1`, `::1` ou o endereço loopback IPv4 mapeado `::ffff:127.0.0.1`. `publicarLoginRfid` transmite o evento de login assinado para os clientes loopback abertos.

A flag do backend é exata: **o servidor WebSocket só é anexado quando `RFID_BRIDGE_ENABLED === 'true'`**. O Compose de implantação força essa flag para `false` e não publica/proxy `/ws`. O listener frontend tem seu próprio gate `VITE_RFID_BRIDGE_ENABLED === 'true'`. Portanto, a entrega ao navegador exige as flags apropriadas nos dois lados; ativar somente a flag do Vite não cria um endpoint WebSocket no backend.

Loopback é uma verificação do endereço de origem, não substitui firewall, segmentação de rede ou configuração correta de reverse proxy. Um proxy deve preservar a fronteira de confiança pretendida e encaminhar `/ws` deliberadamente; a configuração do proxy do Vite, sozinha, não protege uma implantação acessível externamente.

### Serviço Python e provisionamento

`rpi/rfid/rfid_admin_bridge.py`:

- Envia leituras passivas como `POST {EDUASSETS_BACKEND_URL}/auth/rfid`, com o token em JSON hexadecimal e `X-RFID-Bridge-Secret`; a URL padrão do backend é `http://localhost:3000` e o timeout da requisição é de 3 segundos.
- Exige `RFID_BRIDGE_SECRET` com pelo menos 32 caracteres e compara o header de provisionamento com `hmac.compare_digest`.
- Executa o servidor HTTP de provisionamento em `127.0.0.1:3001`. `POST /provision` aceita um token de tamanho 32, enfileira-o, espera até 35 segundos pela operação do leitor e retorna `201`, `500` ou `504` para gravação, falha ou timeout.
- Usa o bloco `8` do leitor; a escrita espera até 30 segundos. As leituras passivas usam timeout de polling de 1 segundo e debounce físico de 1,5 segundo. `RFID_BACKEND` seleciona o backend do leitor e o padrão é `spi`.

A unidade systemd `eduassets-rfid.service` descreve uma instalação em `/opt/eduassets-rfid`, executada pelo usuário/grupo sem privilégios `eduassets`, carrega `/etc/eduassets/rfid_bridge.env`, exige modo `600` nesse arquivo, reinicia em caso de falha e aplica `NoNewPrivileges`, `PrivateTmp` e `UMask=0077`. O arquivo de unidade é uma definição de implantação; não prova que o serviço esteja instalado ou em execução.

## Configuração e limites

| Variável/configuração | Comportamento ou limite atual |
|---|---|
| `PORT`, `BACKEND_PORT` | Cada valor fornecido é validado; `PORT` vence; padrão `3000` somente se ambos estiverem ausentes |
| `HOST` | Host de binding do backend; padrão `127.0.0.1`, ou `0.0.0.0` em produção |
| `NODE_ENV` | Controla host/trust proxy de produção e a exceção de CORS para desenvolvimento local |
| `CORS_ORIGIN` | Origens HTTP(S) exatas separadas por vírgula; obrigatórias em produção e fora do desenvolvimento local explícito |
| `TRUST_PROXY` | Valor validado; obrigatório explicitamente em produção; `true` é rejeitado, padrão `false` fora de produção |
| `JWT_SECRET` | Obrigatório, mínimo de 32 caracteres |
| `DATABASE_URL`, `DIRECT_URL` | URL do banco requerida fora de teste; URL direta opcional e fallback ao `DATABASE_URL` |
| `RFID_BRIDGE_ENABLED` | Bridge WS do backend habilitada somente para o valor exato `true` |
| `VITE_API_BASE_URL` | Origem da API do frontend; vazia permitida em desenvolvimento, obrigatória no build de produção |
| `VITE_RFID_BRIDGE_ENABLED` | Listener RFID do frontend habilitado somente para o valor exato `true` |
| `EDUASSETS_BACKEND_URL` | URL do backend usada pela bridge Python; padrão `http://localhost:3000` |
| `RFID_BRIDGE_SECRET` | Obrigatória na bridge Python e no login RFID do backend; mínimo de 32 caracteres |
| `RFID_BACKEND` | Seletor do backend do leitor; padrão `spi` |
| Tamanho do JSON | Limite do corpo de requisição Express: `100kb` |
| Validade JWT | `8h` |
| Inatividade | `30min` (administrador) e `60min` (professor), com estado na memória do processo (uma instância; escala horizontal requer compartilhamento) |
| `RETENCAO_NOMES_MESES` | Meses até apagar nomes de empréstimos encerrados; 0 a 120, padrão 12; `0` desliga |
| Transação Prisma | `timeout=15s`, `maxWait=5s` por padrão |
| Rate limits | Em memória por instância: global 1.200/15 min por conta, ou por IP para quem não entrou; `/sync/estado` 900/15 min, do mesmo jeito; login 10/15 min por IP + identificador de login SHA-256 e 300/15 min por IP; 30 senhas erradas/hora por conta, de qualquer IP; troca de senha 10/15 min por usuário autenticado; convites e push 30/15 min por conta; RFID login 60/15 min por IP; provisioning RFID 5/15 min por administrador + IP. Escala horizontal requer storage compartilhado. |

## O que este documento não garante

- Não afirmo aqui que haja RLS, ambiente de produção implantado ou reverse proxy/firewall configurados em produção.
- Restrições a `127.0.0.1` reduzem os endereços de origem aceitos, mas não substituem política de rede nem configuração de proxy.
- O proxy Vite é somente de desenvolvimento. O repositório contém Compose de referência para a API e exemplos de configuração Nginx; não contém configuração de Cloudflare Pages nem comprova DNS, firewall, certificados ou qualquer deployment ativo.
- RFID é opcional, e a aplicação continua utilizável por autenticação com senha sem o serviço do leitor.
