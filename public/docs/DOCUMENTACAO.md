# Documentação oficial do eduAssets

> **Versão oficial 2.0.0, publicada em 22/12/2026.** Este é o documento técnico do projeto: as seções 1 a 10 mostram como o sistema funciona por dentro, e as seções 11 a 16, como eu o desenvolvi. Os trechos de código saem dos repositórios, encurtados onde há `...` e com os comentários em português.

O eduAssets controla o empréstimo e a reserva de equipamentos de uma escola estadual. Tecnicamente, é uma aplicação web com quatro partes: um app em React, uma API em Node.js, um banco PostgreSQL e um site com a documentação. O problema central é de concorrência e consistência: várias pessoas registram ao mesmo tempo, e o número na tela precisa ser o que está na prateleira.

Para aprender a usar as telas, leia o [Manual do usuário](MANUAL_USUARIO.md).

## 1. Visão técnica

| Parte | Repositório | Tecnologias | Responsabilidade |
|---|---|---|---|
| App | `app-eduassets` | React 19, TypeScript 7, Vite 8, Tailwind CSS 4 | Interface, estado das telas, avisos antecipados |
| API | `api-eduassets` | Node.js 22, Express 5, Prisma 6, Zod 4 | Regras, permissões, transações, notificações |
| Banco | `api-eduassets/backend/prisma` | PostgreSQL 18 | Dados, integridade, bloqueios |
| Site | `site-eduAssets` | React, React Router com páginas geradas no build | Apresentação e leitor dos guias |
| Guias | `docs-eduassets` | Markdown em português e inglês | Fonte única da documentação |

Tamanho do código, sem contar testes:

| Parte | Arquivos TypeScript | Linhas |
|---|---|---|
| App | 205 | 20 mil, mais 12,8 mil de CSS |
| API | 91 | 7,5 mil |
| Site | 62 | 3,3 mil |

Uma ideia organiza todas as partes: **o app ajuda, a API decide, o banco garante.**

- **O app ajuda.** Calcula com os dados que já tem e avisa cedo que não há unidades.
- **A API decide.** Refaz a conta com os dados do banco, porque a tela pode estar desatualizada ou ter sido contornada.
- **O banco garante.** Recusa um número impossível, mesmo que a API tenha um erro.

## 2. Arquitetura

```text
Navegador
   │
   ├── eduassets.tech         site        Cloudflare, arquivos estáticos
   ├── docs.eduassets.tech    guias       Cloudflare, arquivos estáticos
   └── app.eduassets.tech     app         Cloudflare, arquivos estáticos
          │
          │  HTTPS, JSON e cookie de sessão
          ▼
       api.eduassets.tech
       Cloudflare ──► Nginx ──► container Docker com a API (Node.js)
                                   │
                                   │  conexão cifrada
                                   ▼
                                PostgreSQL no Neon
```

O navegador nunca fala com o banco. O app é um conjunto de arquivos estáticos, sem servidor próprio, e só a API tem estado e regras.

**Por que separar o app da API.** A API roda em uma máquina virtual de 1 GB. Se ela também entregasse as telas, cada visita consumiria essa máquina. Com os arquivos em uma CDN, a máquina trata só dados. O preço são duas publicações com ordem certa (a API antes do app) e a configuração de CORS entre os dois endereços.

**Por que um processo só.** A API guarda em memória as listas mais lidas, a fila de mudanças, os lembretes e a atividade das sessões. Isso dispensa Redis e fila de mensagens, que seriam mais duas peças para manter. Em troca, duas cópias da API lado a lado não funcionariam sem mover essa memória para um lugar compartilhado.

## 3. Uma operação de ponta a ponta

Um operador empresta 3 notebooks. Este é o caminho completo, com os arquivos envolvidos.

### No app

1. `EmprestimoPainel.tsx` guarda o formulário e confere os campos obrigatórios.
2. `agendamento.tsx` calcula se os 3 notebooks cabem até o fim do prazo. Se não couberem agora, oferece o próximo horário livre.
3. `loanStore.ts` gera uma `chaveEnvio`, um código único daquela tentativa.
4. `apiClient.ts` envia `POST /emprestimos`, com o cookie de sessão.

### Na API

5. `app.ts` passa o pedido pelos filtros gerais: cabeçalhos de segurança, origem permitida, log, tamanho do corpo e limite de requisições.
6. `requireAuth` valida o cookie, busca a conta no banco e confere se a sessão ainda vale.
7. `preencherEmprestimoDoProfessor`, se a conta for de professor, troca responsável e solicitante pelos dados da própria conta, qualquer que seja o conteúdo enviado.
8. `validateBody` confere tipos e tamanhos com um esquema Zod.
9. O controller procura a `chaveEnvio`. Se já respondeu a ela, devolve a mesma resposta e não grava de novo.
10. `criarEmprestimo` decide se é empréstimo imediato ou reserva e abre a transação.

### No banco, dentro da transação

```ts
return runTransaction(async (tx) => {
  // ...
  const quantidadesSolicitadas = agruparQuantidades(itens);
  await bloquearEquipamentos(tx, quantidadesSolicitadas.keys());
  await exigirEquipamentosAtivos(tx, quantidadesSolicitadas.keys());
  const disponibilidade = await carregarDisponibilidade(
    tx, quantidadesSolicitadas.keys(), agora,
  );
  exigirDisponibilidade(disponibilidade, quantidadesSolicitadas, plano.janela, /* ... */);

  const emprestimo = await tx.emprestimo.create({ /* empréstimo e itens */ });

  // Uma reserva não mexe na prateleira. Só a confirmação da retirada tira unidades.
  if (!plano.agendado) await decrementarComSeguranca(tx, quantidadesSolicitadas);
  await writeAuditLog(
    tx, actorId, 'CREATE', 'Emprestimo',
    emprestimo.id, campos, /* ... */
  );
  return emprestimo;
});
```

A ordem importa: bloquear, ler, conferir, gravar, dar baixa e registrar a autoria. Se um passo falhar, nada fica gravado.

### Depois da gravação

