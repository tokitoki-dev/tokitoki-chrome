#!/bin/sh
# Store screenshots (1280x800) and promo tiles (440x280), in every language,
# from the real popup and settings pages of a production build with the
# chrome.* API stubbed (src/stub.js). Needs Google Chrome and python3.
#   sh store/shoot.sh
set -eu
cd "$(dirname "$0")/.."
npm run build >/dev/null
work=$(mktemp -d)
mkdir "$work/site"
cp -R .output/chrome-mv3/. "$work/site/"
cp store/src/* "$work/site/"
for page in popup options; do
  sed -i.bak 's#<head>#<head><script src="/stub.js"></script>#' "$work/site/$page.html"
done
# The composition names the build's font files, which change only with the font.
for font in $(ls "$work/site/assets" | grep -E 'public-sans-latin-(400|600)-normal-.*\.woff2$'); do
  weight=$(echo "$font" | sed -E 's/.*-(400|600)-normal.*/\1/')
  sed -i.bak -E "s#public-sans-latin-$weight-normal-[^']*\.woff2#$font#" "$work/site/compose.css"
done

port=8765
python3 -m http.server "$port" --bind 127.0.0.1 --directory "$work/site" >/dev/null 2>&1 &
server=$!
trap 'kill $server; rm -rf "$work"' EXIT
sleep 1

chrome="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
shoot() { # name path size
  "$chrome" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$work/profile" \
    --blink-settings=preferredColorScheme=1 --force-device-scale-factor=1 \
    --window-size="$3" --virtual-time-budget=4000 \
    --screenshot="store/$1.png" "http://127.0.0.1:$port/$2" 2>/dev/null
}
for lang in en zh_CN ja; do
  shoot "$lang-1-popup" "compose.html?shot=1&lang=$lang" 1280,800
  shoot "$lang-2-settings" "compose.html?shot=2&lang=$lang" 1280,800
  shoot "$lang-tile" "tile.html?lang=$lang" 440,280
done
ls store/*.png
