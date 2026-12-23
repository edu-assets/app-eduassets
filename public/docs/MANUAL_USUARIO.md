# Manual do Usuário do eduAssets

## 1. Visão geral

Criei o eduAssets para organizar o inventário e o empréstimo de equipamentos escolares. A interface cobre **Início**, **Novo empréstimo**, **Devoluções**, **Dashboard**, **Ocorrências**, **Cadastros**, **Exportar**, **Configurações** e **Minha conta**.

Fiz os prints deste manual com dados fictícios.

O modelo atual acompanha quantidades por **categoria/modelo**. Ele não faz rastreamento individual por número de série; o campo **Número** em Ocorrências é uma identificação que você informa ao registrar a ocorrência.

**Formulários e ações:** campos obrigatórios vazios ou preenchidos em formato inválido ficam destacados, com o aviso logo abaixo do próprio campo (no lugar do balão do navegador); o cursor vai para o primeiro campo a corrigir e o aviso some assim que o campo fica correto. Enquanto uma ação é processada, o botão mostra um indicador de carregamento, mantém o tamanho e não aceita cliques repetidos.

## 2. Acesso, papéis e limites de segurança

| Papel | O que pode fazer na operação | O que é restrito |
| --- | --- | --- |
| **Convidado** | Consultar estoque, categorias, histórico e ocorrências anonimizados; usar consultas/exportações derivadas desses dados. | Não cria, altera, resolve, devolve ou exclui registros. Identificação do solicitante, responsável, observações e detalhes da ocorrência são omitidos/mascarados. Listagem de responsáveis, **Cadastros** e **Minha conta** exigem autenticação. |
| **Editor** | Fazer login, registrar empréstimos e agendamentos, editar itens de empréstimos abertos, corrigir os dados de um empréstimo (até 24 horas depois do registro), confirmar devoluções (também com problema) e retiradas agendadas, editar e excluir agendamentos, excluir empréstimos em andamento registrados por engano (até 24 horas depois do registro) criar/editar/resolver registros em **Ocorrências** e conferir o estoque; alterar a própria senha. | Não acessa a gestão de **Cadastros** (nem o registro de **Atividade**), não provisiona/revoga RFID, não exclui ocorrências, não dá baixa em equipamento, não corrige o total em uma conferência e não resolve agendamentos expirados. Registra retiradas passadas de no máximo 7 dias. |
| **Administrador** | Tudo que o Editor faz, além de operar **Cadastros**, mudar os horários das aulas, corrigir o total em uma conferência, consultar a **Atividade**, gerenciar usuários e cartões RFID, dar baixa em equipamento, corrigir dados a qualquer momento, excluir registros de **Ocorrências**, excluir empréstimos em andamento a qualquer momento e resolver agendamentos expirados (seção 5). | Continua sujeito às validações de estoque, formato e campos obrigatórios. |
| **Professor** (Editor vinculado a um responsável) | Registrar empréstimos e agendamentos no próprio nome, escolher até quando vai usar em aulas (**Devolver até**), estender o prazo, devolver, editar e excluir os próprios empréstimos, registrar ocorrências e receber lembretes. | Não escolhe outro responsável nem outro solicitante, e tem limites de reserva (seção 4). Empréstimos e ocorrências de outras pessoas aparecem sem nomes e sem ações. Não resolve ocorrências nem acessa **Cadastros**. |

> **Importante:** os indicadores, menus e bloqueios da UI ajudam na usabilidade, mas **não são o controle de segurança**. A fronteira de segurança é o backend, que exige autenticação/JWT e aplica as permissões nas rotas. Não trate a ocultação de um botão como prova de autorização.

### Conta de professor

Uma conta de professor é um usuário **Editor** ligado a um cadastro de **Responsável** (o campo **Professor vinculado**, em **Cadastros → Usuários**, seção 8). Com ela, o professor retira equipamentos sozinho, sem depender de outra pessoa para registrar:

- **Novo empréstimo** mostra só **Data e hora**, os itens, **Devolver até** e a **Observação**. O responsável e o solicitante são sempre o próprio professor; o servidor aplica essa regra mesmo se a requisição vier de outro lugar.
- **Devolver até** conta o prazo em aulas, pela grade horária da escola (seção 4).
- Em **Devoluções**, os empréstimos e agendamentos de outras pessoas aparecem como **Em uso** ou **Reservado**, com **Não visível** no lugar dos nomes, sem ações e sem atraso. Os do próprio professor têm todas as ações de Editor, mais **Estender prazo** (seção 5).
- Em **Ocorrências**, o professor registra problemas e edita só os que registrou; resolver e devolver a unidade ao estoque continuam com a equipe.

### Login e Modo Convidado

![Tela de entrada com login, senha e Continuar como convidado](manual/pt/01-entrada.png)

1. Na tela de entrada, preencha **E-mail ou usuário** e **Senha**; para leitura limitada, selecione **Continuar como convidado**. O idioma muda no canto superior direito, em **PT** ou **EN**.
2. Clique em **Entrar**. Após o login, o menu mostra o avatar, o nome e o papel da conta (cada usuário tem sempre o mesmo avatar; no Modo Convidado aparece o avatar de convidado). No Modo Convidado, o rodapé do menu mostra **Convidado** e **Somente leitura**, com o botão **Entrar** (no celular, **Entrar** fica no topo da tela); o **Novo empréstimo** mostra o aviso "Faça login para registrar alterações." e as ações indisponíveis são anunciadas como tal.
3. Para encerrar a sessão, abra o menu do usuário e clique em **Sair**. A sessão termina neste aparelho, a inscrição de notificações dele é removida (se houver) e a tela de login volta. Para encerrar em todos os aparelhos, use **Sair de todos os aparelhos** em **Minha conta** (seção 12).

**Privacidade e cookies:** a tela de entrada tem links para os **Termos de uso** e a **Política de privacidade**, que explica quais dados o eduAssets trata, com quem os compartilha, por quanto tempo os guarda e como exercer seus direitos. Na primeira visita, um cartão no canto inferior direito pergunta se você aceita **cookies de estatísticas** (Google Analytics); escolha **Aceitar** ou **Recusar**. Sem aceite, nada do Google é carregado e o sistema funciona normalmente. Para mudar a escolha, abra a Política de Privacidade e clique em **Preferências de cookies**.

**Recuperação de senha:** se você esqueceu a senha e seu login é um e-mail, clique em **Esqueci minha senha** na tela de entrada, informe o e-mail e selecione **Enviar link**. Por segurança, a mensagem exibida é a mesma exista ou não a conta. O e-mail chega do remetente `nao-responda@eduassets.tech` com o assunto **Redefinição de senha do eduAssets** (confira a caixa de spam se não aparecer em alguns minutos) e traz o botão **Definir nova senha**, o link por extenso e os detalhes do pedido; o link vale por 30 minutos e uma única vez, e só o pedido mais recente é válido. Na tela aberta pelo link, preencha **Nova senha** e **Confirmar nova senha** (12+ caracteres, com maiúscula, minúscula, número e símbolo) e clique em **Salvar nova senha**: todas as sessões abertas da conta são encerradas e você entra com a nova senha. Se você não pediu a redefinição, ignore o e-mail: a senha atual continua valendo. Se o link não aparecer na tela de entrada (instalação sem e-mail configurado) ou se o seu login não for um e-mail, peça a um **Administrador** que redefina a senha em **Cadastros → Usuários** (seção 8).

