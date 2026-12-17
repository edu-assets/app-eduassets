# Referência da API — eduAssets

## Base e transporte

A API Express é publicada na raiz do host configurado. Não existe prefixo `/api` na montagem atual. Em desenvolvimento, o proxy do Vite encaminha as rotas para `http://127.0.0.1:3000`. Para builds de produção, `VITE_API_BASE_URL` deve conter a origem da API, sem acrescentar um prefixo que não esteja configurado no servidor.

As rotas JSON usam `Content-Type: application/json`. A API valida os corpos com Zod, limita requisições e centraliza erros. As respostas de erro usam um objeto JSON com a chave `erro`; erros de validação podem incluir `detalhes`. Os códigos HTTP devem ser interpretados em conjunto com essa resposta.

## Sessão, credenciais e CSRF

O navegador usa somente sessão por cookie. O frontend consulta `GET /auth/session-capabilities` (`Cache-Control: no-store`); o login solicita `X-Auth-Mode: cookie`, envia `credentials: include` e recebe o perfil sem expor JWT. Se a capability falhar ou retornar `cookieSession` diferente de `true`, o login falha fechado, sem fallback Bearer e sem gravar token em `localStorage`. O cookie é `HttpOnly`, `SameSite=Lax`, limitado a `/`, expira junto com o JWT e, em HTTPS de produção, usa `Secure` e o nome `__Host-eduassets_session`.

Em requisições mutáveis autenticadas por cookie (`POST`, `PUT`, `PATCH` ou `DELETE`), o backend exige um cabeçalho `Origin` permitido pela configuração CORS. Não remova essa validação para resolver erros de CORS. Navegadores devem usar a origem web autorizada no servidor e uma configuração proxy/TLS que preserve corretamente a informação de HTTPS.

O middleware da API ainda aceita `Authorization: Bearer <JWT>` para integrações legadas não-browser. O app atual no navegador não envia esse cabeçalho, não mantém token de fallback e não persiste JWT em `localStorage`; quando o cookie é usado, mutações exigem `Origin` permitido. Não inclua cookies, JWTs, senhas ou segredos reais em logs ou exemplos.

## Autenticação e saúde

