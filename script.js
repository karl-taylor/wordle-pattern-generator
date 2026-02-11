(() => {
    let wordList = [];

    const rows = 6;
    const cols = 5;
    const stateLabels = ['blank', 'yellow', 'green'];

    const form = document.getElementById('wordle-form');
    const grid = document.getElementById('pattern-grid');
    const solutionInput = document.getElementById('solution');
    const realtimeToggle = document.getElementById('realtime-toggle');
    const findWordsButton = document.getElementById('find-words-btn');
    const resetButton = document.getElementById('reset-grid');
    const submitPatternInput = document.getElementById('submit-pattern');
    const errorEl = document.getElementById('error');
    const resultsSection = document.getElementById('results-section');
    const resultsBody = document.getElementById('results-body');
    const calcTimerEl = document.getElementById('calc-timer');
    const params = new URLSearchParams(window.location.search);
    const stateChars = ['_', 'y', 'g'];
    const charToState = { _: 0, y: 1, g: 2 };

    const rowMatches = Array(rows).fill(null);
    const wordUseCount = new Map();
    const resultCells = [];
    const resultRows = [];

    function normalizeWord(value) {
        return (value || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 5);
    }

    function setTimer(ms) {
        calcTimerEl.textContent = `Calculation time: ${ms.toFixed(2)} ms`;
    }

    function resetTimer() {
        calcTimerEl.textContent = 'Calculation time: -';
    }

    function loadWordList() {
        if (typeof window.WORD_LIST_RAW !== 'string') {
            errorEl.textContent = 'Could not load wordlist.js.';
            resultsSection.style.display = 'none';
            return false;
        }

        wordList = window.WORD_LIST_RAW
            .split(/\r?\n/)
            .map((line) => normalizeWord(line))
            .filter((word) => word.length === 5);

        if (wordList.length === 0) {
            errorEl.textContent = 'wordlist.js did not contain valid 5-letter words.';
            resultsSection.style.display = 'none';
            return false;
        }

        return true;
    }

    function evaluateGuess(guess, solution) {
        const result = [0, 0, 0, 0, 0];
        const remaining = {};

        for (let i = 0; i < 5; i++) {
            if (guess[i] === solution[i]) {
                result[i] = 2;
            } else {
                remaining[solution[i]] = (remaining[solution[i]] || 0) + 1;
            }
        }

        for (let i = 0; i < 5; i++) {
            if (result[i] === 0) {
                const letter = guess[i];
                if ((remaining[letter] || 0) > 0) {
                    result[i] = 1;
                    remaining[letter]--;
                }
            }
        }

        return result;
    }

    function getSubmitPatternFromQuery() {
        return (params.get('submit') || '').toLowerCase();
    }

    function readStateFromQuery(index) {
        const pattern = getSubmitPatternFromQuery();
        const char = pattern[index];
        return charToState[char] ?? 0;
    }

    function setTileState(tile, state) {
        tile.dataset.state = String(state);
        const row = Number(tile.dataset.row);
        const col = Number(tile.dataset.col);
        tile.setAttribute('aria-label', `Row ${row + 1} Col ${col + 1} ${stateLabels[state]}`);
    }

    function encodePatternFromGrid() {
        return Array.from(grid.querySelectorAll('.tile'))
            .map((tile) => stateChars[Number(tile.dataset.state || '0')] || '_')
            .join('');
    }

    function syncUrlFromState() {
        const url = new URL(window.location.href);
        const solution = normalizeWord(solutionInput.value);

        if (solution.length > 0) {
            url.searchParams.set('solution', solution);
        } else {
            url.searchParams.delete('solution');
        }

        url.searchParams.set('submit', encodePatternFromGrid());
        history.replaceState(null, '', url.toString());
    }

    function buildGrid() {
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const index = row * cols + col;
                const state = readStateFromQuery(index);

                const tile = document.createElement('button');
                tile.type = 'button';
                tile.className = 'tile';
                tile.dataset.row = String(row);
                tile.dataset.col = String(col);
                setTileState(tile, state);

                tile.addEventListener('click', () => {
                    const current = Number(tile.dataset.state || '0');
                    const next = current === 0 ? 2 : current === 2 ? 1 : 0;
                    setTileState(tile, next);
                    submitPatternInput.value = encodePatternFromGrid();
                    syncUrlFromState();

                    if (realtimeToggle.checked) {
                        runSingleRowRealtime(row);
                    }
                });

                grid.appendChild(tile);
            }
        }
    }

    function buildResultRows() {
        resultsBody.innerHTML = '';
        for (let row = 0; row < rows; row++) {
            const tr = document.createElement('tr');
            const rowCell = document.createElement('td');
            const wordCell = document.createElement('td');
            rowCell.textContent = String(row + 1);
            wordCell.textContent = 'No match found';
            tr.appendChild(rowCell);
            tr.appendChild(wordCell);
            resultsBody.appendChild(tr);
            resultCells[row] = wordCell;
            resultRows[row] = tr;
        }
    }

    function renderRowResult(row) {
        const match = rowMatches[row];
        resultCells[row].textContent = match ? match.toUpperCase() : 'No match found';
        resultRows[row].classList.toggle('no-match', !match);
    }

    function clearAssignments() {
        wordUseCount.clear();
        for (let row = 0; row < rows; row++) {
            rowMatches[row] = null;
        }
    }

    function addWordUsage(word) {
        if (!word) {
            return;
        }
        const count = wordUseCount.get(word) || 0;
        wordUseCount.set(word, count + 1);
    }

    function removeWordUsage(word) {
        if (!word) {
            return;
        }
        const count = wordUseCount.get(word) || 0;
        if (count <= 1) {
            wordUseCount.delete(word);
            return;
        }
        wordUseCount.set(word, count - 1);
    }

    function getRowPattern(row) {
        const tiles = grid.querySelectorAll('.tile');
        const values = [];
        for (let col = 0; col < cols; col++) {
            const index = row * cols + col;
            values.push(Number(tiles[index].dataset.state || '0'));
        }
        return values;
    }

    function findMatchForPattern(solution, target) {
        let fallbackMatch = null;

        for (const word of wordList) {
            const evaluation = evaluateGuess(word, solution);
            const same = evaluation.every((value, i) => value === target[i]);
            if (!same) {
                continue;
            }

            if (!wordUseCount.has(word)) {
                return word;
            }

            if (!fallbackMatch) {
                fallbackMatch = word;
            }
        }

        return fallbackMatch;
    }

    function computeRow(row, solution) {
        removeWordUsage(rowMatches[row]);
        const target = getRowPattern(row);
        const next = findMatchForPattern(solution, target);
        rowMatches[row] = next;
        addWordUsage(next);
        renderRowResult(row);
    }

    function clearResultsDisplay() {
        resultsSection.style.display = 'none';
        clearAssignments();
        for (let row = 0; row < rows; row++) {
            renderRowResult(row);
        }
        resetTimer();
    }

    function computeAllRows(solution) {
        const startedAt = performance.now();
        clearAssignments();
        for (let row = 0; row < rows; row++) {
            computeRow(row, solution);
        }
        resultsSection.style.display = 'block';
        setTimer(performance.now() - startedAt);
    }

    function runSingleRowRealtime(row) {
        const solution = normalizeWord(solutionInput.value);
        solutionInput.value = solution;

        if (solution.length !== 5) {
            errorEl.textContent = 'Please enter a 5-letter solution word.';
            clearResultsDisplay();
            return;
        }

        errorEl.textContent = '';
        const startedAt = performance.now();
        computeRow(row, solution);
        resultsSection.style.display = 'block';
        setTimer(performance.now() - startedAt);
    }

    function runFromQueryIfSubmitted() {
        if (!params.has('submit')) {
            return;
        }

        const solution = normalizeWord(params.get('solution'));
        solutionInput.value = solution;

        if (solution.length !== 5) {
            errorEl.textContent = 'Please enter a 5-letter solution word.';
            clearResultsDisplay();
            return;
        }

        errorEl.textContent = '';
        computeAllRows(solution);
    }

    function resetGrid() {
        const tiles = grid.querySelectorAll('.tile');
        tiles.forEach((tile) => setTileState(tile, 0));
        submitPatternInput.value = encodePatternFromGrid();
        errorEl.textContent = '';
        syncUrlFromState();

        const solution = normalizeWord(solutionInput.value);
        solutionInput.value = solution;

        if (realtimeToggle.checked && wordList.length > 0 && solution.length === 5) {
            computeAllRows(solution);
            return;
        }

        clearResultsDisplay();
    }

    form.addEventListener('submit', (event) => {
        event.preventDefault();

        if (wordList.length === 0) {
            errorEl.textContent = 'Word list is not loaded yet.';
            clearResultsDisplay();
            return;
        }

        const normalized = normalizeWord(solutionInput.value);
        solutionInput.value = normalized;

        if (normalized.length !== 5) {
            errorEl.textContent = 'Please enter a 5-letter solution word.';
            clearResultsDisplay();
            return;
        }

        errorEl.textContent = '';
        submitPatternInput.value = encodePatternFromGrid();
        syncUrlFromState();
        computeAllRows(normalized);
    });

    solutionInput.addEventListener('input', () => {
        solutionInput.value = normalizeWord(solutionInput.value);
        submitPatternInput.value = encodePatternFromGrid();
        syncUrlFromState();

        if (!realtimeToggle.checked) {
            return;
        }

        if (solutionInput.value.length !== 5) {
            errorEl.textContent = 'Please enter a 5-letter solution word.';
            clearResultsDisplay();
            return;
        }

        errorEl.textContent = '';
        computeAllRows(solutionInput.value);
    });

    realtimeToggle.addEventListener('change', () => {
        findWordsButton.style.display = realtimeToggle.checked ? 'none' : '';

        if (!realtimeToggle.checked || solutionInput.value.length !== 5) {
            return;
        }

        errorEl.textContent = '';
        computeAllRows(solutionInput.value);
    });

    resetButton.addEventListener('click', resetGrid);

    function init() {
        buildGrid();
        buildResultRows();
        findWordsButton.style.display = realtimeToggle.checked ? 'none' : '';
        solutionInput.value = normalizeWord(params.get('solution'));
        submitPatternInput.value = encodePatternFromGrid();

        const loaded = loadWordList();
        if (loaded) {
            runFromQueryIfSubmitted();
        }
    }

    init();
})();
