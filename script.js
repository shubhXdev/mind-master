// Game State
let currentState = {
    score: 0,
    time: 60,
    mode: 'add',
    activePromise: null, // For tracking timer
    gameActive: false,
    currentQuestion: {},
    audioEnabled: true,
    currentPlayer: null
};

const UI = {
    menu: document.getElementById('main-menu'),
    game: document.getElementById('game-area'),
    over: document.getElementById('game-over'),
    timer: document.getElementById('timer'),
    score: document.getElementById('score'),
    finalScore: document.getElementById('final-score'),

    // Player UI
    loginSection: document.querySelector('.player-login'),
    playerInfo: document.getElementById('player-info'),
    playerName: document.getElementById('player-name'),
    currPlayerDisplay: document.getElementById('current-player-name'),
    currHighScore: document.getElementById('current-high-score'),
    modeSelection: document.getElementById('mode-selection'),

    qNum1: document.getElementById('q-num1'),
    qNum2: document.getElementById('q-num2'),
    qOp: document.getElementById('q-op'),
    input: document.getElementById('answer-input'),
    bgm: document.getElementById('bgm'),
    volDisplay: document.getElementById('vol-display'),
    audioBtn: document.getElementById('audio-btn')
};

// --- Player System ---
function getPlayers() {
    return JSON.parse(localStorage.getItem('mindMasterPlayers')) || {};
}

function savePlayers(players) {
    localStorage.setItem('mindMasterPlayers', JSON.stringify(players));
}

function loginPlayer() {
    const rawName = UI.playerName.value.trim();
    if (!rawName) return alert("Please enter a name!");

    const id = rawName.toLowerCase();
    const players = getPlayers();

    if (!players[id]) {
        // Create new
        players[id] = { name: rawName, highScore: 0 };
        savePlayers(players);
    }

    currentState.currentPlayer = players[id];
    updatePlayerUI();
}

function logoutPlayer() {
    currentState.currentPlayer = null;
    UI.playerName.value = '';
    updatePlayerUI();
}

function updatePlayerUI() {
    if (currentState.currentPlayer) {
        UI.loginSection.classList.add('hidden');
        UI.playerInfo.classList.remove('hidden');
        UI.modeSelection.classList.remove('disabled-area');

        UI.currPlayerDisplay.innerText = currentState.currentPlayer.name;
        UI.currHighScore.innerText = currentState.currentPlayer.highScore;
    } else {
        UI.loginSection.classList.remove('hidden');
        UI.playerInfo.classList.add('hidden');
        UI.modeSelection.classList.add('disabled-area');
    }
}

// --- Audio System ---
// Simple synthesizer for SFX so we don't depend on external files for UI sounds
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type, duration) {
    if (!currentState.audioEnabled) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);

    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

function sfxWait() { playTone(200, 'sine', 0.1); } // Tiny click
function sfxCorrect() {
    playTone(600, 'sine', 0.1);
    setTimeout(() => playTone(1200, 'sine', 0.2), 50);
}
function sfxWrong() { playTone(150, 'sawtooth', 0.3); }
function sfxOver() {
    playTone(300, 'triangle', 0.2);
    setTimeout(() => playTone(200, 'triangle', 0.5), 200);
}

function toggleAudio() {
    currentState.audioEnabled = !currentState.audioEnabled;
    UI.volDisplay.innerText = currentState.audioEnabled ? "ON" : "OFF";
    UI.audioBtn.innerText = currentState.audioEnabled ? "🔊" : "🔇";

    // Handle BGM
    if (currentState.audioEnabled) {
        UI.bgm.play().catch(e => console.log("Auto-play prevented"));
    } else {
        UI.bgm.pause();
    }
}

// --- Navigation ---

function switchSection(sectionId) {
    const sections = document.querySelectorAll('section');
    sections.forEach(s => {
        s.classList.remove('active-section');
        s.classList.add('hidden');
    });

    const target = document.getElementById(sectionId);
    target.classList.remove('hidden');
    // small timeout to allow display:block to apply before opacity transition
    setTimeout(() => target.classList.add('active-section'), 10);
}

function startGame(mode) {
    if (!currentState.currentPlayer) {
        alert("Please Login First!");
        return;
    }
    currentState.mode = mode;
    currentState.score = 0;
    currentState.time = 60;
    currentState.gameActive = true;

    // Try to start music if enabled
    if (currentState.audioEnabled) {
        UI.bgm.volume = 0.3;
        UI.bgm.play().catch(e => console.log("Interact first to play audio"));
    }

    updateUI();
    generateQuestion();
    switchSection('game-area');
    UI.input.value = '';
    UI.input.focus();

    startTimer();
}

function returnToMenu() {
    stopGame();
    switchSection('main-menu');
}

function restartGame() {
    startGame(currentState.mode);
}

