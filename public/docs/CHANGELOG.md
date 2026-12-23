# Changelog do eduAssets

Registro aqui o que mudei em cada versão e quando. A versão atual do projeto é a **2.1.0 oficial**, publicada em 23/12/2026; mantenho as entradas anteriores como histórico.

## v2.1.0: Horários editáveis, conferência de estoque e desempenho (23 de dezembro de 2026)

Duas funções novas e uma revisão do sistema inteiro, do banco à tela. A API muda e há uma migration de banco, que só cria tabelas; publique a API antes do app.

**Horários das aulas**

- **Cadastros > Horários:** o administrador muda as aulas de cada turno na tela, sem depender de programação. Pode desligar um turno e voltar aos horários padrão.
- Os empréstimos e as reservas que já existem mantêm o prazo. Se a mudança deixar reservas de professor depois da última aula, a tela avisa quantas são antes de salvar.
- **Fuso da escola:** os prazos em aulas saem certos mesmo em um aparelho com outro fuso.

**Conferência de estoque**

- **Dashboard > Conferência:** a equipe conta a prateleira, e a tela mostra só as diferenças. O administrador pode corrigir o total na mesma hora.
- Dá para parar e continuar depois no mesmo aparelho. Se alguém emprestar ou devolver durante a contagem, o sistema pede para contar aquele modelo de novo.
- As conferências ficam no histórico e saem em **Exportar**, em CSV, Excel ou PDF.

**Desempenho**

- **Abertura:** a fonte de ícones caiu de 3,9 MB para 35 kB, e o app pede os dados assim que abre, sem esperar outras respostas.
- **Banco:** as listas passam a sair da memória da API. O banco é lido uma vez por mudança, com qualquer número de abas abertas.
- **Servidor:** a imagem da API ficou menor, e a verificação de saúde não abre mais um processo Node a cada 30 segundos. O container tem limite de 384 MB de memória, para um vazamento reiniciar a API sem derrubar a VM.

**Correções**

- **Internet instável:** reenviar um empréstimo depois de uma queda não cria outro igual.
- **Limite do professor:** as 40 unidades por modelo valem também para o empréstimo na hora e para a edição.
- **Agendamento expirado:** registrar uma retirada feita depois do fim da reserva dava erro.
- **Lembretes:** um aviso que falha no envio é tentado de novo.
- **Rede da escola:** o limite de requisições conta por pessoa, e não pelo endereço que a escola inteira divide.
- **Exportação:** títulos e colunas saem no idioma da tela, e a data do arquivo é a do aparelho.
- **Abas:** entrar ou sair em uma aba atualiza as outras.
- **Versão nova:** com o app aberto durante uma atualização, um aviso oferece **Recarregar** em vez de a função falhar sem explicação.
- **Troca de senha:** links de recuperação pendentes deixam de valer.

**Documentação**

- **Documentação oficial:** documento técnico que explica como o sistema funciona por dentro e como foi desenvolvido, em português e inglês, no app, no site e em PDF.
- **Leitor de guias do site:** as imagens dos guias voltam a aparecer.

**Para quem mantém**

- **API:** novas rotas `GET` e `PUT /grade-horaria`, `GET` e `POST /conferencias`; `chaveEnvio` opcional em `POST /emprestimos`.
- **Banco:** migration `20261223120000_release_2_1`, com as tabelas `GradeHoraria`, `Conferencia` e `ConferenciaItem`.
- **Cloudflare:** `wrangler.jsonc` no app; um arquivo inexistente responde 404.
- **Testes:** cada rota é testada com cada perfil, e sequências aleatórias de empréstimos e devoluções simultâneas conferem se o estoque sempre fecha.

## v2.0.0: App em React e gestão completa (22 de dezembro de 2026)

Versão principal: migrei o app para React e Tailwind CSS, com a assistência do Claude Code, e acrescentei as funções que faltavam no dia a dia. A API muda e há uma migration de banco; publique a API antes do app.

**Empréstimos e reservas**

- **Corrigir dados:** o detalhe do empréstimo permite mudar solicitante, responsável e observação, sem excluir e refazer. Editor em até 24 horas; administrador, sempre; professor, só a observação dos próprios.
- **Editar agendamento:** horário e itens mudam antes da retirada, sem perder o lugar na fila.
- **Livres no horário:** ao reservar, cada item mostra quantas unidades estão livres naquele período.
- **Devolver com problema:** a confirmação da devolução aceita unidades com defeito e já abre a ocorrência, ligada ao empréstimo.
- **Itens de um empréstimo:** depois de 24 horas, só o administrador reduz a quantidade; os demais usam a devolução.
- **Datas:** retirada no passado limitada a 7 dias para o editor e a 24 horas para o professor.

**Ocorrências e estoque**

- **Baixa:** o administrador resolve uma ocorrência tirando a unidade do total.
- **Menos erros de registro:** número repetido em ocorrência aberta e manutenção em equipamento desativado são recusados.
- **Retirada antecipada:** confirmar antes do horário não usa mais unidades de outra reserva.

**Contas e privacidade**

- **Convite por e-mail:** a pessoa cria a própria senha por um link válido por 7 dias. Uma lista cadastra até 60 professores de uma vez.
- **Limites do professor:** reserva dentro do mesmo dia escolar, até 5 reservas futuras e até 40 unidades por modelo.
- **Sessão:** **Sair de todos os aparelhos** em Minha conta; a conta de professor sai após 60 minutos sem uso.
- **Avisos por e-mail** quando a senha ou o e-mail da conta muda.
- **Nomes:** quem retirou e as observações são apagados 12 meses depois do encerramento. Atualizei a Política de privacidade.
- **Correção:** o professor não vê mais o nome do solicitante de outras reservas ao registrar uma ocorrência.

**Gestão**

- **Atividade:** nova aba em Cadastros mostra quem fez cada alteração, e quando.
- **Relatório de uso:** em Exportar, modelos mais usados, horários, responsáveis, atrasos e ocorrências do período, em Excel ou PDF.
- **Lembretes:** o professor recebe aviso antes da reserva, antes da devolução e no horário dela; o administrador recebe o resumo no fim do turno.

**Interface**

- **React 19 e Tailwind CSS 4** em todas as telas, com os mesmos tokens de cor, espaço e tipografia. Removi o código antigo.
- **Falhas isoladas:** um erro em um painel ou janela mostra um aviso só naquele lugar.
- **Atalhos:** **/** leva à busca e **↑**/**↓** trocam o registro aberto nos detalhes do Dashboard.
- **Contraste e celular:** textos e botões mais legíveis no tema escuro, telas de 320 px sem corte e botões maiores para o toque.
- **Idioma:** plurais corretos, e mensagens já visíveis são traduzidas na troca de idioma.
- **Navegadores:** o app requer Chrome ou Edge 111, Safari 16.4, Firefox 128 ou mais recentes.

**Para quem mantém**

- **API:** novas rotas `GET /auditoria`, `GET /relatorios/uso`, `PATCH /emprestimos/:id/dados`, `PATCH /emprestimos/:id/agendamento`, `POST /usuarios/lote` e `POST /usuarios/:id/convite`. Removi o login por cabeçalho `Authorization: Bearer`.
- **Banco:** migration `20261222120000_release_2_0`. Nova variável opcional `RETENCAO_NOMES_MESES` (padrão 12; 0 desliga).
- **Segurança:** limite de senhas erradas por conta, script de entrada liberado por hash na CSP e auditoria semanal de dependências.
- **Testes:** testes de navegador cobrem os fluxos principais, a acessibilidade e o visual de cada tela.
- **Documentação:** novo documento [Do JavaScript ao React](EVOLUCAO.md); Manual do Usuário; Guia rápido; Referência da API; Modelo de Dados; Arquitetura; Desenvolvimento; Implantação; Hospedagem; Operação; Roadmap.