O navegador usa exclusivamente sessão por cookie `HttpOnly`, com validade do JWT de até 8 horas; JavaScript da página não pode ler o cookie. Em produção HTTPS, ele também usa `Secure`. Se a API não confirmar suporte a cookie, o login falha fechado, sem token Bearer de fallback e sem gravar JWT em `localStorage`. Sessões de **Administrador** expiram após 30 minutos de inatividade e as de **professor** após 60 minutos; 2 minutos antes, um aviso com contagem regressiva oferece **Continuar conectado** ou **Sair agora**. A atividade em uma aba vale para todas as abas abertas. Ao expirar, você volta à tela de login e, depois de entrar de novo, retorna ao painel em que estava. Sessões de outros **Editores** não expiram por padrão; o Editor pode ativar um limite opcional em **Configurações → Sessão** (seção 10). O controle de atividade do backend está em memória e pressupõe uma única instância; escala horizontal exige estado compartilhado.

**Endereços dos painéis:** cada painel tem seu próprio endereço (por exemplo, `#app/devolucoes` ou `#app/dashboard/historico`). Recarregar a página mantém o painel aberto, os botões voltar e avançar do navegador funcionam e o título da aba mostra o painel atual. Painéis exclusivos de administrador (como **Cadastros**) redirecionam quem não tem acesso. Ao sair com **Sair**, o próximo usuário começa no **Início** e as outras abas também são desconectadas. Ao entrar em uma aba, as outras abas abertas passam para a mesma conta.

**Nota de segurança:** **Sair** encerra só a sessão deste aparelho; **Sair de todos os aparelhos** (seção 12) encerra as demais. A troca de senha também revoga as outras sessões e mantém este navegador conectado. Quando a senha ou o e-mail de login muda, a conta recebe um aviso curto por e-mail. Se a API estiver indisponível durante a saída, o navegador registra a saída como pendente: a sessão não é restaurada ao reabrir o app, e a revogação no servidor é repetida quando a conexão volta. Use dispositivos confiáveis e informe o administrador da instalação se suspeitar que sua conta foi exposta. O app atual não oferece fallback Bearer no navegador.

### RFID (opcional)

O RFID é um caminho alternativo de login, não um requisito do sistema nem um substituto do login por senha.

1. Um **Administrador** abre **Cadastros → Usuários**, abre o menu **⋯** da conta e escolhe **Cartão de acesso** (o cartão RFID).
2. Na tela **Cartão de acesso** (aberta no lugar da lista de **Cadastros**, com **Voltar**), use **Gerar token e vincular cartão**. O backend envia a credencial ao bridge para gravação e retorna somente uma confirmação; a resposta da API não expõe o token RFID.
3. Com a ponte e o leitor preparados, siga o procedimento do README e aproxime o cartão dentro dos próximos 30 segundos para gravá-lo.
4. Quando o cartão estiver vinculado, a tela mostra **Cartão vinculado**. **Gerar novo token** substitui o atual; **Revogar cartão** invalida o cartão para login automático.
5. Para o login por aproximação no navegador, a instalação também precisa habilitar o listener RFID. Em uma sessão de convidado, aproxime o cartão; o bridge encaminha um código de uso único e o navegador o troca por uma sessão em cookie `HttpOnly`, sem receber JWT bruto.

O fluxo só funciona quando a configuração, a rede, a ponte local, as dependências e o hardware compatível estão corretos. O backend exige comunicação de loopback para `/auth/rfid` e `/ws/rfid`; um Raspberry Pi na mesma LAN não é automaticamente suficiente. Se algo falhar, use **Login** com **E-mail ou usuário** e **Senha**.

## 3. Início

Em **Início**, o botão **Novo empréstimo** do topo abre o formulário de empréstimo. **Ações rápidas** leva a **Novo empréstimo**, **Devoluções**, **Dashboard** e **Ocorrências** (no celular, em grade 2×2).

![Início com Ações rápidas e os quatro cartões de Operações agora](manual/pt/02-inicio.png)

**Operações agora:** quatro cartões; cada um abre o painel correspondente.

- **Em aberto:** empréstimos ainda não devolvidos, com **Mais antigo** (horário do empréstimo mais antigo) e **Agendados hoje** (agendamentos de hoje que ainda não expiraram). Quando há agendamentos cuja janela terminou sem retirada, aparece também **Agendamentos expirados**, em laranja: são pendências para um administrador resolver em **Devoluções → Agendamentos** (seção 5). Agendamentos não entram no número principal. Abre **Devoluções**.
- **Disponíveis:** unidades disponíveis de um total de unidades, com **Emprestadas agora**. Equipamentos desativados em **Cadastros** não entram nesses números. Abre o **Dashboard**.
- **Ocorrências:** ocorrências abertas, separadas em **Quebrados**, **Em manutenção** e **Observações**. Abre **Ocorrências**.
- **Estoque:** modelos em alerta (**Esgotado** ou com poucas unidades disponíveis), pelas mesmas regras do **Dashboard**; mostra **Tudo certo** quando não há nenhum. Abre o **Dashboard**.

Números em vermelho indicam quebra ou falta de estoque; em laranja, algo que pede atenção. **Atualizado às** indica a última atualização dos números, que acompanham a atualização automática abaixo.

**Atualização automática:** a tela se atualiza sozinha enquanto está aberta (a cada 30 segundos quando há mudanças, com intervalos maiores, até 5 minutos, quando nada muda), assim que você volta para o app ou para a aba e, para administradores, quando chega uma notificação. Depois de 10 minutos sem uso (sem mouse, teclado ou toque), a atualização pausa para economizar recursos e volta na hora em que você mexe na tela. Não é preciso recarregar a página.

## 4. Novo empréstimo

No menu, o painel se chama **Emprestar**; o título da tela é **Novo empréstimo**. Requer **Editor** ou **Administrador**; convidados veem o aviso "Faça login para registrar alterações." antes do formulário.

![Novo empréstimo com dois itens adicionados e o Resumo do empréstimo ao lado](manual/pt/03-novo-emprestimo.png)

1. Em **Dados do empréstimo**, selecione o **Responsável** e confira o **Solicitante** (vem com **Aluno**; troque pelo nome do aluno se souber; para usuários logados, o campo sugere nomes já usados).
2. Confira **Data e hora** (início da retirada). O campo é preenchido automaticamente; clique nele se precisar escolher outra data ou horário.
3. Em **Itens do empréstimo**, escolha **Equipamento**, informe **Qtd.** e clique em **Adicionar**. Repita para cada modelo; os itens aparecem em **Itens adicionados** como chips compactos, com o ícone do equipamento e só o modelo em uma linha (a categoria aparece ao passar o mouse e para leitores de tela).
4. Se necessário, preencha **Observação (opcional)**.

O **Resumo do empréstimo**, ao lado do formulário (no celular, com o botão de registrar fixo na parte de baixo da tela), mostra o que já foi preenchido; o que ainda falta aparece em laranja, com um ícone (por exemplo, **Falta escolher** no responsável).
5. Clique em **Registrar empréstimo** (ou Ctrl+Enter). Quando **Data e hora** está no futuro, o botão mostra **Agendar**.

**Atalhos:** **/** leva à busca da tela aberta (o campo de busca mostra a tecla **/** no computador); Ctrl+Enter registra o empréstimo (lembrete abaixo do botão). A lista completa fica em **Ajuda › Atalhos do teclado**. **Adicionar** só habilita depois de escolher o equipamento, e Enter também adiciona.

**Agendamentos:** uma retirada com data e hora mais de 5 minutos no futuro vira um **agendamento** (status **Agendado**), com até 15 dias de antecedência. Ao enviar uma data futura, abre a janela de agendamento **Gostaria de agendar o uso desses equipamentos?**, com um aviso de que os equipamentos ficarão reservados e os campos **Início do agendamento** (a data escolhida) e **Devolução prevista** (início mais 1 hora, posterior ao início, janela de até 15 dias). **Agendar** confirma; **Cancelar** volta ao formulário sem registrar nada. Empréstimos imediatos não pedem devolução prevista: o sistema considera o fim do dia atual. Na conta de professor, a devolução prevista vem de **Devolver até** (veja abaixo).

