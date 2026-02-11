#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

rm -f wordlist.js
echo 'window.WORD_LIST_RAW = `' > wordlist.js
cat wordlist.txt >> wordlist.js
echo '`;' >> wordlist.js
