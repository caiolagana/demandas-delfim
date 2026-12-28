# Demandas Delfim Moreira

PWA de gestão de demandas da prefeitura, em Angular 22 e Firebase. O plano completo está em [docs/PLANEJAMENTO.md](docs/PLANEJAMENTO.md).

## Desenvolvimento

Requer `nvm` (Node 24, fixado em `.nvmrc`) e Java 21+ para os emuladores.

```bash
nvm install       # só na primeira vez
make install
make emulators    # terminal 1: Auth, Firestore, Storage e Functions locais; painel em http://localhost:4000
make start        # terminal 2: http://localhost:4200
make usuarios-teste   # uma conta de cada perfil: cidadao@teste.com, ..., senha teste1234
```

E-mails de verificação e de senha não são enviados pelos emuladores: o link aparece no terminal 1. As notificações também não: cada uma aparece lá como `[aviso] Fulano: ...`.

Os dados dos emuladores ficam em `dados-emulador/`, salvos ao encerrar com Ctrl+C.

| Comando | O que faz |
|---|---|
| `make perfil EMAIL=... PERFIL=admin` | muda o perfil de uma conta já cadastrada; use com `PRODUCAO=1` para criar o primeiro admin real |
| `make dados-iniciais` | cria tipos e bairros que faltam; aceita `PRODUCAO=1`. `make usuarios-teste` já faz isto |
| `make test` | testes do app |
| `make test-rules` | testes das Security Rules, em portas próprias (`firebase.teste.json`) |
| `make test-functions` | testes do protocolo, do histórico, dos avisos e da exclusão de conta, nas mesmas portas de teste |
| `make build` | build de produção, com service worker |
| `make deploy` | testa, compila e publica no projeto real, `demandas-delfim` |

## Cores e ícone

As cores ficam em `src/styles/_tema.scss`. O ícone de origem é `design/icone.svg`.

## Projeto Firebase real

O app publicado usa `demandas-delfim` (alias `producao` em `.firebaserc`, configuração em `environment.ts`). Emuladores e testes usam o projeto `demo-gestao-demandas`, que não existe de verdade: nada feito neles chega aos dados reais.

Na primeira publicação:

1. No primeiro deploy, aceite a permissão para as regras do Storage lerem o Firestore; sem ela, nenhuma foto abre.
2. Libere a leitura das fotos pelo navegador: `gcloud storage buckets update gs://demandas-delfim.firebasestorage.app --cors-file=cors.json`. O acesso continua exigindo login.
3. `make dados-iniciais PRODUCAO=1`, depois `make perfil EMAIL=... PERFIL=admin PRODUCAO=1`. Os dois usam a credencial de `GOOGLE_APPLICATION_CREDENTIALS`, que precisa ser da conta dona do projeto.
4. **Notificações:** em Configurações do projeto > Cloud Messaging, gere o par de chaves de Web Push e copie a chave pública para `chaveNotificacoes`. Sem ela, o Perfil mostra "Não disponíveis". Teste em um Android e em um iPhone com o app instalado.
5. **App Check:** registre o app web com o reCAPTCHA Enterprise e copie a chave de site para `chaveAppCheck`. Publique, confira no painel que os acessos chegam como verificados e só então ative a exigência no Firestore e no Storage; antes disso, ela bloquearia todo mundo.
6. Configure um alerta de orçamento.
