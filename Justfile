dev:
    pnpm dev

install:
    pnpm install

build:
    pnpm build

lint:
    pnpm lint

test:
    pnpm test

# Regenerate TS types from ./openapi.json; `just gen-api` in the umbrella dir
# refreshes that first.
gen-api:
    pnpm gen-api

# Build on the VPS, publish the assets, restart machineplay-web and clear
# nginx's page cache.
deploy:
    ssh root@machineplay.org deploy-machineplay-frontend

# Follow the render server's logs on the VPS.
logs:
    ssh -t root@machineplay.org 'journalctl -u machineplay-web -n 200 -f'
