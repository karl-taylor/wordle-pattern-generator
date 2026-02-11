# Wordle Pattern Maker

This is a vibe-coded test project.

It is a small static tool for building Wordle feedback patterns and finding candidate words from a local word list.

## What It Does

- Renders a 6x5 Wordle-style grid.
- Click a tile to cycle: blank -> green -> yellow -> blank.
- Accepts a 5-letter solution word.
- Matches each row pattern against the word list and suggests a word per row.
- Uses a compact URL state:
  - `submit` encodes all 30 tile states in reading order.
  - `_` = blank, `y` = yellow, `g` = green.

## Project Files

- `index.html`: main app UI and logic.
- `wordlist.js`: one long string (`window.WORD_LIST_RAW`) with newline-separated words.
- `wordlist.txt`: editable source word list (one word per line).
- `index.php`: earlier server-side version kept for reference.

## Running

Open `index.html` directly in your browser (`file://`).

No server required.

## Updating the Word List

1. Edit `wordlist.txt` (one 5-letter word per line).
2. Regenerate `wordlist.js`:

```bash
./update-wordlist.sh
```
