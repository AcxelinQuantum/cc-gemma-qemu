"use client";
import { useState, useEffect, useRef } from "react";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return { text: "Good Morning, Early Bird! 🌅", sub: "Start your day with a confidential conversation" };
  else if (hour >= 12 && hour < 17) return { text: "Hello Hustler! 💪", sub: "Keep grinding — Gemma is here to help" };
  else if (hour >= 17 && hour < 21) return { text: "Good Evening! 🌆", sub: "Wind down with a confidential chat" };
  else return { text: "Hey Night Owl! 🦉", sub: "Burning the midnight oil? Gemma is here" };
}

const trustItems = [
  { label: "Simulated Enclave", color: "#00d4ff" },
  { label: "Attestation Verified", color: "#7b2ff7" },
  { label: "Key Released", color: "#00cc66" },
  { label: "Gemma Inside TEE", color: "#ff6b35" },
  { label: "Secure mTLS", color: "#ffd700" },
];

const placeholderText = "Type a message to Gemma...";

function TypingMessage({ text }: { text: string }) {
  const [displayed, setDisplayed] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    setDisplayed("");
    setDone(false);
    let i = 0;
    const interval = setInterval(() => {
      if (i < text.length) {
        setDisplayed(text.slice(0, i + 1));
        i++;
      } else {
        setDone(true);
        clearInterval(interval);
      }
    }, 18);
    return () => clearInterval(interval);
  }, [text]);

  return (
    <span>
      {displayed}
      {!done && <span style={{
        display: "inline-block", width: "2px", height: "14px",
        background: "#00d4ff", marginLeft: "2px",
        animation: "blink 0.7s infinite"
      }} />}
    </span>
  );
}