11. A API descarta as listas que tinha em memória e responde `201`.
12. A mudança entra na fila de sincronização, e os administradores recebem uma notificação, sem atrasar a resposta.
13. O app recarrega as listas. As outras abas abertas descobrem a mudança na próxima consulta e recarregam só o que mudou.

## 4. Domínio e algoritmos

### A equação do estoque

Cada modelo tem um total, e toda unidade está em um destes lugares:

```text
total = na prateleira + emprestadas + em manutenção + quebradas
```

| Parcela | Onde fica |
|---|---|
| Total, prateleira e quebradas | Colunas de `Equipamento` |
| Emprestadas | Soma de `quantidade - quantidadeDevolvida` dos empréstimos abertos |
| Em manutenção | Contagem de ocorrências de manutenção abertas |

A quantidade na prateleira poderia ser calculada a partir das outras. Eu a guardo de propósito: a baixa vira uma atualização condicional em uma linha só, e a leitura fica barata. O risco é o número divergir, e por isso existem as travas da seção 6, as restrições da seção 7 e o teste aleatório da seção 10.

### Estados de um empréstimo

```text
                 confirmar retirada
   AGENDADO ──────────────────────────► ABERTO ──── devolver tudo ───► DEVOLVIDO
      │                                  ▲  │                             │
      │ a janela terminou sem retirada   │  └─ devolver parte: segue      │
      ▼                                  │     ABERTO                     │
   NAO_RETIRADO                          └─────────── desfazer ───────────┘
```

Nenhum temporizador muda o estado. Quando uma reserva passa da hora, pode ser que ninguém tenha ido, ou que alguém tenha levado o equipamento sem confirmar. O sistema não tem como saber, então mostra a reserva como expirada, e um administrador resolve com uma observação obrigatória.

### Disponibilidade por janela de horário

Uma reserva ocupa unidades em um intervalo que inclui o início e não inclui o fim. Quem termina às 09h30 não atrapalha quem começa às 09h30. Para saber se um pedido cabe, o que importa é o **pico de ocupação** dentro da janela pedida:

```text
capacidade = total - quebradas - manutenções abertas
livres     = capacidade - pico de ocupação na janela
```

O pico sai de uma varredura (*sweep line*): cada reserva vira dois eventos, um que soma e um que subtrai, e eu percorro os eventos em ordem de horário.

```ts
export function picoOcupacao(
  intervalos: readonly IntervaloOcupacao[],
  janela: Janela,
): number {
  const eventos: Array<[instante: number, delta: number]> = [];
  for (const intervalo of intervalos) {
    const inicio = Math.max(intervalo.inicio, janela.inicio);
    const fim = Math.min(intervalo.fim, janela.fim);
    if (inicio < fim && intervalo.quantidade > 0) {
      eventos.push([inicio, intervalo.quantidade], [fim, -intervalo.quantidade]);
    }
  }
  // No mesmo instante, as liberações vêm antes das ocupações.
  eventos.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
  let atual = 0;
  let pico = 0;
  for (const [, delta] of eventos) {
    atual += delta;
    if (atual > pico) pico = atual;
  }
  return pico;
}
```

**Exemplo.** Capacidade de 15 tablets, com um novo pedido de 4 unidades das 09h00 às 10h00.

| Reserva existente | Horário | Unidades |
|---|---|---|
| A | 08h40 às 09h30 | 10 |
| B | 09h30 às 10h20 | 12 |

| Instante | Evento | Ocupadas |
|---|---|---|
| 09h00 | A já está em andamento | 10 |
| 09h30 | A termina (-10) | 0 |
| 09h30 | B começa (+12) | 12 |

O pico é 12, sobram 3, e o pedido de 4 é recusado. O custo é o da ordenação, `O(n log n)` no número de reservas do modelo.

Dois detalhes completam a regra:

- **Atraso.** Um empréstimo vencido ocupa as unidades até o infinito. O sistema não promete para amanhã o que deveria ter voltado ontem.
- **Próximo horário livre.** A ocupação só diminui quando alguma janela termina. Basta testar o momento atual e o fim de cada intervalo, sem percorrer o relógio minuto a minuto.

A função é pura: recebe números e devolve um número. O app tem uma cópia dela para responder na hora, e a da API é a que vale.

### Regras com prazo e limite

| Regra | Operador | Professor | Administrador |
|---|---|---|---|
| Registrar uma retirada passada | Até 7 dias | Até 24 horas | Sem limite |
| Corrigir, reduzir ou excluir | Até 24 horas | Até 24 horas, só os próprios | Sempre |
| Desfazer uma devolução | A própria, em até 10 minutos | A própria, em até 10 minutos | Sempre |
| Unidades por modelo | Sem limite | 40 | Sem limite |
| Reservas | Até 15 dias à frente | No mesmo dia escolar, até 5 futuras | Até 15 dias à frente |

A redução de quantidade tem prazo porque tirar unidades do registro sem devolver esconderia equipamento que não voltou. Depois disso, o caminho é a devolução.

### Conferência de estoque

A pessoa conta a prateleira, e cada item enviado leva dois números: o que o sistema mostrava e o que ela contou. A API bloqueia os equipamentos e compara o primeiro com o banco. Se alguém emprestou ou devolveu durante a contagem, responde `409 estoque_mudou` com os modelos afetados e não grava nada. É um controle de concorrência otimista: em vez de travar o estoque enquanto alguém conta, o sistema detecta que a contagem ficou velha.

### Horário escolar

A escola pensa em aulas, e não em horas. A grade guarda os turnos e as aulas de cada um, e dela saem o prazo em aulas, o fim do dia do professor e o resumo de fim de turno. As contas usam o fuso `America/Sao_Paulo`, para que um aparelho com o relógio em outro fuso não mude o prazo.

## 5. Frontend

### Organização

| Pasta em `src` | Conteúdo |
|---|---|
| `app` | Casca: menu, cabeçalho e lista de painéis |
| `features` | Uma pasta por funcionalidade: `emprestimo`, `devolucao`, `controle`, `cadastros` e outras |
| `core` | O que não depende de tela: cliente da API, estado, sessão, rotas, idioma, notificações |
| `shared` | Componentes, hooks e formulários reutilizados |
| `styles` | Cores, espaços, tamanhos e componentes em CSS |