**Sem unidades disponíveis agora:** se o pedido não cabe no estoque disponível neste momento, mas cabe na capacidade total do modelo, a mesma janela de agendamento abre com o título **O número de equipamentos solicitado não está disponível. Gostaria de realizar um agendamento?**, já com o próximo horário livre em **Início do agendamento**. Acima da capacidade total, aparece o erro habitual de estoque insuficiente.

Equipamentos desativados em **Cadastros** não aparecem na lista. Na lista **Equipamento**, cada modelo mostra "(N disponíveis)" no momento; um modelo só fica desabilitado quando a capacidade total dele já está toda usada. A **Qtd.** pode chegar até a capacidade do modelo (total, menos os quebrados e as manutenções abertas); quando passa do que está livre agora, um aviso "só X disponíveis agora" aparece no próprio campo. A **Observação** tem contador de caracteres (0/250).

O formulário exige pelo menos um item. A UI e o backend verificam a disponibilidade em uma operação transacional; se a quantidade não couber na janela pedida, o registro não é criado. Ao concluir uma retirada imediata, a quantidade disponível é reduzida.

**Reservas por janela de horário:** cada agendamento reserva unidades entre a retirada e a devolução prevista. Agendamentos que não se sobrepõem dividem as mesmas unidades: com 20 notebooks, 15 reservados das 10:30 às 11:20 e outros 15 das 14:00 às 15:00 cabem juntos. Empréstimos abertos ocupam unidades até a devolução prevista; empréstimos atrasados, ou antigos sem devolução prevista, continuam ocupando até a devolução. Unidades reservadas não podem ser emprestadas imediatamente a outra pessoa. Um agendamento não altera o contador **Disponíveis** do estoque; só a confirmação da retirada altera.

Enquanto **Data e hora** não for alterada, o campo acompanha o relógio do servidor e o registro usa a hora do servidor no momento do salvamento. Se você alterar o campo, o horário escolhido é mantido. Datas com mais de 5 minutos no futuro viram agendamento, desde que dentro do prazo de 15 dias.

### Empréstimo pela conta de professor

Na conta de professor, **Responsável** e **Solicitante** não aparecem: o empréstimo é registrado no nome do professor. Em seu lugar, **Devolver até** pede até quando os equipamentos serão usados:

![Novo empréstimo na conta de professor, com Devolver até em 2 aulas e o Resumo do empréstimo](manual/pt/16-professor-emprestimo.png)

- **1 aula**, **2 aulas** (padrão) ou **3 aulas**: cada botão mostra o horário de devolução ("até 15:30"). A contagem segue as aulas do turno a partir da retirada: a aula em andamento é a primeira, e o intervalo não conta como aula.
- **Outro horário**: abre o calendário para escolher a hora. O limite é a última aula do dia do empréstimo ou da reserva.
- Quando o turno não tem aulas suficientes, as opções que não cabem ficam desativadas; sem aulas restantes no dia, o formulário avisa "Não há mais aulas hoje: escolha outro horário."

O **Resumo do empréstimo** mostra a devolução escolhida. Com **Data e hora** no futuro, o empréstimo vira agendamento, e as aulas passam a contar a partir do início escolhido. A grade usada (de início, manhã 07:00–12:20, tarde 13:00–18:20 e noite 19:00–22:40, com os intervalos) é a que o Administrador mantém em **Cadastros → Horários** (seção 8). As aulas seguem o fuso da escola, mesmo em um aparelho com outro fuso.

### Limites de reserva do professor

- A reserva começa e termina no mesmo dia escolar.
- No máximo 5 reservas futuras por conta.
- No máximo 40 unidades de cada modelo por vez. Vale também para o empréstimo na hora e para a edição dos itens.

Precisa de mais? Peça à equipe.

## 5. Devoluções

1. Abra **Devoluções**. A tela tem duas abas, cada uma com seu contador: **Em andamento** (empréstimos abertos) e **Agendamentos** (veja a subseção abaixo).
![Devoluções, aba Em andamento, com um empréstimo em devolução parcial no topo](manual/pt/04-devolucoes.png)

2. Na aba **Em andamento**, clique em uma linha/cartão para abrir **Detalhes do empréstimo**. Confira **Responsável**, **Solicitante**, itens e eventual observação.
3. Para corrigir os itens antes da devolução, use **Editar itens** (o lápis ao lado de **Itens emprestados**). Selecione **Equipamento**, informe **Quantidade**, clique em **Adicionar**, remova itens quando necessário e conclua com **Salvar alterações**. Deve permanecer pelo menos um item. Depois de 24 horas do registro, só um Administrador diminui quantidades; para os demais, use a devolução parcial.
4. Clique em **Devolver** na lista ou em **Confirmar devolução** no painel.
5. Revise a janela **Confirmar devolução**, ajuste **Itens devolvidos** se só uma parte voltou e clique em **Confirmar devolução**; **Cancelar** fecha sem concluir.

![Detalhes do empréstimo aberto ao lado da lista, com os itens e os botões Confirmar devolução, Estender prazo, Devolver com problema e Excluir empréstimo](manual/pt/05-detalhe-emprestimo.png)

O cartão de cada empréstimo tem o botão **Detalhes** (também acessível pelo teclado). Usuários autenticados veem em **Detalhes** quem registrou e quem devolveu o empréstimo. Use o campo de busca (solicitante, responsável, equipamento e quem registrou) e a ordenação, um controle de dois botões **Mais antigos** / **Mais recentes**, para localizar um empréstimo. No celular, o campo de busca ("Buscar solicitante, equipamento…") ocupa a largura toda. Sem resultados, a tela diz "Nenhum resultado para x" e oferece **Limpar busca** ou **Limpar filtros**.

**Devolver vários de uma vez:** marque a caixa ao lado do botão **Devolver** em cada empréstimo. Uma barra mostra quantos estão selecionados, com **Limpar seleção** e **Devolver selecionados**; depois de confirmar, tudo o que está pendente nesses empréstimos volta ao estoque.

Os itens retornam à quantidade disponível depois da confirmação. **Data e hora da devolução** é preenchido automaticamente e pode ser editado; ao confirmar, a UI envia o timestamp ISO com offset selecionado, que o backend valida e persiste. Clientes antigos que não enviem esse campo continuam usando o horário atual do servidor.

Se **Data e hora da devolução** não for alterada, o registro usa a hora do servidor no momento da confirmação. A devolução não pode ser anterior à retirada do empréstimo, e datas com mais de 5 minutos no futuro não são aceitas.

### Empréstimos de outras pessoas e Estender prazo

Na conta de professor, a lista mostra todo o equipamento em uso, mas só os empréstimos do próprio professor têm nomes e ações. Os de outras pessoas trazem **Não visível** no lugar dos nomes e o estado **Em uso** (ou **Reservado**, na aba **Agendamentos**), sem botões. Assim o professor sabe o que está ocupado sem ver quem pegou.

![Devoluções na conta de professor: um empréstimo de outra pessoa como Não visível e Em uso, e os detalhes de um empréstimo próprio com Estender prazo](manual/pt/17-professor-devolucoes.png)

Em **Detalhes do empréstimo**, a linha "devolver até" mostra a devolução prevista. **Estender prazo** abre uma janela com **+1 aula**, **+2 aulas**, **+3 aulas** e **Outro horário**, contados a partir do prazo atual; **Estender** confirma. O botão aparece para quem pode alterar o empréstimo (o professor, nos próprios; a equipe, em todos).

![Janela Estender prazo com as opções em aulas a partir da devolução prevista](manual/pt/18-estender-prazo.png)

O sistema recusa estender quando o novo horário invade uma reserva desses equipamentos ("Não dá para estender até esse horário: há uma reserva para estes equipamentos.") e, na conta de professor, quando passa da última aula do dia ("A devolução precisa ser até a última aula do dia."). Só empréstimos em andamento podem ser estendidos.

### Excluir um empréstimo registrado por engano