| Método | Caminho | Acesso | Finalidade |
|---|---|---|---|
| `GET` | `/` | Público | Resposta básica de status. |
| `GET` | `/health` | Público | Liveness do processo. |
| `GET` | `/ready` | Público | Readiness com verificação limitada do PostgreSQL. |
| `GET` | `/auth/session-capabilities` | Público | Informa se o servidor suporta sessão de navegador via cookie (`cookieSession`), se a recuperação de senha por e-mail está configurada (`passwordRecovery`) se as notificações push estão disponíveis (`pushNotifications`) e a grade horária da escola (`gradeHoraria`, veja [Contas de professor](#contas-de-professor)). |
| `POST` | `/auth/login` | Público; rate limited e Origin validado ao solicitar modo cookie | Autentica com `login` e `password`; grava cookie e retorna o perfil no modo cookie, incluindo `senhaAlteradaEm` (ISO 8601 ou `null`) como em `GET /auth/me`, e `responsavelId` (número ou `null`; preenchido nas contas de professor). |
| `GET` | `/auth/me` | Sessão autenticada | Retorna o perfil da sessão atual, incluindo `senhaAlteradaEm` (ISO 8601 ou `null`), derivado da auditoria (`PASSWORD_CHANGE`, `PASSWORD_RESET`, `PASSWORD_RESET_SELF`). |
| `POST` | `/auth/logout` | Sessão autenticada | Revoga a versão de sessão do usuário e remove o cookie. Retorna `204`. |
| `PATCH` | `/auth/senha` | Sessão autenticada | Altera a senha usando `senhaAtual` e `novaSenha`; reemite a sessão atual quando a alteração tem sucesso. | A nova senha deve atender à regra forte (12+ caracteres, máx. 72 bytes UTF-8, minúscula, maiúscula, número e símbolo) e ser diferente da atual.
| `POST` | `/auth/senha/recuperar` | Público; 10 pedidos por IP a cada 15 min e 3 por e-mail por hora; Origin validado no modo cookie | Corpo `{ "login": "...", "idioma": "pt" \| "en" }`. Responde sempre `202` com o mesmo corpo, antes de qualquer consulta, para não revelar se a conta existe. Se o login for um e-mail de conta ativa, invalida links anteriores, grava apenas o hash SHA-256 de um token aleatório de 256 bits válido por 30 minutos, registra `PASSWORD_RESET_REQUEST` e envia o link `APP_PUBLIC_URL/#redefinir-senha=<token>` no idioma pedido (HTML com banner inline e texto puro; Reply-To em `SUPPORT_EMAIL`, quando configurado). Retorna `503` quando o SMTP não está configurado. |
| `POST` | `/auth/senha/redefinir` | Público; 10 tentativas por IP a cada 15 min; Origin validado no modo cookie | Corpo `{ "token": "...", "senha": "..." }` com a política forte. Consome o token (uso único), grava o novo hash, incrementa `sessionVersion` (encerra todas as sessões), apaga outros tokens da conta e registra `PASSWORD_RESET_SELF`. Token inválido, expirado ou usado retorna `400` `backend.auth.link_recuperacao_invalido`. Retorna `204`. |
| `POST` | `/auth/rfid` | Somente quando `RFID_BRIDGE_ENABLED=true`; bridge autorizada | Recebe leitura RFID do processo bridge e não é um endpoint de login de navegador. |
| `POST` | `/auth/rfid/session` | Somente com bridge RFID habilitada; código curto de uso único | Troca o código de login RFID pelo cookie de sessão do navegador. |

## Inventário e operações

`optionalAuth` permite leitura pública em Modo Convidado, mas aplica autenticação se a requisição fornecer cookie ou token. Cookies presentes são validados; uma sessão inválida não deve ser tratada como anônima. Respostas públicas são projeções minimizadas definidas no servidor.

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/categorias` | Público/convidado ou autenticado. |
| `POST` | `/categorias` | Administrador. |
| `PATCH` | `/categorias/:id` | Administrador; corpo `{ "nome"?, "ativo"? }` (ao menos um). O nome é comparado sem diferenciar maiúsculas e espaços repetidos. `ativo: false` só é aceito quando a categoria não tem equipamento ativo (`409` `backend.categorias.desativar_com_equipamentos`). Erros: `404` `backend.categorias.nao_encontrada` e `409` `backend.categorias.nome_duplicado`. |
| `GET` | `/equipamentos` | Público/convidado ou autenticado. |
| `POST`, `PATCH` | `/equipamentos`, `/equipamentos/:id` | Administrador. Quando o `PATCH` envia `quantidadeTotal` sem `quantidadeDisponivel`, o servidor aplica a diferença em `quantidadeDisponivel` de forma atômica sob bloqueio de linha e responde `409` `backend.equipamentos.quantidade_em_uso` se o novo total ficar abaixo das unidades em uso; enviando os dois campos, os valores explícitos são mantidos. Se o novo total ou o total quebrado ficar abaixo das unidades reservadas por agendamentos futuros, responde `409` `backend.equipamentos.quantidade_reservada`. `modelo` (renomear) e `ativo` também são aceitos no `PATCH`; o modelo não pode repetir outro da mesma categoria, sem diferenciar maiúsculas e espaços (`409` `backend.equipamentos.modelo_duplicado`, também no `POST`). `ativo: false` é recusado enquanto houver unidades em empréstimo aberto ou em agendamento, inclusive expirado (`409` `backend.equipamentos.desativar_em_uso`), ou ocorrência `QUEBRADO`/`MANUTENCAO` aberta (`409` `backend.equipamentos.desativar_ocorrencias`). Criar em categoria inativa ou reativar equipamento de categoria inativa retorna `409` `backend.equipamentos.categoria_inativa`. As listas trazem `ativo` em equipamento e categoria (também no Modo Convidado). |
| `GET` | `/emprestimos` | Público/convidado ou autenticado. Filtros opcionais: `status` (`ABERTO`, `DEVOLVIDO`, `AGENDADO`, `NAO_RETIRADO` ou `ATIVO`, que equivale a `ABERTO` + `AGENDADO`); `de` e `ate` sobre `dataRetirada`, inclusivos, aceitando `AAAA-MM-DD` (dia UTC inteiro) ou ISO com offset; `q` (somente autenticados; sem distinção de maiúsculas em solicitante, responsável e modelo do equipamento; Convidados recebem `400`). Com `paginado=1`, retorna `{ items, nextCursor, limit }` ordenado por `dataRetirada` decrescente e `id` decrescente, com `limit` de 1 a 100 (padrão 50) e `cursor` = id do último empréstimo recebido. Sem `paginado`, usuários autenticados continuam recebendo o array completo (legado, mantido por compatibilidade; o filtro `status` vale). Convidados sempre recebem a resposta paginada, com DTO mascarado (`limit` padrão 50, máximo 100, e `cursor` positivo); empréstimos públicos expõem `status`, `dataAgendada` e `dataPrevistaDevolucao`. |
| `POST` | `/emprestimos` | Usuário autenticado (editor ou administrador). `dataRetirada` com mais de 5 minutos no futuro cria um agendamento (`AGENDADO`), desde que esteja no máximo 15 dias à frente; além disso retorna `400` `backend.emprestimos.data_retirada_alem_horizonte`. `dataPrevistaDevolucao` (opcional, ISO 8601 com offset; obrigatória em agendamentos) fora de regra retorna `400` `backend.emprestimos.devolucao_prevista_obrigatoria` (ausente em agendamento) ou `400` `backend.emprestimos.devolucao_prevista_invalida` (por exemplo, não posterior à retirada). Responsável inativo retorna `409` `backend.emprestimos.responsavel_inativo`; equipamento inativo retorna `409` `backend.emprestimos.equipamento_inativo` (também ao acrescentar itens com `PATCH /emprestimos/:id`). Disponibilidade insuficiente retorna `400` com `itens`, `agendavel` (boolean; `true` quando o pedido cabe na capacidade total e pode ser agendado) e `proximoHorarioLivre` (string ou `null`). O erro `data_retirada_futura` não é mais retornado. |
| `PATCH` | `/emprestimos/:id` | Usuário autenticado; atualização dos itens de empréstimo. Apenas para empréstimos `ABERTO`; a nova quantidade respeita as reservas de agendamentos futuros e não fica abaixo das unidades já devolvidas (`409` `backend.emprestimos.item_ja_devolvido`); ao menos uma unidade precisa continuar fora (`409` `backend.emprestimos.nada_pendente`). |
| `PATCH` | `/emprestimos/:id/prazo` | Usuário autenticado; corpo `{ "dataPrevistaDevolucao" }` (ISO 8601 com offset, posterior à retirada). Muda a devolução prevista de um empréstimo `ABERTO` ("Estender prazo"). As unidades ainda fora precisam continuar livres de outros empréstimos e agendamentos até o novo horário (`409` `backend.emprestimos.prazo_conflita_reserva`). Erros: `409` `backend.emprestimos.nao_editavel` (não está `ABERTO`), `400` `backend.emprestimos.devolucao_prevista_alem_do_dia` (conta de professor, além da última aula do dia) e `404` `backend.emprestimos.nao_encontrado`. |
| `PATCH` | `/emprestimos/:id/devolver` | Usuário autenticado; registro de devolução. `dataDevolucao` é opcional (omitida = horário do servidor). Mais de 5 minutos no futuro retorna `400` `backend.emprestimos.data_devolucao_futura`; anterior à retirada, comparada por minuto, retorna `400` `backend.emprestimos.data_devolucao_anterior`. Em um agendamento (`AGENDADO`), retorna `409` `backend.emprestimos.agendamento_nao_confirmado`; confirme a retirada antes. `itens` opcional (`[{ equipamentoId, quantidade }]`) registra uma devolução parcial: só essas unidades voltam à prateleira e o empréstimo segue `ABERTO` até todas voltarem; mais do que ainda está fora retorna `400` `backend.emprestimos.devolucao_excede_pendente`. A resposta traz `devolvidosAgora`, as unidades devolvidas nesta chamada. |
| `PATCH` | `/emprestimos/:id/reabrir` | Usuário autenticado; `itens` opcional (`[{ equipamentoId, quantidade }]`) desfaz só essas unidades de uma devolução parcial (mais do que foi devolvido: `400` `backend.emprestimos.reabertura_excede_devolvido`). Sem `itens`, desfaz uma devolução registrada por engano: o empréstimo volta a `ABERTO`, `dataDevolucao` é apagada e as unidades saem da prateleira de novo, com as mesmas checagens de estoque e agendamento de um empréstimo novo. O editor só desfaz uma devolução que ele mesmo registrou, em até 10 minutos; o administrador, a qualquer momento. Erros: `409` `backend.emprestimos.nao_devolvido`, `403` `backend.emprestimos.desfazer_fora_do_prazo` e os erros de estoque do `POST /emprestimos` quando as unidades já não estão livres. |
| `PATCH` | `/emprestimos/:id/confirmar-retirada` | Usuário autenticado; sem corpo. Transforma o agendamento em empréstimo `ABERTO` e grava a hora real da retirada em `dataRetirada`. Erros: `409` `backend.emprestimos.nao_agendado` (o empréstimo não está `AGENDADO`), `409` `backend.emprestimos.confirmacao_fora_da_janela` e `409` `backend.emprestimos.unidades_nao_devolvidas`, cujo payload traz `itens` e `emprestimosPendentes[{ id, solicitanteNome, dataPrevistaDevolucao }]` com os empréstimos que ainda ocupam as unidades. |
| `PATCH` | `/emprestimos/:id/resolver-expirado` | Somente administrador (`403` para editor). Resolve um agendamento cuja janela terminou sem retirada confirmada; o sistema nunca o encerra sozinho. Corpo `{ "resolucao": "NAO_RETIRADO" \| "RETIRADO", "nota", "dataRetirada"? }`; `nota` é obrigatória (5 a 500 caracteres) e fica em `notaResolucao`. `NAO_RETIRADO` encerra o agendamento com esse status final, sem mexer no estoque. `RETIRADO` exige `dataRetirada` (ISO com offset, de 30 minutos antes do início até agora; fora disso `400` `backend.emprestimos.retirada_fora_do_periodo`), transforma o agendamento em `ABERTO` e tira as unidades da prateleira, com o mesmo `409` `backend.emprestimos.unidades_nao_devolvidas` da confirmação. Erros: `409` `backend.emprestimos.nao_expirado` (não é `AGENDADO` ou a janela ainda não terminou) e `404` `backend.emprestimos.nao_encontrado`. |
| `DELETE` | `/emprestimos/:id` | Usuário autenticado. Remove permanentemente um agendamento (`AGENDADO`) ou um empréstimo em andamento (`ABERTO`); no `ABERTO`, as unidades ainda fora de cada item voltam a `quantidadeDisponivel` na mesma transação. `EDITOR` só exclui um `ABERTO` até 24 horas depois de `max(createdAt, dataRetirada)`; `ADMINISTRADOR` não tem limite. Retorna `204`. Erros: `403` `backend.emprestimos.exclusao_fora_do_prazo` (prazo de 24 horas vencido), `409` `backend.emprestimos.nao_excluivel` (empréstimo já devolvido ou encerrado como `NAO_RETIRADO`) e `404` `backend.emprestimos.nao_encontrado`. |
| `GET` | `/ocorrencias` | Público/convidado ou autenticado; projeção pública reduzida. |
| `POST`, `PATCH` | `/ocorrencias`, `/ocorrencias/:id` | Usuário autenticado. A resposta de `POST /ocorrencias` traz, em cada ocorrência criada, `agendamentosAfetados[{ id, solicitanteNome, dataAgendada, dataPrevistaDevolucao }]`, com os agendamentos que deixaram de caber no estoque. |
| `PATCH` | `/ocorrencias/:id/resolver` | Usuário autenticado, exceto conta de professor (`403` `backend.auth.acesso_restrito_admin`). |
| `DELETE` | `/ocorrencias/:id` | Administrador. |
| `GET` | `/responsaveis` | Sessão autenticada. Retorna apenas responsáveis ativos; o Administrador pode passar `?incluirInativos=true`. Para uma conta de professor, retorna só o responsável vinculado. |
| `POST` | `/responsaveis` | Administrador. |
| `PATCH` | `/responsaveis/:id` | Administrador; corpo `{ nome?, cargo?, ativo? }`. Erro: `404` `backend.responsaveis.nao_encontrado`. |
| `GET`, `POST` | `/usuarios` | Administrador. `POST` e `PATCH /usuarios/:id` exigem `login` em formato de e-mail (o login por senha não mudou e contas existentes continuam funcionando). A recuperação de senha só funciona se a caixa de e-mail existir. `GET` inclui `criadoPor`, `atualizadoPor`, `responsavelId` e `responsavel` (`{ id, nome }` ou `null`). `POST` e `PATCH` aceitam `responsavelId` (número ou `null`) para criar ou desfazer uma conta de professor; o responsável precisa existir (`404` `backend.responsaveis.nao_encontrado`) e só pode estar ligado a uma conta (`409` `backend.geral.registro_duplicado`). |
| `PATCH` | `/usuarios/:id` | Administrador; altera nome, login, nível de acesso ou status `ativo`. Erros: `400` `backend.usuarios.nao_pode_desativar_a_si_mesmo`, `400` `backend.usuarios.nao_pode_rebaixar_a_si_mesmo` e `409` `backend.usuarios.ultimo_administrador` (deve restar ao menos um administrador ativo). |
| `POST` | `/usuarios/:id/password-reset` | Administrador; corpo `{ "senha": "..." }` com a política forte (12+ caracteres, maiúscula, minúscula, número, símbolo, máx. 72 bytes). Grava o novo hash, incrementa `sessionVersion` (encerra as sessões do usuário) e registra `PASSWORD_RESET` na auditoria na mesma transação. Retorna `204`. Usado pela ação **Redefinir senha** em **Cadastros → Usuários**. |
| `POST`, `DELETE` | `/usuarios/:id/rfid-token` | Administrador; provisiona ou revoga token RFID. |

## Agendamentos de empréstimos

Um empréstimo com `dataRetirada` mais de 5 minutos no futuro é criado com `status: AGENDADO`, a no máximo 15 dias de antecedência. Os campos de data são:

- `dataAgendada`: início agendado da retirada; permanece após a confirmação.
- `dataPrevistaDevolucao`: devolução prevista, que também é o fim da janela reservada.

Enquanto o status é `AGENDADO`, `dataRetirada` é igual a `dataAgendada`. Após `PATCH /emprestimos/:id/confirmar-retirada`, o status passa a `ABERTO` e `dataRetirada` passa a ser a hora real da retirada. Os status possíveis são `AGENDADO`, `ABERTO`, `DEVOLVIDO` e `NAO_RETIRADO` (agendamento expirado resolvido como não retirado). As reservas são avaliadas por janela de horário, `[início, dataPrevistaDevolucao)`; a regra completa está em [Modelo de Dados](MODELO_DE_DADOS.md).

## Sincronização de dados

| Método | Caminho | Acesso | Finalidade |
|---|---|---|---|
| `GET` | `/sync/estado?desde=<int opcional>` | Usuário autenticado (editor ou administrador). | Feed leve de mudanças usado pelo app para atualizar os dados automaticamente. |

Resposta `200`: `{ "serverTime": "<ISO 8601>", "cursor": "<string>", "entidades": ["Emprestimo", "Equipamento", ...] }`.

- `cursor` marca a posição no histórico de mudanças (fica alguns segundos atrás da mudança mais recente, para não perder transações confirmadas fora de ordem); envie-o como `desde` na próxima chamada. `entidades` lista os tipos de registro alterados desde `desde` — apenas `Categoria`, `Emprestimo`, `Equipamento`, `Ocorrencia` e `Responsavel` (vazio na primeira chamada sem `desde`). Uma mudança recente pode aparecer em duas consultas seguidas.
- Só nomes de entidades são retornados, nunca o conteúdo dos registros nem quem os alterou. `serverTime` é o relógio do servidor, usado pelo app nos campos de data e hora automáticos.
- A rota nunca renova o timeout de inatividade de 30 minutos do administrador.
- Erros: `400` `backend.validacao.dados_invalidos` para `desde` inválido ou parâmetro desconhecido; `401` sem autenticação ou sessão expirada; `429` `backend.seguranca.muitas_requisicoes` (limite próprio de 900 requisições a cada 15 min por IP, separado do limite global).
- Cabeçalho opcional `X-EduAssets-Atividade: passiva`: em qualquer requisição autenticada mantém todas as verificações, mas não conta como atividade do administrador (usado pelas atualizações automáticas em segundo plano). Só pode encurtar a sessão, nunca estendê-la.

## Notificações push

Inscrição de dispositivos de administradores em notificações Web Push (Push API + service worker + VAPID). Todas as rotas exigem `requireAdmin`; `PUT`, `DELETE` e `POST /teste` têm limite de 30 requisições a cada 15 minutos por usuário. A disponibilidade é informada por `pushNotifications` em `GET /auth/session-capabilities`.

| Método | Caminho | Acesso | Finalidade |
|---|---|---|---|
| `GET` | `/notificacoes/push/config` | Administrador | Retorna `{ habilitado: boolean, chavePublica: string \| null }`. |
| `PUT` | `/notificacoes/push/inscricao` | Administrador; limite de taxa | Corpo `{ inscricao: { endpoint, keys: { p256dh, auth } }, preferencias: { emprestimo, devolucao, ocorrencia } }`. Faz upsert pelo `endpoint` e retorna `200` com `{ preferencias }`. Um endpoint vinculado anteriormente a outro usuário passa a pertencer ao usuário atual. |
| `DELETE` | `/notificacoes/push/inscricao` | Administrador; limite de taxa | Corpo `{ endpoint }`. Remove apenas a inscrição do próprio chamador. Retorna `204`. |
| `POST` | `/notificacoes/push/teste` | Administrador; limite de taxa | Envia um teste somente aos dispositivos do próprio chamador. Retorna `202`. |

- `endpoint` deve ser `https`, sem credenciais nem porta, e seu host deve estar na lista de serviços de push permitidos: `fcm.googleapis.com`, `*.push.apple.com`, `*.push.services.mozilla.com` e `*.notify.windows.com`. A validação é repetida no envio (proteção contra SSRF).
- `PUT` e `POST /teste` respondem `503` com `{ erro: 'backend.notificacoes.push_indisponivel' }` quando o push não está configurado. Outras chaves de erro: `backend.notificacoes.endpoint_invalido`, `backend.notificacoes.chave_invalida`, `backend.notificacoes.preferencias_invalidas` e `backend.notificacoes.muitas_requisicoes`.
- Payload recebido pelo service worker: `{ v: 1, tipo: 'EMPRESTIMO_CRIADO' | 'DEVOLUCAO_REGISTRADA' | 'OCORRENCIA_REGISTRADA' | 'TESTE', titulo, corpo, url, tag, criadoEm }`.
- O envio ocorre após o commit da operação e nunca atrasa nem faz falhar a requisição original. TTL de 1 hora e urgência `high`. Resposta `404` ou `410` do serviço de push remove a inscrição.
- Alvo do clique na notificação: empréstimo e devolução abrem `/#panel-dashboard` (aba Histórico); ocorrência abre `/#panel-controle`; teste abre `/#panel-inicio`. O app aceita também os endereços `#app/<painel>` (por exemplo, `/#app/controle`).

## Contas de professor

Uma conta de professor é um usuário `EDITOR` com `responsavelId` preenchido (`Usuario.responsavelId`, único). Contas `ADMINISTRADOR` e Editores sem vínculo mantêm o comportamento completo. As regras ficam no servidor ([`lib/professor.ts`](https://github.com/edu-assets/api-eduassets/blob/main/backend/src/lib/professor.ts)):

- `POST /emprestimos`: `responsavelId` e `solicitanteNome` são substituídos pelo responsável vinculado e pelo nome do usuário, seja qual for o corpo enviado. Num empréstimo imediato, `dataPrevistaDevolucao` não pode passar do fim da última aula do dia (`400` `backend.emprestimos.devolucao_prevista_alem_do_dia`); agendamentos seguem a regra geral de 15 dias.
- Rotas de empréstimo com `:id` (`PATCH`, `/devolver`, `/reabrir`, `/confirmar-retirada`, `/prazo`, `DELETE`) em empréstimo de outro responsável retornam `403` `backend.emprestimos.somente_proprios`.
- `PATCH /ocorrencias/:id` em ocorrência criada por outra pessoa retorna `403` `backend.ocorrencias.somente_proprias`; resolver ocorrências é recusado.
- Listas: empréstimos de outros responsáveis e ocorrências de outras pessoas vêm com a mesma máscara do Modo Convidado. Empréstimo `ABERTO` de outra pessoa com devolução prevista vencida vem com `dataPrevistaDevolucao: null`, para não aparecer como atrasado. A busca `q` considera só o modelo do equipamento. O `409` `backend.emprestimos.unidades_nao_devolvidas` lista os empréstimos pendentes sem `solicitanteNome`.

`gradeHoraria`, em `GET /auth/session-capabilities`, tem o formato `{ fuso, turnos: [{ id, aulas: [{ inicio, fim }] }] }`, com horários `HH:MM` no fuso da escola (`America/Sao_Paulo`). Os intervalos são as lacunas entre aulas seguidas. A grade fica em [`config/gradeHoraria.ts`](https://github.com/edu-assets/api-eduassets/blob/main/backend/src/config/gradeHoraria.ts); mudá-la exige nova implantação.

## Autoria dos registros

Respostas autenticadas (Administrador ou Editor) de empréstimos, ocorrências, equipamentos, categorias e responsáveis incluem objetos de autor `{ id, nome }` (ou `null`): `criadoPor` e `atualizadoPor` em todos os que os possuem, `devolvidoPor` em empréstimos e `resolvidoPor` em ocorrências; categorias e responsáveis têm apenas `criadoPor`. Convidados nunca recebem dados de autoria; `GET /categorias` para Convidados retorna `{ id, nome }`. Os campos vêm da migration `20261113150000_record_authorship` (veja o Modelo de Dados).

## Validação e regras

- Parâmetros `:id` são validados como inteiros positivos pelas rotas que os recebem.
- Os corpos são validados por schemas em `backend/src/schemas/`; consulte esses arquivos antes de criar ou integrar um cliente.
- `requireAuth` confirma token, usuário existente, versão de sessão e papel atual no banco.
- `requireAdmin` verifica o nível de acesso atualizado no banco. Ocultar ou desabilitar uma ação no frontend não substitui essa proteção.
- Requisições mutáveis com cookie são bloqueadas com `403` quando a origem não é confiável. `401` indica ausência ou invalidez de autenticação; `403` indica origem ou permissão insuficiente.
- `GET /responsaveis` e `/usuarios` não são endpoints públicos. Não amplie respostas anônimas sem revisar minimização de dados.
- Os endpoints RFID só existem quando habilitados por configuração; a instalação de referência mantém o fluxo desativado/publicamente inacessível.

## Referências no código

- Montagem: [`backend/src/routes/index.ts`](https://github.com/edu-assets/api-eduassets/blob/main/backend/src/routes/index.ts) e [`backend/src/app.ts`](https://github.com/edu-assets/api-eduassets/blob/main/backend/src/app.ts) no repositório do backend.
- Autenticação e cookies: arquivos do backend [`auth.ts`](https://github.com/edu-assets/api-eduassets/blob/main/backend/src/routes/auth.ts), [`middleware auth`](https://github.com/edu-assets/api-eduassets/blob/main/backend/src/middlewares/auth.ts), [`middleware CSRF`](https://github.com/edu-assets/api-eduassets/blob/main/backend/src/middlewares/csrf.ts) e [`sessionCookie.ts`](https://github.com/edu-assets/api-eduassets/blob/main/backend/src/lib/sessionCookie.ts).
- Schemas: [`backend/src/schemas/`](https://github.com/edu-assets/api-eduassets/tree/main/backend/src/schemas) no repositório do backend.
- Cliente do navegador: `src/core/api/apiClient.ts` e `src/core/api/auth.ts` neste repositório frontend.