// --- Game Logic ---

function stopGame() {
    currentState.gameActive = false;
    clearInterval(currentState.timerInterval);
    if (currentState.audioEnabled) {
        // UI.bgm.pause(); // Keep music playing? Or pause? Let's keep it for vibe.
    }
}

function startTimer() {
    UI.timer.classList.remove('danger');
    clearInterval(currentState.timerInterval);

    currentState.timerInterval = setInterval(() => {
        currentState.time--;
        if (currentState.time <= 10) {
            UI.timer.classList.add('danger');
        }

        if (currentState.time <= 0) {
            endGame();
        }
        updateUI();
    }, 1000);
}

function endGame() {
    stopGame();
    sfxOver();

    // Check High Score
    if (currentState.currentPlayer) {
        if (currentState.score > currentState.currentPlayer.highScore) {
            currentState.currentPlayer.highScore = currentState.score;

            // Save to DB
            const players = getPlayers();
            // ID is lowercase name
            const id = currentState.currentPlayer.name.toLowerCase();
            players[id] = currentState.currentPlayer;
            savePlayers(players);

            // Simple alert or status update? Adding literal text to score
            UI.finalScore.innerHTML = currentState.score + "<div style='font-size:1rem;color:#fff'>NEW RECORD!</div>";
        } else {
            UI.finalScore.innerText = currentState.score;
        }
        // Update main menu display as well for when they return
        UI.currHighScore.innerText = currentState.currentPlayer.highScore;
    } else {
        UI.finalScore.innerText = currentState.score;
    }

    switchSection('game-over');
}

function updateUI() {
    UI.score.innerText = currentState.score;
    UI.timer.innerText = currentState.time;
}

function generateQuestion() {
    let mode = currentState.mode;

    if (mode === 'mixed') {
        const modes = ['add', 'sub', 'mul', 'div'];
        mode = modes[Math.floor(Math.random() * modes.length)];
    }

    let n1, n2, ans, opSymbol;

    // Difficulty logic: Increase number range slightly every 10 points
    const level = Math.floor(currentState.score / 100) + 1;
    const range = 10 * level; // 10, 20, 30...

    switch (mode) {
        case 'add':
            n1 = rInt(1, range * 2);
            n2 = rInt(1, range * 2);
            ans = n1 + n2;
            opSymbol = '+';
            break;
        case 'sub':
            n1 = rInt(range, range * 3);
            n2 = rInt(1, n1); // Ensure positive result
            ans = n1 - n2;
            opSymbol = '-';
            break;
        case 'mul':
            // Multiplication grows fast, keep numbers smaller
            n1 = rInt(2, 9 + level);
            n2 = rInt(2, 9 + level);
            ans = n1 * n2;
            opSymbol = '×';
            break;
        case 'div':
            // Reverse multiplication for clean division
            n2 = rInt(2, 9 + level);
            ans = rInt(1, 10 + level); // This acts as the quotient
            n1 = n2 * ans;
            opSymbol = '÷';
            break;
    }

    currentState.currentQuestion = { ans };

    UI.qNum1.innerText = n1;
    UI.qNum2.innerText = n2;
    UI.qOp.innerText = opSymbol;

    // Animation for new question
    const qBox = document.querySelector('.question-box');
    qBox.classList.remove('glow-text');
    void qBox.offsetWidth; // trigger reflow
    qBox.classList.add('glow-text');
}

function rInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function checkEnter(e) {
    if (e.key === 'Enter') submitAnswer();
}

function numpadInput(val) {
    sfxWait();
    if (val === 'del') {
        UI.input.value = UI.input.value.slice(0, -1);
    } else if (val === '-') {
        // Toggle negative
        if (UI.input.value.startsWith('-'))
            UI.input.value = UI.input.value.substring(1);
        else
            UI.input.value = '-' + UI.input.value;
    } else {
        UI.input.value += val;
    }
    UI.input.focus();
}

function submitAnswer() {
    if (!currentState.gameActive) return;

    const userVal = parseInt(UI.input.value);
    const correctVal = currentState.currentQuestion.ans;

    if (userVal === correctVal) {
        // Correct
        sfxCorrect();
        const combo = 10; // Could add combo logic later
        currentState.score += combo;
        currentState.time += 2; // Time bonus
        generateQuestion();
        UI.input.value = '';
    } else {
        // Wrong
        sfxWrong();
        currentState.time -= 5; // Penalty
        const gameContainer = document.querySelector('.app-container');
        gameContainer.classList.add('shake');
        setTimeout(() => gameContainer.classList.remove('shake'), 500);
        UI.input.value = '';
    }
    updateUI();
    UI.input.focus();
}

// Initial Setup
// Initial Setup
UI.volDisplay.innerText = "ON";
updatePlayerUI(); // Set initial state (logged out)