No painel **Detalhes do empréstimo**, **Excluir empréstimo** apaga um empréstimo em andamento que foi registrado por engano. As unidades voltam ao contador **Disponíveis** e o empréstimo sai do histórico. Se os equipamentos voltaram, use **Devolver**: a devolução mantém o histórico.

- **Editor:** até 24 horas depois do registro (ou da retirada, no caso de um agendamento retirado). Depois disso, o botão não aparece.
- **Administrador:** a qualquer momento.

Empréstimos já devolvidos não podem ser excluídos.

### Agendamentos

Na aba **Agendamentos**, a ordenação passa a ser **Mais próximos primeiro** / **Mais distantes primeiro**. Cada linha mostra o responsável, os itens e, em **Quando**, o dia (**Hoje** ou a data) e a janela agendada. Abaixo do horário, um selo indica a situação:

- **Sem selo:** a retirada ainda não começou. Enquanto não pode ser confirmada, a linha diz **Retirada liberada a partir de** e o horário.
- **Atrasado** (vermelho): o horário de início já passou e a retirada não foi confirmada, mas a janela ainda está aberta.
- **Expirado** (laranja): a janela terminou sem retirada confirmada. O sistema nunca encerra o agendamento sozinho, porque o equipamento pode ter saído sem confirmação; ele fica como pendência até um administrador resolver. As unidades de um agendamento expirado não ficam reservadas.

![Aba Agendamentos com um agendamento Expirado, um Atrasado e um para amanhã](manual/pt/06-agendamentos.png)

Ações (botão principal da linha; as demais no menu **⋯**):

1. **Confirmar retirada:** habilitada a partir de 30 minutos antes do início e até o fim da janela. Registra a hora real da retirada; o histórico mostra, por exemplo, "Agendado para 10:30 · Retirado às 10:50". O agendamento passa a ser um empréstimo em andamento e as unidades saem do contador **Disponíveis**. Se alguma unidade ainda não foi devolvida, a confirmação falha e a mensagem lista os empréstimos pendentes. A retirada antecipada também é recusada quando outra reserva usa essas unidades antes do seu horário.
2. **Resolver** (só **Administrador**, agendamentos expirados): abre **Resolver agendamento expirado**. Escolha o que aconteceu e escreva a **Observação** (obrigatória, de 5 a 500 caracteres):
   - **Não retirado:** ninguém levou o equipamento. O agendamento é encerrado com o status **Não retirado** e continua no histórico, com a observação.
   - **Retirado sem confirmação:** o equipamento saiu. Informe o **Horário real da retirada** (de 30 minutos antes do início até agora); o agendamento vira empréstimo em andamento a partir desse horário e as unidades saem de **Disponíveis**. Se alguma unidade ainda não voltou de outro empréstimo, o sistema recusa e lista os empréstimos pendentes.

   Para Editores, **Resolver** aparece desativado, com o aviso "Só administradores resolvem agendamentos expirados."

   ![Janela Resolver agendamento expirado com Não retirado escolhido e a observação preenchida](manual/pt/07-resolver-expirado.png)
3. **Excluir agendamento** (menu **⋯**): só para um agendamento feito por engano; remove o registro de forma definitiva. Quando a pessoa não veio, use **Resolver → Não retirado**, que mantém o registro. Um agendamento **Não retirado** não pode ser excluído.

Um agendamento não pode ser devolvido; é preciso confirmar a retirada antes. Para mudar horário ou itens, use **Editar agendamento** (abaixo).

### Editar um empréstimo ou um agendamento

**Editar dados** (o lápis ao lado do **Responsável**, nos detalhes) corrige **Responsável**, **Solicitante** e **Observação** sem excluir o registro. O Editor tem 24 horas depois do registro; o Administrador, qualquer momento. Na conta de professor o botão vale só para os próprios empréstimos e muda apenas a observação (**Editar observação**).

![Janela Editar dados com Responsável, Solicitante e Observação](manual/pt/20-editar-dados.png)

**Editar agendamento** (nos detalhes de um agendamento que não expirou) muda o **Início do agendamento**, a **Devolução prevista**, as quantidades e os itens (**Adicionar equipamento**). Cada item mostra quantos estão livres naquele horário, por exemplo "19 de 57 livres". Clique em **Salvar alterações**. A reserva mantém o lugar: o sistema confere a disponibilidade sem contar a própria reserva.

![Janela Editar agendamento com os horários, os itens e as unidades livres](manual/pt/21-editar-agendamento.png)

### Devolver com problema

Quando um equipamento volta com defeito, a devolução e a ocorrência são registradas juntas.

1. Nos detalhes do empréstimo, clique em **Devolver com problema** (ou, dentro da janela de devolução, em **Registrar problema**).
2. Em **Unidade com problema**, escolha **Equipamento**, **Número** (opcional), **Tipo**, **Problema** e **Descrição**.
3. Havendo mais de uma unidade, clique em **Outra unidade com problema**.
4. Clique em **Confirmar devolução**.

As unidades com problema ficam fora do estoque até a ocorrência ser resolvida (seção 7), e a ocorrência mostra com quem o equipamento estava. Enquanto ela estiver aberta, a devolução não pode ser desfeita.

![Janela Confirmar devolução com uma unidade com problema descrita](manual/pt/22-devolver-problema.png)

### Retiradas com data passada

Uma retirada pode ser registrada com data anterior: o professor até 24 horas, o Editor até 7 dias e o Administrador sem limite.

## 6. Dashboard

O **Dashboard** apresenta os cartões **Total**, **Disponíveis**, **Emprestados**, **Em manutenção** e **Quebrados**, sem texto de porcentagem. No celular, os cartões são mais estreitos: **Total** fica em uma linha própria e os demais em grade 2×2.

![Dashboard, aba Estoque, com um modelo esgotado e um desativado](manual/pt/08-dashboard-estoque.png)

- Na aba **Estoque**, consulte por modelo as colunas **Total**, **Disponível**, **Emprestados**, **Em manutenção** e **Quebrado** (no celular, em grade dentro de cada cartão); o selo **Esgotado** aparece quando não há unidade disponível e **Estoque baixo** quando 10% ou menos do total (no mínimo 1 unidade) está disponível. Equipamentos desativados aparecem esmaecidos, com o selo **Desativado**, e não entram nos totais dos cartões. Clique em uma linha para abrir os detalhes somente leitura da categoria.
- Na aba **Histórico**, veja empréstimos registrados, datas, itens e status. Agendamentos aparecem com o selo **Agendado**; os que passaram da janela sem retirada aparecem como **Expirado** (laranja), e os resolvidos como não retirados, como **Não retirado**. O detalhe mostra a retirada agendada e a retirada real, a devolução prevista e, quando houver, a observação da resolução. No Modo Convidado, os campos de identificação/observação ficam mascarados ou indisponíveis; usuários autenticados veem os dados conforme sua autorização. Clique em **Detalhes** quando disponível. Usuários autenticados também veem a autoria (quem registrou e quem devolveu); Convidados nunca recebem esses dados. Registros que já existiam antes de a autoria ser registrada não mostram a linha (em vez de "Registrado por —"). Os detalhes do estoque mostram quem cadastrou e alterou o equipamento. No celular, os cartões do Histórico têm hierarquia mais clara (título, status e detalhes separados, como nos cartões de **Estoque**). Na primeira carga, o Dashboard exibe esqueletos de carregamento e contadores "—"; se a carga falhar, aparece um erro no painel com **Tentar novamente**.
![Dashboard, aba Histórico, com os filtros de status e período](manual/pt/09-dashboard-historico.png)

