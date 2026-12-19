#!/usr/bin/env bash
# Keep the FastAPI frontend intact. Build its static variant in an isolated copy.
set -eu
cd "$(dirname "$0")/.."
work=$(mktemp -d ./build-pages.XXXXXX)
echo "Building public site in $work"
for item in components features lib public types next.config.ts tsconfig.json package.json package-lock.json; do
  cp -R "../frontend/$item" "$work/"
done
mkdir "$work/app"
cp ../frontend/app/{page.tsx,layout.tsx,globals.css} "$work/app/"
cp src/sample.json "$work/public/"
cp pages/demo.ts "$work/lib/api/"
patch --batch --fuzz=0 -p1 -d "$work" < pages/static-export.patch
cd "$work"
npm ci --no-audit --no-fund
NEXT_PUBLIC_PALM_DEMO=true npm run build:pages
echo "Publish only $work/out to gh-pages"
