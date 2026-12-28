# Gestão de Demandas – Prefeitura de Delfim Moreira

Planejamento do PWA. Itens marcados com **[proposta]** não estavam no pedido original: são lacunas que preenchi com um padrão sugerido. As decisões tomadas e as pendentes estão na seção 10.

## 1. Perfis

| Perfil | Como nasce | O que faz |
|---|---|---|
| Cidadão | Autocadastro | Vê as demandas em andamento e entregues, cria as suas e as edita em "Rascunho" e "Em preparação" |
| Vereador | Promovido por um admin | Cria e edita as suas demandas, tria as dos cidadãos, envia à prefeitura ou arquiva |
| Executivo | Promovido por um admin | Recebe, cancela, reclassifica o tipo, executa e entrega |
| Admin | Primeiro via script, demais pelo app | Tudo o que os outros três fazem, em qualquer demanda, exceto enviar à prefeitura, e ainda gerencia usuários, tipos e bairros |

- Todo cadastro público nasce como **cidadão**. Ninguém escolhe o próprio perfil, senão qualquer pessoa se declararia executivo.
- Admin é um quarto valor de `perfil`, que soma os poderes dos demais. Onde este plano diz "vereador associado" ou "executivo", o admin também pode. As exceções são o envio à prefeitura, que é só do vereador associado, e o rascunho alheio, que nem o admin vê.
- O admin não ignora o fluxo: ele executa as transições da tabela abaixo, menos o envio, e não cria outras, como reabrir uma demanda entregue.
- Um admin não muda o próprio perfil nem se desativa; só outro admin faz isso. Assim sempre resta ao menos um **[proposta]**.

## 2. Fluxo da demanda

```
 cidadão ──┐
           ├──> Rascunho ──> Em preparação ──> Enviada ──> Recebida ──> Em execução ──> Entregue
 vereador ─┘                       │               │            │              │
                                   v               └────────────┴──────────────┘
                               Arquivada                        v
                                                            Cancelada
```

**Rascunho** é onde a demanda fica enquanto faltam campos obrigatórios. O mínimo para criar um rascunho é **descrição e bairro**: com os dois, o botão "Salvar rascunho" é liberado. **Nada é salvo automaticamente**, nem as fotos: só ao clicar em um botão. O app avisa se a pessoa sair com algo não salvo. Com tudo preenchido, o botão "Registrar" é liberado e o autor a move para "Em preparação". A passagem é por botão, não automática, para a demanda só se tornar pública por decisão do autor.

Campos obrigatórios para registrar: **tipo, descrição, bairro, localização e vereador associado**. As fotos são o único campo opcional. Enquanto faltar algum obrigatório, o botão fica bloqueado e o banco também recusa a passagem.

**Arquivada** e **Cancelada** são coisas diferentes: arquivada é a demanda que o vereador descartou antes do envio (trote, duplicada); cancelada é a que a prefeitura recebeu e decidiu não fazer.

| De | Para | Quem | Efeito |
|---|---|---|---|
| (nova) | Rascunho | Cidadão, vereador | grava `criadoEm` |
| Rascunho | Em preparação | Só o autor | exige todos os campos obrigatórios, grava `registradaEm`, gera o protocolo |
| Em preparação | Enviada | Vereador associado | grava `enviadaEm`, trava a edição |
| Em preparação | Arquivada | Vereador associado | grava `arquivadaEm`, exige motivo |
| Enviada | Recebida | Executivo | grava `recebidaEm` |
| Enviada, Recebida ou Em execução | Cancelada | Executivo | grava `canceladaEm`, exige motivo |
| Recebida | Em execução | Executivo | grava `inicioExecucaoEm` |
| Em execução | Entregue | Executivo | grava `entregueEm` |

Entregue, Cancelada e Arquivada são finais. Qualquer outra transição é recusada **pelo banco**, não só escondida na tela.

