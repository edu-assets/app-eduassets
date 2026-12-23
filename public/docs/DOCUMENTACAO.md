# Documentação oficial do eduAssets

> **Versão oficial 2.0.0, publicada em 22/12/2026.** Este documento explica o sistema inteiro: o problema, o uso, as regras, a construção e as decisões. Os guias de cada assunto trazem os detalhes, e os links estão no fim.

O eduAssets controla o empréstimo e a reserva de equipamentos em uma escola estadual. A equipe vê o que saiu, com quem está, quando volta e quanto sobra. O sistema impede que se empreste o que não existe, mesmo com várias pessoas registrando ao mesmo tempo.

| Se você é... | Comece por |
|---|---|
| Da equipe da escola ou da gestão | Seções 1 a 4 |
| Professor | Seções 2 e 3 |
| Da área de tecnologia | Seções 5 a 13 |
| Curioso sobre como foi feito | Seções 14 e 15 |

Os prints usam dados fictícios.

## 1. O que é e por que existe

Criei o eduAssets para substituir as folhas de papel que controlavam notebooks, tablets e outros equipamentos. O papel serve para anotar, mas não responde às perguntas do dia:

| Pergunta | No papel | No eduAssets |
|---|---|---|
| Quantos notebooks estão livres agora? | Somar as linhas abertas | Número na tela, atualizado a cada registro |
| Quem está com o equipamento? | Procurar a linha | Lista de Devoluções, com o responsável em destaque |
| Terei 30 tablets na quinta, às 10h40? | Não dá para saber | Reserva por horário, com as unidades livres |
| Esta unidade já deu problema? | Lembrança de quem estava lá | Ocorrência registrada |
| O que está na prateleira confere? | Recontar e comparar à mão | Conferência de estoque |

O projeto atende uma escola. Cada regra veio de uma necessidade desse lugar, e prefiro mantê-lo pequeno e confiável a torná-lo genérico.

## 2. O que dá para fazer

### Emprestar

![Novo empréstimo com dois itens adicionados e o Resumo do empréstimo ao lado](manual/pt/03-novo-emprestimo.png)

A pessoa escolhe os equipamentos, o responsável e até quando vai usar. O prazo pode ser contado em aulas, porque é assim que a escola pensa. Se não houver unidades suficientes, o sistema avisa antes de registrar e pode sugerir o próximo horário livre.

### Devolver

![Devoluções, aba Em andamento, com um empréstimo em devolução parcial no topo](manual/pt/04-devolucoes.png)

A devolução pode ser completa ou em partes. Se uma unidade voltar com defeito, o problema é registrado na mesma janela. Uma devolução feita por engano pode ser desfeita.

### Reservar

![Aba Agendamentos com um agendamento Expirado, um Atrasado e um para amanhã](manual/pt/06-agendamentos.png)

A reserva garante unidades para um horário futuro. No dia, alguém confirma a retirada.

### Registrar problemas

Uma ocorrência pode ser uma observação, uma manutenção ou uma quebra. As duas últimas tiram a unidade da prateleira até alguém resolver.

### Conferir o estoque

![Conferência com modelos contados e uma diferença](manual/pt/33-conferencia.png)

A equipe conta a prateleira, e a tela mostra só o que não bate. Um administrador pode corrigir o total na mesma hora.

### E também

- **Horários:** o administrador ajusta as aulas de cada turno na tela.
- **Exportar:** listas e relatório de uso em CSV, Excel ou PDF.
- **Notificações:** lembrete de reserva e de devolução no aparelho do professor, e avisos de movimentação para administradores.
- **Atividade:** quem fez o quê, e quando.
- **Aparência e idioma:** tema claro ou escuro, em português ou inglês.
- **Celular:** as mesmas telas funcionam no computador, no tablet e no telefone.

O passo a passo de cada tela está no [Manual do usuário](MANUAL_USUARIO.md).

## 3. Quem usa e o que cada pessoa vê

| Ação | Visitante | Professor | Operador | Administrador |
|---|---|---|---|---|
| Ver estoque e disponibilidade | Sim | Sim | Sim | Sim |
| Ver empréstimos | Sem nomes | Os próprios completos, os demais sem nomes | Todos | Todos |
| Emprestar e reservar | Não | No próprio nome | Sim | Sim |
| Devolver e confirmar retirada | Não | Só os próprios | Sim | Sim |
| Registrar ocorrência | Não | Sim | Sim | Sim |
| Resolver ocorrência | Não | Não | Sim, sem dar baixa | Sim, com baixa |
| Conferir estoque | Não | Não | Registra | Registra e corrige |
| Relatório de uso | Não | Não | Sim | Sim |
| Cadastros, contas, horários e atividade | Não | Não | Não | Sim |

