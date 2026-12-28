SHELL := /bin/bash
# Usa o Node do .nvmrc, qualquer que seja o padrão da máquina.
NODE := . "$$HOME/.nvm/nvm.sh" && nvm use --silent &&

.PHONY: install start emulators usuarios-teste dados-iniciais perfil test test-rules build deploy

install:
	$(NODE) npm ci

start:
	$(NODE) npm start

emulators:
	$(NODE) npm run emulators

# Contas de teste, tipos e bairros nos emuladores (que precisam estar rodando).
usuarios-teste:
	$(NODE) node scripts/usuarios-teste.mjs

# Tipos e bairros iniciais. make dados-iniciais [PRODUCAO=1]
dados-iniciais:
	$(NODE) node scripts/dados-iniciais.mjs $(if $(PRODUCAO),--producao)

# make perfil EMAIL=fulano@exemplo.com PERFIL=admin [PRODUCAO=1]
perfil:
	$(NODE) node scripts/definir-perfil.mjs "$(EMAIL)" "$(PERFIL)" $(if $(PRODUCAO),--producao)

test:
	$(NODE) npm test -- --watch=false

test-rules:
	$(NODE) npm run test:rules

build:
	$(NODE) npm run build

deploy:
	@! grep -q "demo-" src/environments/environment.ts .firebaserc || \
	  { echo "Configure o projeto Firebase real em src/environments/environment.ts e .firebaserc."; exit 1; }
	$(MAKE) test test-rules build
	$(NODE) npx firebase deploy --only hosting,firestore,storage