- **Atalhos:** nos detalhes de um registro, as setas **↑** e **↓** passam para o registro anterior ou o próximo, e **/** leva à busca.
- Use o campo **Buscar por informações...**. Em **Estoque**, a busca considera a categoria; em **Histórico**, considera número, solicitante e responsável.
- **Filtros do Histórico:** o Histórico carrega 50 empréstimos por vez; use **Carregar mais** e acompanhe **Mostrando N empréstimos** (vale também para Convidados). Os chips de status (**Todos**, **Abertos**, **Agendados**, **Devolvidos**, **Não retirados**) e de período (**Hoje**, **7 dias**, **Este mês**, **Tudo**) combinam com a busca, que para usuários logados é feita no servidor sobre todo o histórico. **Limpar filtros** volta à visão completa.
- Na aba **Estoque**, o botão **Exportar** baixa imediatamente um CSV do estoque atual. Na aba **Histórico**, **Exportar** leva ao painel **Exportar**, onde há mais opções.

### Conferência

A aba **Conferência** compara o que o sistema diz com o que está na prateleira. Aparece para Editores e Administradores, não para professores nem convidados.

1. Clique em **Conferir estoque**. Escolha uma categoria ou deixe **Todas as categorias**.
2. Conte só o que está na prateleira e digite o número de cada modelo. Se bater com o **No sistema**, use o botão de confirmação ao lado. Abaixo do nome, a tela mostra quantas unidades estão emprestadas, em manutenção ou quebradas, para ajudar a explicar uma diferença.
3. Clique em **Revisar**. A tela lista só as diferenças ("Faltam 2", "Sobra 1").
4. O Administrador pode marcar **Corrigir o total** em cada diferença; sem marcar, ela fica só registrada. O Editor registra, sem corrigir.
5. Clique em **Salvar conferência**.

![Conferência com modelos contados e uma diferença](manual/pt/33-conferencia.png)

- Não precisa contar tudo de uma vez: **Continuar depois** guarda a contagem neste aparelho.
- Se alguém emprestar ou devolver durante a contagem, o modelo mostra "O estoque mudou. Conte de novo.", e nada é salvo até você contar esse modelo outra vez.
- A correção respeita as reservas já marcadas: um total que não atenda a elas é recusado, com o nome do modelo.
- As conferências anteriores ficam na mesma aba, com data, autor e diferenças, e podem ser exportadas (seção 9).

O estoque exibido é derivado de empréstimos abertos e ocorrências de manutenção/quebra; agendamentos só passam a contar quando a retirada é confirmada. Consulte **Ocorrências** para registrar ou resolver uma ocorrência antes de interpretar os números.

## 7. Ocorrências

O painel **Ocorrências** separa os registros nas abas **Observação**, **Manutenção**, **Quebrado** e **Resolvidos**. Os cartões de resumo mostram registros em aberto. Os cartões dos registros separam título, status e detalhes, como os cartões de **Estoque**. Usuários autenticados veem quem criou, alterou e resolveu cada registro. **Saiba mais** abre este manual. Se a carga falhar, o painel mostra um erro com **Tentar novamente**.

![Ocorrências, aba Observação, com os registros em aberto](manual/pt/10-ocorrencias.png)

### Criar ou editar um registro

1. Clique em **Registrar ocorrência** e escolha **Observação**, **Manutenção** ou **Quebrado**.
2. No formulário, selecione **Categoria** e **Modelo**, informe **Número**, escolha o **Problema** e, se quiser, preencha **Descrição**; se ficar vazia, o sistema registra “—”. Os tipos de problema disponíveis incluem **Tela**, **Áudio**, **Bateria**, **Cabo**, **Touch**, **Teclado**, **Botão**, **Carcaça** e **Outro**.
3. Clique em **Salvar**. Para uma linha existente, selecione-a, clique em **Editar**, ajuste os campos e salve. Os campos obrigatórios mostram o erro no próprio campo, e salvar, resolver e excluir ignoram cliques duplos.

Ao escolher o **Modelo**, a **Categoria** é preenchida sozinha, e o campo **Número** sugere os números já registrados para o modelo. Clicar em uma linha abre o menu dela (**Resolver**, **Editar**, **Excluir**). Um problema achado na devolução é registrado na própria devolução, em **Devolver com problema** (seção 5).

As abas e os menus de **Ocorrências** funcionam pelo teclado: setas e Home/End para navegar e Esc para fechar.

O mesmo **Número** não pode ter duas ocorrências abertas de **Manutenção** ou **Quebrado** no mesmo modelo, e equipamento desativado não recebe essas ocorrências. Ao editar um registro, o campo **Tipo** permite mudar, por exemplo, uma Observação para Manutenção. Uma ocorrência aberta na devolução mostra **Voltou com** e o nome de quem estava com o equipamento.

**Observação** é uma anotação e não altera o estoque. **Manutenção** retira a quantidade afetada de disponíveis até a resolução. **Quebrado** também retira de disponíveis e incrementa a contagem de quebrados. Registrar uma **Manutenção** ou um **Quebrado** nunca falha por causa de agendamentos: se as unidades afetadas fazem falta a agendamentos futuros, o sistema mostra um aviso com a lista dos agendamentos que não cabem mais.

### Resolver e excluir

1. Selecione uma ocorrência em **Manutenção** ou **Quebrado** e clique em **Resolver**.
2. Um **Administrador** escolhe o que aconteceu: **Consertado** (a unidade volta a ficar disponível) ou **Dar baixa** (sem conserto: a unidade sai do total do estoque). Para **Editores**, a ocorrência é sempre resolvida como consertada. Preencha **Medidas tomadas** e clique em **Confirmar resolução** (ou **Dar baixa**). O registro passa para **Resolvidos**; com baixa, ele mostra o selo **Baixa**.

   Para resolver várias de uma vez, marque a caixa de cada linha e use **Resolver selecionadas** na barra que aparece; as **Medidas tomadas** valem para todas.
3. Para remover definitivamente uma ocorrência, abra o menu da linha, clique em **Excluir** e confirme. Essa ação é irreversível e restrita a **Administrador**.

![Janela Resolver registro com Dar baixa escolhido](manual/pt/23-resolver-baixa.png)

Criar, editar e resolver exigem autenticação (**Editor** ou **Administrador**). O backend também aplica essas regras; a UI não deve ser usada como mecanismo de segurança.

## 8. Cadastros (Administrador)

**Cadastros** é administrativo. A tela tem seis abas, **Equipamentos**, **Responsáveis**, **Usuários**, **Categorias**, **Horários** e **Atividade**, e cada uma tem endereço próprio (por exemplo, `#app/cadastros/categorias`). Nas quatro primeiras, há a busca, o botão **Novo …** e a lista. Cada linha tem à direita **Editar** e **Desativar** (ou **Reativar**); ações raras ficam no menu **⋯**. Itens desativados ficam esmaecidos, com o selo **Desativado** (ou **Inativo**, em pessoas). Nenhum cadastro é apagado: desativar mantém o histórico.

![Cadastros, aba Equipamentos, com Editar e Desativar em cada linha e um modelo desativado](manual/pt/11-cadastros-equipamentos.png)

**Editar** e **Novo …** abrem o formulário no lugar da lista, com **Voltar**, um título e o nome do registro; **Salvar** fica fixo no rodapé (acima do teclado do celular). **Voltar**, Esc ou salvar retornam à lista, mantendo a busca e a posição de rolagem. Cada linha mostra o ícone ou avatar, o nome com os selos, uma linha secundária (categoria e disponibilidade, cargo ou e-mail) e a autoria (**Criado por**, **Cadastrado por**, **Atualizado por**, só quando houver autor registrado). A lista não rola para os lados no celular.

- **Equipamentos:** **Categoria**, **Modelo** e **Quantidade**. **Editar** muda o **Modelo** (o nome) e o **Novo total**. O total não pode ficar abaixo das unidades em uso, nem deixar agendamentos futuros sem unidades suficientes. O nome não pode repetir o de outro modelo da mesma categoria (sem diferenciar maiúsculas, minúsculas e espaços). O nome novo aparece também nos empréstimos antigos, o que serve para corrigir um erro de digitação; se o modelo foi trocado por outro, cadastre um novo e desative o antigo.

  ![Editar equipamento com os campos Modelo e Novo total](manual/pt/12-editar-equipamento.png)

  **Desativar** tira o modelo de **Novo empréstimo**, dos agendamentos e dos totais do **Dashboard** e do **Início**; o histórico continua igual e **Reativar** o traz de volta. O sistema recusa desativar enquanto houver unidades emprestadas ou agendadas (inclusive agendamentos expirados ainda não resolvidos) ou ocorrências de **Manutenção** ou **Quebrado** abertas.
- **Responsáveis:** **Nome** e **Cargo**. O nome não pode repetir o de outro responsável. Podem ser editados, desativados e reativados; responsáveis inativos não aparecem em **Novo empréstimo**, mas os empréstimos antigos continuam no histórico. O sistema recusa desativar quem tem empréstimo ou agendamento pendente, e avisa quando a pessoa ainda tem uma conta ativa.
- **Usuários:** **Nome**, **E-mail ou usuário**, **Senha (opcional)** e **Nível de acesso** (**Administrador** ou **Editor**). Com a senha em branco, a pessoa recebe um convite por e-mail (veja a subseção abaixo). Nome, nível de acesso e login podem ser editados, e o usuário pode ser desativado ou reativado (com confirmação); usuários desativados mostram o selo **Inativo**, e logins que não são e-mails válidos mostram o selo laranja **Sem e-mail** (sem e-mail, a recuperação de senha não funciona). **Reenviar convite**, **Redefinir senha** e **Cartão de acesso** ficam no menu **⋯** da linha; o selo **Cartão vinculado** aparece quando há cartão. Você não pode desativar nem rebaixar a própria conta, nem remover o último administrador ativo.

  **Professor vinculado** transforma o usuário em conta de professor (seção 2): escolha o cadastro de **Responsável** do professor, com o **Nível de acesso** **Editor**. **Nenhum (conta da equipe)** mantém a conta normal. Cada responsável fica ligado a uma única conta, e o sistema recusa a combinação com **Administrador** ("Conta de professor precisa ter o nível Editor."). Na lista, a conta mostra o selo **Professor**.

  ![Editar usuário com o nível Editor e o campo Professor vinculado preenchido](manual/pt/19-usuario-professor.png)
- **Categorias:** **Nome da categoria**, com o ícone dos equipamentos daquela categoria. **Editar** renomeia (o nome não pode repetir o de outra, sem diferenciar maiúsculas e espaços). **Desativar** tira a categoria do campo **Categoria** ao cadastrar equipamento e só é possível quando ela não tem equipamento ativo.

No menu **⋯** de um usuário, **Cartão de acesso** abre a tela de vínculo. Depois do vínculo, use **Gerar novo token** (substitui o atual), **Copiar token** quando disponível ou **Revogar cartão**. O token é sensível: não o publique nem o inclua em relatórios.

### Convite por e-mail e lista de professores

Ao criar um usuário sem senha, o eduAssets envia um convite para o e-mail informado. A pessoa abre o link e cria a própria senha; o link vale 7 dias e deixa de funcionar se a conta for desativada. Enquanto isso, a lista mostra **Convite pendente**, e o menu **⋯** oferece **Reenviar convite**. O convite exige e-mail configurado na instalação; sem ele, informe uma senha.

![Novo usuário com o campo Senha (opcional) em branco](manual/pt/25-novo-usuario.png)

![Aba Usuários com um convite pendente e o menu com Reenviar convite](manual/pt/24-usuarios-convite.png)

Para criar várias contas de professor de uma vez:

1. Na aba **Usuários**, clique em **Adicionar lista de professores**.
2. Escreva um professor por linha, com nome e e-mail (dá para colar de uma planilha; até 60 por vez).
3. Clique em **Criar contas e convidar**.
4. Confira o resultado. Se alguma linha falhou, clique em **Corrigir os que faltaram**, ajuste e envie de novo.

Cada linha cria o cadastro de **Responsável**, a conta de professor e o convite.

![Adicionar lista de professores com três linhas preenchidas](manual/pt/26-lista-professores.png)

![Resultado da lista: duas contas criadas e uma recusada, com o botão Corrigir os que faltaram](manual/pt/27-lista-resultado.png)

### Horários

A aba **Horários** guarda o início e o fim de cada aula, por turno. Esses horários definem os botões **1 aula**, **2 aulas** e **3 aulas** da conta de professor, o limite no fim do dia e a hora do resumo de fim de turno.

![Cadastros, aba Horários, com as aulas da manhã, da tarde e da noite](manual/pt/32-horarios.png)

- Digite só os números: `0750` vira `07:50`. O intervalo é o espaço entre o fim de uma aula e o início da seguinte.
- Use **Adicionar aula** ou o **X** da linha para mudar a quantidade (até 12 por turno), e a chave ao lado do nome para desligar um turno. Pelo menos um turno fica ligado.
- **Salvar horários** vale para os próximos empréstimos. Os que já existem mantêm o prazo. Se alguma reserva de professor terminar depois da nova última aula, a tela diz quantas são e pede confirmação; nenhuma é cancelada.
- **Restaurar horários padrão** volta aos horários originais; falta salvar para valer.

A grade é a mesma de segunda a sexta. Só Administradores veem a aba, e cada mudança fica em **Atividade**.

### Atividade

A aba **Atividade** mostra quem fez o quê e quando, do mais novo para o mais antigo: empréstimos, devoluções, ocorrências, cadastros, conferências, horários e acessos, com o que mudou (quantidades, datas e situação). Os textos digitados, como observações, não são guardados nesse registro. Filtre por **Tipo**, **Quem fez** e **Período**, e use **Carregar mais**. Só Administradores veem a aba.

![Cadastros, aba Atividade, com os filtros Tipo, Quem fez e Período](manual/pt/28-atividade.png)

**Redefinir senha**, no menu **⋯** de cada usuário, abre a tela para definir uma senha temporária. Preencha **Nova senha** e **Confirmar nova senha**: são exigidos pelo menos 12 caracteres, com letra maiúscula, letra minúscula, número e símbolo (máximo de 72 bytes). Ao confirmar, todas as sessões abertas do usuário são encerradas, a conta recebe um aviso por e-mail e a ação é registrada na auditoria. Entregue a senha temporária por um canal seguro e oriente o usuário a trocá-la em **Minha conta**. Para a sua própria conta, use **Minha conta**.

As listas de **Cadastros** têm busca e, para quem está autenticado, mostram quem criou cada registro.

## 9. Exportar

Abra **Exportar** e escolha um dos cartões:

![Exportar com Tipo de dados, Período, Formato e o Resumo da exportação](manual/pt/13-exportar.png)

| Tipo de dados na UI | Workflow confirmado |
| --- | --- |
| **Empréstimos e devoluções** | Informe **Data inicial** e **Data final**; o mês atual vem selecionado por padrão. O período filtra os registros pela data de retirada do empréstimo e a exportação inclui todos os empréstimos do período, mesmo que sejam mais de 50. |
| **Equipamentos** | O relatório representa o estado atual do inventário. Use **Selecionar todos** ou marque equipamentos individualmente; selecione pelo menos um. |
| **Conferências de estoque** | Informe **Data inicial** e **Data final**. Cada linha traz a data, quem conferiu, o modelo, o esperado, o contado, a diferença e o total antes e depois da correção. Aparece para Editores e Administradores. |
| **Relatório de uso** | Resumo de um período (veja a subseção abaixo). Aparece para Editores e Administradores; não aparece para professores nem convidados. |

Depois:

1. Escolha em **Formato de exportação**: **CSV**, **Excel** ou **PDF**.
2. Opcionalmente, escreva uma nota em **Observação**; ela aparece no relatório.
3. Revise **Resumo da exportação** e clique em **Exportar dados**.

Com login, as exportações incluem **Registrado por** e **Devolvido por** (empréstimos) e **Criada por** (ocorrências).

Na exportação de **Empréstimos e devoluções**, as colunas **Agendado para** e **Devolução prevista** foram incluídas. Os títulos, as colunas e o status saem no idioma da tela.

Formatos confirmados: `.csv`, `.xlsx` (Excel) e `.pdf`. O CSV e o Excel usam a tabela principal e, quando aplicável, seções de ocorrências; o PDF gera o relatório equivalente. Se nenhum registro atender aos filtros, a exportação é recusada com uma mensagem em vez de criar um arquivo vazio.

### Relatório de uso

Escolha **Relatório de uso**, informe **Data inicial** e **Data final** (até um ano) e o formato **Excel** ou **PDF**; depois clique em **Exportar dados**. O arquivo traz os totais (empréstimos, unidades, atrasos, não retirados, duração média), as ocorrências e baixas, e o uso por modelo, por responsável e por horário. Serve para justificar compra e manutenção. Sem empréstimos no período, nenhum arquivo é gerado.

![Exportar com Relatório de uso escolhido](manual/pt/29-relatorio-uso.png)

## 10. Configurações

Em **Configurações**:

![Configurações com Aparência, Idioma e Notificações](manual/pt/14-configuracoes.png)

- **Aparência → Tema:** escolha **Claro**, **Escuro** ou **Sistema**.
- **Idioma / Language:** escolha **Português** ou **English**; a interface troca de idioma imediatamente.
- **Notificações:** ativação por dispositivo, para administradores e professores (veja a subseção abaixo).

Tema e idioma são aplicados imediatamente e salvos como preferências deste navegador; não há botão de salvar.

### Sessão (Editores)

Em **Configurações → Sessão**, o Editor pode ativar **Encerrar sessão por inatividade** e escolher o tempo (15, 30 ou 60 minutos). Vem desligado por padrão, vale só neste navegador e, antes de sair, um aviso permite **Continuar conectado**. Para Administradores (30 minutos) e professores (60 minutos), o limite é sempre aplicado; o professor pode escolher um tempo menor.

### Notificações push

Administradores e professores podem receber notificações do sistema, no computador ou no celular, mesmo com o app fechado. Contas **Editor** que não são de professor não recebem. Cada aparelho é ativado separadamente.

**Administradores** são avisados quando outra pessoa registra um **empréstimo**, um **agendamento**, uma **devolução** ou uma **ocorrência** (agendamentos seguem a preferência de **empréstimos**), e recebem o **Resumo do turno**: no fim de cada turno, de segunda a sexta, o que ainda está em uso ou atrasado (só quando há algo fora).

**Professores** recebem **Lembretes de reserva e devolução** dos próprios empréstimos: 15 minutos antes de uma reserva começar, 10 minutos antes do horário de devolver e quando a devolução atrasa.

![Configurações do professor, com o interruptor Lembretes de reserva e devolução](manual/pt/30-professor-lembretes.png)

Para ativar:

1. Clique em **Ativar notificações** no banner no topo do app ou, em **Configurações**, no cartão **Notificações**, em **Ativar notificações neste dispositivo**. **Agora não** oculta o banner por 7 dias naquele dispositivo.
2. Quando o navegador pedir, clique em **Permitir**.
3. Clique em **Enviar notificação de teste** para confirmar o recebimento.
4. Use os interruptores para escolher o que chega neste dispositivo. O administrador tem empréstimos, devoluções, ocorrências e **Resumo do turno**; o professor, **Lembretes de reserva e devolução**. Eles são aplicados imediatamente.

Para desativar neste dispositivo, clique em **Desativar neste dispositivo**.

- **Android:** o Chrome funciona diretamente.
- **iPhone e iPad:** exigem iOS 16.4 ou superior e o app instalado na tela de início. No Safari, toque em **Compartilhar → Adicionar à Tela de Início**, abra o app pelo ícone, entre na sua conta e então ative as notificações.
- **Aviso de permissão não aparece:** clique no ícone ao lado do endereço do site (sino riscado, cadeado ou configurações do site) › **Notificações** › **Permitir**. O app conclui a ativação sozinho, desde que você a tenha pedido nesta sessão ou o banner esteja visível. Se você permitir depois que o pedido sumiu, a ativação termina sozinha e o banner desaparece.
- **Mensagens de erro na ativação:** só uma ativação roda por vez (também entre abas e o app instalado) e uma falha momentânea é repetida uma vez automaticamente. Se aparecer a mensagem de que o serviço de notificações do navegador não respondeu, verifique a conexão e tente novamente em instantes. Se aparecer que o navegador recusou a chave de notificações do servidor, tente novamente e, se persistir, avise o administrador da instalação. Se o pedido de permissão foi fechado sem resposta, toque em **Ativar notificações** e escolha **Permitir**. Inscrições criadas com uma chave antiga do servidor são substituídas automaticamente.
- **Bloqueio do navegador:** no mesmo lugar, altere para **Permitir** e recarregue a página.
- **Brave:** ative **Usar serviços do Google para mensagens push** em `brave://settings/privacy`.
- **Só aparece dentro do app:** a notificação é do sistema e aparece mesmo com a aba do eduAssets em segundo plano, com outro programa à frente ou com a aba fechada (navegador aberto). Se ela só aparece dentro do app, confira o sistema operacional: no Windows, **Configurações › Sistema › Notificações** (notificações ativadas, navegador permitido e **Não incomodar** desligado); no macOS, **Ajustes do Sistema › Notificações › o navegador**.

**Conteúdo:** o título é **Novo empréstimo**, **Novo agendamento**, **Devolução registrada** ou **Nova ocorrência**. Empréstimos e devoluções mostram o solicitante, os equipamentos e quem registrou, por exemplo: *João Silva · Notebook Dell ×2, Projetor Epson ×1 · por Ana Souza*. Ocorrências mostram os equipamentos, o tipo (**Observação**, **Manutenção** ou **Quebrado**) e quem registrou. Os equipamentos aparecem como "Categoria Modelo", até três itens e depois "e mais N". A notificação nunca mostra observações, descrições, problemas, medidas tomadas nem números de patrimônio, e um pedido de ocorrência gera uma única notificação, mesmo com vários números de patrimônio. O texto está em português nesta versão e pode aparecer na tela de bloqueio. Ao tocar em uma notificação de empréstimo ou devolução, o app abre o **Dashboard** na aba **Histórico**; uma notificação de agendamento abre o painel **Devoluções**; uma notificação de ocorrência abre o painel **Ocorrências**.

**Som e alerta:** a notificação do sistema usa o som e a vibração padrão do dispositivo, pois os navegadores não permitem som personalizado. Com o app aberto e visível, ele também exibe um aviso destacado e toca um som próprio, que pode ser desligado no interruptor **Som dentro do app**. No computador a notificação permanece até ser dispensada; no Android, ela vibra.

**Inscrições:** clicar em **Sair** remove a inscrição daquele dispositivo, para que um computador compartilhado deixe de receber alertas; a expiração por inatividade não remove. Alterar a senha, ou ter a senha redefinida por um administrador, remove todas as inscrições da conta: ative as notificações novamente depois.

## 11. Segurança da conta

Abra **Minha conta** pelo menu do usuário e, no cartão **Senha**, clique em **Alterar senha**. Preencha **Senha atual**, **Nova senha** e **Confirmar nova senha**; a nova senha precisa ter pelo menos 12 caracteres, com letra maiúscula, letra minúscula, número e símbolo (máximo de 72 bytes), ser diferente da senha atual, e a confirmação deve coincidir. Os campos de senha têm um botão para mostrar ou ocultar o texto e uma lista que marca os requisitos atendidos enquanto você digita; o formulário também é enviado com Enter. Clique em **Atualizar senha** ou **Cancelar**. **Última alteração** mostra a data da última troca (**Sem registro** se não houver). A conta recebe um aviso por e-mail quando a senha muda.

A troca é permitida somente para a conta autenticada e exige a senha atual. Se a senha for perdida, use **Esqueci minha senha** na tela de entrada (seção 2) ou **Contate o administrador**, que pode redefini-la em **Cadastros → Usuários** (seção 8).

**Avisos na tela:** as notificações do app são lidas por leitores de tela, têm botão de fechar, pausam por pouco tempo ao passar o mouse e ficam na parte inferior central no celular. Todas fecham sozinhas, inclusive as de erro (após 8 segundos). Mensagens idênticas não se empilham (a repetida renova a já exibida) e no máximo 3 ficam visíveis ao mesmo tempo.

## 12. Minha conta

No menu do usuário, abra **Minha conta**; enquanto ela está aberta, o seu nome na barra lateral fica destacado como a tela ativa. O painel mostra o avatar, o nome, o nível de acesso e o login da conta, o botão **Sair**, **Sua atividade** (empréstimos em aberto, ocorrências abertas e resolvidas, e os empréstimos mais recentes), a troca de senha (seção 11) e **Aparelhos conectados**. No Modo Convidado, ações bloqueadas mostram "Faça login para registrar alterações."

![Minha conta com os dados da conta e Sua atividade](manual/pt/15-minha-conta.png)

**Aparelhos conectados → Sair de todos os aparelhos** encerra a sessão neste aparelho e em todos os outros em que a conta estiver aberta, depois de uma confirmação. Use quando deixar a conta aberta em outro lugar.

![Minha conta com os cartões Senha e Aparelhos conectados](manual/pt/31-sair-todos.png)

## 13. Referência de dados e operação da instalação

O schema atual relaciona:

- **Categoria** e **Equipamento** (modelo, total disponível e quebrado, ativo ou desativado);
- **Responsável**;
- **Usuário**, com nível **Administrador** ou **Editor**, token RFID opcional e, na conta de professor, o vínculo com um **Responsável**;
- **Empréstimo** e seus itens, com status agendado/aberto/devolvido/não retirado e a observação da resolução de um agendamento expirado;
- **Ocorrência**, com tipo observação/manutenção/quebrado e status aberto/resolvido.

A grade horária usada por **Devolver até** e **Estender prazo** (turnos, aulas e intervalos, no fuso `America/Sao_Paulo`) fica no banco e é editada em **Cadastros → Horários** (seção 8). Enquanto ninguém a edita, vale a grade padrão da API.

Quem prepara uma instância deve seguir o README e preencher valores próprios no `.env`: PostgreSQL em `DATABASE_URL`, `DIRECT_URL` quando necessário, `JWT_SECRET` forte (mínimo de 32 caracteres), `CORS_ORIGIN` fora do modo local e `VITE_API_BASE_URL` no build que não usa o proxy do Vite. Nunca coloque senhas, tokens ou segredos reais neste manual ou no repositório.

## 14. Limitações confirmadas

- **Data de devolução:** timestamp offset-aware selecionado é persistido; clientes antigos podem omitir o campo e usar o horário do servidor. Alteração da data não reescreve o histórico dos registros já existentes.
- **Agendamentos:** podem ser editados enquanto não expiram, não podem ser devolvidos antes da confirmação da retirada e só são aceitos com até 15 dias de antecedência. Um agendamento expirado não se encerra sozinho: um administrador o resolve (seção 5).
- **Conta de professor:** empréstimos e reservas terminam no mesmo dia escolar, no máximo 5 reservas futuras por conta e 40 unidades de cada modelo por vez. A grade horária é única para a escola, igual de segunda a sexta, sem feriados.
- **Cadastros:** nada é apagado; equipamentos, categorias, responsáveis e usuários são desativados. Renomear um equipamento ou uma categoria muda o nome também nos registros antigos.
- **RFID:** é opcional e depende de configuração (`RFID_BRIDGE_ENABLED`/`VITE_RFID_BRIDGE_ENABLED`), rede/loopback, ponte, dependências e hardware compatível. A mesma LAN, sozinha, não garante funcionamento.
- **Implantação:** mantenho a instância oficial em `app.eduassets.tech`, com a API em `api.eduassets.tech`. No [Guia de Hospedagem](Hospedagem.md) descrevo o backup criptografado diário com retenção, o monitoramento externo e o ensaio de restauração, e registro a data em que ativei cada item na VM.
- **Senha:** cada usuário altera a própria em **Minha conta** e pode recuperá-la por e-mail em **Esqueci minha senha** (quando a instalação tem e-mail configurado); o administrador também redefine senhas em **Cadastros → Usuários**. Convites também dependem do e-mail configurado.
- **Segurança da UI:** guestGate, permissions e os atributos `data-requires-*` orientam a interface. As permissões efetivas são as das rotas/controllers do backend.
- **Notificações push:** o texto é exibido em português nesta versão, e o som é o padrão do dispositivo, pois o navegador não permite som personalizado.
- **Granularidade do inventário:** o sistema controla quantidades por modelo/categoria, não números de série individuais.
- **Dados:** este manual não contém dados reais; use somente contas, pessoas, equipamentos e tokens autorizados pela sua instalação.

- **Nomes de alunos:** 12 meses depois de encerrado, o empréstimo perde o nome do solicitante (vira "Aluno", salvo quando é o próprio responsável), a observação e a nota da resolução. Datas, equipamentos e contagens ficam; esse registro não pode mais ser editado. A instalação pode mudar o prazo.

## 15. Solução rápida de problemas

**Não consigo criar, editar ou devolver.** Confira o papel em **Minha conta**, confirme que a sessão ainda está ativa e tente novamente. **Convidado** é somente leitura.

**O empréstimo é recusado.** Verifique **Disponíveis** no **Dashboard**; itens já emprestados ou em **Manutenção** não podem ser emprestados agora. Se o pedido não cabe no estoque livre neste momento, o formulário oferece agendar no próximo horário livre; se passa da capacidade total do modelo, o empréstimo é recusado por estoque insuficiente. Confirme também que há pelo menos um item no formulário.

**Na conta de professor, o empréstimo, a reserva ou a extensão é recusado.** "A devolução precisa ser até a última aula do dia.": escolha menos aulas. "A reserva precisa começar e terminar no mesmo dia de aula.": encurte a reserva. "Você já tem 5 reservas marcadas. Use ou exclua uma antes de marcar outra." "Professores pegam até 40 unidades de cada modelo por vez.": peça menos unidades ou fale com a equipe. "Não dá para estender até esse horário: há uma reserva para estes equipamentos.": escolha um horário mais cedo ou devolva antes da reserva. "Você só pode alterar os seus próprios empréstimos.": o empréstimo é de outra pessoa; peça à equipe.

**A internet caiu na hora de registrar.** Tente de novo com o formulário como está: se o empréstimo já tinha sido gravado, o sistema reconhece o mesmo envio e não cria outro.

**Apareceu "Não foi possível abrir esta parte".** O app foi atualizado enquanto a aba estava aberta. Termine o que estiver digitando e clique em **Recarregar**.

**O cartão RFID não funciona.** Confirme as duas flags, o segredo compartilhado, o processo da ponte, a conexão loopback, o leitor e o cartão vinculado. Enquanto isso, use login por senha.

**A exportação não é gerada.** Revise o tipo, o período, os equipamentos marcados e o formato. A aplicação não cria arquivo quando não encontra registros para os filtros.

**Não recebo notificações push.** Só contas de **Administrador** e de professor recebem. Confirme que as notificações estão ativadas neste dispositivo em **Configurações → Notificações**; use **Enviar notificação de teste**. No iPhone ou iPad, o app precisa estar instalado na tela de início (iOS 16.4 ou superior). Se o navegador bloqueou o aviso, libere as notificações nas configurações do site e recarregue a página. Se aparecer uma mensagem de que o serviço de notificações do navegador não respondeu ou de que o navegador recusou a chave do servidor, tente novamente em instantes; se a mensagem sobre a **chave do servidor** persistir, contate o administrador da instalação.