Operador é o nível **Editor** no sistema. Professor é um Editor ligado ao próprio cadastro de responsável.

**A permissão é decidida no servidor.** O app esconde botões para ficar mais claro, mas a API confere cada pedido. Os nomes ocultos não chegam ao navegador: a resposta para um visitante é montada só com os campos permitidos. Assim, um campo novo no banco não aparece para o público por acidente.

## 4. Regras de negócio

### A conta do estoque

Toda unidade está em um destes lugares:

```text
total = na prateleira + emprestadas + em manutenção + quebradas
```

**Exemplo.** De 20 notebooks, 3 estão emprestados, 1 em manutenção e 1 quebrado. Na prateleira devem estar 15.

### Empréstimo

| Regra | Valor |
|---|---|
| Responsável | Obrigatório. É o adulto que responde pelo equipamento |
| Solicitante | Quem usa. Já vem como "Aluno", porque o nome nem sempre é necessário |
| Registro depois da retirada | Operador até 7 dias, professor até 24 horas, administrador sem limite |
| Prazo do professor | Até a última aula do dia |
| Limite do professor | 40 unidades de cada modelo por empréstimo ou reserva |
| Corrigir ou excluir um registro errado | Até 24 horas. O administrador, a qualquer momento |

Depois de 24 horas, o operador não diminui a quantidade de um empréstimo. Tirar unidades do registro sem devolver esconderia equipamento que não voltou.

### Estados de um empréstimo

```text
AGENDADO ──── confirmar retirada ────► ABERTO ──── devolver tudo ────► DEVOLVIDO
    │
    └── passou da hora e ninguém retirou ──► NAO_RETIRADO
```

O sistema não cancela uma reserva vencida sozinho. Alguém pode ter levado o equipamento sem confirmar, e só uma pessoa sabe. Um administrador resolve e escreve o que aconteceu.

### Reserva

Uma reserva pode ser feita com até 15 dias de antecedência e durar até 15 dias. A retirada é confirmada de 30 minutos antes do início até o fim do período. Professores reservam dentro de um mesmo dia e têm até 5 reservas futuras.

Para saber se cabe, o sistema calcula o **maior número de unidades ocupadas em qualquer instante do período**.

**Exemplo.** Há 15 tablets.

| Reserva | Horário | Unidades |
|---|---|---|
| A | 08h40 a 09h30 | 10 |
| B | 09h30 a 10h20 | 12 |
| Novo pedido | 09h00 a 10h00 | 4 |

A e B não se somam, porque A termina quando B começa. O pico é 12, sobram 3, e o pedido de 4 é recusado. Um empréstimo atrasado conta como ocupado, sem data para voltar.

### Ocorrência

| Tipo | Sai da prateleira? | Conta como quebrada? |
|---|---|---|
| Observação | Não | Não |
| Manutenção | Sim | Não |
| Quebrado | Sim | Sim |

Ao resolver, a unidade volta para a prateleira. Se não tiver conserto, o administrador dá baixa, e ela sai do total.

### Conferência

Se alguém emprestar ou devolver enquanto a equipe conta, o sistema percebe na hora de salvar e pede para contar aquele modelo de novo.

## 5. Como o sistema é construído

São quatro partes, em repositórios separados:

| Parte | Tecnologia | Papel |
|---|---|---|
| App | React 19, TypeScript, Vite, Tailwind CSS 4 | As telas |
| API | Node.js 22, Express 5, Prisma 6, Zod | Regras, permissões e gravação |
| Banco | PostgreSQL 18 | Os dados e as últimas travas |
| Site e guias | React com páginas geradas no build, Markdown | Apresentação e documentação |

```text
Pessoa no navegador
   │
   ├── eduassets.tech        site
   ├── docs.eduassets.tech   guias
   └── app.eduassets.tech    app
          │  HTTPS, JSON e um cookie de sessão
          ▼
       api.eduassets.tech    API
          │  conexão cifrada
          ▼
       PostgreSQL
```

