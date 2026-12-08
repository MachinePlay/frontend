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

# Build here, since the 1 GB VPS runs out of memory building beside engine
# games; it then publishes the assets, restarts machineplay-web and clears
# nginx's page cache.
deploy:
    git diff --quiet HEAD || { echo "uncommitted changes"; exit 1; }
    git fetch -q origin main
    [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || { echo "HEAD is not origin/main: push or pull first"; exit 1; }
    pnpm install --frozen-lockfile
    pnpm build
    rsync -a --delete build/ root@machineplay.org:/root/frontend/build.new/
    ssh root@machineplay.org deploy-machineplay-frontend

# Follow the render server's logs on the VPS.
logs:
    ssh -t root@machineplay.org 'journalctl -u machineplay-web -n 200 -f'