Organizei por funcionalidade, e não por tipo de arquivo. Para mudar a devolução, abro uma pasta. As regras em `core` não dependem do React, e foi isso que permitiu trocar toda a camada de tela sem reescrever a lógica.

### Inicialização

`main.tsx` segue uma ordem fixa: tema, idioma, link de recuperação de senha, casca, sessão, painéis e, por último, a navegação. O tema vem primeiro para a tela não piscar. O código de recuperação sai do endereço antes de qualquer ferramenta de análise carregar. A navegação espera todos os painéis estarem prontos para ouvir.

### Painéis montados e falhas isoladas

```tsx
{PAINEIS.map(([id, Painel]) => (
    <Secao key={id} id={id}>{pronto && <Barreira><Painel /></Barreira>}</Secao>
))}
```

Os painéis ficam todos montados, e a navegação mostra um por vez. Um formulário pela metade continua lá quando a pessoa consulta o estoque e volta. Cada painel tem uma `Barreira` em volta, um *error boundary* do React: se ele quebrar, só ele mostra o erro.

As rotas usam o fragmento do endereço (`#app/devolucoes`), que não vai ao servidor. Recarregar a página nunca dá "não encontrada", e o servidor só precisa entregar arquivos.

### Estado sem biblioteca

Cada conjunto de dados vive em um módulo simples, com os dados, as funções que os alteram e uma lista de assinantes. Um hook liga o módulo ao React:

```ts
export function useAssinatura(...stores: Assinar[]): void {
    const [, avisar] = useReducer((n: number) => n + 1, 0);
    const iniciais = useRef(stores);
    useEffect(() => {
        const cancelar = iniciais.current.map((assinar) => assinar(() => avisar()));
        // Um store pode ter mudado entre o primeiro desenho e esta assinatura.
        avisar();
        return () => cancelar.forEach((c) => c());
    }, []);
}
```

Os módulos já existiam e estavam testados antes do React. Uma biblioteca de estado exigiria reescrevê-los sem resolver um problema que eu tivesse.

### Respostas fora de ordem

Duas leituras da mesma lista podem estar no ar ao mesmo tempo, e a mais antiga pode chegar por último. Cada leitura recebe um número, e uma resposta só é aplicada se nenhuma leitura mais nova já foi:

```ts
export function criarLeituraOrdenada() {
    let ultimaIniciada = 0;
    let ultimaAplicada = 0;
    return {
        iniciar: (): number => ++ultimaIniciada,
        podeAplicar: (id: number): boolean => {
            if (id < ultimaAplicada) return false;
            ultimaAplicada = id;
            return true;
        }
    };
}
```

O mesmo cuidado vale para a troca de conta. Cada sessão tem uma versão, e uma resposta pedida pela pessoa anterior é descartada. Se alguém entra ou sai em uma aba, as outras recebem o aviso por `BroadcastChannel` e recarregam.

### Sincronização entre telas

`liveSync.ts` pergunta à API o que mudou desde a última marca que conhece, e recarrega só as listas afetadas.

| Situação | Comportamento |
|---|---|
| Em uso | Consulta a cada 30 segundos |
| Sem mudanças | Espaça para 60, 120 e 300 segundos |
| 10 minutos sem uso, ou aba escondida | Para, e volta no primeiro toque |
| Falha de rede | Espera 30, 60 e 120 segundos |
| A cada 60 minutos | Recarrega tudo, por garantia |

Preferi isso a um WebSocket. Quem grava vê o dado novo na hora, e 30 segundos de atraso nas outras telas não atrapalham um balcão. Em troca, não mantenho uma conexão por aba nem estado de conexão no servidor.

### Design como código

As cores têm nome de papel, como "atenção" ou "texto secundário", e o valor muda conforme o tema. O Tailwind só conhece os valores do projeto. Um teste, `designTokens.test.ts`, falha se alguém escrever uma cor solta, um tamanho fora da escala ou estilo direto no componente. A consistência visual não depende da minha memória.

Os textos ficam em dois arquivos, português e inglês, com as mesmas chaves. O português vai junto com o app, e o inglês só é baixado por quem usa.

### Desempenho

| Medida | Antes | Depois |
|---|---|---|
| Fonte de ícones | 3,96 MB | 35 kB |
| JavaScript inicial, compactado | 235 kB | 197 kB |

O script `subset-icons.mjs` recorta a fonte com os ícones que o código usa, e um teste falha se faltar algum. Calendário, Excel, PDF e leitor de documentos são baixados no momento do uso.

## 6. Backend

### Camadas

```text
rota ──► middlewares ──► controller ──► service ──► Prisma ──► PostgreSQL
         quem? formato?   HTTP           regra       SQL
```

O serviço não conhece HTTP. `criarEmprestimo` recebe dados e uma pessoa, e um teste pode chamá-lo sem subir servidor.

### Concorrência

É a parte mais importante do sistema. Duas pessoas pedem o último tablet no mesmo segundo. Conferir e depois gravar não basta: as duas leem "resta 1", as duas passam e as duas gravam. Uso três travas, e cada uma cobre um erro diferente.

**1. Bloqueio de linha.** A segunda transação espera a primeira terminar e só então lê.

```ts
export async function bloquearEquipamentos(
  tx: TxClient,
  equipamentoIds: Iterable<number>,
) {
  const ids = [...new Set(equipamentoIds)].sort((a, b) => a - b);
  if (ids.length === 0) return;
  await tx.$queryRaw(
    Prisma.sql`SELECT id FROM "Equipamento"
               WHERE id IN (${Prisma.join(ids)})
               ORDER BY id FOR UPDATE`,
  );
}
```

A ordem crescente evita o *deadlock*. Sem ela, uma pessoa que empresta notebook e tablet poderia segurar o notebook esperando o tablet, enquanto outra segura o tablet esperando o notebook. Com todos seguindo a mesma ordem, um espera e os dois terminam.