A ideia que organiza tudo: **o app ajuda, a API decide, o banco garante.** O app avisa cedo que falta estoque. A API confere de novo, porque a tela pode estar desatualizada. O banco recusa um número impossível, mesmo que a API tenha um erro.

### O caminho de um empréstimo

1. O app confere os campos e calcula se as unidades cabem no período.
2. Envia o pedido com um código único daquela tentativa.
3. A API identifica a pessoa e confere a permissão e o formato.
4. Se o código já foi atendido, devolve a mesma resposta, sem gravar de novo. Isso protege quem clica outra vez depois de uma queda de internet.
5. Abre uma transação, bloqueia as linhas dos equipamentos e refaz a conta.
6. Grava o empréstimo, os itens, a baixa no estoque e o registro de atividade. Ou tudo fica gravado, ou nada.
7. O app mostra a confirmação, e as outras telas abertas se atualizam.

O detalhamento está em [Arquitetura](ARQUITETURA.md).

## 6. O app

É uma página só, que troca de tela sem recarregar. O código é organizado por funcionalidade: tudo da devolução fica na mesma pasta.

- **As telas ficam montadas.** Um formulário pela metade continua lá quando a pessoa vai consultar o estoque e volta.
- **Um erro fica contido.** Se uma tela falhar, só ela mostra o aviso, e as outras seguem funcionando.
- **Atualização ao vivo.** O app pergunta à API, a cada 30 segundos, se algo mudou, e recarrega só o que mudou. Quando ninguém usa, ele espaça as perguntas e depois para.
- **Dados pessoais não ficam no aparelho.** Os computadores da escola são compartilhados, então as listas não são guardadas no navegador. Ficam só preferências e rascunhos.
- **Carrega só o necessário.** O inglês, o Excel e o PDF são baixados quando alguém usa. A fonte de ícones tem apenas os ícones do app.

## 7. A API

Cada pedido passa por camadas com uma responsabilidade cada:

```text
rota ──► quem é? pode? formato? ──► regra de negócio ──► banco
```

### Duas pessoas e o último tablet

As duas transações pedem a mesma linha do banco. A segunda espera a primeira terminar e só então faz a conta, já vendo que o tablet saiu. Uma pessoa consegue, e a outra recebe um aviso claro.

Os equipamentos são sempre bloqueados na mesma ordem. Sem isso, dois empréstimos com os mesmos itens em ordens diferentes poderiam ficar um esperando o outro para sempre.

### Listas em memória

A API guarda por alguns minutos as listas que todas as telas mostram e as descarta a cada gravação. Nos testes automáticos, abrir o app custa 16 consultas ao banco na primeira aba e nenhuma nas dez seguintes. Essa memória serve só para mostrar: estoque, prazo e permissão são sempre conferidos no banco.

### Registro de atividade

Toda mudança grava quem fez, o quê e quando, na mesma transação. Se o registro falhar, a mudança também não acontece. Nomes e textos livres não entram nele.

As rotas estão na [Referência da API](REFERENCIA_API.md).

## 8. O banco de dados

As tabelas se dividem em quatro grupos:

| Grupo | Conteúdo |
|---|---|
| Catálogo | Categorias, equipamentos, responsáveis |
| Movimento | Empréstimos, itens, ocorrências |
| Contas | Usuários, recuperação de senha, notificações, sessões encerradas |
| Apoio | Atividade, grade horária, conferências |

O próprio banco recusa quantidade negativa, soma maior que o total, devolução maior que a retirada, prazo antes do começo e dois usuários com o mesmo login.

Equipamentos, responsáveis e contas são desativados, e não apagados, para o histórico continuar legível. As mudanças de estrutura são versionadas e, por regra, só acrescentam: a versão anterior da API continua funcionando com o banco novo.

Os campos estão no [Modelo de dados](MODELO_DE_DADOS.md).

## 9. Segurança

- **Senhas** passam por bcrypt. Ninguém consegue lê-las, nem eu.
- **A sessão** fica em um cookie que o JavaScript da página não acessa, só viaja em HTTPS e vale por até 8 horas.
- **Sair** encerra a sessão no servidor. Trocar a senha encerra as sessões dos outros aparelhos.
- **Tempo sem uso** encerra a sessão de administradores e professores.
- **Tentativas repetidas** de login e de recuperação de senha são limitadas.
- **Todo pedido** é validado no servidor, com checagem de permissão e de dono do registro. Um teste automático chama cada rota com cada perfil.
- **O navegador** só aceita scripts de origens autorizadas.
- **Dependências** com falhas conhecidas são verificadas toda semana.

