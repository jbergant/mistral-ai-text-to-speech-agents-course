import { useState, useEffect, useRef, useCallback } from "react";

// --- Constants ---
const BARGE_IN_THRESHOLD = 0.02;
const BARGE_IN_FRAMES = 3;

// Simple markdown bold renderer: **text** → <strong>text</strong>
function renderText(text) {
  if (!text) return null;
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

function App() {
  // --- State ---
  const [agentState, setAgentState] = useState("idle");
  const [messages, setMessages] = useState([]);
  const [partial, setPartial] = useState("");
  const [events, setEvents] = useState([]);
  const [showDebug, setShowDebug] = useState(true);
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState("");
  const [connected, setConnected] = useState(false);

  // --- Refs ---
  const wsRef = useRef(null);
  const audioRef = useRef(null);
  const audioContextRef = useRef(null);
  const processorRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const stateRef = useRef("idle");
  const sessionActiveRef = useRef(false);
  const bargeInCountRef = useRef(0);
  const conversationEndRef = useRef(null);

  useEffect(() => { stateRef.current = agentState; }, [agentState]);
  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, partial]);

  // --- Load voices ---
  useEffect(() => {
    fetch("/api/voices")
      .then((r) => r.json())
      .then((data) => setVoices(data.voices || []))
      .catch(() => {});
  }, []);

  // --- WebSocket ---
  const connectWs = useCallback(() => {
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${location.host}/ws`);

    ws.onopen = () => {
      setConnected(true);
      ws.send(JSON.stringify({ voice_id: selectedVoice || undefined }));
    };

    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      handleServerMessage(msg);
    };

    ws.onclose = () => {
      setConnected(false);
      setAgentState("idle");
      sessionActiveRef.current = false;
      setTimeout(connectWs, 2000);
    };

    ws.onerror = () => setAgentState("error");
    wsRef.current = ws;
  }, [selectedVoice]);

  useEffect(() => {
    connectWs();
    return () => { if (wsRef.current) wsRef.current.close(); };
  }, []);

  // --- Handle server messages ---
  const handleServerMessage = useCallback((msg) => {
    switch (msg.type) {
      case "ready":
        if (msg.voice_id) setSelectedVoice(msg.voice_id);
        break;
      case "state":
        setAgentState(msg.state);
        if (msg.state === "listening") setPartial("");
        break;
      case "partial":
        setPartial((p) => p + msg.text);
        break;
      case "transcript":
        setMessages((m) => [...m, { role: "user", text: msg.text }]);
        setPartial("");
        break;
      case "answer":
        setMessages((m) => [...m, { role: "assistant", text: msg.text }]);
        break;
      case "tool_call":
        setMessages((m) => [
          ...m,
          { role: "tool", text: `${msg.name}(${JSON.stringify(msg.args)})` },
        ]);
        break;
      case "tool_result":
        setMessages((m) => [
          ...m,
          { role: "tool_result", text: `${msg.name}: ${msg.result}` },
        ]);
        break;
      case "audio":
        playAudio(msg.data, msg.format);
        break;
      case "event":
        addEvent(msg.name, msg.data);
        break;
      case "error":
        setMessages((m) => [...m, { role: "error", text: msg.message }]);
        break;
      case "reset_done":
        setMessages([]);
        setPartial("");
        setEvents([]);
        break;
    }
  }, []);

  // --- Debug events ---
  const addEvent = useCallback((name, data) => {
    const entry = {
      name,
      data,
      time: new Date().toLocaleTimeString("en-US", {
        hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit",
      }),
    };
    setEvents((prev) => [...prev.slice(-49), entry]);
  }, []);

  // --- Audio capture ---
  const startMic = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, sampleRate: 16000, echoCancellation: true, noiseSuppression: true },
      });
      mediaStreamRef.current = stream;
      const ctx = new AudioContext({ sampleRate: 16000 });
      audioContextRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);

      processor.onaudioprocess = (e) => {
        const ws = wsRef.current;
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        if (!sessionActiveRef.current) return;
        const float32 = e.inputBuffer.getChannelData(0);

        let sum = 0;
        for (let i = 0; i < float32.length; i++) sum += float32[i] * float32[i];
        const rms = Math.sqrt(sum / float32.length);

        if (stateRef.current === "speaking") {
          if (rms > BARGE_IN_THRESHOLD) {
            bargeInCountRef.current++;
            if (bargeInCountRef.current >= BARGE_IN_FRAMES) {
              bargeInCountRef.current = 0;
              stopAudio();
              ws.send(JSON.stringify({ type: "barge_in" }));
            }
          } else {
            bargeInCountRef.current = 0;
          }
          return;
        }

        bargeInCountRef.current = 0;
        if (stateRef.current === "listening") {
          const int16 = new Int16Array(float32.length);
          for (let i = 0; i < float32.length; i++) {
            const s = Math.max(-1, Math.min(1, float32[i]));
            int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
          }
          ws.send(int16.buffer);
        }
      };

      source.connect(processor);
      processor.connect(ctx.destination);
      processorRef.current = processor;
    } catch {
      setMessages((m) => [...m, { role: "error", text: "Microphone access denied" }]);
    }
  }, []);

  const stopMic = useCallback(() => {
    processorRef.current?.disconnect();
    processorRef.current = null;
    audioContextRef.current?.close();
    audioContextRef.current = null;
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
  }, []);

  // --- Audio playback ---
  const playAudio = useCallback((b64Data, format) => {
    stopAudio();
    const bytes = atob(b64Data);
    const arr = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
    const blob = new Blob([arr], { type: `audio/${format}` });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => {
      URL.revokeObjectURL(url);
      audioRef.current = null;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && sessionActiveRef.current) {
        ws.send(JSON.stringify({ type: "audio_ended" }));
      }
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      audioRef.current = null;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && sessionActiveRef.current) {
        ws.send(JSON.stringify({ type: "audio_ended" }));
      }
    };
    audioRef.current = audio;
    audio.play();
  }, []);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
  }, []);

  // --- Session controls ---
  const startSession = useCallback(async () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    sessionActiveRef.current = true;
    await startMic();
    wsRef.current.send(JSON.stringify({ type: "start_session", voice_id: selectedVoice }));
  }, [selectedVoice, startMic]);

  const stopSession = useCallback(() => {
    sessionActiveRef.current = false;
    stopAudio();
    stopMic();
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "stop_session" }));
    }
    setAgentState("idle");
    setPartial("");
  }, [stopAudio, stopMic]);

  const resetSession = useCallback(() => {
    stopSession();
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "reset" }));
    }
  }, [stopSession]);

  // --- State badge config ---
  const stateConfig = {
    idle:       { color: "#6b7280", bg: "rgba(107,114,128,0.15)", label: "Idle" },
    listening:  { color: "#4ade80", bg: "rgba(74,222,128,0.15)",  label: "Listening" },
    processing: { color: "#fbbf24", bg: "rgba(251,191,36,0.15)", label: "Processing" },
    speaking:   { color: "#60a5fa", bg: "rgba(96,165,250,0.15)", label: "Speaking" },
    error:      { color: "#f87171", bg: "rgba(248,113,113,0.15)", label: "Error" },
  };
  const sc = stateConfig[agentState] || stateConfig.idle;

  return (
    <div style={S.root}>
      <div style={S.container}>
        {/* Header */}
        <header style={S.header}>
          <h1 style={S.title}>Interactive Voice Agent</h1>
          <p style={S.subtitle}>Continuous listening &middot; Barge-in &middot; Function calling</p>
        </header>

        {/* Toolbar */}
        <div style={S.toolbar}>
          <div style={S.toolLeft}>
            <label style={S.label}>Voice</label>
            <select
              style={S.select}
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value)}
              disabled={agentState !== "idle"}
            >
              {voices.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
          </div>

          <div style={S.toolCenter}>
            {agentState === "idle" ? (
              <button style={S.btnStart} onClick={startSession} disabled={!connected}>
                Start Session
              </button>
            ) : (
              <button style={S.btnStop} onClick={stopSession}>
                Stop Session
              </button>
            )}
            <button style={S.btnGhost} onClick={resetSession}>Reset</button>
            <button style={S.btnGhost} onClick={() => setShowDebug((d) => !d)}>
              {showDebug ? "Hide Debug" : "Show Debug"}
            </button>
          </div>

          <div style={S.toolRight}>
            {!connected && (
              <span style={{ ...S.badge, color: "#f87171", background: "rgba(248,113,113,0.15)" }}>
                Disconnected
              </span>
            )}
            <span style={{ ...S.badge, color: sc.color, background: sc.bg }}>
              <span style={{ ...S.dot, background: sc.color }} />
              {sc.label}
            </span>
          </div>
        </div>

        {/* Main layout */}
        <div style={S.main}>
          {/* Conversation */}
          <div style={S.chatPanel}>
            {messages.length === 0 && !partial && (
              <div style={S.empty}>
                Press <strong>Start Session</strong> and begin speaking.<br />
                The agent responds when you pause. Interrupt it anytime by talking.
              </div>
            )}

            {messages.map((m, i) => {
              if (m.role === "tool" || m.role === "tool_result") {
                return (
                  <div key={i} style={S.toolRow}>
                    <span style={S.toolIcon}>{m.role === "tool" ? ">" : "<"}</span>
                    <span style={S.toolText}>{m.text}</span>
                  </div>
                );
              }
              if (m.role === "error") {
                return (
                  <div key={i} style={S.errorRow}>
                    {m.text}
                  </div>
                );
              }
              const isUser = m.role === "user";
              return (
                <div key={i} style={{ ...S.bubble, ...(isUser ? S.bubbleUser : S.bubbleAgent) }}>
                  <span style={{ ...S.roleTag, color: isUser ? "#60a5fa" : "#a78bfa" }}>
                    {isUser ? "You" : "Agent"}
                  </span>
                  <span>{renderText(m.text)}</span>
                </div>
              );
            })}

            {partial && (
              <div style={{ ...S.bubble, ...S.bubblePartial }}>
                <span style={{ ...S.roleTag, color: "#4ade80" }}>You</span>
                <span>{partial}<span style={S.cursor}>|</span></span>
              </div>
            )}

            <div ref={conversationEndRef} />
          </div>

          {/* Debug panel */}
          {showDebug && (
            <div style={S.debugPanel}>
              <h3 style={S.debugTitle}>Events</h3>
              <div style={S.eventsList}>
                {events.length === 0 && (
                  <div style={S.debugEmpty}>Events will appear here...</div>
                )}
                {events.map((ev, i) => (
                  <div key={i} style={S.eventRow}>
                    <span style={S.eventTime}>{ev.time}</span>
                    <span style={S.eventName}>{ev.name}</span>
                    {ev.data && (
                      <span style={S.eventData}>
                        {typeof ev.data === "string" ? ev.data : JSON.stringify(ev.data).slice(0, 60)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Styles ──────────────────────────────────────────────────
const S = {
  root: {
    background: "#0f0f0f",
    color: "#d4d4d8",
    minHeight: "100vh",
    display: "flex",
    justifyContent: "center",
  },
  container: {
    width: "100%",
    maxWidth: "1100px",
    padding: "1.5rem 1.5rem 1rem",
    display: "flex",
    flexDirection: "column",
    height: "100vh",
  },

  // Header
  header: { textAlign: "center", marginBottom: "1rem" },
  title: { fontSize: "1.4rem", fontWeight: 700, color: "#f4f4f5", margin: 0 },
  subtitle: { fontSize: "0.8rem", color: "#71717a", marginTop: "0.25rem" },

  // Toolbar
  toolbar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
    flexWrap: "wrap",
    padding: "0.6rem 0.8rem",
    background: "#18181b",
    border: "1px solid #27272a",
    borderRadius: "10px",
    marginBottom: "0.75rem",
  },
  toolLeft: { display: "flex", alignItems: "center", gap: "0.4rem" },
  toolCenter: { display: "flex", alignItems: "center", gap: "0.35rem" },
  toolRight: { display: "flex", alignItems: "center", gap: "0.5rem" },
  label: { fontSize: "0.75rem", color: "#71717a", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em" },
  select: {
    background: "#27272a",
    color: "#d4d4d8",
    border: "1px solid #3f3f46",
    borderRadius: "6px",
    padding: "0.3rem 0.5rem",
    fontSize: "0.8rem",
    outline: "none",
  },
  btnStart: {
    padding: "0.4rem 1rem",
    border: "none",
    borderRadius: "6px",
    fontSize: "0.8rem",
    fontWeight: 600,
    cursor: "pointer",
    background: "#22c55e",
    color: "#052e16",
  },
  btnStop: {
    padding: "0.4rem 1rem",
    border: "none",
    borderRadius: "6px",
    fontSize: "0.8rem",
    fontWeight: 600,
    cursor: "pointer",
    background: "#ef4444",
    color: "#fff",
  },
  btnGhost: {
    padding: "0.35rem 0.7rem",
    border: "1px solid #3f3f46",
    borderRadius: "6px",
    fontSize: "0.75rem",
    fontWeight: 500,
    cursor: "pointer",
    background: "transparent",
    color: "#a1a1aa",
  },
  badge: {
    fontSize: "0.7rem",
    fontWeight: 600,
    padding: "0.25rem 0.6rem",
    borderRadius: "20px",
    display: "flex",
    alignItems: "center",
    gap: "0.35rem",
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: "50%",
    display: "inline-block",
  },

  // Main layout
  main: {
    flex: 1,
    display: "flex",
    gap: "0.75rem",
    overflow: "hidden",
    minHeight: 0,
  },

  // Chat panel
  chatPanel: {
    flex: 1,
    overflowY: "auto",
    padding: "1rem",
    background: "#18181b",
    border: "1px solid #27272a",
    borderRadius: "10px",
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
  },
  empty: {
    color: "#52525b",
    textAlign: "center",
    marginTop: "4rem",
    lineHeight: 1.7,
    fontSize: "0.85rem",
  },

  // Bubbles
  bubble: {
    padding: "0.55rem 0.85rem",
    borderRadius: "12px",
    lineHeight: 1.55,
    fontSize: "0.88rem",
    wordBreak: "break-word",
    maxWidth: "75%",
  },
  bubbleUser: {
    alignSelf: "flex-end",
    background: "#1e3a5f",
    color: "#d0e4ff",
    borderBottomRightRadius: "4px",
  },
  bubbleAgent: {
    alignSelf: "flex-start",
    background: "#27272a",
    color: "#e4e4e7",
    borderBottomLeftRadius: "4px",
  },
  bubblePartial: {
    alignSelf: "flex-end",
    background: "transparent",
    border: "1px dashed rgba(74,222,128,0.4)",
    color: "#4ade80",
    fontStyle: "italic",
  },
  roleTag: {
    fontWeight: 700,
    fontSize: "0.65rem",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    display: "block",
    marginBottom: "0.15rem",
    opacity: 0.8,
  },
  cursor: { color: "#4ade80", animation: "blink 1s step-end infinite" },

  // Tool rows (compact, inline)
  toolRow: {
    display: "flex",
    alignItems: "baseline",
    gap: "0.4rem",
    padding: "0.25rem 0.6rem",
    fontSize: "0.75rem",
    fontFamily: "'SF Mono', 'Fira Code', 'Consolas', monospace",
    color: "#a78bfa",
    background: "rgba(167,139,250,0.06)",
    borderRadius: "6px",
    alignSelf: "flex-start",
    maxWidth: "85%",
  },
  toolIcon: { color: "#7c3aed", fontWeight: 700, flexShrink: 0 },
  toolText: { wordBreak: "break-word" },

  // Error row
  errorRow: {
    alignSelf: "center",
    padding: "0.35rem 0.8rem",
    fontSize: "0.8rem",
    color: "#fca5a5",
    background: "rgba(248,113,113,0.08)",
    borderRadius: "6px",
    border: "1px solid rgba(248,113,113,0.15)",
  },

  // Debug panel
  debugPanel: {
    width: "280px",
    flexShrink: 0,
    background: "#18181b",
    border: "1px solid #27272a",
    borderRadius: "10px",
    padding: "0.6rem",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },
  debugTitle: {
    margin: "0 0 0.4rem 0",
    fontSize: "0.7rem",
    color: "#52525b",
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    fontWeight: 600,
  },
  eventsList: {
    flex: 1,
    overflowY: "auto",
    fontSize: "0.7rem",
    fontFamily: "'SF Mono', 'Fira Code', 'Consolas', monospace",
    display: "flex",
    flexDirection: "column",
    gap: "1px",
  },
  debugEmpty: { color: "#3f3f46", fontStyle: "italic", fontSize: "0.7rem" },
  eventRow: {
    display: "flex",
    gap: "0.4rem",
    padding: "0.2rem 0.15rem",
    borderBottom: "1px solid #1f1f23",
    flexWrap: "wrap",
    alignItems: "baseline",
  },
  eventTime: { color: "#52525b", flexShrink: 0 },
  eventName: { color: "#60a5fa", fontWeight: 600, flexShrink: 0 },
  eventData: {
    color: "#52525b",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
};

export default App;