## v1.10.0: Contas de professor e prazo por aulas (16 de dezembro de 2026)

Versão de funcionalidade: a API ganha contas de professor (com migration de banco), o app ganha a visão do professor e correções de celular.

- **Contas de professor:** em **Cadastros > Usuários**, um usuário **Editor** pode ser vinculado a um responsável (**Professor vinculado**). Essa conta registra empréstimos só no próprio nome: o formulário mostra apenas data, equipamentos e observação, e o servidor grava o responsável e o solicitante.
- **Prazo por aulas:** no empréstimo do professor, **Devolver até** oferece **1 aula**, **2 aulas** (padrão), **3 aulas** ou **Outro horário**, contados pela grade de horários da escola a partir da retirada, sem atravessar o turno. Um empréstimo imediato vai no máximo até a última aula do dia; uma reserva segue o limite de 15 dias.
- **Estender prazo:** novo botão nos detalhes de um empréstimo em andamento. O novo horário é recusado se houver reserva para as mesmas unidades.
- **Privacidade:** o professor vê o que está em uso e reservado, mas os empréstimos de outras pessoas aparecem sem nomes, sem ações e sem aviso de atraso. Ele altera, devolve e exclui só os próprios empréstimos; resolver ocorrências e agendamentos expirados continua com o administrador.
- **Celular:** sem rolagem lateral e sem zoom automático ao tocar em campos; o botão **Entrar** fica dentro da barra superior; o Início não tem mais um segundo botão de entrar; a tabela do Guia rápido cabe na tela.
- **Correção:** o Editor volta a conseguir confirmar as janelas de confirmação (por exemplo, excluir o próprio empréstimo nas primeiras 24 horas).
- **API:** `Usuario.responsavelId` (único, opcional); `PATCH /emprestimos/:id/prazo`; `GET /auth/session-capabilities` passa a trazer `gradeHoraria`. Novos erros `403` `backend.emprestimos.somente_proprios` e `backend.ocorrencias.somente_proprias`, `400` `backend.emprestimos.devolucao_prevista_alem_do_dia` e `409` `backend.emprestimos.prazo_conflita_reserva`.
- **Guia rápido:** três páginas novas: pegar equipamento na conta de professor, ver o que está em uso e estender o prazo, e criar a conta de um professor; a tabela **Quem pode fazer o quê** ganha a coluna **Professor**.
- **Documentação:** Manual do Usuário §2, §4, §5, §8, §13–15; Guia rápido; Referência da API; Modelo de Dados; Arquitetura; Roadmap; Changelog.

## v1.9.0: Nova interface, cadastros completos e guia rápido (16 de dezembro de 2026)

Versão de funcionalidade e redesenho: o app muda por inteiro, a API ganha cadastros e a resolução de agendamentos expirados, e reorganizei a documentação.