Encontrou uma vulnerabilidade? O contato está em [security.txt](https://eduassets.tech/.well-known/security.txt). Escreva por lá antes de abrir um relato público.

## 10. Privacidade

Segui os princípios da LGPD desde o desenho:

| Princípio | Na prática |
|---|---|
| Guardar pouco | Não peço documento nem telefone. O solicitante já vem como "Aluno" |
| Mostrar pouco | Visitantes não veem nomes. Professores veem só os próprios registros completos |
| Guardar por tempo limitado | 12 meses depois de encerrado o empréstimo, o nome do solicitante e as observações são apagados. Os números ficam para os relatórios |
| Pedir antes | O Google Analytics só é carregado depois do aceite |

O responsável pelo empréstimo continua identificado, porque é um dado de cadastro da escola.

## 11. Hospedagem e operação

| Parte | Onde |
|---|---|
| App, site e guias | Cloudflare, como arquivos estáticos |
| API | Container Docker em uma máquina virtual de 1 GB |
| Banco | Neon, um PostgreSQL gerenciado |

- **Publicação automática e com portões.** A API só é atualizada depois que os testes passam para aquela versão exata. Se a nova não responder, a anterior volta sozinha.
- **Backup diário**, cifrado antes de sair do servidor, com cópia externa. Antes de uma mudança no banco, há um backup extra.
- **Monitoramento** de dentro e de fora do servidor.
- **Feito para uma máquina pequena.** O banco fica fora dela, a API usa menos de 50 MB em repouso e tem um limite de memória.

Para instalar e operar: [Hospedagem](Hospedagem.md), [Implantação](GUIA_IMPLANTACAO.md) e [Operação e recuperação](OPERACAO_E_RECUPERACAO.md).

## 12. Qualidade

| Tipo de teste | O que pega |
|---|---|
| Unidade | Erros na regra isolada: prazo, atraso, conta de unidades |
| Integração | Erros entre a API e um PostgreSQL de verdade |
| Navegador | Erros no caminho que a pessoa faz na tela |
| Visual | Mudanças de aparência que ninguém pediu |
| Acessibilidade | Contraste baixo e campos sem nome, nos dois temas |

Todos os testes de unidade e de integração rodam a cada envio de código.

O teste de que mais gosto sorteia 120 rodadas de operações simultâneas (emprestar, devolver, desfazer, quebrar, consertar, contar) e confere, depois de cada uma, se a conta do estoque fecha. Ele experimenta combinações em que eu não pensaria.

## 13. Design e acessibilidade

- **Pronto para quem tem fila na frente.** Pouco texto, valores já preenchidos e o mais provável primeiro.
- **Cores com função.** Vermelho é erro, laranja pede atenção, verde é sucesso e azul informa. Um texto ou ícone sempre acompanha a cor.
- **Padrão vigiado.** Um teste recusa cores e tamanhos fora do sistema de design.
- **Teclado e telas pequenas.** Há foco visível, atalho para o conteúdo e telas testadas a partir de 320 px, sem rolagem lateral.

A verificação de acessibilidade é automática. Ainda não fiz testes com pessoas que usam leitor de tela.

## 14. Como o projeto evoluiu

| Quando (2026) | O quê |
|---|---|
| 25/06 | Primeira versão das telas, em JavaScript puro |
| 20/07 | API e banco de dados |
| 05 a 07/08 | App convertido para TypeScript, à mão |
| 28/10 | Versão 1.0.0 |
| 23/11 | Reservas por horário |
| 16/12 | Contas de professor |
| 22/12 | App em React, com a assistência do Claude Code |

**Sobre o uso de IA.** A ideia, as regras e as decisões são minhas, e escrevi as duas primeiras fases à mão. O Claude Code, a ferramenta de programação da Anthropic, escreveu a maior parte da migração para React e das funções mais recentes, com planos que aprovei e testes para conferir. Ele também ajudou a redigir este documento a partir do código. O que vai ao ar é decisão e responsabilidade minha.

A história completa está em [Do JavaScript ao React](EVOLUCAO.md), e as mudanças de cada versão, no [Changelog](CHANGELOG.md).

## 15. Decisões técnicas

| Decisão | Alternativa | Por que escolhi | O que perco |
|---|---|---|---|
| App separado da API | Tudo em um servidor | Os arquivos do app saem de uma CDN, e a máquina pequena só trata dados | Duas publicações, em ordem certa |
| PostgreSQL | Banco de documentos | Relações, transações e restrições são defesa do estoque | Mais rigor para mudar a estrutura |
| Contar por modelo | Um registro por unidade | Registro rápido no balcão | Não sei qual unidade está com quem |
| Bloquear a linha no banco | Conferir e depois gravar | Impede dois empréstimos da mesma unidade | Uma espera curta em caso de disputa |
| Perguntar por mudanças | Conexão sempre aberta (WebSocket) | Mais simples e leve | Até 30 segundos de atraso nas outras telas |
| Memória da própria API | Redis | Uma peça a menos para manter | Funciona com um processo só |
| Cookie protegido | Token no armazenamento do navegador | Scripts da página não alcançam a sessão | Exige proteção contra pedidos de outros sites |
| Estado em módulos próprios | Redux | Poucos dados, código já testado | Sem ferramentas prontas de inspeção |

## 16. Limites conhecidos

- Conta por modelo, e não por unidade. O controle por número é a próxima função grande.
- Precisa de internet para registrar.
- Atende uma escola.
- Usa uma grade de aulas para todos os dias da semana, sem feriados.
- Não tem verificação em duas etapas.
- A API roda em um processo só.
- É mantido por uma pessoa.
- Ainda não medi o tempo economizado em relação ao papel.

O que vem a seguir está no [Roadmap](ROADMAP.md).

## 17. Perguntas frequentes

**Preciso de conta para ver se há equipamento?**
Não. O modo Convidado mostra a disponibilidade, sem nomes.

**Preciso instalar algo?**
Não. Funciona no navegador. Dá para instalar como aplicativo no celular, o que ajuda nas notificações.

**Uma reserva separa o equipamento na prateleira?**
Não fisicamente. Ela impede que o sistema prometa as mesmas unidades a outra pessoa. Se um empréstimo anterior atrasar, a retirada avisa.

**A planilha não resolveria?**
Uma planilha guarda dados, mas não impede dois empréstimos da mesma unidade, não calcula reservas por horário e mostra tudo a todos.

**O que acontece se a internet cair no meio de um registro?**
Basta enviar de novo. O sistema reconhece a tentativa e não cria um segundo empréstimo.

**Posso usar em outra escola?**
O código é público, e a API e o site estão sob a licença MIT. O sistema foi desenhado para uma escola por instalação, então cada uma precisaria da própria hospedagem e de alguém para cuidar dela.

**Como contribuo ou aviso de um erro?**
Abra uma issue no repositório correspondente. Para falhas de segurança, use o contato da seção 9.

## 18. Glossário

| Termo | Significado |
|---|---|
| API | O programa que recebe os pedidos e aplica as regras |
| Baixa | Retirada definitiva de uma unidade do total |
| CDN | Rede que entrega arquivos de um ponto perto da pessoa |
| Container | Programa empacotado com tudo de que precisa para rodar |
| Cookie | Dado que o navegador guarda e devolve ao servidor |
| Janela | O período de uma reserva, do início ao fim |
| Ocorrência | Registro de um problema com um equipamento |
| Responsável | O adulto que responde pelo empréstimo |
| Solicitante | Quem vai usar o equipamento |
| Transação | Conjunto de gravações que acontece inteiro ou não acontece |

## 19. Guias e código

| Para | Leia |
|---|---|
| Usar o sistema | [Manual do usuário](MANUAL_USUARIO.md) |
| Entender o desenho técnico | [Arquitetura](ARQUITETURA.md) · [Modelo de dados](MODELO_DE_DADOS.md) · [Referência da API](REFERENCIA_API.md) |
| Rodar no seu computador | [Desenvolvimento](DESENVOLVIMENTO.md) |
| Publicar e operar | [Implantação](GUIA_IMPLANTACAO.md) · [Hospedagem](Hospedagem.md) · [Operação e recuperação](OPERACAO_E_RECUPERACAO.md) |
| Acompanhar o projeto | [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Evolução](EVOLUCAO.md) |

Código: [app](https://github.com/edu-assets/app-eduassets) · [API](https://github.com/edu-assets/api-eduassets) · [site](https://github.com/edu-assets/site-eduAssets) · [guias](https://github.com/edu-assets/docs-eduassets).