**Edição**
- Rascunho: só o autor edita.
- Em preparação: o autor edita. O vereador associado, como coautor, também edita a demanda do cidadão. Os campos obrigatórios não podem ser esvaziados, e a demanda não volta a rascunho.
- **Exclusão:** só o autor, em "Rascunho" ou "Em preparação". O vereador associado e o admin não excluem demanda de outra pessoa; para descartá-la, arquivam. A numeração do protocolo pode, por isso, ter lacunas.
- De "Enviada" em diante, e em "Arquivada": descrição, bairro, localização e fotos ficam congelados. O executivo pode mudar apenas o **tipo**, em Enviada ou Recebida. A partir de "Em execução", o tipo também congela.

**Tipo da demanda**
- Existe um tipo fixo **"Outro"**, para quando nenhum dos cadastrados serve. Ele não pode ser desativado e aparece sempre por último na lista.
- A janela de "Receber" mostra o tipo atual, e o executivo confirma ou troca ali mesmo. Se for "Outro", o app sugere reclassificar, sem obrigar.
- **Só o admin cria tipos**, assim como renomeia, ordena e desativa. Quando ele cria um tipo novo, o executivo já pode atribuí-lo às demandas em Enviada ou Recebida.

**Vereador associado**
- Demanda de vereador: é o próprio autor.
- Demanda de cidadão: ele escolhe o vereador, obrigatoriamente. O vereador escolhido funciona como **coautor**: vê tudo o que o cidadão vê daquela demanda, inclusive se for cancelada, e recebe as mesmas notificações.
- A coautoria começa no registro. O rascunho continua visível só ao autor.
- Se o vereador deixar o cargo ou for desativado, as demandas **continuam associadas a ele**. As que estiverem em "Em preparação" só podem ser enviadas depois que o autor ou um admin escolher outro vereador. As criadas pelo próprio vereador não mudam de associado: o admin só pode arquivá-las.

**Visibilidade**

| Coluna | Autor | Vereador associado | Outros cidadãos | Outros vereadores | Executivo | Admin |
|---|---|---|---|---|---|---|
| Rascunho | sim | não | não | não | não | não |
| Em preparação, Enviada, Recebida, Em execução, Entregue | sim | sim | sim | sim | sim | sim |
| Arquivada | sim | sim | não | sim | não | sim |
| Cancelada | sim | sim | não | não | sim | sim |

- O autor sempre vê as próprias demandas, em qualquer status, com o motivo se canceladas ou arquivadas.
- Quem não tem conta não vê nada. Ver não é editar: o cidadão só altera a sua, e só em "Rascunho" e "Em preparação".
- A restrição vale para a demanda inteira (detalhe, fotos, histórico), não só para a coluna.
- O nome do autor é visível a todos, acompanhado do rótulo do perfil: "Maria Silva · Cidadão".

**Localização**
- Toda demanda tem localização GPS, **obrigatória**. O botão "Usar minha localização" lê o GPS do aparelho, e a pessoa ajusta o pino no mapa. Quem registra de casa, ou nega a permissão, posiciona o pino manualmente.
- Se o ponto cair longe do município, o app avisa, mas não bloqueia.

## 3. Telas