**2. Baixa condicional.** A atualização só acontece se ainda houver unidades. Se não houver, a transação inteira é desfeita.

```ts
const resultado = await tx.equipamento.updateMany({
  where: { id: equipamentoId, quantidadeDisponivel: { gte: quantidade } },
  data: { quantidadeDisponivel: { decrement: quantidade } },
});
return resultado.count === 1;
```

**3. Restrição do banco.** Um `CHECK` recusa o número impossível, venha de onde vier (seção 7).

### Reenvio sem duplicar

Se a internet cai depois da gravação e antes da resposta, a pessoa clica de novo. O app repete a mesma `chaveEnvio` enquanto o conteúdo for igual, e a API guarda por 10 minutos a resposta de cada chave:

```ts
const envios = criarLeituras(10 * 60_000, 200);

export async function criar(req: Request, res: Response): Promise<void> {
  const { chaveEnvio, ...dados } = req.body;
  const registrar = () => registrarEmprestimo(req, dados);
  res.status(201).json(
    await (chaveEnvio
      ? envios.ler(`${req.user!.sub}:${chaveEnvio}`, registrar)
      : registrar()),
  );
}
```

O que fica guardado é a promessa da resposta, e não só o resultado. Dois envios simultâneos com a mesma chave esperam a mesma gravação. Uma tentativa recusada não é guardada, então dá para corrigir e enviar de novo.

### Listas em memória

Abrir o app custava 16 consultas ao banco, e cada mudança fazia todas as abas relerem tudo. Hoje a API guarda as listas que todas as telas mostram: o banco é lido uma vez por mudança, com qualquer número de abas. Um teste mede isso: 16 consultas na primeira abertura e nenhuma nas dez seguintes.

O difícil em um cache é invalidar. Em vez de confiar que cada serviço lembraria, embrulhei a função de transação:

```ts
const transacao = prisma.$transaction.bind(prisma);
Object.defineProperty(prisma, '$transaction', {
  value: (...args) => transacao(...args).finally(descartarLeituras),
  // ...
});
```

Toda transação, de qualquer serviço, descarta as listas ao terminar, inclusive com erro. As outras regras:

- O cache serve só para mostrar. Estoque, prazo e permissão são sempre conferidos no banco.
- Uma leitura iniciada antes de um descarte não é guardada.
- A memória guarda a lista completa, e a máscara de cada perfil é aplicada na saída.
- São no máximo 20 listas, por até 5 minutos.

### Fila de mudanças

`GET /sync/estado?desde=X` responde quais assuntos mudaram, sem consultar o banco. Durante o pedido, cada gravação anota o assunto em um coletor (`AsyncLocalStorage`). A anotação só é publicada quando a resposta termina, ou seja, depois da confirmação da transação. Se fosse publicada antes, uma aba poderia reler a lista antiga e achar que está em dia. A fila guarda as últimas 1.000 mudanças, e quem está mais atrás recebe "tudo mudou".

### Auditoria

`writeAuditLog` grava quem fez, qual ação, qual registro, quais campos e os valores numéricos antes e depois, **na mesma transação** da mudança. Se a auditoria falhar, a operação falha. Nomes e textos livres não entram.

### Lembretes

Um relógio interno verifica uma agenda em memória a cada 30 segundos: 15 minutos antes de uma reserva, 10 antes de uma devolução, no atraso e no fim do turno. A agenda só é relida quando um empréstimo muda, então o relógio não acorda o banco. O envio usa Web Push e nunca atrasa nem desfaz um empréstimo.

### Erros

A API responde com uma chave, como `backend.emprestimos.ja_devolvido`, e o app traduz para o idioma da tela. Um erro inesperado vira 500, e o log guarda só o tipo, porque a mensagem pode carregar dados de pessoas.

| Código | Quando |
|---|---|
| 400 | Formato errado ou valor fora da regra |
| 401 e 403 | Sem sessão; com sessão, mas sem permissão |
| 409 | Conflito com o estado atual, como devolver duas vezes |
| 429 | Pedidos demais |
| 503 | Banco ou e-mail indisponível |

As rotas estão na [Referência da API](REFERENCIA_API.md).

## 7. Banco de dados

### Modelo

```text
Categoria     1 ── N  Equipamento
Equipamento   1 ── N  ItemEmprestimo   N ── 1  Emprestimo
Responsavel   1 ── N  Emprestimo
Responsavel   1 ── 1  Usuario          (conta de professor)
Equipamento   1 ── N  Ocorrencia
Emprestimo    1 ── N  Ocorrencia       (problema visto na devolução)
Conferencia   1 ── N  ConferenciaItem  N ── 1  Equipamento
```

| Grupo | Tabelas |
|---|---|
| Catálogo | `Categoria`, `Equipamento`, `Responsavel` |
| Movimento | `Emprestimo`, `ItemEmprestimo`, `Ocorrencia` |
| Contas | `Usuario`, `PasswordResetToken`, `PushSubscription`, `SessaoEncerrada` |
| Apoio | `AuditLog`, `GradeHoraria`, `Conferencia`, `ConferenciaItem` |

`ItemEmprestimo` existe porque um empréstimo tem vários equipamentos, e um equipamento aparece em vários empréstimos. Ela também guarda o que pertence à combinação: quantas unidades saíram e quantas voltaram. É isso que permite a devolução parcial.

### Integridade no próprio banco

```sql
ALTER TABLE "Equipamento"
  ADD CONSTRAINT "Equipamento_stock_quantities_check"
  CHECK (
    "quantidadeTotal" >= 0
    AND "quantidadeDisponivel" >= 0
    AND "quantidadeQuebrada" >= 0
    AND "quantidadeDisponivel" + "quantidadeQuebrada" <= "quantidadeTotal"
  );
```

Outras restrições impedem devolver mais do que saiu, prazo antes da retirada, reserva sem início e fim, dois usuários com o mesmo login e duas contas para o mesmo professor. O Prisma 6 não escreve `CHECK` no esquema, então elas vivem no SQL das migrations, com um comentário no esquema apontando para lá.

### Índices

Criei índices para perguntas que o sistema faz, e não por coluna:

