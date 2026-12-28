# Demandas Delfim Moreira

PWA de gestão de demandas da prefeitura, em Angular 22 e Firebase. O plano completo está em [docs/PLANEJAMENTO.md](docs/PLANEJAMENTO.md).

## Desenvolvimento

Requer `nvm` (Node 24, fixado em `.nvmrc`) e Java 21+ para os emuladores.

```bash
nvm install       # só na primeira vez
make install
make emulators    # terminal 1: Auth, Firestore e Storage locais; painel em http://localhost:4000
make start        # terminal 2: http://localhost:4200
```

Os dados dos emuladores ficam em `dados-emulador/`, salvos ao encerrar com Ctrl+C.

| Comando | O que faz |
|---|---|
| `make test` | testes do app |
| `make test-rules` | testes das Security Rules (com `make emulators` parado) |
| `make build` | build de produção, com service worker |
| `make deploy` | testa, compila e publica; bloqueado até haver um projeto Firebase real |

## Cores e ícone

As cores ficam em `src/styles/_tema.scss`. O ícone de origem é `design/icone.svg`.