| Rota | Tela | Acesso |
|---|---|---|
| `/entrar` | Login: e-mail e senha, ou Google | público |
| `/cadastro` | Nome, e-mail, telefone, senha, aceite dos termos | público |
| `/completar-cadastro` | Dados que faltam no primeiro acesso com Google | conta sem cadastro |
| `/recuperar-senha` | Envio do link de redefinição | público |
| `/privacidade` | Termos de uso e política de privacidade (LGPD) | público |
| `/board` | Board por status, igual para todos | autenticado (cidadão: só leitura) |
| `/minhas-demandas` | Todas as próprias demandas, inclusive rascunhos, canceladas e arquivadas, com linha do tempo | cidadão, vereador, admin |
| `/descartadas` | Arquivadas e canceladas, com o motivo | vereador, executivo, admin |
| `/demandas/nova` | Formulário com fotos (câmera ou galeria) e localização no mapa; pode ser salvo como rascunho | cidadão, vereador, admin |
| `/demandas/:id` | Detalhe, fotos, mapa, histórico e ações permitidas | conforme visibilidade |
| `/demandas/:id/editar` | Edição | "Rascunho": autor. "Em preparação": autor, vereador associado ou admin |
| `/dashboard` | Indicadores | vereador, executivo, admin |
| `/perfil` | Dados pessoais, notificações, sair, excluir conta | autenticado |
| `/admin/usuarios` | Definir perfil, desativar acesso | admin |
| `/admin/tipos` | Criar, renomear, ordenar, desativar tipos | admin |
| `/admin/bairros` | Criar (vários de uma vez), renomear, desativar; em ordem alfabética | admin |

**Board**
- Cinco colunas, iguais para todos: Em preparação, Enviada, Recebida, Em execução e Entregue. No desktop, com arrastar e soltar; só as colunas de destino válidas para aquele perfil aceitam o cartão.
- **Rascunhos não aparecem no board**: ficam em "Minhas demandas". **Arquivadas e canceladas também não**: o autor as vê em "Minhas demandas", e vereador, executivo e admin, na tela "Arquivadas e canceladas", conforme a visibilidade da seção 2.
- Celular: uma coluna por vez, com abas e contador. A movimentação é por botão ("Enviar", "Receber"), pois arrastar entre colunas em tela pequena funciona mal. Os botões também existem no desktop, por acessibilidade.
- Registrar, enviar e entregar pedem confirmação, já que não há volta. Cancelar e arquivar abrem um diálogo com o campo **motivo**, obrigatório.
- Cartão: protocolo, tipo, bairro, trecho da descrição, autor com rótulo do perfil, vereador, data de criação, dias na etapa e botão de localização, que abre o mapa. Sem miniatura: as fotos aparecem só no detalhe.
- Filtros: tipo, bairro, vereador, período e texto. "Entregue" mostra os últimos 90 dias por padrão, com opção de ver um ano ou todas.

**Dashboard**
- **No período** (este mês, 3 meses, 12 meses ou tudo, sempre a partir do dia 1): registradas, entregues, canceladas (só executivo e admin) e arquivadas (só vereador e admin).
- Registradas por tipo e por bairro; registradas x entregues por mês, ou por ano se passar de 24 meses.
- Tempo médio em cada etapa, contando as demandas que a concluíram no período, e do registro à entrega.
- **Agora**, sem depender do período: abertas, em execução e as cinco abertas há mais tempo.
- Rascunhos não entram em nenhum indicador. Arquivadas e canceladas só entram nos próprios totais: como nem todos as veem, incluí-las nos demais daria números diferentes para cada perfil.
- O vereador alterna entre todas e as associadas a ele.

## 4. Modelo de dados (Firestore)

```
usuarios/{uid}
  nome, email, telefone
  perfil: 'cidadao' | 'vereador' | 'executivo' | 'admin'
  ativo: boolean
  aceiteTermosEm, criadoEm

vereadores/{uid}            # espelho público, para o cidadão escolher sem ler `usuarios`
  nome, ativo

tipos/{id}                  # sementes: Obras, Água, Lixo, Outro (id fixo "outro")
  nome, icone, ordem, ativo

bairros/{id}
  nome, ordem, ativo

demandas/{id}
  protocolo                 # ex.: 2027-0042, gerado no servidor ao registrar
  descricao, tipoId, bairroId
  localizacao               # GeoPoint (latitude, longitude)
  fotos: [{ caminho, largura, altura }]     # opcional, até 6
  status: 'rascunho' | 'preparacao' | 'enviada' | 'recebida' | 'execucao' | 'entregue'
        | 'cancelada' | 'arquivada'
  autorId, autorNome, autorPerfil
  vereadorId, vereadorNome  # coautor
  criadoEm, registradaEm, enviadaEm, recebidaEm, inicioExecucaoEm, entregueEm
  canceladaEm, motivoCancelamento
  arquivadaEm, motivoArquivamento
  atualizadoEm, atualizadoPor

demandas/{id}/historico/{id}   # escrito só pelo servidor
  acao, de, para, porId, porNome, porPerfil, em

usuarios/{uid}/dispositivos/{id}   # tokens de notificação
contadores/{ano}                   # sequência do protocolo
```