| Índice | Pergunta |
|---|---|
| `Emprestimo(status, dataAgendada)` | Quais reservas estão por vir? |
| `Emprestimo(dataRetirada, id)` | Qual é a próxima página do histórico? |
| `ItemEmprestimo(equipamentoId, emprestimoId)` | Quem está com este equipamento? |
| `Ocorrencia(equipamentoId, status, tipo)` | Quantas manutenções abertas? |
| `AuditLog(entity, entityId, createdAt)` | O que aconteceu com este registro? |

Também removi dois. Os índices de quantidade mudavam a cada empréstimo, e nenhuma consulta os usava.

### Paginação por cursor

O histórico não pede "pule 100 linhas", e sim "as 50 depois desta". Pular obriga o banco a ler e descartar tudo o que veio antes, e um registro novo desloca as páginas. O desempate por `id` cobre duas retiradas no mesmo instante:

```ts
OR: [
  { dataRetirada: { lt: ancora.dataRetirada } },
  { dataRetirada: ancora.dataRetirada, id: { lt: ancora.id } },
]
```

### Evolução do esquema

São 18 migrations, numeradas e guardadas com o código. A regra é acrescentar, e não remover: a versão anterior da API precisa funcionar com o banco novo, porque voltar o código não desfaz uma migration. Quando uma coluna precisa sair, o código deixa de usá-la em uma versão, e ela some só na seguinte.

Os campos de cada tabela estão no [Modelo de dados](MODELO_DE_DADOS.md).

## 8. Segurança e privacidade

### Sessão

O login compara a senha com um hash bcrypt de custo 12. Se a conta não existe, a comparação acontece mesmo assim, contra um hash falso, para o tempo de resposta não revelar quais e-mails têm conta. A sessão é um JWT de 8 horas dentro de um cookie `HttpOnly`, `Secure` e `SameSite=Lax`: o JavaScript da página não consegue lê-lo.

Um JWT vale até vencer, e isso é um problema quando alguém clica em Sair. Resolvi com dois mecanismos:

- **Versão da sessão.** Cada conta tem um número, repetido no token. Trocar a senha ou desativar a conta aumenta o número, e todos os tokens antigos deixam de valer.
- **Lista de encerradas.** Sair em um aparelho grava o identificador daquele token até ele vencer. Se a lista não puder ser lida, a API recusa o pedido.

### Permissões

São quatro camadas, da mais ampla para a mais fina:

1. **Rota:** `requireAuth`, `requireAdmin` ou `optionalAuth`.
2. **Dono do registro:** um professor não devolve o empréstimo de um colega trocando o número no endereço.
3. **Regra no serviço:** prazos e ações só de administrador.
4. **Máscara na saída:** o que cada perfil recebe.

A máscara monta um objeto novo, só com os campos permitidos:

```ts
export function publicLoan(value: PublicLoan) {
  return {
    id: value.id, status: value.status, dataRetirada: value.dataRetirada,
    // ...
    // Nomes, observações e autoria ficam de fora de propósito.
    solicitanteNome: 'Convidado', observacao: null,
    responsavelId: null, responsavel: null,
    itens: value.itens.map((item) => ({ /* equipamento e quantidade */ })),
  };
}
```

A diferença é importante. Se amanhã eu criar uma coluna, ela não aparece para visitantes até alguém incluí-la aqui. Uma lista do que é permitido falha para o lado seguro.

### Defesas

| Ataque | Defesa |
|---|---|
| Injeção de SQL | Consultas sempre com parâmetros |
| Script inserido em texto (XSS) | React escapa os valores, os guias passam pelo DOMPurify e uma CSP bloqueia scripts desconhecidos |
| Pedido forjado por outro site (CSRF) | `SameSite` e conferência da `Origin` em toda gravação |
| Tentativas em massa | Limites por conta e por endereço no login, na recuperação de senha e no uso geral |
| Dependência vulnerável | Auditoria semanal, com correções propostas automaticamente |

