// --- State ---
let ws = null;
let audioContext = null;
let mediaStream = null;
let processor = null;
let currentAudio = null;
let isListening = false;
let currentState = "idle";

// --- DOM ---
const conversationEl = document.getElementById("conversation");
const btnTalk = document.getElementById("btn-talk");
const btnSend = document.getElementById("btn-send");
const messageInput = document.getElementById("message-input");
const btnStopAudio = document.getElementById("btn-stop-audio");
const btnClear = document.getElementById("btn-clear");
const btnClone = document.getElementById("btn-clone");
const cloneInput = document.getElementById("clone-input");
const presetSelect = document.getElementById("preset");
const voiceSelect = document.getElementById("voice");
const stateBadge = document.getElementById("state-badge");

// --- Partial text (accumulated during listening) ---
let partialText = "";

// --- Init ---
async function init() {
    await loadVoices();
    connectWebSocket();
}

async function loadVoices() {
    try {
        const res = await fetch("/api/voices");
        const data = await res.json();
        voiceSelect.textContent = "";
        data.voices.forEach((v) => {
            const opt = document.createElement("option");
            opt.value = v.id;
            opt.textContent = v.name;
            voiceSelect.appendChild(opt);
        });
    } catch (e) {
        console.error("Failed to load voices:", e);
    }
}

// --- WebSocket ---
function connectWebSocket() {
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    ws = new WebSocket(`${protocol}//${location.host}/ws`);

    ws.onopen = () => {
        ws.send(JSON.stringify({
            preset: presetSelect.value,
        }));
    };

    ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        handleMessage(msg);
    };

    ws.onclose = () => {
        setState("idle");
        setTimeout(connectWebSocket, 2000);
    };

    ws.onerror = () => {
        setState("error");
    };
}

function handleMessage(msg) {
    switch (msg.type) {
        case "ready":
            setState("idle");
            if (msg.voice_id) voiceSelect.value = msg.voice_id;
            break;

        case "state":
            setState(msg.state);
            break;

        case "partial":
            // Accumulate partial text and show in input field while listening
            partialText += msg.text;
            messageInput.value = partialText;
            break;

        case "transcript":
            // STT done — put final transcript in input for review/edit
            messageInput.value = msg.text;
            messageInput.classList.add("has-transcript");
            messageInput.focus();
            messageInput.select();
            break;

        case "answer":
            addMessage("assistant", msg.text);
            break;

        case "audio":
            playAudio(msg.data, msg.format);
            break;

        case "error":
            addMessage("error", msg.message);
            setState("idle");
            break;

        case "history_cleared":
            clearConversation();
            break;
    }
}

// --- State management ---
function setState(state) {
    currentState = state;
    stateBadge.className = "state-badge state-" + state;
    stateBadge.textContent = state.charAt(0).toUpperCase() + state.slice(1);

    btnStopAudio.hidden = state !== "speaking";

    if (state === "listening") {
        btnTalk.classList.add("active");
    } else {
        btnTalk.classList.remove("active");
    }
}

// --- Send message (from input field) ---
function sendMessage() {
    const text = messageInput.value.trim();
    if (!text) return;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    if (currentState !== "idle") return;

    addMessage("user", text);
    messageInput.value = "";
    messageInput.classList.remove("has-transcript");

    ws.send(JSON.stringify({
        type: "send_message",
        text: text,
        preset: presetSelect.value,
        voice_id: voiceSelect.value,
    }));
}

// --- Audio capture ---
async function startListening() {
    if (currentState !== "idle") return;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
            audio: { channelCount: 1, sampleRate: 16000, echoCancellation: true, noiseSuppression: true },
        });
    } catch (e) {
        addMessage("error", "Microphone access denied");
        return;
    }

    audioContext = new AudioContext({ sampleRate: 16000 });
    const source = audioContext.createMediaStreamSource(mediaStream);

    processor = audioContext.createScriptProcessor(4096, 1, 1);
    processor.onaudioprocess = (e) => {
        if (!isListening || !ws || ws.readyState !== WebSocket.OPEN) return;
        const float32 = e.inputBuffer.getChannelData(0);
        const int16 = new Int16Array(float32.length);
        for (let i = 0; i < float32.length; i++) {
            const s = Math.max(-1, Math.min(1, float32[i]));
            int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        ws.send(int16.buffer);
    };

    source.connect(processor);
    processor.connect(audioContext.destination);

    isListening = true;
    partialText = "";
    messageInput.value = "";
    messageInput.classList.remove("has-transcript");

    ws.send(JSON.stringify({
        type: "start_listening",
        preset: presetSelect.value,
        voice_id: voiceSelect.value,
    }));
}