- Em rascunho, só descrição e bairro são exigidos. As regras exigem o preenchimento na passagem para "Em preparação".
- Tipos e bairros são **desativados, nunca apagados**: demandas antigas continuam apontando para eles.
- As regras do Firestore recusam a consulta inteira se ela puder trazer algo proibido. Por isso arquivadas e canceladas são buscadas com uma consulta diferente para cada perfil. Histórico e fotos seguem a visibilidade da demanda.
- `fotos` guarda o caminho no Storage, não uma URL com token, que daria acesso também a quem não tem conta.

## 5. Arquitetura

| Camada | Escolha |
|---|---|
| Front | Angular 22, componentes standalone, signals, rotas lazy, SCSS |
| Mapa | Leaflet com OpenStreetMap, sem chave nem custo; carregado só nas telas que o usam |
| Interação | Angular CDK (drag and drop, diálogos, acessibilidade), sem o visual do Material |
| Firebase | AngularFire 22: Auth, Firestore, Storage, Hosting, Functions, Messaging, App Check |
| PWA | `@angular/service-worker`: instalável, com aviso de nova versão |
| Testes | Vitest para a lógica; emuladores do Firebase para as regras |

**Diferenças em relação ao `personal-website`.** Ele usa Angular 20, cujo suporte de 18 meses terminou em novembro de 2026; por isso este começa no 22. O Angular 22 **não aceita o Node 25.0.0 instalado nesta máquina** (exige 22.22+, 24.15+ ou 26+). Instalar o Node 24 via `nvm` e fixá-lo em `.nvmrc`. Mantemos o resto do padrão: standalone, `loadComponent`, `inject()`, signals, SCSS, `Makefile` com `build` e `deploy`.

**Onde fica cada regra**
- **Security Rules**: permissões, transições e campos alteráveis. É a barreira real.
- **Angular**: um único arquivo, `fluxo.ts`, descreve as transições e decide quais botões e colunas mostrar.
- **Cloud Functions**: só o que o cliente não pode fazer com confiança, isto é, protocolo, histórico, notificações e exclusão de conta.

O perfil fica em `usuarios/{uid}` e as regras o consultam com `get()`. Custa uma leitura extra por operação, mas a promoção ou desativação vale na hora, sem esperar a renovação do token.

```
src/app/
  core/          auth, guards, fluxo.ts, modelos, serviços do Firestore
  shared/        botão, cartão, campo, diálogo, chip de status
  features/      auth, board, demandas, dashboard, perfil, admin
  layout/        cabeçalho, navegação inferior (celular) e lateral (desktop)
src/styles/      _paleta.scss, _tema.scss, _base.scss
functions/       protocolo, histórico, notificações, exclusão de conta
firestore.rules  storage.rules  firestore.indexes.json
tests/rules/
```

## 6. Cores

O `jaguar.svg` tem exatamente três cores: amarelo `#fcbe26`, cinza `#646464` e branco `#ffffff`. São duas camadas de variáveis CSS, e os componentes usam **somente a segunda**:

```scss
// _paleta.scss: valores brutos. Os demais tons são derivados.
:root {
  --amarelo-500: #fcbe26;   // jaguar
  --amarelo-100: #fff3d1;
  --amarelo-800: #8a5f00;
  --cinza-900:   #2b2b2b;
  --cinza-600:   #646464;   // jaguar
  --cinza-200:   #e4e4e2;
  --cinza-50:    #f5f5f4;
  --branco:      #ffffff;   // jaguar
}

// _tema.scss: significado
:root {
  --cor-primaria:          var(--amarelo-500);
  --cor-sobre-primaria:    var(--cinza-900);
  --cor-primaria-suave:    var(--amarelo-100);
  --cor-destaque-texto:    var(--amarelo-800);
  --cor-fundo:             var(--cinza-50);
  --cor-superficie:        var(--branco);
  --cor-texto:             var(--cinza-900);
  --cor-texto-secundario:  var(--cinza-600);
  --cor-borda:             var(--cinza-200);
  // + --cor-status-* (uma por coluna), --cor-erro, --cor-sucesso
}
```

Trocar o estilo é editar `_tema.scss` ou acrescentar um bloco `[data-tema="outro"]`. Duas exceções ficam fora do CSS e precisam ser trocadas à parte: `theme_color` no manifest e os ícones.

**Contraste.** Branco sobre o amarelo dá 1,68:1, ilegível (o mínimo é 4,5:1). Botões amarelos levam texto escuro (8,45:1), e o amarelo não é usado como cor de texto sobre branco. O cinza `#646464` sobre branco passa, com 5,92:1.

O pedido cita o SVG como referência de **cores**; o desenho da onça não entra no app. O ícone do PWA precisa ser definido (seção 10).

## 7. Segurança e privacidade

- Regras negam tudo por padrão, e cada transição permitida e proibida tem teste.
- No cadastro, a regra só aceita `perfil == 'cidadao'`. Depois, só um admin altera esse campo.
- E-mail verificado é exigido para criar demanda, e o App Check reduz abuso automatizado.
- Ao sair, o cache local é apagado, pois o aparelho pode ser compartilhado.
- Fotos são comprimidas no aparelho (cerca de 1600 px), o que também **remove o GPS** embutido. A localização da demanda é só a que a pessoa confirma no mapa. O Storage aceita só imagem, até 2 MB.
- Como todos veem as demandas já em "Em preparação", nome, texto, fotos e localização aparecem **antes de qualquer triagem**. O formulário e os termos avisam que isso é visível aos demais usuários e pedem para não incluir rostos, placas ou dados pessoais.
- LGPD: aceite dos termos, coleta mínima e exclusão de conta. Na exclusão, feita pela própria pessoa no Perfil após confirmar a senha, os dados pessoais e os rascunhos são apagados, e as demandas e o histórico que ela criou como cidadã passam a mostrar "Conta excluída". Atos de vereador, executivo e admin mantêm o nome, por serem registro da administração **[proposta]**. O único admin ativo não pode se excluir. O texto jurídico deve ser validado pela prefeitura.

## 8. Uso offline e notificações

- Offline na v1: o app abre e mostra as demandas já carregadas. Um rascunho sem fotos pode ser salvo sem sinal e sincroniza depois. Enviar fotos e registrar exigem conexão, porque o upload não tem fila offline nativa. Uma fila de envio fica para depois da v1, se o sinal na zona rural se mostrar um problema.
- Notificações: o autor a cada mudança de status da sua demanda (com o motivo, se cancelada ou arquivada), o vereador associado quando a demanda é registrada e em cada mudança seguinte, o executivo quando chega uma "Enviada". Quem fez a mudança não é avisado dela. Cada pessoa ativa por aparelho, no Perfil.
- No iPhone, push só funciona com o PWA instalado na tela inicial (iOS 16.4+), e o Perfil mostra essa instrução.

## 9. Etapas

