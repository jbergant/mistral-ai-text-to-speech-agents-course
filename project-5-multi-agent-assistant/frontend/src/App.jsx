import { useState, useRef, useEffect } from "react";

/* ── SVG Icons ────────────────────────────────────────────────────── */
const Icon = ({ d, size = 16, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const ICON_PATHS = {
  router: "M12 3v18M3 12h18M7.5 7.5l9 9M16.5 7.5l-9 9",
  search: "M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM21 21l-4.35-4.35",
  chart: "M18 20V10M12 20V4M6 20v-6",
  palette: "M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.8-.1 2.6-.4.5-.2.7-.8.4-1.3-.4-.6-.6-1.4-.6-2.1 0-2.2 1.8-4 4-4h1.1c2.2 0 4-1.8 4-4C23.5 5.5 18.5 2 12 2zM7 12.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM9.5 8a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM14.5 8a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM17 12.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z",
  pen: "M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z",
  wrench: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",
  send: "M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z",
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2z",
  sparkles: "M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8L12 2z",
};

/* ── Agent metadata ──────────────────────────────────────────────── */
const AGENTS = {
  "Router Agent": { color: "#8b5cf6", iconPath: ICON_PATHS.router, desc: "Orchestrator" },
  "Research Agent": { color: "#3b82f6", iconPath: ICON_PATHS.globe, desc: "Web search" },
  "Data Analyst Agent": { color: "#10b981", iconPath: ICON_PATHS.chart, desc: "Code & charts" },
  "Creative Agent": { color: "#f59e0b", iconPath: ICON_PATHS.palette, desc: "Image gen" },
  "Writer Agent": { color: "#ec4899", iconPath: ICON_PATHS.pen, desc: "Text & summaries" },
};

/* ── CSS keyframes (injected once) ───────────────────────────────── */
const styleTag = document.createElement("style");
styleTag.textContent = `
  @keyframes pulse { 0%,100%{opacity:.4} 50%{opacity:1} }
  @keyframes spin { to{transform:rotate(360deg)} }
  @keyframes fadeIn { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #0a0a0f; }
  ::-webkit-scrollbar { width:6px }
  ::-webkit-scrollbar-track { background:transparent }
  ::-webkit-scrollbar-thumb { background:#333; border-radius:3px }
  input:focus { border-color:#555 !important }
  button:hover { filter:brightness(1.15) }
`;
if (!document.querySelector("[data-agent-styles]")) {
  styleTag.setAttribute("data-agent-styles", "");
  document.head.appendChild(styleTag);
}

export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [agentChain, setAgentChain] = useState([]);
  const [activeAgent, setActiveAgent] = useState(null);
  const chatEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, agentChain]);

  async function sendMessage(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    setInput("");
    setLoading(true);
    setAgentChain([]);
    setActiveAgent("Router Agent");
    setMessages((prev) => [...prev, { role: "user", content: text }]);

    const events = [];
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, session_id: sessionId }),
      });
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = JSON.parse(line.slice(6));

          if (data.type === "session") {
            setSessionId(data.session_id);
          } else if (data.type === "status") {
            setActiveAgent(data.agent);
            setAgentChain((prev) =>
              prev.length === 0 || prev[prev.length - 1] !== data.agent
                ? [...prev, data.agent] : prev
            );
          } else if (data.type === "handoff") {
            setActiveAgent(data.to);
            setAgentChain((prev) => [...prev, data.to]);
            events.push(data);
          } else if (data.type === "tool_call" || data.type === "text" || data.type === "image" || data.type === "error") {
            if (data.agent) setActiveAgent(data.agent);
            events.push(data);
          }
        }
      }
      setMessages((prev) => [...prev, { role: "assistant", events }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", events: [{ type: "error", message: String(err) }] },
      ]);
    } finally {
      setLoading(false);
      setActiveAgent(null);
      inputRef.current?.focus();
    }
  }

  async function resetChat() {
    if (sessionId) {
      fetch("/api/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId }),
      });
    }
    setMessages([]);
    setSessionId(null);
    setAgentChain([]);
    setActiveAgent(null);
  }

  const suggestions = [
    { iconPath: ICON_PATHS.globe, color: "#3b82f6", text: "What are the latest trends in AI?" },
    { iconPath: ICON_PATHS.chart, color: "#10b981", text: "Create a bar chart of the top 5 programming languages" },
    { iconPath: ICON_PATHS.palette, color: "#f59e0b", text: "Generate an image of a futuristic city at sunset" },
    { iconPath: ICON_PATHS.pen, color: "#ec4899", text: "Write a professional email declining a meeting" },
  ];

  return (
    <div style={S.container}>
      {/* ── Header ─────────────────────────────────────────────── */}
      <header style={S.header}>
        <div style={S.headerLeft}>
          <div style={S.logo}>M</div>
          <div>
            <h1 style={S.title}>Multi-Agent Assistant</h1>
            <span style={S.subtitle}>Powered by Mistral Agents API</span>
          </div>
        </div>
        <button onClick={resetChat} style={S.resetBtn}>+ New Chat</button>
      </header>

      <div style={S.main}>
        {/* ── Sidebar ────────────────────────────────────────── */}
        <aside style={S.sidebar}>
          <div style={S.sidebarLabel}>AGENT TEAM</div>
          {Object.entries(AGENTS).map(([name, { color, iconPath, desc }]) => {
            const isActive = activeAgent === name;
            return (
              <div
                key={name}
                style={{
                  ...S.agentCard,
                  borderLeft: `3px solid ${isActive ? color : "transparent"}`,
                  background: isActive ? `${color}15` : "transparent",
                }}
              >
                <div style={{ ...S.agentIcon, background: `${color}22` }}>
                  <Icon d={iconPath} size={16} color={color} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 500, color: isActive ? "#fff" : "#aaa" }}>
                    {name.replace(" Agent", "")}
                  </div>
                  <div style={{ fontSize: 12, color: "#666", marginTop: 1 }}>{desc}</div>
                </div>
                {isActive && (
                  <div style={S.pulseRing}>
                    <div style={S.pulseDot} />
                  </div>
                )}
              </div>
            );
          })}

          {agentChain.length > 0 && (
            <div style={S.chainBox}>
              <div style={S.sidebarLabel}>HANDOFF CHAIN</div>
              {agentChain.map((agent, i) => {
                const a = AGENTS[agent] || {};
                return (
                  <div key={i} style={S.chainStep}>
                    <div style={S.chainLine}>
                      <div style={{ ...S.chainNodeDot, background: a.color || "#666" }} />
                      {i < agentChain.length - 1 && <div style={S.chainConnector} />}
                    </div>
                    <span style={{ fontSize: 13, color: "#ccc" }}>
                      {agent.replace(" Agent", "")}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* ── Chat ───────────────────────────────────────────── */}
        <div style={S.chatArea}>
          <div style={S.messages}>
            {messages.length === 0 && (
              <div style={S.welcome}>
                <div style={S.welcomeIcon}>
                  <Icon d={ICON_PATHS.sparkles} size={36} color="#8b5cf6" />
                </div>
                <h2 style={S.welcomeTitle}>What can I help you with?</h2>
                <p style={S.welcomeDesc}>
                  I coordinate a team of specialist AI agents — each with unique tools and expertise.
                </p>
                <div style={S.sugGrid}>
                  {suggestions.map((s) => (
                    <button
                      key={s.text}
                      style={S.sugCard}
                      onClick={() => { setInput(s.text); inputRef.current?.focus(); }}
                    >
                      <span style={S.sugIcon}>
                        <Icon d={s.iconPath} size={18} color={s.color} />
                      </span>
                      <span>{s.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i} style={{ ...S.msgRow, animation: "fadeIn .3s ease" }}>
                {msg.role === "user" ? (
                  <div style={S.userRow}>
                    <div style={S.userBubble}>{msg.content}</div>
                  </div>
                ) : (
                  <div style={S.assistantRow}>
                    <AssistantMessage events={msg.events} />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div style={{ ...S.msgRow, animation: "fadeIn .3s ease" }}>
                <div style={S.assistantRow}>
                  <div style={S.loadingBox}>
                    <div style={{
                      ...S.spinner,
                      borderTopColor: AGENTS[activeAgent]?.color || "#666",
                    }} />
                    <span style={{
                      ...S.agentBadge,
                      background: AGENTS[activeAgent]?.color || "#666",
                    }}>
                      <Icon d={AGENTS[activeAgent]?.iconPath || ICON_PATHS.router} size={12} color="#fff" />
                      {activeAgent || "Thinking"}
                    </span>
                    <span style={S.loadingText}>Working on it...</span>
                  </div>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* ── Input ──────────────────────────────────────────── */}
          <form onSubmit={sendMessage} style={S.inputBar}>
            <div style={S.inputWrap}>
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything..."
                style={S.input}
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                style={{
                  ...S.sendBtn,
                  opacity: loading || !input.trim() ? 0.35 : 1,
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ── Assistant Message Renderer ───────────────────────────────────── */

function AssistantMessage({ events }) {
  return (
    <div style={S.assistantCard}>
      {events.map((ev, i) => {
        if (ev.type === "handoff") {
          return (
            <div key={i} style={S.handoffPill}>
              <span style={{ ...S.handoffDot, background: AGENTS[ev.from]?.color }} />
              <span style={{ color: AGENTS[ev.from]?.color, fontWeight: 600 }}>
                {ev.from.replace(" Agent", "")}
              </span>
              <span style={S.handoffArrowIcon}>{"\u2192"}</span>
              <span style={{ ...S.handoffDot, background: AGENTS[ev.to]?.color }} />
              <span style={{ color: AGENTS[ev.to]?.color, fontWeight: 600 }}>
                {ev.to.replace(" Agent", "")}
              </span>
            </div>
          );
        }
        if (ev.type === "tool_call") {
          return (
            <div key={i} style={S.toolPill}>
              <span style={{
                ...S.agentBadge,
                background: AGENTS[ev.agent]?.color || "#666",
              }}>
                <Icon d={AGENTS[ev.agent]?.iconPath || ICON_PATHS.router} size={12} color="#fff" />
                {ev.agent.replace(" Agent", "")}
              </span>
              <span style={S.toolLabel}>
                <Icon d={ICON_PATHS.wrench} size={12} color="#888" />
                {ev.tool}
              </span>
            </div>
          );
        }
        if (ev.type === "text") {
          return (
            <div key={i} style={S.textSection}>
              <div style={S.textHeader}>
                <span style={{
                  ...S.agentBadge,
                  background: AGENTS[ev.agent]?.color || "#666",
                }}>
                  <Icon d={AGENTS[ev.agent]?.iconPath || ICON_PATHS.router} size={12} color="#fff" />
                  {ev.agent.replace(" Agent", "")}
                </span>
              </div>
              <div style={S.textBody}>
                <FormattedText text={ev.content} />
              </div>
            </div>
          );
        }
        if (ev.type === "image") {
          return (
            <div key={i} style={S.imgWrap}>
              <img src={ev.data} alt={ev.name || "Generated"} style={S.img} />
            </div>
          );
        }
        if (ev.type === "error") {
          return (
            <div key={i} style={S.errorBox}>Error: {ev.message}</div>
          );
        }
        return null;
      })}
    </div>
  );
}

/* ── Markdown-lite formatter ──────────────────────────────────────── */

function FormattedText({ text }) {
  if (!text) return null;
  const lines = text.split("\n");
  const els = [];
  let inCode = false, codeLines = [];

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (ln.startsWith("```")) {
      if (inCode) {
        els.push(<pre key={`c${i}`} style={S.codeBlock}><code>{codeLines.join("\n")}</code></pre>);
        codeLines = []; inCode = false;
      } else { inCode = true; }
      continue;
    }
    if (inCode) { codeLines.push(ln); continue; }

    if (ln.startsWith("### "))
      els.push(<h4 key={i} style={S.h4}>{formatInline(ln.slice(4))}</h4>);
    else if (ln.startsWith("## "))
      els.push(<h3 key={i} style={S.h3}>{formatInline(ln.slice(3))}</h3>);
    else if (ln.startsWith("# "))
      els.push(<h2 key={i} style={S.h2}>{formatInline(ln.slice(2))}</h2>);
    else if (ln.match(/^[-*] /))
      els.push(<div key={i} style={S.bullet}>{"\u2022"} {formatInline(ln.slice(2))}</div>);
    else if (ln.match(/^\d+\. /)) {
      const m = ln.match(/^(\d+)\. (.*)/);
      els.push(<div key={i} style={S.bullet}>{m[1]}. {formatInline(m[2])}</div>);
    }
    else if (ln.trim() === "") els.push(<div key={i} style={{ height: 8 }} />);
    else els.push(<p key={i} style={S.para}>{formatInline(ln)}</p>);
  }
  if (inCode && codeLines.length)
    els.push(<pre key="ce" style={S.codeBlock}><code>{codeLines.join("\n")}</code></pre>);
  return <>{els}</>;
}

function formatInline(text) {
  return text.split(/(\*\*.*?\*\*)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**"))
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    return part.split(/(`[^`]+`)/g).map((cp, j) =>
      cp.startsWith("`") && cp.endsWith("`")
        ? <code key={`${i}-${j}`} style={S.inCode}>{cp.slice(1, -1)}</code>
        : cp
    );
  });
}

/* ── Styles ───────────────────────────────────────────────────────── */

const S = {
  container: {
    display: "flex", flexDirection: "column", height: "100vh",
    background: "#0a0a0f", color: "#e0e0e0",
    fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
  },

  // Header
  header: {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    padding: "10px 20px",
    background: "linear-gradient(135deg, #0f0f18 0%, #161625 100%)",
    borderBottom: "1px solid #1e1e2e",
  },
  headerLeft: { display: "flex", alignItems: "center", gap: 12 },
  logo: {
    width: 36, height: 36, borderRadius: 10,
    background: "linear-gradient(135deg, #8b5cf6, #3b82f6)",
    display: "flex", alignItems: "center", justifyContent: "center",
    fontWeight: 700, fontSize: 18, color: "#fff",
  },
  title: { fontSize: 18, fontWeight: 600, margin: 0, color: "#f0f0f0" },
  subtitle: { fontSize: 12, color: "#666" },
  resetBtn: {
    background: "rgba(255,255,255,0.06)", color: "#aaa",
    border: "1px solid #2a2a3a", borderRadius: 8,
    padding: "8px 18px", cursor: "pointer", fontSize: 14, fontWeight: 500,
  },

  main: { display: "flex", flex: 1, overflow: "hidden" },

  // Sidebar
  sidebar: {
    width: 230, borderRight: "1px solid #1a1a28", padding: "16px 12px",
    overflowY: "auto", flexShrink: 0,
    background: "linear-gradient(180deg, #0d0d15 0%, #0a0a0f 100%)",
  },
  sidebarLabel: {
    fontSize: 11, fontWeight: 700, letterSpacing: 1.5,
    color: "#555", marginBottom: 10, padding: "0 8px",
  },
  agentCard: {
    display: "flex", alignItems: "center", gap: 10,
    padding: "10px 10px", borderRadius: 8, marginBottom: 2,
    transition: "all .2s",
  },
  agentIcon: {
    width: 32, height: 32, borderRadius: 8,
    display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: 15, flexShrink: 0,
  },
  pulseRing: {
    width: 12, height: 12, borderRadius: "50%",
    display: "flex", alignItems: "center", justifyContent: "center",
    flexShrink: 0,
  },
  pulseDot: {
    width: 8, height: 8, borderRadius: "50%",
    background: "#4ade80", animation: "pulse 1.5s ease infinite",
  },

  chainBox: { marginTop: 20, paddingTop: 16, borderTop: "1px solid #1a1a28" },
  chainStep: { display: "flex", alignItems: "flex-start", gap: 10, minHeight: 28 },
  chainLine: {
    display: "flex", flexDirection: "column", alignItems: "center",
    width: 14, flexShrink: 0, paddingTop: 2,
  },
  chainNodeDot: { width: 10, height: 10, borderRadius: "50%", flexShrink: 0 },
  chainConnector: { width: 2, height: 14, background: "#333", marginTop: 2 },

  // Chat area
  chatArea: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" },
  messages: { flex: 1, overflowY: "auto", padding: "24px 32px" },

  // Welcome
  welcome: { textAlign: "center", marginTop: 80 },
  welcomeIcon: {
    width: 72, height: 72, borderRadius: 20, margin: "0 auto 16px",
    background: "linear-gradient(135deg, rgba(139,92,246,0.15), rgba(59,130,246,0.15))",
    display: "flex", alignItems: "center", justifyContent: "center",
  },
  welcomeTitle: { fontSize: 24, fontWeight: 600, marginBottom: 10, color: "#f0f0f0" },
  welcomeDesc: { color: "#777", fontSize: 15, maxWidth: 480, margin: "0 auto", lineHeight: 1.6 },
  sugGrid: {
    display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10,
    maxWidth: 540, margin: "24px auto 0",
  },
  sugCard: {
    display: "flex", alignItems: "flex-start", gap: 10,
    background: "rgba(255,255,255,0.03)", border: "1px solid #1e1e2e",
    borderRadius: 12, padding: "14px 16px", color: "#bbb",
    cursor: "pointer", fontSize: 14, textAlign: "left", lineHeight: 1.5,
  },
  sugIcon: { fontSize: 18, flexShrink: 0, marginTop: 1 },

  // Messages
  msgRow: { marginBottom: 20 },
  userRow: { display: "flex", justifyContent: "flex-end" },
  userBubble: {
    background: "linear-gradient(135deg, #2563eb, #3b82f6)",
    color: "#fff", borderRadius: "18px 18px 4px 18px",
    padding: "12px 18px", maxWidth: "65%", fontSize: 15, lineHeight: 1.6,
    boxShadow: "0 2px 8px rgba(37,99,235,0.25)",
  },
  assistantRow: { maxWidth: "88%" },
  assistantCard: {
    background: "rgba(255,255,255,0.025)", border: "1px solid #1a1a28",
    borderRadius: 14, padding: "16px 20px",
  },

  // Handoff
  handoffPill: {
    display: "inline-flex", alignItems: "center", gap: 6,
    padding: "6px 14px", background: "rgba(139,92,246,0.08)",
    border: "1px solid rgba(139,92,246,0.15)", borderRadius: 20,
    fontSize: 13, marginBottom: 10, color: "#aaa",
  },
  handoffDot: { width: 7, height: 7, borderRadius: "50%", flexShrink: 0 },
  handoffArrowIcon: { color: "#555", fontSize: 13 },

  // Tool call
  toolPill: {
    display: "inline-flex", alignItems: "center", gap: 8,
    padding: "6px 14px", background: "rgba(255,255,255,0.03)",
    border: "1px solid #1e1e2e", borderRadius: 20,
    fontSize: 13, marginBottom: 10,
  },
  toolLabel: { color: "#888", fontSize: 13, display: "inline-flex", alignItems: "center", gap: 4 },

  // Agent badge
  agentBadge: {
    display: "inline-flex", alignItems: "center", gap: 5,
    padding: "3px 10px", borderRadius: 6, fontSize: 12,
    color: "#fff", fontWeight: 600, whiteSpace: "nowrap",
  },

  // Text
  textSection: { marginBottom: 4 },
  textHeader: { marginBottom: 8 },
  textBody: { fontSize: 15, lineHeight: 1.7, color: "#d0d0d0" },

  // Images
  imgWrap: { marginTop: 8, marginBottom: 8 },
  img: {
    maxWidth: "100%", maxHeight: 420, borderRadius: 12,
    border: "1px solid #1e1e2e",
  },

  // Error
  errorBox: {
    background: "rgba(248,113,113,0.08)", color: "#f87171",
    border: "1px solid rgba(248,113,113,0.15)",
    padding: "10px 14px", borderRadius: 10, fontSize: 14,
  },

  // Loading
  loadingBox: {
    display: "flex", alignItems: "center", gap: 10,
    padding: "12px 16px", background: "rgba(255,255,255,0.025)",
    border: "1px solid #1a1a28", borderRadius: 14,
  },
  spinner: {
    width: 16, height: 16, borderRadius: "50%",
    border: "2px solid #222", borderTopColor: "#8b5cf6",
    animation: "spin .8s linear infinite", flexShrink: 0,
  },
  loadingText: { color: "#666", fontSize: 14 },

  // Input
  inputBar: { padding: "12px 32px 18px", borderTop: "1px solid #1a1a28" },
  inputWrap: {
    display: "flex", alignItems: "center", gap: 0,
    background: "#111118", border: "1px solid #222233",
    borderRadius: 14, padding: "4px 4px 4px 16px",
  },
  input: {
    flex: 1, background: "transparent", border: "none",
    color: "#e0e0e0", fontSize: 15, outline: "none",
    padding: "10px 0",
  },
  sendBtn: {
    width: 40, height: 40, borderRadius: 10,
    background: "linear-gradient(135deg, #2563eb, #3b82f6)",
    color: "#fff", border: "none", cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center",
    flexShrink: 0,
  },

  // Formatted text
  h2: { margin: "16px 0 8px", fontWeight: 600, fontSize: 20, color: "#f0f0f0" },
  h3: { margin: "14px 0 6px", fontWeight: 600, fontSize: 17, color: "#e8e8e8" },
  h4: { margin: "12px 0 4px", fontWeight: 600, fontSize: 15, color: "#e0e0e0" },
  bullet: { paddingLeft: 16, margin: "3px 0", lineHeight: 1.7, fontSize: 15 },
  para: { margin: "4px 0", lineHeight: 1.7, fontSize: 15 },
  codeBlock: {
    background: "#111118", border: "1px solid #1e1e2e",
    borderRadius: 10, padding: "14px 18px", overflowX: "auto",
    fontSize: 14, fontFamily: "'SF Mono',Menlo,Consolas,monospace",
    margin: "10px 0", lineHeight: 1.6, color: "#c8c8d0",
  },
  inCode: {
    background: "rgba(255,255,255,0.06)", padding: "2px 6px",
    borderRadius: 5, fontSize: 14,
    fontFamily: "'SF Mono',Menlo,Consolas,monospace", color: "#d4a0ff",
  },
};