Encontrou uma vulnerabilidade? O contato está em [security.txt](https://eduassets.tech/.well-known/security.txt). Escreva por lá antes de abrir um relato público.

### Privacidade desde o desenho

- **Guardar pouco.** Não há campo para documento nem telefone, e o solicitante já vem como "Aluno".
- **Mostrar pouco.** Visitantes não recebem nomes, e professores veem completos só os próprios registros.
- **Apagar no prazo.** Uma rotina diária apaga o nome do solicitante e as observações 12 meses depois do encerramento. Os números ficam para os relatórios.
- **Não deixar rastro no aparelho.** Os computadores da escola são compartilhados, então as listas não são guardadas no navegador.
- **Pedir antes.** O Google Analytics só é carregado depois do aceite.

## 9. Infraestrutura e entrega

### Onde cada parte roda

| Parte | Onde | Publicação |
|---|---|---|
| App e site | Cloudflare Workers, só arquivos | Envio ao `main` gera e publica |
| Guias | Cloudflare Pages | Envio ao `main` publica |
| API | Docker em uma máquina virtual de 1 GB | A máquina busca a versão nova |
| Banco | Neon, PostgreSQL gerenciado | Migrations durante o deploy da API |

### Trabalhar com 1 GB

O banco fica fora da máquina. A imagem Docker é montada em etapas, e a final leva só o que a API precisa para rodar, sem compilador nem ferramentas de migration. O container roda com um usuário comum, disco só de leitura, sem privilégios do sistema e com limite de 384 MB: um vazamento de memória reinicia a API, e não derruba a máquina. Em repouso, ela usa menos de 50 MB.

O Neon desliga o processamento depois de cerca de 5 minutos sem consultas e cobra pelo tempo ligado. Por isso há duas verificações de saúde: `/health` pergunta se o processo está vivo e não toca no banco, e `/ready` consulta o banco e só é usada no deploy e em poucas verificações por dia.

### Integração contínua

A cada envio, o GitHub cria um PostgreSQL vazio, aplica todas as migrations, roda os testes de unidade e de integração, monta a imagem Docker, sobe a API e pergunta `/ready`. No app, roda tipos, testes, build e testes de navegador.

### Deploy da API

A própria máquina procura a versão nova, a cada 5 minutos. O GitHub não precisa de nenhuma chave para entrar nela.

```text
versão nova no main?
   └─► os testes passaram para este commit exato?
          └─► monta a imagem
                 └─► há migration? faz backup cifrado e aplica
                        └─► troca o container
                               └─► /ready respondeu em 3 minutos?
                                      ├─ sim: fica a nova
                                      └─ não: volta a anterior e marca o commit
```

### Backup e monitoramento

O backup é diário, cifrado antes de sair da máquina, com cópia externa. A máquina consegue fechar o arquivo, mas não abrir: a chave que decifra fica fora dela. O monitoramento olha de dentro (disco, memória, erros, idade do backup) e de fora (endereços públicos e certificado), porque uma máquina desligada não avisa que desligou.

Os procedimentos estão em [Hospedagem](Hospedagem.md), [Implantação](GUIA_IMPLANTACAO.md) e [Operação e recuperação](OPERACAO_E_RECUPERACAO.md).

## 10. Testes

| Tipo | Quantidade | O que prova |
|---|---|---|
| Unidade, no app | 864 | Regras e componentes isolados |
| Unidade, na API | 322 | Regras sem banco |
| Integração, na API | 49 | Transações e bloqueios em um PostgreSQL real |
| Navegador, no app | 83 fluxos | A pessoa clicando, com a API simulada |
| Visual | 216 fotos | Cada tela em tema claro, escuro, inglês e celular |
| Site | 14 de unidade e 21 de navegador | Páginas, leitor de guias e consentimento |

Alguns testes protegem o projeto inteiro, e não uma função:

- **Estoque aleatório.** São 120 rodadas de três operações simultâneas sorteadas: emprestar, reservar, devolver em partes, desfazer, quebrar, consertar, contar. Depois de cada rodada, a equação do estoque precisa fechar. Se falhar, a mensagem traz a semente do sorteio, e a mesma sequência pode ser repetida.
- **Matriz de permissões.** Chama cada rota com cada perfil. Uma rota nova sem proteção aparece aqui.
- **Contagem de consultas.** Falha se uma tela passar a ler mais do banco.
- **Padrão visual.** Recusa cor, tamanho e ícone fora do sistema.

O axe verifica contraste e nomes de campos em cada tela, nos dois temas. Ele não substitui um teste com pessoas que usam leitor de tela, que ainda não fiz.

## 11. História do desenvolvimento

Datas, commits e números saem do histórico Git dos repositórios.

### Ponto de partida

O controle era feito em folhas de papel. O papel serve para anotar, mas não responde quantos notebooks estão livres agora, quem está com cada um ou se haverá 30 tablets na quinta às 10h40. O primeiro commit é de 25/06/2026, e a primeira meta foi modesta: um formulário de empréstimo e uma lista do que estava fora.

### Três bases para o mesmo app

| Fase | Período | Base | Como fiz |
|---|---|---|---|
| 1. JavaScript | 25/06 a 04/08/2026 | HTML, CSS e JavaScript puro | À mão, tela por tela |
| 2. TypeScript | 05/08 a 07/08/2026 | TypeScript e Vite, sem framework | À mão, módulo por módulo |
| 3. React | 22/12/2026 | React 19 e Tailwind CSS 4 | Com o Claude Code, com plano, testes e revisão |

| Marco | Arquivos | Interface e lógica | `index.html` |
|---|---|---|---|
| Antes do TypeScript | 85 `.js` | 3,8 mil linhas | 2,2 mil linhas |
| TypeScript concluído | 86 `.ts` | 4,7 mil linhas | 2,2 mil linhas |
| Antes do React | 177 `.ts` | 19,6 mil linhas | 2,7 mil linhas |
| React concluído | 191 `.ts` e `.tsx` | 18,1 mil linhas | 49 linhas |

**JavaScript puro.** Comecei pela interface, com todas as telas em um `index.html` e sem etapa de build. Em 20/07 criei a API com Express, Prisma e PostgreSQL, e em 22/07 liguei as duas partes. Entre 24 e 25/07 reorganizei o código por funcionalidade, a estrutura que uso até hoje. Essa base foi boa para descobrir o que a escola precisava. O limite dela: um campo com nome trocado só aparecia quando alguém clicava.

**TypeScript.** Converti de dentro para fora: primeiro as funções compartilhadas, depois as telas, com arquivos `.js` e `.ts` convivendo. O compilador revelou conversões implícitas e elementos que podiam não existir na página. Para converter cada módulo, precisei entender cada dado que passava por ele.

**React.** O app cresceu quatro vezes sobre a base em TypeScript. Cada tela ainda montava HTML em texto, religava eventos e atualizava elementos à mão, e um erro em um painel podia derrubar os outros. A migração seguiu esta ordem:

1. Fotografar as telas da versão anterior, com cada perfil, em computador e celular, nos temas claro e escuro.
2. Criar os componentes comuns, sem tocar nas regras.
3. Trocar uma tela por vez, mantendo o CSS.
4. Montar o app inteiro em React e remover o código antigo.
5. Passar o layout para Tailwind, preso às mesmas cores e medidas.
6. Auditar por área e corrigir o que apareceu.

O que permitiu isso foi a separação feita em julho. As regras em `core` não dependiam da tela e atravessaram as três fases quase intactas. O relato completo, com os commits, está em [Do JavaScript ao React](EVOLUCAO.md).

### Como a arquitetura cresceu

| Quando (2026) | Versão | O que mudou na construção |
|---|---|---|
| Julho | 0.x | API com Prisma, baixa de estoque em transação, login e modo convidado |
| Agosto | 0.9 | TypeScript, testes com Vitest, dois idiomas, login por cartão RFID |
| 22/10 | Antes da 1.0 | Auditoria do sistema: bloqueio de empréstimos e ocorrências, `CHECK` no banco, revogação de sessão, Docker e CI com PostgreSQL |
| 23/10 | Antes da 1.0 | Primeira publicação: Cloudflare, Nginx, máquina virtual e Neon |
| 27/10 | Antes da 1.0 | Um repositório vira três, com o app e os guias separados da API |
| 28/10 | 1.0 | Sessão só por cookie protegido, autoria gravada na mesma transação |
| 12/11 | 1.1 e 1.2 | Backup agendado, monitoramento, deploy automático com retorno à versão anterior |
| 12 e 13/11 | 1.3 a 1.5 | Notificações, sincronização entre telas, histórico paginado por cursor |
| 23/11 | 1.7 | Reservas por janela de horário, com o pico de ocupação e o bloqueio de equipamentos em ordem |
| 16/12 | 1.9 e 1.10 | Novo design com regras testadas, devolução parcial, contas de professor |
| 22/12 | 2.0 | React, testes de navegador, convites, relatório de uso, apagamento de nomes |
| Dezembro | 2.1 | Grade horária editável, conferência de estoque, listas em memória, reenvio sem duplicar |

O site seguiu um caminho parecido: nasceu em Astro, em 06/10, e passou para React e Tailwind em 08/12, duas semanas antes do app.

## 12. Problemas que mudaram o projeto

Boa parte do desenho atual nasceu de um defeito ou de uma limitação. Estes foram os casos que mais mudaram o código.

### A unidade que voltava duas vezes

- **Sintoma.** Se duas pessoas resolvessem a mesma ocorrência ao mesmo tempo, a unidade podia voltar duas vezes para a prateleira. A auditoria de outubro encontrou isso lendo o código.
- **Causa.** A baixa do empréstimo já era condicional, mas a resolução não conferia, na hora de gravar, se a ocorrência ainda estava aberta. Havia transação, e mesmo assim as duas liam o estado antigo.
- **Solução.** Bloquear a linha com `FOR UPDATE` e mudar o estado só se ele ainda for o esperado. O `CHECK` no banco entrou no mesmo dia.
- **O que ficou.** Transação garante tudo ou nada, mas não organiza a fila.

### A reserva que não mexe na prateleira

- **Sintoma.** Ao criar as reservas, a baixa condicional deixou de bastar.
- **Causa.** Uma reserva não altera a quantidade da prateleira. Duas reservas simultâneas para o mesmo horário não disputariam nenhuma linha, e as duas passariam.
- **Solução.** Toda conta de disponibilidade bloqueia antes as linhas dos equipamentos, em ordem crescente de `id`, mesmo quando não vai alterá-las.
- **O que ficou.** A linha do equipamento virou a senha da fila. Um teste sorteia operações simultâneas a cada envio de código para conferir.

### O banco que nunca dormia

- **Sintoma.** O Neon cobra por tempo ligado, e o banco ficava ligado o dia inteiro, mesmo com a escola fechada.
- **Causa.** Duas perguntas inocentes a cada 30 segundos: a verificação de saúde do Docker e a sincronização das abas abertas. As duas consultavam o banco.
- **Solução.** A verificação de saúde deixou de tocar no banco, e a sincronização passou a responder de uma fila em memória. O app também para de perguntar quando ninguém está usando.
- **O que ficou.** Uma consulta barata repetida para sempre não é barata. Na 2.1, a mesma ideia chegou às listas.

### O firewall que não valia

- **Sintoma.** A API respondia dentro da máquina e não respondia de fora, com as portas liberadas no firewall.
- **Causa.** A imagem do sistema já vinha com uma regra que recusava tudo, posicionada antes das minhas. O firewall lê de cima para baixo.
- **Solução.** Inserir as regras das portas 80 e 443 antes do bloqueio.
- **O que ficou.** Conferir o que está valendo, e não o que eu escrevi. O diagnóstico em camadas virou um capítulo do guia de [Hospedagem](Hospedagem.md).

### Um erro derrubava todas as telas

- **Sintoma.** Uma falha em um painel podia deixar outros sem responder.
- **Causa.** Todas as telas dividiam a mesma página e atualizavam elementos à mão.
- **Solução.** Uma `Barreira` por painel, na migração para React.
- **O que ficou.** Isolar a falha vale mais do que tentar prever todas.

### O clique repetido

- **Sintoma.** Com a internet instável, um empréstimo podia ser registrado duas vezes.
- **Causa.** A gravação dava certo e a resposta se perdia no caminho. A pessoa, com razão, clicava de novo.
- **Solução.** A `chaveEnvio`, que faz a repetição devolver o registro que já existe.
- **O que ficou.** Todos os testes da época passavam. Um teste só pega o que alguém pensou em perguntar.

### A escola inteira em um endereço só

- **Sintoma.** O limite de requisições contava por endereço de rede, e a escola toda sai para a internet pelo mesmo. Muita gente usando junto podia esgotar o limite.
- **Causa.** O limite confundia muitas pessoas usando com uma pessoa abusando.
- **Solução.** Quem tem sessão conta pela própria conta, com a assinatura do cookie conferida antes. Só visitantes dividem o limite do endereço.
- **O que ficou.** Uma proteção precisa conhecer o lugar onde vai funcionar.

### 4 MB para desenhar ícones

- **Sintoma.** Cada primeira visita baixava 3,96 MB só de ícones, mais de dez vezes o código inicial do app.
- **Causa.** A fonte vinha completa, com milhares de desenhos, e o app usa menos de duzentos.
- **Solução.** Um script recorta a fonte, e um teste falha se um ícone usado ficar de fora.
- **O que ficou.** Medir antes de otimizar mostra onde está o peso de verdade.

## 13. Método de trabalho

### Princípios

1. **O problema vem antes da tecnologia.** Cada função responde a algo que acontecia no balcão.
2. **O erro deve ser impossível, e não improvável.** O aviso ajuda, a API recusa, o banco trava.
3. **Na dúvida, o sistema fecha.** Se não dá para confirmar que uma sessão vale, o pedido é recusado.
4. **A solução mais simples que resolve inteiro.** Cada peça a mais precisa ser atualizada, vigiada e explicada.
5. **Medir antes de otimizar.** Várias ideias de desempenho caíram porque a medição mostrou que não valiam.
6. **Uma regra, um lugar.** A exceção assumida é a conta de disponibilidade, que existe no app para avisar e na API para decidir.

### Ciclo de uma versão

1. Observar o uso e escrever o plano, com o que entra e o que fica de fora.
2. Trabalhar em uma branch, com um commit por assunto.
3. Escrever primeiro o teste que falha, quando é a correção de um erro.
4. Rodar todos os testes e revisar as telas em tema claro, escuro, inglês e celular.
5. Atualizar o número da versão em todos os lugares, com um script que também confere.
6. Publicar nesta ordem: API, guias, app e site.
7. Conferir no ar.

A API vai primeiro porque ela entende o app antigo, mas o app novo pode pedir algo que a API antiga não conhece.

### Documentação junto do código

Os guias ficam em um repositório próprio, em português e inglês. O app lê uma versão fixada por commit e tem uma cópia local de reserva. A integração contínua falha se a cópia e a original divergirem. Uma mudança de regra sem mudança no guia fica visível.

## 14. Uso de inteligência artificial

A ideia, as regras de negócio e as decisões são minhas, e escrevi à mão as duas primeiras fases do app. Usei o Claude Code, a ferramenta de programação da Anthropic, a partir de outubro: primeiro no site, depois no desempenho da API. Ele escreveu a maior parte do código da migração para React e das funções mais recentes, e ajudou a redigir este documento a partir do código.

| Comigo | Com o Claude Code |
|---|---|
| O que construir e o que recusar | Levantamento e proposta de plano |
| Regras, limites, permissões e privacidade | Código das telas, da API e dos testes |
| Padrão visual e crítica das telas | Comparação das fotos e auditoria por área |
| Aprovação do plano e da publicação | Commits separados por assunto |

O controle vem do processo: plano aprovado antes, trabalho fora do `main`, testes que precisam passar e publicação só com a minha ordem. A ferramenta rendeu porque já havia um sistema organizado, com tipos, regras separadas e testes. O que vai ao ar é responsabilidade minha.

## 15. Decisões técnicas

| Decisão | Alternativa | Por que escolhi | O que perco |
|---|---|---|---|
| PostgreSQL | Banco de documentos | Relações, transações e `CHECK` defendem o estoque | Mais rigor para mudar a estrutura |
| Bloqueio de linha | Isolamento `Serializable` | Uma espera de milissegundos, sem pedir para repetir | Preciso lembrar da ordem dos bloqueios |
| Contar por modelo | Um registro por unidade | Registro rápido no balcão | Não sei qual unidade está com quem |
| Guardar a quantidade na prateleira | Calcular sempre | Baixa condicional em uma linha | Pode divergir, e por isso há travas e testes |
| Consulta periódica | WebSocket | Sem conexão aberta por aba | Até 30 segundos de atraso em outras telas |
| Memória do processo | Redis | Uma peça a menos em 1 GB | Só funciona com uma cópia da API |
| Cookie `HttpOnly` | Token no `localStorage` | Scripts da página não alcançam a sessão | Exige defesa contra CSRF |
| Módulos próprios de estado | Redux | Já existiam, com testes | Sem ferramentas prontas de inspeção |
| Arquivos estáticos | Next.js | O app fica atrás de login, e não há servidor para renderizar | Nada é desenhado antes do JavaScript |
| Express | NestJS | Pequeno e conhecido, e o gargalo é a rede até o banco | As camadas dependem de disciplina |
| A máquina busca o deploy | O GitHub envia | Nenhuma chave da máquina fora dela | Até 5 minutos de espera |

## 16. Limites e próximos passos

- **Conta por modelo, e não por unidade.** O sistema sabe que 3 de 20 notebooks saíram, mas não quais. O controle por número é a próxima função grande.
- **Um processo.** A memória da API supõe uma cópia só. Crescer para várias exige um armazenamento compartilhado.
- **Uma escola por instalação.** Não há separação de dados entre escolas.
- **Precisa de internet.** O app não registra nada sem conexão.
- **Uma grade para todos os dias.** Feriados não são considerados.
- **Sem verificação em duas etapas** nas contas do app.
- **App e API são testados separados.** Os testes de navegador usam uma API simulada.
- **Sem teste de carga.** Não medi quantas pessoas simultâneas o sistema aguenta.
- **Sem medição de impacto.** Ainda não comparei o tempo de registro com o do papel.

O planejamento está no [Roadmap](ROADMAP.md), e o que mudou em cada versão, no [Changelog](CHANGELOG.md).

## 17. Mapa do código

| Para entender | Repositório | Comece por |
|---|---|---|
| Regra do empréstimo | API | `backend/src/services/emprestimo.service.ts` |
| Cálculo de disponibilidade | API | `backend/src/services/disponibilidade.service.ts` |
| Travas de estoque | API | `backend/src/services/estoque.service.ts` |
| Listas em memória e invalidação | API | `backend/src/lib/leituras.ts` e `lib/prisma.ts` |
| Fila de mudanças | API | `backend/src/lib/changeFeed.ts` |
| Sessão e permissões | API | `backend/src/middlewares/auth.ts` e `lib/professor.ts` |
| Máscara dos dados | API | `backend/src/lib/publicDto.ts` |
| Tabelas e restrições | API | `backend/prisma/schema.prisma` e `migrations` |
| Deploy | API | `deploy/scripts/auto-deploy.sh` |
| Teste aleatório de estoque | API | `backend/integration-tests/estoque.integration.test.ts` |
| Inicialização e painéis | App | `src/main.tsx` e `src/app/App.tsx` |
| Estado e sincronização | App | `src/core/state/loanStore.ts` e `liveSync.ts` |
| Padrão visual | App | `src/styles/base` e `src/tests/designTokens.test.ts` |

Para rodar o projeto no seu computador, siga o guia de [Desenvolvimento](DESENVOLVIMENTO.md). O desenho detalhado de cada componente está em [Arquitetura](ARQUITETURA.md).

Código: [app](https://github.com/edu-assets/app-eduassets) · [API](https://github.com/edu-assets/api-eduassets) · [site](https://github.com/edu-assets/site-eduAssets) · [guias](https://github.com/edu-assets/docs-eduassets).
