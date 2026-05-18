// --- State ---
let ws = null;
let audioContext = null;
let mediaStream = null;
let processor = null;
let isRecording = false;
let partialText = "";
let segments = [];  // finalized segments with timestamps

// --- DOM ---
const btnStart = document.getElementById("btn-start");
const btnStop = document.getElementById("btn-stop");
const btnClear = document.getElementById("btn-clear");
const btnCopy = document.getElementById("btn-copy");
const btnDownload = document.getElementById("btn-download");
const latencySelect = document.getElementById("latency");
const contextBiasInput = document.getElementById("context-bias");
const statusEl = document.getElementById("status");
const liveTextEl = document.getElementById("live-text");
const transcriptEl = document.getElementById("transcript");

// --- Status helpers ---
function setStatus(status, label) {
    statusEl.className = "status status-" + status;
    statusEl.textContent = label || status;
}

// --- Audio capture ---
async function startAudioCapture() {
    mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
            channelCount: 1,
            sampleRate: 16000,
            echoCancellation: true,
            noiseSuppression: true,
        },
    });

    audioContext = new AudioContext({ sampleRate: 16000 });
    const source = audioContext.createMediaStreamSource(mediaStream);

    // ScriptProcessorNode for PCM capture (simple, widely supported)
    // Buffer size 4096 at 16kHz = ~256ms chunks
    processor = audioContext.createScriptProcessor(4096, 1, 1);
    processor.onaudioprocess = (e) => {
        if (!isRecording || !ws || ws.readyState !== WebSocket.OPEN) return;

        const float32 = e.inputBuffer.getChannelData(0);
        // Convert float32 [-1, 1] to int16 PCM
        const int16 = new Int16Array(float32.length);
        for (let i = 0; i < float32.length; i++) {
            const s = Math.max(-1, Math.min(1, float32[i]));
            int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        ws.send(int16.buffer);
    };

    source.connect(processor);
    processor.connect(audioContext.destination);
}

function stopAudioCapture() {
    if (processor) {
        processor.disconnect();
        processor = null;
    }
    if (audioContext) {
        audioContext.close();
        audioContext = null;
    }
    if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
        mediaStream = null;
    }
}

// --- WebSocket ---
function connectWebSocket() {
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    ws = new WebSocket(`${protocol}//${location.host}/ws`);

    ws.onopen = () => {
        // Send config as first message
        const config = { latency: latencySelect.value };
        ws.send(JSON.stringify(config));
        setStatus("connecting", "Connecting...");
    };

    ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        handleServerMessage(msg);
    };

    ws.onclose = () => {
        if (isRecording) {
            stop();
        }
    };

    ws.onerror = () => {
        setStatus("error", "Connection error");
    };
}

function handleServerMessage(msg) {
    switch (msg.type) {
        case "status":
            if (msg.status === "live") {
                setStatus("live", "Live");
            }
            break;

        case "session_created":
            // Session ready
            break;

        case "text_delta":
            // Partial transcript update
            partialText += msg.text;
            liveTextEl.textContent = partialText;
            break;

        case "segment":
            // A finalized segment with timestamps
            addSegment(msg.text, msg.start, msg.end);
            // Clear partial text since this segment is now final
            partialText = "";
            liveTextEl.textContent = "";
            break;

        case "done":
            // Transcription complete — if there's remaining text not
            // covered by segments, add it as a final segment
            if (msg.text && segments.length === 0) {
                addSegment(msg.text, null, null);
            }
            partialText = "";
            liveTextEl.textContent = "";
            break;

        case "language":
            console.log("Detected language:", msg.language);
            break;

        case "error":
            setStatus("error", "Error");
            console.error("Server error:", msg.message);
            break;
    }
}

function addSegment(text, start, end) {
    const trimmed = text.trim();
    if (!trimmed) return;

    segments.push({ text: trimmed, start, end });

    const div = document.createElement("div");
    div.className = "segment";

    if (start !== null && start !== undefined) {
        const ts = document.createElement("span");
        ts.className = "timestamp";
        ts.textContent = formatTime(start);
        div.appendChild(ts);
    }

    const span = document.createElement("span");
    span.textContent = trimmed;
    div.appendChild(span);

    transcriptEl.appendChild(div);
    transcriptEl.scrollTop = transcriptEl.scrollHeight;
}

function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
}

// --- Start / Stop ---
async function start() {
    try {
        await startAudioCapture();
    } catch (err) {
        setStatus("error", "Mic denied");
        console.error("Microphone access denied:", err);
        return;
    }

    connectWebSocket();
    isRecording = true;
    partialText = "";

    btnStart.disabled = true;
    btnStop.disabled = false;
    latencySelect.disabled = true;
}

function stop() {
    isRecording = false;

    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "stop" }));
        ws.close();
    }
    ws = null;

    stopAudioCapture();
    setStatus("idle", "Idle");

    btnStart.disabled = false;
    btnStop.disabled = true;
    latencySelect.disabled = false;

    // Move any remaining partial text to transcript
    if (partialText.trim()) {
        addSegment(partialText, null, null);
        partialText = "";
        liveTextEl.textContent = "";
    }
}

