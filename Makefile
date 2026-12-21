# Local development. Everything here talks to the local dev server — a
# production build is a CI concern (TOKITOKI_BASE_URL unset), so an extension
# built from this file can never report to production.
#
#   make            Run Chrome with the extension loaded, reloading on change
#   make build      Build the unpacked extension into .output/chrome-mv3
#   make zip        Build and zip it for the Chrome Web Store
#   make check      Types, lint and tests
#   make clean      Remove everything generated
#   make remote REMOTE=<ssh host>
#                   Build and copy to ~/tokitoki-chrome-dev on another
#                   machine, to load there as an unpacked extension

export TOKITOKI_BASE_URL := http://localhost:9093
# Signed in without a key until the server's sign-in exists (lib/config.ts).
# `make TOKITOKI_FAKE_SIGN_IN=0 …` to see the signed-out popup.
export TOKITOKI_FAKE_SIGN_IN ?= 1

.DEFAULT_GOAL := dev
.PHONY: dev build zip check clean remote

node_modules: package.json package-lock.json
	npm ci
	@touch node_modules

dev: node_modules
	npm run dev

build: node_modules
	npm run build

zip: node_modules
	npm run zip

check: node_modules
	npm run check
	npm run lint
	npm test

clean:
	rm -rf .output .wxt node_modules

REMOTE_DIR ?= tokitoki-chrome-dev

remote: build
	@test -n "$(REMOTE)" || { echo "usage: make remote REMOTE=<ssh host>"; exit 1; }
	@if command -v rsync >/dev/null; then \
		echo "rsync -> $(REMOTE):$(REMOTE_DIR)"; \
		rsync -a --delete .output/chrome-mv3/ $(REMOTE):$(REMOTE_DIR)/; \
	else \
		echo "tar over ssh -> $(REMOTE):$(REMOTE_DIR) (no rsync here)"; \
		ssh $(REMOTE) 'rm -rf "$$HOME/$(REMOTE_DIR)" && mkdir -p "$$HOME/$(REMOTE_DIR)"' && \
		tar -C .output/chrome-mv3 -cf - . | ssh $(REMOTE) 'tar -C "$$HOME/$(REMOTE_DIR)" -xf -'; \
	fi
