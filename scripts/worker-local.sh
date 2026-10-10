#!/bin/sh
set -eu
npm ci --no-fund
npm run types:worker
npm run db:generate
npm run db:migrate:local
npm run build:worker
exec node node_modules/wrangler/bin/wrangler.js dev --ip 0.0.0.0 --port 8787 --inspector-port 19239