- **Interface:** novo visual em todas as telas (fonte IBM Plex, regra de cores 60-30-10, barra lateral recolhível, animações de retorno nas ações), com revisão completa de contraste, celular e tema escuro.
- **Emprestar:** o menu passa a dizer **Emprestar**; **Responsável** vem antes do **Solicitante**, que já vem preenchido com **Aluno**; atalho **Ctrl+Enter** para registrar.
- **Devoluções:** devolução parcial por item, com destaque em laranja; ações em lote com barra fixa; aba **Agendamentos** com coluna **Quando** e **Ações**.
- **Agendamentos expirados:** o administrador resolve como **Não retirado** ou **Retirado sem confirmação**, com observação obrigatória.
- **Cadastros:** abas na própria tela; editar, renomear e desativar equipamentos e categorias; cartão de acesso vinculado ao usuário.
- **Dashboard:** colunas **Emprestados** e **Em manutenção** no estoque; ocorrências resolvidas em ordem de resolução.
- **Idioma:** **PT**/**EN** ao lado das bandeiras no app e no site.
- **Guia rápido:** novo guia visual por tarefas, em português e inglês (HTML e PDF), aberto pelo botão **Guia rápido** no Início, no idioma da página.
- **Manual do Usuário:** o PDF passa a ter uma versão por idioma (`eduAssets_manual_pt.pdf` e `eduAssets_manual_en.pdf`).
- **Documentação:** Manual do Usuário; Referência da API; Roadmap; Changelog.

## v1.8.0: Excluir empréstimo registrado por engano (24 de novembro de 2026)

Versão de funcionalidade: a API e o app mudam, sem migration de banco, e atualizei a documentação.

- **Devoluções:** o painel **Detalhes do Empréstimo** ganha **Excluir empréstimo**, para um empréstimo em andamento registrado por engano. As unidades voltam ao contador **Disponíveis** e o empréstimo sai do histórico. Uma confirmação lembra que, se os equipamentos voltaram, o certo é **Devolver**.
- **Permissões:** o **Editor** exclui até 24 horas depois do registro (ou da retirada, para um agendamento retirado); o **Administrador**, a qualquer momento. Empréstimos devolvidos não podem ser excluídos.
- **API:** `DELETE /emprestimos/:id` passa a aceitar empréstimos `ABERTO` e devolve as unidades ao estoque na mesma transação. Novo erro `403` `backend.emprestimos.exclusao_fora_do_prazo`; `409` `backend.emprestimos.nao_excluivel` agora indica empréstimo já devolvido.
- **Documentação:** Manual do Usuário §2 e §5; Referência da API; Modelo de Dados; Roadmap; Changelog.

## v1.7.2: Correções de interface (24 de novembro de 2026)

Versão de correção de interface; a API, a documentação e o site só alinham o número da versão.

- **Janela de agendamento:** com a tradução automática da página ativa, o título da janela voltava a **Excluir registro**. O título, a mensagem e o aviso agora mantêm o texto correto.
- **Início (celular):** o texto do cartão de resumo fica dentro do cartão e é truncado, em vez de vazar em telas estreitas.
- **Controle (celular):** o cabeçalho do cartão de registros não deixa mais um espaço vazio acima da barra de ferramentas.

## v1.7.1: Formulário de empréstimo mais simples (23 de novembro de 2026)

Versão de interface; a API, a documentação e o site só alinham o número da versão.

- **Registrar Empréstimo:** o campo **Devolução prevista** saiu do formulário. Empréstimos imediatos usam o fim do dia atual como devolução prevista, sem nada a preencher.
- **Janela de agendamento única:** uma data futura ou a falta de unidades agora abrem a mesma janela, com um aviso de reserva e os campos **Início do agendamento** e **Devolução prevista** (início mais 1 hora). **Agendar** confirma; **Cancelar** volta ao formulário sem registrar nada.
- **Documentação:** Manual do Usuário §4 (passo a passo do empréstimo e janela de agendamento).

## v1.7.0: Agendamentos de equipamentos (23 de novembro de 2026)

Versão de funcionalidade: a API tem migration de banco (`20261123120000_loan_scheduling`), o app ganha os agendamentos e atualizei a documentação.

- **Agendamentos:** um empréstimo com retirada mais de 5 minutos no futuro vira agendamento (status **Agendado**), com até 15 dias de antecedência. O formulário de **Novo empréstimo** ganha **Devolução prevista** e o botão **Agendar** para datas futuras. Se as unidades não estão livres agora, mas cabem na capacidade do modelo, o sistema oferece agendar no próximo horário livre. As reservas são por janela de horário: agendamentos que não se sobrepõem dividem as mesmas unidades. Agendamentos não alteram o contador **Disponíveis** até a retirada ser confirmada.
- **Devoluções:** abas **Em andamento** e **Agendamentos**, cada uma com contador, e os selos **Hoje**, **Atrasado**, **Expirado** e **Agendado**. **Confirmar retirada** registra a hora real da retirada (o histórico mostra, por exemplo, "Agendado para 10:30 · Retirado às 10:50"); **Excluir agendamento** remove os que não compareceram.
- **Início:** o cartão **Em aberto** conta apenas os empréstimos abertos e mostra, em seus detalhes, os agendamentos de hoje.
- **Dashboard e Exportar:** filtro **Agendados** no histórico, selo **Agendado** e detalhes com retirada agendada, retirada real e devolução prevista. A exportação ganha as colunas **Agendado para** e **Devolução prevista**, e o status é traduzido.
- **Controle:** registrar manutenção ou quebra nunca falha por causa de agendamentos; um aviso lista os agendamentos que deixaram de caber.
- **Cadastros:** reduzir o total ou o número de quebrados abaixo das unidades reservadas por agendamentos futuros é recusado.
- **Notificações:** novo evento **Novo agendamento**, com a mesma preferência de novos empréstimos; abre **Devoluções**.
- **API e banco:** `POST /emprestimos` aceita `dataPrevistaDevolucao`; novos `PATCH /emprestimos/:id/confirmar-retirada` e `DELETE /emprestimos/:id`; `GET /emprestimos` aceita `status=AGENDADO` e `status=ATIVO`. A migration `20261123120000_loan_scheduling` adiciona `dataAgendada` e `dataPrevistaDevolucao`, CHECKs e um índice. O erro `backend.emprestimos.data_retirada_futura` deixa de ser retornado.
- **Documentação:** Manual do Usuário §2, §3, §4, §5, §6, §7, §8, §9, §10, §13, §14 e §15; Referência da API; Modelo de Dados; Arquitetura; Changelog.

## v1.6.2: Avatares, autoria sem traço e Cadastros mais legível (18 de novembro de 2026)

Versão de interface; a API e o site só alinham o número da versão.

- **Avatares:** o menu do usuário mostra o avatar do kit visual no lugar das iniciais. Cada usuário tem sempre o mesmo avatar (pelo id), repetido na lista de usuários de **Cadastros** e nas telas **Cartão RFID** e **Redefinir senha**; o Modo Convidado usa o avatar de convidado.
- **Autoria:** registros que já existiam antes de a autoria ser registrada não mostram mais "Criado por —", "Cadastrado por —", "Registrado por —" e equivalentes: a linha some em listas, cartões e detalhes. As exportações (CSV, Excel e PDF) mantêm "—" na coluna.
- **Cadastros:** a janela ficou mais larga (760 px). Usuários, equipamentos, categorias e responsáveis seguem o mesmo formato: avatar ou ícone, nome em destaque com selos (**Administrador**, **Editor**, **Inativo**, e-mail inválido), uma linha secundária (e-mail; categoria e "8 de 10 disponíveis"; cargo), a autoria em letra menor e as ações. Na lista de usuários, o e-mail fica sempre em uma linha (com reticências e o texto inteiro ao passar o mouse quando não cabe) e as ações vão para a linha de baixo; os e-mails nas telas **Cartão RFID** e **Redefinir senha** também não quebram mais.
- **Documentação:** Manual do Usuário §2 (menu do usuário), §6 (autoria) e §8 (Cadastros); Arquitetura (avatares e regra de autoria).

## v1.6.1: Favicon mais legível e kit visual (18 de novembro de 2026)

Versão de interface; a API só alinha o número da versão.

- **Favicon e ícone do app:** novo desenho para tamanhos pequenos (formas mais grossas, sem detalhes que viravam ruído em 16 px) com contorno duplo (halo branco e borda azul-marinho) que separa o ícone de abas claras e escuras e da área de trabalho. O favicon em SVG acompanha o tema do navegador (azuis mais claros no tema escuro); refiz os ICO e PNG (16 a 512 px) no app e no site. O navegador pode levar algum tempo para trocar o ícone em cache.
- **Kit visual:** 54 peças em SVG em `app/public/assets/kit` (símbolo e ícones de app, 14 ilustrações, 16 ícones de equipamentos, avatares e padrões de fundo), com guia de uso em `README.md`.
- **Ilustrações no app:** **Devoluções** sem nada em aberto, buscas sem resultado, **Controle** sem registros, estoque vazio no **Dashboard**, erro ao carregar dados e a página 404 passaram a usar as ilustrações do kit.
- **Ícones de equipamento:** o estoque do **Dashboard** e **Cadastros → Equipamentos** mostram o ícone da categoria ao lado de cada modelo (notebook, tablet, carregador, fone, projetor e outras; categorias sem correspondência ficam sem ícone).
- **Documentação:** Arquitetura (kit visual em `shared/`).

## v1.6.0: Início com resumo de operações (18 de novembro de 2026)

Versão de interface; a API e o site só alinham o número da versão.

- **Início, Operações agora:** novo resumo com quatro indicadores que abrem o painel correspondente: **Em aberto** (empréstimos não devolvidos e horário do mais antigo, abre **Devoluções**), **Disponíveis** (unidades disponíveis do total, emprestadas e porcentagem livre, abre o **Dashboard**), **Ocorrências** (abertas, separadas em manutenção, quebrados e observações, abre **Controle**) e **Estoque** (modelos **Esgotados** ou com **Estoque baixo**, pelas regras do Dashboard, ou **Tudo certo**). Um ponto colorido indica a situação (verde, laranja ou vermelho) e **Atualizado às** mostra a última atualização. Os números vêm dos dados que o app já mantém atualizados: nenhuma consulta nova ao servidor.
- **Início, disposição:** **Ações rápidas** e **Dica sobre uso** ficam presas à borda inferior da tela em todos os tamanhos; o resumo fica centralizado no espaço entre o topo e as ações. Em telas baixas os blocos apenas se empilham.
- **Início no celular:** resumo e ações rápidas em grade 2×2 (a primeira ação aparece como **Empréstimo**, sem as descrições) e a dica com título e **Ver documentação** na mesma linha, ocupando menos altura.
- **Novo empréstimo:** **Data e Hora** voltou a ficar alinhado com **Solicitante** e **Responsável** (a dica "(Clique para alterar)" não quebra mais a linha).
- **Textos institucionais:** revisados os textos da tela de login, dos **Termos de Uso** (finalidade) e da **Política de Privacidade** (responsável pelos dados), e o destaque do site passou a mostrar apenas a versão.
- **Documentação:** Manual do Usuário §3 (Início); Arquitetura (camadas `features/` e `shared/`).

## v1.5.3: Refinamentos de interface e avisos de formulário no tema (17 de novembro de 2026)

Versão apenas de interface; a API e o site só alinham o número da versão.

- **Avisos de formulário:** troquei o balão do navegador ("Preencha este campo") por avisos no estilo do app, logo abaixo do campo, com ícone e destaque no próprio campo, em todos os formulários (login, recuperação de senha, novo empréstimo, devolução, Controle, Cadastros, Exportar e Segurança). O cursor vai para o primeiro campo a corrigir e o aviso some assim que o campo fica correto. Regras que antes apareciam como aviso flutuante (escolher um equipamento antes de **Adicionar**, empréstimo sem itens, data de devolução, medidas tomadas, nenhum equipamento selecionado em **Exportar**, senha fraca ou confirmação diferente) agora aparecem no campo correspondente.
- **Botões em carregamento:** mantêm exatamente o mesmo tamanho; o indicador aparece sobre o rótulo, e cliques repetidos são ignorados. **Gerar/Revogar cartão RFID**, **Alterar senha** e **Carregar mais** (Histórico) passaram a usar o mesmo indicador.
- **Tema claro/escuro:** "Registrado por" nos cartões de **Devoluções** agora aparece como metadado discreto (antes ficava em branco e negrito no tema escuro). Selos de problema do **Controle**, blocos da tela **Sobre**, campo de quantidade no detalhe da devolução, ícones e textos da documentação passaram a seguir o tema; troquei as cores fixas pelas do tema.
- **Quebras de linha:** botões, selos, abas, filtros, cabeçalhos de tabela e rótulos curtos não quebram mais linha; nomes longos são abreviados com reticências (o nome completo aparece ao passar o mouse) e datas só quebram entre a data e a hora.
- **Controle:** o campo de busca passou a filtrar as listas (antes não tinha efeito).
- **Recuperação de senha:** mensagens de erro do servidor (ex.: link inválido ou expirado) voltaram a aparecer.
- **Idioma:** textos que ainda estavam fixos em português (avisos de sucesso do empréstimo, "Selecionar equipamento", lista de itens vazia, "Detalhes" e "Retirada em" no Dashboard) seguem o idioma escolhido.
- **Documentação:** Manual do Usuário §1 (formulários e ações).

## v1.5.2: Correções em notificações push, avisos na tela, Cadastros e cartões (13 de novembro de 2026)

Versão de correção (app e API); o site só alinha o número da versão. Todas as correções valem no celular e no computador.

- **Devoluções:** a ordenação agora é um controle de dois botões, **Mais antigos primeiro** / **Mais recentes primeiro**, no estilo do app (antes era uma lista simples do navegador). No celular, o campo de busca ocupa a largura toda ("Buscar solicitante, equipamento…").
- **Notificações push (ativação):** no celular, se o pedido de permissão do navegador demorava alguns segundos, ele sumia e erros como "Registration failed - push service error" se empilhavam na tela; mesmo após permitir, o banner só saía com **Agora não**; **Configurações → Notificações** tinha o mesmo problema. Agora só uma ativação roda por vez (também entre abas e o app instalado), uma falha momentânea é repetida uma vez automaticamente, os erros do navegador aparecem como mensagens claras e traduzidas (serviço de notificações indisponível, problema na chave do servidor, pedido de permissão sem resposta), se você permitir depois a ativação termina sozinha e o banner some, e inscrições criadas com uma chave antiga do servidor são substituídas automaticamente.
- **API:** na inicialização, a API confere se `VAPID_PUBLIC_KEY` é a chave pública de `VAPID_PRIVATE_KEY`; se não corresponderem, o push fica desativado e o log mostra "VAPID_PUBLIC_KEY não corresponde a VAPID_PRIVATE_KEY." Correção: gerar um novo par com `npx web-push generate-vapid-keys`, definir as duas variáveis e reiniciar a API. As inscrições existentes precisam ser reativadas por cada administrador (o app faz isso sozinho na próxima abertura quando a chave mudou; se não, o administrador pode precisar clicar em **Ativar notificações** novamente).
- **Avisos na tela (toasts):** mensagens idênticas não se empilham mais (uma mensagem repetida renova a já exibida), no máximo 3 mensagens ficam visíveis ao mesmo tempo, e todas fecham sozinhas, inclusive as de erro (após 8 segundos), mantendo o botão de fechar e a pausa ao passar o mouse (por pouco tempo).
- **Novo empréstimo:** os itens adicionados viram chips compactos, com o ícone do equipamento e só o modelo em uma linha (a categoria aparece ao passar o mouse e para leitores de tela), sem estourar o formulário no celular.
- **Dashboard:** os cartões de resumo do equipamento (**Total de equipamentos**, **Disponíveis**, **Emprestados**, **Em Manutenção**, **Quebrados**) não mostram mais o texto de porcentagem "do total"; no celular ficam mais estreitos, com **Total** em uma linha própria e os demais em grade 2×2. Os cartões do **Histórico** no celular e os cartões de **Controle** têm hierarquia mais clara (título, status e detalhes separados, como nos cartões de **Estoque**).
- **Cadastros:** acabou o modal dentro de modal. A janela de **Cadastros** tem uma única rolagem; **Editar**, **Ajustar total**, **Renomear**, **Redefinir senha** e **Cartão RFID** abrem uma tela de edição na mesma janela, com **Voltar**, título e nome do registro; **Cancelar** e **Salvar** ficam fixos no rodapé (acima do teclado do celular). **Voltar**, **Cancelar**, Esc ou salvar retornam à lista mantendo a busca e a posição de rolagem. No celular a janela ocupa a tela toda e a lista de **Usuários** não rola mais para os lados.
- **Documentação:** Manual do Usuário §2, §4, §5, §6, §7, §8, §10, §11 e §15; Hospedagem §5.3 (chaves VAPID).

## v1.5.1: Modo convidado mais claro, alerta de estoque e datas no idioma escolhido (13 de novembro de 2026)

Versão apenas de interface; a API e o site só alinham o número da versão.

- **Modo convidado:** faixa de **Modo convidado**, somente leitura, com o botão **Entrar** (pode ser dispensada durante a sessão). Ações indisponíveis para convidados são anunciadas como indisponíveis, com a dica "Faça login para registrar alterações."; o painel **Novo empréstimo** mostra esse aviso antes do formulário.
- **Estoque:** selo **Esgotado** quando não há nenhuma unidade disponível e **Estoque baixo** quando 10% ou menos do total (no mínimo 1 unidade) está disponível.
- **Novo empréstimo:** o campo **Solicitante** sugere nomes já usados (somente para usuários logados).
- **Idioma:** as datas seguem o idioma selecionado em listas, detalhes, exportações e PDF; traduzi os textos que ainda estavam fixos em português.
- **Acessibilidade:** ícones decorativos ficam ocultos para leitores de tela.

## v1.5.0: Histórico com filtros, rotas por painel e sessão mais segura (13 de novembro de 2026)

- **Navegação:** cada painel tem endereço próprio (`#app/<painel>`, por exemplo `#app/devolucoes` e `#app/dashboard/historico`). Recarregar a página mantém o painel, os botões voltar e avançar do navegador funcionam e o título da aba mostra o painel. Painéis exclusivos de administrador redirecionam quem não tem acesso.
- **Sessão:** aviso 2 minutos antes de a sessão de administrador expirar por inatividade (30 min), com contagem regressiva e os botões **Continuar conectado** e **Sair agora**. A atividade em uma aba vale para todas as abas, e enquanto o administrador está ativo o app confirma a atividade com o servidor no máximo uma vez por minuto. Depois de expirar e entrar de novo, o usuário volta ao painel em que estava; o logout explícito leva o próximo usuário ao **Início** e desconecta as outras abas. Editores podem ativar um limite opcional de inatividade em **Configurações → Sessão** (desligado por padrão; 15, 30 ou 60 min; vale só neste navegador).
- **Dashboard → Histórico:** carrega 50 empréstimos por vez, com **Carregar mais** e **Mostrando N empréstimos** (Convidados também; o limite silencioso de 50 acabou). Filtros de status (**Todos**, **Abertos**, **Devolvidos**) e de período (**Hoje**, **7 dias**, **Este mês**, **Tudo**), busca no servidor para quem está logado e **Limpar filtros**.
- **Exportar:** busca todas as páginas do período e filtra pela data de retirada (`dataRetirada`); antes filtrava localmente pela data de criação.
- **Devoluções:** busca (solicitante, responsável, equipamento e registrado por) e ordenação (mais antigos ou mais recentes primeiro). Os estados vazios distinguem "nenhum resultado para x" e oferecem **Limpar busca** e **Limpar filtros**.
- **Cadastros:** renomear categorias; editar, desativar e reativar responsáveis (os inativos somem do formulário de empréstimo); o formulário de novo usuário bloqueia senhas fracas.
- **Senhas:** campos com botão mostrar/ocultar e lista de requisitos em tempo real (Segurança, redefinição pelo administrador, recuperação e novo usuário); o formulário de Segurança envia com Enter. A nova senha na troca precisa seguir a regra forte e ser diferente da atual.
- **Notificações (toasts):** anunciadas a leitores de tela, erros permanecem até serem fechados, botão de fechar, pausa ao passar o mouse e posição inferior central no celular.
- **API:** `GET /emprestimos` ganha `status`, `de`/`ate`, `q` e `paginado=1`; novos `PATCH /categorias/:id` e `PATCH /responsaveis/:id`; `GET /responsaveis` retorna só ativos por padrão; `POST /emprestimos` com responsável inativo retorna `409`. Migration `20261114100000_loan_history_filters_responsavel_active` (`Responsavel.ativo` e índice `Emprestimo(dataRetirada, id)`).
- **Documentação:** Manual do Usuário §2, §5, §6, §8, §9, §10 e §11; Referência da API (empréstimos, categorias, responsáveis, senha, alvo das notificações); Modelo de Dados (`Responsavel.ativo`, índice, migration); Arquitetura (rotas e sessão).

## v1.4.0: Autoria dos registros, gestão de usuários e refinamentos de interface (13 de novembro de 2026)

- **Autoria dos registros:** empréstimos, ocorrências, equipamentos, categorias e responsáveis passam a guardar quem os criou, alterou, devolveu ou resolveu. A migration `20261113150000_record_authorship` é aditiva e preenche os registros existentes a partir da auditoria; registros sem linhas de auditoria ficam sem autor. Usuários autenticados (Administrador ou Editor) veem a autoria em Devoluções, Dashboard (Histórico e detalhes do estoque), Controle e Cadastros; Convidados nunca recebem esses dados. As exportações CSV, Excel e PDF ganham **Registrado por** e **Devolvido por** (empréstimos) e **Criada por** (ocorrências) quando há login.
- **Cadastros → Usuários:** edição de nome, nível de acesso e login, desativação e reativação (com confirmação), selo **Inativo** e aviso para logins que não são e-mails válidos. Novos logins e alterações de login precisam ser e-mails. A API impede desativar ou rebaixar a si mesmo e remover o último administrador ativo.
- **Cadastros:** **Ajustar total** de equipamentos (não pode ficar abaixo dos itens em uso), busca nas listas e erros nos próprios campos.
- **Configurações:** removi o botão **Salvar Configurações** (não salvava nada); tema e idioma valem na hora e ficam salvos neste navegador.
- **Controle:** paginação sem função removida, **Saiba mais** abre o manual, validação de campos obrigatórios, proteção contra clique duplo ao salvar, resolver e excluir, e abas e menus acessíveis pelo teclado (setas, Home/End, Esc).
- **Novo empréstimo:** os equipamentos mostram "(N disponíveis)", modelos indisponíveis ficam desabilitados, a quantidade é limitada com erro no campo e a observação tem contador 0/250.
- **Devoluções:** botão **Detalhes** em cada cartão, acessível pelo teclado.
- **Carregamento e erros:** esqueletos de carregamento e contadores "—" no primeiro carregamento; erro no próprio painel com **Tentar novamente** no Dashboard, em Devoluções e em Controle.
- **Segurança e perfil:** **Última alteração** mostra a data da última troca de senha (**Sem registro** se não houver); o subtítulo de Meu Perfil é neutro para Editores; Convidados veem "Faça login para registrar alterações." ao tentar uma ação bloqueada.
- **API:** `GET /auth/me` retorna `senhaAlteradaEm`; respostas autenticadas incluem objetos de autor `{ id, nome }`; `GET /categorias` para Convidados retorna `{ id, nome }`; novos erros em `PATCH /usuarios/:id`.
- **Observação:** a recuperação de senha só funciona se a caixa de e-mail do login realmente existir.
- **Documentação:** Manual do Usuário §2, §4, §5, §6, §7, §8, §9, §10, §11 e §12; Referência da API (autoria, `/auth/me`, `/usuarios`); Modelo de Dados (campos de autoria e migration).

## v1.3.0: Banner de notificações, ativação guiada e versão única (13 de novembro de 2026)

Consolida tudo o que publiquei desde a 1.2.0; os detalhes estão nas entradas datadas abaixo.

- **Notificações push para administradores:** alertas do sistema para empréstimos, devoluções e ocorrências, ativados por dispositivo (veja *Notificações push para administradores*).
- **Banner de ativação:** administradores que ainda não ativaram as notificações no dispositivo atual veem um banner no topo do app, com **Ativar notificações** e **Agora não** (oculta o banner por 7 dias naquele dispositivo). No iPhone e no iPad, fora do app instalado, ele explica como instalar na Tela de Início; com as notificações bloqueadas, mostra como desbloqueá-las.
- **Permissão não exibida:** quando o navegador não mostra o pedido de permissão (por exemplo, a interface discreta do Chrome, que mostra apenas um sino riscado na barra de endereço, ou pedidos dispensados várias vezes), o app explica como permitir pelo ícone ao lado do endereço (Notificações › Permitir); melhorei a mensagem de bloqueio da mesma forma.
- **Conclusão automática:** depois que o administrador permite as notificações nas configurações do site, o app conclui a ativação sozinho, sem segundo clique, mas apenas se ele a pediu naquela sessão ou se o banner estava visível; um dispositivo nunca é inscrito silenciosamente.
- **Atualização automática e data e hora:** atualização periódica dos dados, correções de formulários no celular, relógio do servidor e validação de datas.
- **Privacidade e cookies:** Política de Privacidade do app, consentimento de cookies e Google Analytics somente após aceite.
- **E-mail de recuperação:** novo modelo profissional e envio pelo Brevo.
- **Operação:** monitoramento ativo, alertas por dead-man switch, MFA e proteções na conta Cloudflare e `rclone` oficial nos backups.
- **Versão única:** a versão exibida no app (selo em Sobre) vem do `package.json` do app em tempo de build. `npm run version:set -- <x.y.z> [--date AAAA-MM-DD]` atualiza a versão em todos os repositórios (app, API, site, READMEs da documentação e arquivos de pacote) e `npm run version:set -- --check` verifica se estão de acordo. O site de apresentação também lê a versão do seu `package.json`.
- **Documentação:** Manual do Usuário §10 (banner, permissão e notificações do sistema) e Desenvolvimento (novo *Versionamento*).

## Atualização automática e ajustes de data e hora (12 de novembro de 2026)

Correções e ajustes, sem número de versão.

- **Atualização automática:** os dados são atualizados sozinhos a cada 30 s com a tela aberta, ao voltar para o app ou a aba e, para administradores, ao receber uma notificação push. O estoque também se atualiza após empréstimos, devoluções e ocorrências.
- **Correção no celular (empréstimo):** depois de alterar a data e a hora de um empréstimo, o formulário podia deixar de ser enviado (mensagem "Insira um valor válido...") até a página ser recarregada; o mesmo acontecia nas devoluções.
- **Correção no celular (menu):** a barra lateral não rolava até o perfil do usuário.
- **Data e hora:** os campos automáticos seguem o relógio do servidor; devoluções sem data alterada manualmente usam a hora do servidor.
- **Validação:** o servidor recusa datas com mais de 5 minutos no futuro e devoluções anteriores à retirada do empréstimo.
- **Notificações:** empréstimos e devoluções abrem o Dashboard (aba Histórico) em vez de Controle.
- **Sessão:** as atualizações automáticas não mantêm ativa a sessão de um administrador ocioso.
- **Documentação:** Manual do Usuário §3, §4, §5 e §10; Referência da API (nova seção *Sincronização de dados*, `POST /emprestimos` e `PATCH /emprestimos/:id/devolver`).

## Notificações push para administradores (12 de novembro de 2026)

Novo recurso, sem número de versão.

- **Alertas do sistema:** quando outro usuário registra um empréstimo, uma devolução ou uma ocorrência, os administradores ativos recebem uma notificação no computador ou no celular, mesmo com o app fechado ou o celular bloqueado. A ativação é feita por dispositivo em **Configurações → Notificações**, com interruptores por tipo de evento e o som dentro do app. Contas Editor não recebem.
- **Privacidade:** a notificação mostra apenas o solicitante (ou o tipo de ocorrência), os equipamentos por categoria e modelo e quem registrou; nunca mostra observações, descrições, problemas, medidas tomadas ou números de patrimônio. Os serviços de push (Google, Apple, Mozilla e Microsoft) veem apenas o endpoint do dispositivo e um payload criptografado.
- **Operação:** novas variáveis opcionais `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` em `.env.production`; sem elas o recurso fica desativado e a API funciona normalmente. Nova tabela `PushSubscription` (migration `20261113090000_push_subscriptions`). Não houve alteração no Nginx nem na CSP.
- **Documentação:** Hospedagem §5.3 e §10; Manual do Usuário §2, §10, §14 e §15; Referência da API (nova seção *Notificações push*); Modelo de Dados (entidade `PushSubscription` e regras de notificação).

## Monitoramento, alertas e segurança da conta Cloudflare (12 de novembro de 2026)

Operação, sem mudança de código nem de versão.

- **Uptime ativo:** o Bot Fight Mode do Cloudflare bloqueava os runners do GitHub (HTTP 403); mantive o modo desligado e o workflow passou a rodar verde a cada 15 minutos.
- **Alertas por dead-man switch** (healthchecks.io): configurei para o health check da VM e para o backup diário.
- **Cloudflare:** ativei o MFA da conta e o AI Labyrinth e configurei o `security.txt` também no painel.
- **Banco:** verifiquei grants e RLS no Neon e registrei no Modelo de Dados.
- **Backup:** o HTTP 501 do R2 vinha do `rclone` 1.60 do Ubuntu, sem perda de dados; com o `rclone` oficial 1.76.0 na VM, o envio passa na primeira tentativa.
- **Documentação:** Hospedagem §10, §11.2, §14 e §15; Modelo de Dados.

## Política de privacidade do app, consentimento de cookies e Google Analytics (12 de novembro de 2026)

- **Política de Privacidade do app** em `app.eduassets.tech/#privacidade` (PT/EN), baseada nos dados e fornecedores documentados: responsável, dados tratados, modo convidado, bases legais da LGPD, fornecedores, retenção, cookies e armazenamento do navegador, segurança e direitos do titular. A tela de entrada passou a dizer "Ao continuar, você concorda com os Termos de Uso e declara ciência da Política de Privacidade", e o item 9 dos Termos de Uso aponta para ela.
- **Google Analytics com consentimento:** a tag `G-9LJ1MQRCEV` estava no HTML do app e do site, mas a CSP bloqueava o script no app e a configuração no site, então nenhuma visita era registrada, e as políticas do site diziam não haver analytics. Agora o app e o site mostram um banner de cookies e só carregam o Google Analytics após **Aceitar**, por um módulo próprio (sem script inline); **Recusar** apaga os cookies `_ga*`, e a escolha pode ser mudada em **Preferências de cookies**. Sinais do Google e personalização de anúncios desativados; o endereço enviado nunca inclui o link de recuperação de senha. As CSPs liberam os domínios do Google Analytics e a CI do app verifica isso.
- **Site:** reescrevi as políticas de privacidade e de cookies (PT/EN) para declarar o Google Analytics com consentimento, o armazenamento local e o link para a política do app; botão **Preferências de cookies** no rodapé.
- **Documentação:** Hospedagem §3 (CSP) e novo §16 (privacidade e cookies), Manual do Usuário.

## E-mail de recuperação profissional e envio pelo Brevo (12 de novembro de 2026)

Atualização da API após a publicação da 1.2.0, sem mudança de versão nem de banco.

- **Novo modelo do e-mail de recuperação** (commit `5167d9f` da API): HTML responsivo em PT/EN com banner da marca embutido (anexo inline, sem imagens externas), botão **Definir nova senha** com o link por extenso, quadro com conta, data/hora do pedido (horário de Brasília) e validade, próximos passos, aviso "Não foi você?" e rodapé com links do app, do site e do suporte. A versão em texto puro acompanha o HTML.
- **Novas variáveis opcionais:** `SUPPORT_EMAIL` (contato no rodapé e Reply-To, para que respostas não caiam no `nao-responda@`) e `PUBLIC_SITE_URL` (link do site). Ambas são validadas no startup.
- **Envio pelo Brevo:** o plano gratuito do Zoho Mail não oferece SMTP, então passei a enviar em produção por `smtp-relay.brevo.com:587` com o domínio `eduassets.tech` autenticado (DKIM `brevo1`/`brevo2`), subdomínio de marca `em` e IP da VM na lista de IPs autorizados. O Zoho continua recebendo os e-mails do domínio. Consolidei o DMARC em um único registro.
- **Documentação:** Hospedagem §5.2 reescrita para o Brevo (incluindo o comando correto para recriar a API com a tag da imagem), registro da ativação em §14 e DMARC em §15; Manual do Usuário descreve o e-mail recebido.

## v1.2.0: Recuperação de senha por e-mail, deploy automático e alertas (12 de novembro de 2026)

- **Recuperação de senha self-service:** link **Esqueci minha senha** na tela de entrada. A API (`POST /auth/senha/recuperar`) responde sempre da mesma forma, sem revelar se a conta existe, e envia por e-mail (SMTP; em produção, Brevo com o remetente `nao-responda@eduassets.tech`) um link de uso único válido por 30 minutos; o token viaja no fragmento da URL, é removido da barra de endereço ao abrir o app e só o seu hash SHA-256 é armazenado (nova tabela `PasswordResetToken`, migration `20261112130000_password_reset_tokens`). `POST /auth/senha/redefinir` aplica a política forte de senha, encerra todas as sessões e audita `PASSWORD_RESET_SELF`. Limites: 10 pedidos por IP a cada 15 minutos e 3 por e-mail por hora. Sem SMTP configurado, a funcionalidade fica oculta.
- **Deploy automático da API:** `eduassets-deploy.timer` na VM implanta o `main` quando a CI passa para o commit, com backup antes de migrations, verificação de saúde e rollback automático de código e imagem. Não abre portas nem guarda chaves da VM no GitHub.
- **Alerta de erros 5xx:** o health check da VM passou a ler o log de requisições da API e alerta quando há pelo menos 5 respostas 5xx que representem 5% ou mais das requisições desde a verificação anterior; também alerta quando o último deploy automático falhou.
- **Catálogo de documentação automatizado:** `npm run docs:sync` no app atualiza datas e versões do catálogo a partir do histórico Git do repositório de documentação, e a CI do app falha se o catálogo ou a cópia local dos documentos divergirem do commit fixado.
- **Dependências:** corrigi todas as vulnerabilidades apontadas pelo `npm audit`. API: `body-parser` 2.4.0 (DoS com bytes extras após corpo comprimido) e `deepmerge-ts` 8.0.2 no CLI do Prisma via `overrides`, sem migrar para o Prisma 7. Site: `undici`, `zod`, `fast-xml-parser` e `fast-uri`. Os quatro repositórios ficaram com 0 vulnerabilidades conhecidas.
- **Documentação:** Hospedagem (§5.1 deploy automático, §5.2 e-mail via SMTP, §10 alerta de 5xx), Guia de Implantação, Referência da API, Manual do Usuário e Operação e Recuperação atualizados.

## v1.1.0: Redefinição de senha, sessões e operação contínua (12 de novembro de 2026)

- **Redefinição de senha pelo administrador:** em **Cadastros → Usuários**, o botão **Redefinir senha** define uma senha temporária para outra conta usando o endpoint já existente `POST /usuarios/:id/password-reset`, com a mesma política forte da API, encerramento de todas as sessões da conta (`sessionVersion`) e auditoria `PASSWORD_RESET`. Para a própria conta, o app orienta o uso de **Segurança**. O runbook de reset manual no banco ficou restrito ao caso em que nenhum administrador consegue entrar.
- **Logout sem conexão:** quando a API não confirma o logout, o navegador marca a saída como pendente, não restaura a sessão ao reabrir o app e repete a revogação ao voltar a conexão ou na próxima abertura. Antes, o cookie `HttpOnly` remanescente podia restaurar a sessão no recarregamento.
- **Monitoramento:** workflow `Uptime` no GitHub Actions (a cada 15 minutos) para `/health`, `/ready`, app, landing page, documentação, validade TLS e `security.txt`; health check na VM via systemd (disco, memória, saúde do container com reinício automático após 3 falhas seguidas e idade do backup), com pings opcionais de dead-man switch.
- **Backup:** execução diária agendada por systemd, retenção de 7 dias locais e 30 dias no R2 com trava de segurança (nunca apaga com menos de 3 cópias recentes) e ensaio automatizado de restauração em PostgreSQL descartável na minha máquina (`verify-backup-restore.sh`).
- **Documentação:** Manual, Referência da API (inclui `PATCH /usuarios/:id` e `POST /usuarios/:id/password-reset`), Hospedagem (novos §11.1, §11.2, §14 e §15 com a checklist de segurança da zona Cloudflare) e Operação e Recuperação atualizados; caminho do checkout de produção unificado em `/opt/api-eduassets`. Na verificação externa de 12/11/2026, encontrei a API saudável e conectada ao banco.
- **O que ainda me faltava:** ativar os timers de backup e health check na VM, rodar o primeiro ensaio de restauração e aplicar os ajustes do painel Cloudflare (DMARC, Bot Fight Mode, AI Labyrinth, MFA). O passo a passo está no Guia de Hospedagem.

## v1.0.2: Correções de interface (12 de novembro de 2026)

- Dashboard → Estoque: cada linha passou a exibir o nome do equipamento (modelo) com a categoria abaixo, eliminando linhas aparentemente duplicadas quando há mais de um equipamento na mesma categoria (por exemplo, dois modelos de tablet). O cabeçalho da coluna passou a ser "Equipamento".
- A busca do estoque também encontra equipamentos pelo modelo; o painel de detalhe mostra o equipamento junto da categoria; a exportação CSV do estoque ganhou a coluna `Modelo`.
- Login: o cartão de entrada não tem mais altura máxima fixa com conteúdo oculto. Em telas baixas (notebooks, escalas de 125–150%) o espaçamento é compactado para que todo o formulário, incluindo o contato de suporte, fique visível; se ainda faltar altura, a tela rola em vez de cortar o conteúdo.
- Atualizei o selo de versão do painel Sobre.

## v1.0.1: Correções de segurança e operação (28 de outubro de 2026)

- Remediação do frontend: sanitização dos documentos com DOMPurify, allowlist restrita de elementos/atributos/esquemas de URL, remoção de imagens remotas e regressões para `javascript:` com CR/LF/TAB, `data:` e `vbscript:`; proteção de identificadores brutos.
- Sessões de navegador passaram a ser somente por cookie protegido; tokens JWT não são persistidos em `localStorage`. A API valida `Origin` nas mutações autenticadas por cookie.
- Fonte de Markdown fixada em commit imutável; CSP e CI verificam a origem necessária, com fallback local sincronizado. A listagem pública de empréstimos usa cursor, padrão 50 e máximo de 100 registros por página.
- API: registros `AuditLog` atribuídos ao ator na mesma transação das mutações de usuário, categoria, equipamento, responsável, ocorrência e empréstimo; ordenação determinística de IDs em transações de estoque e conflitos Prisma P2034 retornam HTTP 409. Provisionamento RFID não retorna segredo; WebSocket restringe caminho/origem e usa código de uso único no modo cookie.
- Hardening complementar: limites Zod, limite de 72 bytes para senhas, redação de credenciais/PII em logs, correção de campos de exportação e cache headers; imagens Node de produção fixadas por digest e templates Nginx limitam o acesso de origem às faixas Cloudflare.
- Publiquei a API em produção no commit `14b0716110750857daa27d0e979e3bec574e39e0`: construí as imagens de API e de migration, apliquei a migration `20261028173000_user_management_audit` e reiniciei o serviço. `/health` e `/ready` responderam com sucesso localmente e por `https://api.eduassets.tech`.
- Antes da migration, gerei um backup PostgreSQL 18.6 custom-format, criptografei com `age` e transferi para o Cloudflare R2, onde conferi o objeto. Usei a senha por `PGPASSFILE` (modo 0600). O primeiro upload recebeu HTTP 501, mas a repetição automática teve sucesso. Fiz esse backup à mão; ainda não havia agendamento nem política de retenção, e não restaurei o objeto de produção.
- CI hospedado da API, run `40769671846`, concluiu `verify` e `production-smoke` com sucesso. Nos guias detalho a sequência e separo o que verifiquei no código, o que fiz em produção e o que não testei no banco de produção.

## v1.0.0: Versão oficial (28 de outubro de 2026)

- Apliquei o status oficial 1.0.0 aos repositórios do app, da API, da documentação e do site; o pacote do frontend já usava a versão 1.0.0 e alinhei o do site.
- O frontend consolidou sessão de navegador cookie-first com `HttpOnly`, `SameSite=Lax`, `Secure` em HTTPS e validação de `Origin` para mutações, mantendo compatibilidade controlada com Bearer legado e troca RFID por código de uso único.
- A entrada `#login` evita exibir o conteúdo protegido antes da autorização; o modo Convidado usa projeções allowlisted no servidor e permissões são aplicadas na API.
- A central de documentação usa catálogo compartilhado entre a página Sobre e o modal; os guias bilíngues podem ser carregados do host canônico e contam com fallback local.
- O site público recebeu hierarquia revisada para desafio/solução, navegação em uma linha, stack com logos SVG locais, documentação agrupada e cartão de perfil ajustado à foto e aos links sociais.
- Revisei os guias operacionais e de hospedagem junto com arquitetura, dados, API e operação; mantive a topologia que observei em 23/10 como registro daquela data, não como estado atual dos serviços.

## Sessão, entrada e central de documentação (26–27 de outubro de 2026)
- O navegador negocia suporte de sessão via `/auth/session-capabilities`; quando disponível, a sessão usa cookie `HttpOnly`, `SameSite=Lax`, `Secure` em HTTPS e proteção de mutações por validação de `Origin`. O Bearer permanece apenas para compatibilidade/fallback.
- O login por RFID no modo cookie troca código de uso único com validade de 30 segundos por sessão; canais legados ainda podem usar o evento com JWT.
- A entrada por hash `#login` evita o flash do app protegido durante o bootstrap; acesso direto a `#app` aguarda autenticação/autorização de convidado.
- Alinhei os seletores de tema/idioma do painel Configurações ao login; as mensagens PT/EN da UI também refletem o salvamento explícito.
- A Central Sobre e o modal passaram a usar o mesmo registry para gerar automaticamente todos os cards. Acrescentei os guias bilíngues de API e desenvolvimento e registrei os de implantação e hospedagem. O site `site-eduassets` passou a ler Markdown de `docs.eduassets.tech` em diálogo acessível com busca, sumário, links internos e sanitização; o leitor permanece em PT-BR/EN.
- Conferi READMEs, manuais, arquitetura, dados, hospedagem, roadmap e changelogs com o código e a CI; as instruções de migration agora separam atualização sem schema do procedimento de release com backup e migrate.

## Implantação e documentação de hospedagem (23 de outubro de 2026)
- Publiquei o frontend no Cloudflare Pages em `app.eduassets.tech`; landing page permanece separada em `eduassets.tech`.
- Publiquei a API em `api.eduassets.tech`, na VM Ubuntu da Oracle Cloud, atrás do Nginx e com PostgreSQL remoto no Neon.
- Corrigi o bloqueio de entrada causado por um `REJECT` genérico antes das chains do UFW: inseri regras explícitas para TCP 80/443 antes do bloqueio, sem expor a porta 3000.
- Validei HTTPS externo e preflight CORS `OPTIONS /ready`, com `Access-Control-Allow-Origin: https://app.eduassets.tech`.
- CSP do Pages passou a permitir o beacon oficial do Cloudflare Web Analytics em `static.cloudflareinsights.com`.
- Acrescentei os runbooks bilíngues `Hospedagem.md` e `Hosting.md` à visualização de documentação do frontend.
- Deixei anotado o que ainda faltava na operação: backup externo, ensaio de restauração, monitoramento/alertas e revisão para uso com dados reais.

## Remediação e preparação de release (22 de outubro de 2026)
- Removi os fallbacks de autenticação/persistência em memória e segredo JWT padrão; validação de ambiente falha cedo para segredo, banco, CORS, porta e confiança de proxy inválidos/ausentes em produção.
- Corrigi o timeout de administrador com identificador de JWT e estado fail-closed quando o estado de atividade não pode ser comprovado; confirmação de senha incorreta não derruba a sessão. Logout e troca de senha agora atualizam `sessionVersion` persistida para revogar JWTs antigos, inclusive entre instâncias.
- Empréstimo: criação/edição/devolução fazem serialização transacional por linha; retorno duplicado atualiza estoque uma vez. Ocorrências bloqueiam transições concorrentes para resolver/excluir sem duplo ajuste de estoque.
- Guest Mode segue ativo, com DTO allowlist específicos para equipamento, empréstimo e ocorrência; campos pessoais, notas e detalhes livres de ocorrência são omitidos/mascarados; responsáveis e usuários exigem autenticação.
- A devolução envia data/hora offset-aware selecionada pelo usuário; contratos antigos ainda podem omiti-la e usar horário do servidor. Relatórios/exportações filtram calendário local de forma inclusiva.
- `/health` é liveness e `/ready` verifica PostgreSQL com timeout; ambas respostas evitam revelar credenciais/detalhes da conexão. O Prisma compila sem `DIRECT_URL`, usando `DATABASE_URL` como fallback.
- Adicionei `.env` locais separados e template de produção, backend multi-stage Docker e Compose com bind host loopback, RFID desativado, Nginx/Cloudflare com encaminhamento saneado, scripts de backup/restauração somente em banco vazio, workflow CI com PostgreSQL efêmero e testes de integração/race. Também passei a instalar OpenSSL no stage compartilhado do Prisma, removi a injeção vazia de `DIRECT_URL`, usei entrypoint Node direto, permiti a origem da API na CSP, bloqueei `/auth/rfid` e `/ws/rfid` no Nginx público e adicionei smoke de container em produção ao CI.
- Seed usa nomes sintéticos e não sobrescreve senha existente; mantive os identificadores de login antigos.
- O que testei nesse dia: 36 testes frontend (9 arquivos), typecheck/build frontend, 30 testes backend, build TypeScript/Prisma e `prisma validate` com `DIRECT_URL` omitido e vazio passaram. Não rodei localmente Docker, PostgreSQL, migrations/seed, testes de integração e runtime do container, porque o ambiente que usei não tinha essas ferramentas; a CI `39875293195` cobriu essas verificações nos jobs `verify` e `production-smoke`, que passaram.
- A CI `39875293195` validou o commit `a8cd39b`. Não registrei testes em navegadores nem em hardware nesse dia, e ainda não havia verificação contínua dos serviços externos.
- O fluxo local não aplica migrations automaticamente: `npm run dev` inicia os processos de desenvolvimento, e `npm run dev:db` executa a preparação explícita do banco de desenvolvimento. O frontend aguarda `/ready` e encerra junto se o backend falhar.
- Migrations deixaram de rodar automaticamente no `npm run dev`; use `npm run dev:db` somente depois de confirmar que `backend/.env` aponta para um banco de desenvolvimento. Isso evita travamentos ao conectar em PostgreSQL remoto e alterações não intencionais.

- Limites de payload adicionados para itens de empréstimo e identificadores de ocorrência; senha de usuários/troca de senha elevada para 12 caracteres; inicializações assíncronas e conteúdo de TOC/busca receberam tratamento seguro.
- A auditoria de dependências desse dia apontou três vulnerabilidades altas nas ferramentas do Prisma 6 usadas em desenvolvimento e migração. Na v1.2.0 os quatro repositórios ficaram sem vulnerabilidades conhecidas.

## v0.9.9 (agosto 2026)
- Índices de banco em `Emprestimo.status` e `Ocorrencia.status` para consultas mais rápidas no Dashboard e Controle.
- Validação `.refine()` de quantidade no schema de atualização de equipamento (impede disponível+quebrado > total).
- Flatpickr agora é lazy-loaded via `import()` dinâmico com promise cacheada, reduzindo o bundle inicial.
- Acessibilidade: `role="dialog"`, `aria-modal` e focus trap aplicados automaticamente a todos os modais via `initModals()`.
- Setup inicial de testes com Vitest para utilitários puros.

## v0.9.8 (agosto 2026)
- Fluxo de login automático por cartão RFID implementado no bridge Python (SPI e serial/Arduino), no WebSocket de loopback e na propagação de sessão entre abas.
- Painel de Cadastros → Usuários ganhou o fluxo de vincular/regenerar/revogar cartão.
- Sons de feedback sintetizados (sem arquivos de áudio externos) para detecção, sucesso e erro no bridge.

## v0.9.5 (julho 2026)
- Timeout de sessão por inatividade (30 min) para contas Administrador, implementado tanto no cliente quanto no servidor.
- Rate limiting dedicado para login (senha e RFID compartilham o mesmo limitador).
- Cabeçalhos de segurança via `helmet` aplicados globalmente.

## v0.9.0 (julho 2026)
- Migrei o frontend inteiro de JavaScript puro para TypeScript (veja [Do JavaScript ao React](EVOLUCAO.md)).
- Reestruturação em arquitetura feature-first (`core` / `features` / `shared` / `types`).
- Painel Exportar conectado à lógica real (CSV, Excel via ExcelJS, PDF via jsPDF + autotable).

## v0.8.0 (julho 2026)
- Autenticação JWT implementada, com Modo Convidado (leitura pública, escrita restrita).
- Diferenciação de permissões entre Administrador e Editor no frontend e no backend.
- Dark Mode com detecção automática do sistema, alternância manual e persistência.

## v0.6.0 (julho 2026)
- Estoque decrementado/incrementado de forma atômica via transações Prisma, eliminando condições de corrida em empréstimos simultâneos.
- Painel Controle completo: quatro abas (Observação, Manutenção, Quebrado, Resolvidos) com modal de criação/edição e resolução.

## v0.4.0 (junho 2026)
- Primeira versão do backend com todas as rotas CRUD (Categoria, Equipamento, Responsável, Usuário, Empréstimo, Ocorrência) e schema Prisma inicial.
- Frontend passa a consumir a API real, substituindo o estado mockado usado nos protótipos iniciais.

## v0.2.0 (junho 2026)
- Protótipo funcional em JavaScript vanilla, com estado em memória (sem backend), usado para validar o fluxo de UX de empréstimo/devolução.
- Design system inicial: paleta de cores, tokens semânticos em CSS custom properties, tipografia (Poppins/Inter).

## v0.1.0 (junho 2026)
- Ideia inicial e wireframes do projeto, motivados pelo controle manual de equipamentos por planilha física.
- Primeiros mockups estáticos em HTML/CSS.