function stopListening() {
    if (!isListening) return;
    isListening = false;

    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "stop_listening" }));
    }

    if (processor) { processor.disconnect(); processor = null; }
    if (audioContext) { audioContext.close(); audioContext = null; }
    if (mediaStream) { mediaStream.getTracks().forEach((t) => t.stop()); mediaStream = null; }
}

// --- Audio playback ---
function playAudio(b64Data, format) {
    stopCurrentAudio();

    const bytes = atob(b64Data);
    const arr = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
    const blob = new Blob([arr], { type: `audio/${format}` });
    const url = URL.createObjectURL(blob);

    currentAudio = new Audio(url);
    currentAudio.onended = () => {
        URL.revokeObjectURL(url);
        currentAudio = null;
        if (currentState === "speaking") setState("idle");
    };
    currentAudio.onerror = () => {
        URL.revokeObjectURL(url);
        currentAudio = null;
        setState("idle");
    };
    currentAudio.play();
}

function stopCurrentAudio() {
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.src = "";
        currentAudio = null;
    }
    if (currentState === "speaking") setState("idle");
}

// --- Conversation UI ---
function addMessage(role, text) {
    const div = document.createElement("div");
    div.className = "message message-" + role;
    div.textContent = text;
    conversationEl.appendChild(div);
    conversationEl.scrollTop = conversationEl.scrollHeight;
}

function clearConversation() {
    while (conversationEl.firstChild) {
        conversationEl.removeChild(conversationEl.firstChild);
    }
}

// --- Voice cloning ---
async function handleCloneUpload(file) {
    const formData = new FormData();
    formData.append("file", file);

    try {
        const res = await fetch("/api/clone-voice", { method: "POST", body: formData });
        const data = await res.json();

        if (data.error) {
            addMessage("error", data.error);
            return;
        }

        const opt = document.createElement("option");
        opt.value = data.id;
        opt.textContent = data.name + " (cloned)";
        voiceSelect.appendChild(opt);
        voiceSelect.value = data.id;

        addMessage("assistant", "Voice cloned! I'll use this voice from now on.");
    } catch (e) {
        addMessage("error", "Voice cloning failed: " + e.message);
    }
}

// --- Event listeners ---

// Hold-to-talk (mouse)
btnTalk.addEventListener("mousedown", (e) => {
    e.preventDefault();
    startListening();
});
btnTalk.addEventListener("mouseup", () => stopListening());
btnTalk.addEventListener("mouseleave", () => { if (isListening) stopListening(); });

// Hold-to-talk (touch)
btnTalk.addEventListener("touchstart", (e) => {
    e.preventDefault();
    startListening();
});
btnTalk.addEventListener("touchend", () => stopListening());

// Send button
btnSend.addEventListener("click", sendMessage);

// Enter to send (in the input field)
messageInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

// Space to talk (only when input is not focused)
document.addEventListener("keydown", (e) => {
    if (e.code === "Space" && !e.repeat && document.activeElement !== messageInput && e.target.tagName !== "SELECT") {
        e.preventDefault();
        startListening();
    }
});
document.addEventListener("keyup", (e) => {
    if (e.code === "Space" && document.activeElement !== messageInput && e.target.tagName !== "SELECT") {
        e.preventDefault();
        stopListening();
    }
});

btnStopAudio.addEventListener("click", stopCurrentAudio);

btnClear.addEventListener("click", () => {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "clear_history" }));
    }
});

btnClone.addEventListener("click", () => cloneInput.click());
cloneInput.addEventListener("change", (e) => {
    if (e.target.files[0]) handleCloneUpload(e.target.files[0]);
});

// --- Start ---
init();