| # | Entrega | Pronto quando |
|---|---|---|
| 0 (concluída) | Base: Angular, PWA, tema, layout, emuladores, Makefile | app instalável abre com o tema |
| 1 (concluída) | Login, cadastro, recuperação, perfis, guards, primeiro admin | cada perfil vê só o seu menu e o admin vê todos |
| 2 (concluída) | Rascunho; criar, editar e detalhar demanda, com fotos e mapa; tipos e bairros iniciais | cidadão e vereador registram pelo celular, com localização e, se quiserem, fotos |
| 3 (concluída) | Fluxo, reclassificação de tipo pelo executivo, regras de transição com testes, board, protocolo, histórico | uma demanda vai de "Rascunho" a "Entregue", e outras a "Cancelada" e "Arquivada" com motivo |
| 4 (concluída) | Telas de admin: usuários, tipos, bairros | prefeitura opera sem o desenvolvedor |
| 5 (concluída) | Dashboard | indicadores conferem com os dados de teste |
| 6 (concluída) | Notificações, App Check, exclusão de conta, acessibilidade | pronto para o piloto |

As regras de acesso de cada coleção entram junto com ela, não no fim. Sugiro um piloto com um vereador e um executivo ao fim da etapa 4.

**Infra.** Criar um projeto Firebase novo na conta atual, que já tem cartão cadastrado, separado do `caiolagana-c1455`. Vincular o projeto novo ao plano Blaze, exigido por Storage e Functions, e configurar alerta de orçamento. Usar a região `southamerica-east1` para o Firestore, que não pode ser mudada depois. O projeto real é `demandas-delfim`, criado em 28/12/2026, com o Firestore em São Paulo; no `.firebaserc` ele é o alias `producao`. O padrão continua sendo o projeto demo, para emuladores e testes nunca alcançarem os dados reais. O Google Analytics, oferecido na criação, não é usado pelo app. O bucket das fotos fica nos Estados Unidos (`us-east1`), por escolha do usuário, para usar a cota gratuita do Storage; o texto de privacidade informa isso, e a prefeitura precisa validar essa transferência (LGPD). Trocar depois exige migrar as fotos.

## 10. Decisões

**Tomadas**

| Tema | Decisão |
|---|---|
| Visibilidade | "Arquivada" só para vereadores, "Cancelada" só para executivos, demais para todos; o admin vê ambas. O autor e o vereador associado veem as suas |
| Vereador associado | Escolhido pelo cidadão, atua como coautor a partir do registro |
| Campos obrigatórios | Todos, exceto fotos |
| Fotos | Só no detalhe, nunca no board |
| Tipo "Outro" | Sempre disponível para cidadão e vereador |
| Mudança de tipo | Pelo executivo, só em Enviada ou Recebida; só o admin cria tipos |
| Rascunho | Demanda incompleta, visível só ao autor; exige ao menos descrição e bairro |
| Edição pelo cidadão | Só a sua, em "Rascunho" e "Em preparação" |
| Exclusão | Só pelo autor, em "Rascunho" e "Em preparação" |
| Nome do autor | Visível a todos, com o rótulo do perfil |
| Localização | GPS obrigatório em toda demanda |
| Colunas do board | As cinco etapas do andamento; sem Rascunho, Arquivada e Cancelada |
| Trote ou duplicada | Status "Arquivada", distinto de "Cancelada" |
| Cancelamento | A partir de Enviada, Recebida ou Em execução, com motivo obrigatório |
| Admin | Pode tudo que cidadão, vereador e executivo podem, menos enviar à prefeitura, mais a administração |
| Plataforma | Angular 22; Firebase na conta atual, com cartão já cadastrado |

**Pendentes**

| # | Pergunta | Padrão adotado se nada for dito |
|---|---|---|
| 1 | Um movimento errado pode ser desfeito? | Não; há confirmação antes |
| 2 | Nome, ícone e domínio do app | "Demandas Delfim Moreira", ícone neutro, `*.web.app` |
| 3 | Lista oficial de bairros, incluindo a zona rural | Precisa vir da prefeitura; lista provisória até lá |