export default function Home() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{role: string, text: string, typing?: boolean}[]>([]);
  const [loading, setLoading] = useState(false);
  const [greeting, setGreeting] = useState({ text: "", sub: "" });
  const [flashIndex, setFlashIndex] = useState(0);
  const [darkMode, setDarkMode] = useState(true);
  const [waveActive, setWaveActive] = useState(true);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setGreeting(getGreeting());
    const flash = setInterval(() => {
      setFlashIndex(prev => (prev + 1) % trustItems.length);
    }, 600);
    const wave = setInterval(() => {
      setWaveActive(prev => !prev);
    }, 3000);
    return () => { clearInterval(flash); clearInterval(wave); };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const theme = {
    bg: darkMode ? "#0a0a0a" : "#f5f5f5",
    chatBg: darkMode ? "#111111" : "#ffffff",
    border: darkMode ? "#222" : "#ddd",
    text: darkMode ? "#ededed" : "#111",
    inputBg: darkMode ? "#111" : "#fff",
    inputBorder: darkMode ? "#333" : "#ccc",
    subText: darkMode ? "#888" : "#555",
  };

  const sendMessage = async () => {
    if (!input.trim()) return;
    const userMsg = input.trim();
    setInput("");
    setMessages(prev => [...prev, { role: "user", text: userMsg }]);
    setLoading(true);
    try {
      const res = await fetch("http://localhost:8080/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMsg }),
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: "gemma", text: data.message, typing: true }]);
    } catch {
      setMessages(prev => [...prev, { role: "gemma", text: "Error connecting to API", typing: true }]);
    }
    setLoading(false);
  };

  return (
    <>
      <style>{`
        @keyframes wave {
          0%, 100% { transform: translateY(0px); }
          25% { transform: translateY(-5px); }
          75% { transform: translateY(5px); }
        }
        @keyframes flash {
          0%, 100% { opacity: 1; transform: scale(1.08); }
          50% { opacity: 0.5; transform: scale(0.95); }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
        @keyframes pulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 1; }
        }
        .wave-char {
          display: inline-block;
          animation: wave 1.5s ease-in-out infinite;
        }
        .msg-fade { animation: fadeIn 0.3s ease-out; }
        .toggle-slider {
          position: relative; width: 48px; height: 26px;
          background: #333; border-radius: 13px;
          cursor: pointer; transition: background 0.3s;
        }
        .toggle-slider.on { background: linear-gradient(90deg, #00d4ff, #7b2ff7); }
        .toggle-knob {
          position: absolute; top: 3px; left: 3px;
          width: 20px; height: 20px; background: white;
          border-radius: 50%; transition: transform 0.3s;
        }
        .toggle-slider.on .toggle-knob { transform: translateX(22px); }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #111; }
        ::-webkit-scrollbar-thumb { background: #333; border-radius: 4px; }
      `}</style>

      <main style={{
        minHeight: "100vh", display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        padding: "2rem", fontFamily: "system-ui, sans-serif",
        background: theme.bg, color: theme.text, transition: "all 0.3s"
      }}>
        <div style={{ maxWidth: "700px", width: "100%", position: "relative" }}>

          {/* Theme toggle */}
          <div style={{
            position: "fixed", top: "20px", right: "24px",
            display: "flex", alignItems: "center", gap: "8px",
            zIndex: 1000,
            background: "rgba(0,0,0,0.5)",
            padding: "6px 12px",
            borderRadius: "20px",
            backdropFilter: "blur(8px)"
          }}>
            <span style={{ fontSize: "0.75rem", color: theme.subText }}>
              {darkMode ? "🌙 Dark" : "☀️ Light"}
            </span>
            <div
              className={`toggle-slider ${darkMode ? "on" : ""}`}
              onClick={() => setDarkMode(!darkMode)}
            >
              <div className="toggle-knob" />
            </div>
          </div>

          {/* Title */}
          <h1 style={{
            fontSize: "2.2rem", marginBottom: "0.3rem", textAlign: "center",
            background: "linear-gradient(90deg, #00d4ff, #7b2ff7)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
            fontWeight: "800"
          }}>
            {greeting.text}
          </h1>

          <p style={{
            color: theme.subText, marginBottom: "0.3rem",
            fontSize: "0.95rem", textAlign: "center"
          }}>
            {greeting.sub}
          </p>

          <p style={{
            color: "#ffffff", marginBottom: "1.2rem",
            fontSize: "0.85rem", textAlign: "center",
            fontWeight: "700", letterSpacing: "0.5px"
          }}>
            Gemma 2B · Simulated TEE · Certifier Framework · AMD SEV-SNP
          </p>

          {/* Chat window */}
          <div style={{
            background: theme.chatBg, borderRadius: "16px",
            padding: "1.5rem", border: `1px solid ${theme.border}`,
            minHeight: "380px", marginBottom: "1rem",
            overflowY: "auto", maxHeight: "450px",
            transition: "all 0.3s"
          }}>
            {messages.length === 0 && (
              <div style={{ textAlign: "center", marginTop: "80px" }}>
                {/* Letter by letter running text */}
                <div style={{
                  color: "#cccccc", fontSize: "0.95rem",
                  fontWeight: "500", marginBottom: "12px"
                }}>
                  <TypingMessage text="Your conversation is private and sealed inside the enclave." />
                </div>
                <div style={{ color: "#aaaaaa", fontSize: "0.82rem" }}>
                  <TypingMessage text="No one can read your messages — not even the server operator." />
                </div>
                <div style={{
                  marginTop: "16px", color: "#555",
                  fontSize: "0.78rem", animation: "pulse 2s infinite"
                }}>
                  ↑ Start chatting above
                </div>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className="msg-fade" style={{
                marginBottom: "1.2rem",
                textAlign: msg.role === "user" ? "right" : "left"
              }}>
                <span style={{
                  display: "inline-block", padding: "10px 16px",
                  borderRadius: "14px", maxWidth: "80%",
                  background: msg.role === "user"
                    ? "linear-gradient(135deg, #7b2ff7, #00d4ff)"
                    : darkMode ? "#1a2a3a" : "#e8f0fe",
                  color: "#fff", fontSize: "0.95rem",
                  boxShadow: msg.role === "user"
                    ? "0 2px 12px rgba(123,47,247,0.4)"
                    : "0 2px 8px rgba(0,0,0,0.2)"
                }}>
                  {msg.role === "gemma" && msg.typing
                    ? <TypingMessage text={msg.text} />
                    : msg.text}
                </span>
                <div style={{
                  fontSize: "0.72rem", color: theme.subText, marginTop: "4px"
                }}>
                  {msg.role === "user" ? "You" : "Gemma (inside enclave) 🔒"}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ color: "#888", fontSize: "0.85rem", marginTop: "8px" }}>
                ⚙️ Gemma is thinking inside the sealed enclave...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Input with wavy placeholder */}
          <div style={{ display: "flex", gap: "8px", marginBottom: "1rem" }}>
            <div style={{ flex: 1, position: "relative" }}>
              {!input && (
                <div style={{
                  position: "absolute", top: "50%", left: "16px",
                  transform: "translateY(-50%)",
                  pointerEvents: "none", fontSize: "1rem", zIndex: 1
                }}>
                  {placeholderText.split("").map((char, i) => (
                    <span
                      key={i}
                      className="wave-char"
                      style={{
                        animationDelay: `${i * 0.05}s`,
                        color: "#555"
                      }}
                    >
                      {char === " " ? "\u00A0" : char}
                    </span>
                  ))}
                </div>
              )}
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && sendMessage()}
                style={{
                  width: "100%", padding: "14px 16px", borderRadius: "12px",
                  border: `1px solid ${theme.inputBorder}`,
                  background: theme.inputBg,
                  color: theme.text, fontSize: "1rem",
                  outline: "none", boxSizing: "border-box",
                  caretColor: "#7b2ff7", transition: "border-color 0.2s",
                }}
                onFocus={e => e.target.style.borderColor = "#7b2ff7"}
                onBlur={e => e.target.style.borderColor = theme.inputBorder}
              />
            </div>
            <button
              onClick={sendMessage}
              disabled={loading}
              style={{
                padding: "14px 28px", borderRadius: "12px", border: "none",
                background: loading ? "#333" : "linear-gradient(135deg, #00d4ff, #7b2ff7)",
                color: "#fff", fontSize: "1rem", fontWeight: "bold",
                cursor: loading ? "not-allowed" : "pointer",
                boxShadow: loading ? "none" : "0 2px 12px rgba(123,47,247,0.4)",
                transition: "all 0.2s", whiteSpace: "nowrap"
              }}
            >
              {loading ? "..." : "Send"}
            </button>
          </div>

          {/* Trust chain flashing */}
          <div style={{
            display: "flex", gap: "8px", flexWrap: "wrap",
            justifyContent: "center"
          }}>
            {trustItems.map((item, i) => (
              <div key={i} style={{
                padding: "6px 14px", borderRadius: "20px",
                fontSize: "0.75rem", fontWeight: "600",
                border: `1px solid ${item.color}`,
                color: i === flashIndex ? "#000" : item.color,
                background: i === flashIndex ? item.color : "transparent",
                animation: i === flashIndex ? "flash 0.6s ease-in-out" : "none",
                transition: "all 0.3s",
                boxShadow: i === flashIndex ? `0 0 14px ${item.color}` : "none"
              }}>
                ✓ {item.label}
              </div>
            ))}
          </div>

        </div>
      </main>
    </>
  );
}