function clear() {
    segments = [];
    partialText = "";
    liveTextEl.textContent = "";
    // Remove all child elements safely
    while (transcriptEl.firstChild) {
        transcriptEl.removeChild(transcriptEl.firstChild);
    }
}

// --- Export ---
function getTranscriptText() {
    return segments.map((s) => {
        const ts = s.start !== null && s.start !== undefined ? `[${formatTime(s.start)}] ` : "";
        return ts + s.text;
    }).join("\n");
}

function copyTranscript() {
    const text = getTranscriptText();
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
        btnCopy.textContent = "Copied!";
        setTimeout(() => { btnCopy.textContent = "Copy"; }, 1500);
    });
}

function downloadTranscript() {
    const text = getTranscriptText();
    if (!text) return;
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "transcript.txt";
    a.click();
    URL.revokeObjectURL(url);
}

// --- File Transcription (Offline STT) ---
const audioFileInput = document.getElementById("audio-file");
const optDiarize = document.getElementById("opt-diarize");
const optWordTimestamps = document.getElementById("opt-word-timestamps");
const btnTranscribe = document.getElementById("btn-transcribe");
const fileStatus = document.getElementById("file-status");
const fileResult = document.getElementById("file-result");

async function transcribeFile() {
    const file = audioFileInput.files[0];
    if (!file) return;

    btnTranscribe.disabled = true;
    fileStatus.className = "status status-connecting";
    fileStatus.textContent = "Transcribing...";
    while (fileResult.firstChild) fileResult.removeChild(fileResult.firstChild);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("diarize", optDiarize.checked);
    formData.append("word_timestamps", optWordTimestamps.checked);
    const biasValue = contextBiasInput.value.trim();
    if (biasValue) {
        formData.append("context_bias", biasValue);
    }

    try {
        const resp = await fetch("/transcribe", { method: "POST", body: formData });
        const data = await resp.json();

        if (data.error) {
            fileStatus.className = "status status-error";
            fileStatus.textContent = "Error";
            fileResult.textContent = data.error;
            return;
        }

        fileStatus.className = "status status-idle";
        fileStatus.textContent = "Done";
        renderFileResult(data);
    } catch (err) {
        fileStatus.className = "status status-error";
        fileStatus.textContent = "Error";
        fileResult.textContent = err.message;
    } finally {
        btnTranscribe.disabled = false;
    }
}

const speakerColors = ["#22c55e", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6"];

function speakerColorIndex(speaker) {
    if (speaker === undefined || speaker === null) return 0;
    if (typeof speaker === "number" && Number.isFinite(speaker)) {
        return Math.floor(speaker) % speakerColors.length;
    }
    const m = String(speaker).match(/(\d+)/);
    if (m) {
        const n = parseInt(m[1], 10);
        return Math.max(0, n - 1) % speakerColors.length;
    }
    return 0;
}

function renderFileResult(data) {
    while (fileResult.firstChild) fileResult.removeChild(fileResult.firstChild);

    // Segment-level results (with optional speaker labels)
    for (const seg of data.segments) {
        const div = document.createElement("div");
        div.className = "file-segment";

        // Timestamp
        const ts = document.createElement("span");
        ts.className = "timestamp";
        ts.textContent = "[" + seg.start.toFixed(1) + "s \u2013 " + seg.end.toFixed(1) + "s]";
        div.appendChild(ts);

        // Speaker label
        if (seg.speaker !== undefined && seg.speaker !== null) {
            const spk = document.createElement("span");
            spk.className = "speaker-label";
            spk.style.color = speakerColors[speakerColorIndex(seg.speaker)];
            spk.textContent = "Speaker " + seg.speaker;
            div.appendChild(spk);
        }

        const textSpan = document.createElement("span");
        textSpan.textContent = seg.text;
        div.appendChild(textSpan);

        fileResult.appendChild(div);
    }

    // Word-level timestamps (shown below segments)
    if (data.words && data.words.length > 0 && optWordTimestamps.checked) {
        const hr = document.createElement("hr");
        hr.style.margin = "1rem 0";
        fileResult.appendChild(hr);

        const heading = document.createElement("h3");
        heading.textContent = "Word Timestamps";
        heading.style.marginBottom = "0.5rem";
        fileResult.appendChild(heading);

        const wordsDiv = document.createElement("div");
        wordsDiv.className = "word-timestamps";
        for (const w of data.words) {
            const wordSpan = document.createElement("span");
            wordSpan.className = "word";

            const ts = document.createElement("span");
            ts.className = "word-ts";
            ts.textContent = "[" + w.start.toFixed(2) + "s]";
            wordSpan.appendChild(ts);

            const txt = document.createTextNode(" " + w.text + "  ");
            wordSpan.appendChild(txt);

            wordsDiv.appendChild(wordSpan);
        }
        fileResult.appendChild(wordsDiv);
    }
}

// --- Event listeners ---
btnStart.addEventListener("click", start);
btnStop.addEventListener("click", stop);
btnClear.addEventListener("click", clear);
btnCopy.addEventListener("click", copyTranscript);
btnDownload.addEventListener("click", downloadTranscript);
btnTranscribe.addEventListener("click", transcribeFile);
