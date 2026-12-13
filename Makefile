# Commands for the Ratspeak LoRa site. Guide: README.md.
# Run "make help" (or just "make") for the list.

PNPM        ?= pnpm
PORT        ?= 5173
SITE_PORT   ?= 8081
IMAGE       ?= ratspeak-site:local
# The server is amd64; images saved for it are built for that platform.
DEPLOY_PLATFORM ?= linux/amd64
IMAGE_ARCHIVE   := release/ratspeak-site-image.tar
ANSIBLE_DIR := infra/ansible
# Extra ansible-playbook options, e.g. ANSIBLE_ARGS="--limit ratspeak-site -v".
ANSIBLE_ARGS ?=
VAULT_FILE  := $(ANSIBLE_DIR)/inventories/prod/group_vars/prod/vault.yml
# The vault password is asked only when vault.yml is encrypted.
VAULT_ARGS  ?= $(if $(shell grep -s -l '^[[:space:]]*\$$ANSIBLE_VAULT' $(VAULT_FILE)),--ask-vault-pass,)
ANSIBLE := cd $(ANSIBLE_DIR) && ANSIBLE_CONFIG=ansible.cfg ansible-playbook \
	$(VAULT_ARGS) playbooks/site.yml $(ANSIBLE_ARGS)

.DEFAULT_GOAL := help
.PHONY: help install dev dev-mock lint fmt test test-watch coverage e2e e2e-install e2e-ui \
	build build-e2e preview check release docker-build docker-run docker-save \
	deploy-syntax deploy-check deploy deploy-firmware deploy-cert clean

help:
	@echo "make install       dependencies (pnpm install)"
	@echo "make dev           dev server on http://localhost:$(PORT) (release from release/out)"
	@echo "make dev-mock      dev server with the e2e fixture release and a simulated board"
	@echo "make lint          ESLint (with the FSD layer rules), Prettier check, TypeScript"
	@echo "make fmt           format with Prettier"
	@echo "make test          unit tests (vitest); test-watch reruns, coverage measures"
	@echo "make e2e           Playwright e2e on a simulated board (Chromium)"
	@echo "make e2e-install   install Playwright's Chromium into .playwright"
	@echo "make e2e-ui        Playwright's UI mode"
	@echo "make build         production build into dist/"
	@echo "make preview       serve dist/ on http://localhost:4173"
	@echo "make check         lint, test, e2e and build: run before every push"
	@echo "make release       stage a release, commit it to the local firmware branch, print"
	@echo "                   the deploy-firmware/gh/git push commands (runs nothing remote)"
	@echo "make docker-build  build the nginx image $(IMAGE)"
	@echo "make docker-run    run it on http://127.0.0.1:$(SITE_PORT) (SITE_PORT=...)"
	@echo "make docker-save   $(DEPLOY_PLATFORM) image into $(IMAGE_ARCHIVE) (container deploy)"
	@echo "make deploy-syntax ansible-playbook --syntax-check"
	@echo "make deploy-check  dry run of the deploy with diffs (--check --diff)"
	@echo "make deploy        build, then deploy the site, its nginx config and the staged release"
	@echo "make deploy-firmware  copy only the staged release (make release) to the server"
	@echo "make deploy-cert   first time: nginx site and Let's Encrypt certificate only"
	@echo "make clean         remove build output (dist, dist-e2e, test reports)"

install:
	$(PNPM) install

dev:
	$(PNPM) dev --port $(PORT)

dev-mock:
	$(PNPM) dev --port $(PORT) --mode e2e

lint:
	$(PNPM) lint

fmt:
	$(PNPM) fmt

test:
	$(PNPM) test

test-watch:
	$(PNPM) test:watch

coverage:
	$(PNPM) test:coverage

e2e:
	$(PNPM) test:e2e

e2e-install:
	PLAYWRIGHT_BROWSERS_PATH=.playwright $(PNPM) exec playwright install chromium

e2e-ui:
	PLAYWRIGHT_BROWSERS_PATH=.playwright $(PNPM) exec playwright test --ui

build:
	$(PNPM) build

build-e2e:
	$(PNPM) build:e2e

preview:
	$(PNPM) preview

check: lint test e2e build

release:
	bash scripts/release.sh

docker-build:
	docker build -t $(IMAGE) .

# The same restrictions as the server's compose file (templates/compose.yml.j2),
# so a local run fails the way production would.
DOCKER_RUN_FLAGS := --read-only \
	--tmpfs /tmp:uid=101,gid=101,mode=0755 \
	--tmpfs /var/cache/nginx:uid=101,gid=101,mode=0755 \
	--security-opt no-new-privileges:true

docker-run:
	docker run --rm $(DOCKER_RUN_FLAGS) -p 127.0.0.1:$(SITE_PORT):8080 $(IMAGE)

docker-save:
	mkdir -p release
	docker build --platform $(DEPLOY_PLATFORM) -t $(IMAGE) .
	docker save $(IMAGE) -o $(IMAGE_ARCHIVE)

deploy-syntax:
	cd $(ANSIBLE_DIR) && ANSIBLE_CONFIG=ansible.cfg ansible-playbook --syntax-check playbooks/site.yml

deploy-check: build
	$(ANSIBLE) --check --diff

deploy: build
	$(ANSIBLE)

deploy-firmware:
	$(ANSIBLE) --tags firmware -e ratspeak_site_require_firmware=true

deploy-cert:
	$(ANSIBLE) --tags nginx,cert

clean:
	rm -rf dist dist-e2e coverage test-results playwright-report
