"use client";
import { useState, useEffect } from "react";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return { text: "Good Morning, Early Bird! 🌅", sub: "Start your day with a confidential conversation" };
  else if (hour >= 12 && hour < 17) return { text: "Hello Hustler! 💪", sub: "Keep grinding — Gemma is here to help" };
  else if (hour >= 17 && hour < 21) return { text: "Good Evening! 🌆", sub: "Wind down with a confidential chat" };
  else return { text: "Hey Night Owl! 🦉", sub: "Burning the midnight oil? Gemma's got you" };
}

const trustItems = [
  { label: "Simulated Enclave", color: "#00d4ff" },
  { label: "Attestation Verified", color: "#7b2ff7" },
  { label: "Key Released", color: "#00cc66" },
  { label: "Gemma Inside TEE", color: "#ff6b35" },
  { label: "Secure mTLS", color: "#ffd700" },
];

export default function Home() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{role: string, text: string}[]>([]);
  const [loading, setLoading] = useState(false);
  const [greeting, setGreeting] = useState({ text: "", sub: "" });
  const [flashIndex, setFlashIndex] = useState(0);

  useEffect(() => {
    setGreeting(getGreeting());
    const interval = setInterval(() => {
      setFlashIndex(prev => (prev + 1) % trustItems.length);
    }, 600);
    return () => clearInterval(interval);
  }, []);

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
      setMessages(prev => [...prev, { role: "gemma", text: data.message }]);
    } catch {
      setMessages(prev => [...prev, { role: "gemma", text: "Error connecting to API" }]);
    }
    setLoading(false);
  };

  return (
    <>
      <style>{`
        @keyframes wave {
          0%, 100% { transform: translateY(0px); }
          25% { transform: translateY(-4px); }
          75% { transform: translateY(4px); }
        }
        @keyframes flash {
          0%, 100% { opacity: 1; transform: scale(1.05); }
          50% { opacity: 0.5; transform: scale(0.95); }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .wave-char {
          display: inline-block;
          animation: wave 1.5s ease-in-out infinite;
        }
        .msg-fade {
          animation: fadeIn 0.3s ease-out;
        }
        input::placeholder { color: #555; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #111; }
        ::-webkit-scrollbar-thumb { background: #333; border-radius: 4px; }
      `}</style>

      <main style={{
        minHeight: "100vh", display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        padding: "2rem", fontFamily: "system-ui, sans-serif",
        background: "#0a0a0a", color: "#ededed"
      }}>
        <div style={{ maxWidth: "700px", width: "100%" }}>

          {/* Title */}
          <h1 style={{
            fontSize: "2.2rem", marginBottom: "0.3rem", textAlign: "center",
            background: "linear-gradient(90deg, #00d4ff, #7b2ff7)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
            fontWeight: "800"
          }}>
            {greeting.text}
          </h1>
          <p style={{ color: "#888", marginBottom: "0.3rem", fontSize: "0.95rem", textAlign: "center" }}>
            {greeting.sub}
          </p>

          {/* Subtitle in bold white */}
          <p style={{
            color: "#ffffff", marginBottom: "1.5rem", fontSize: "0.85rem",
            textAlign: "center", fontWeight: "700", letterSpacing: "0.5px"
          }}>
            Gemma 2B · Simulated TEE · Certifier Framework · AMD SEV-SNP
          </p>

          {/* Chat window */}
          <div style={{
            background: "#111", borderRadius: "16px",
            padding: "1.5rem", border: "1px solid #222",
            minHeight: "400px", marginBottom: "1rem",
            overflowY: "auto", maxHeight: "500px"
          }}>
            {messages.length === 0 && (
              <div style={{ textAlign: "center", marginTop: "120px" }}>
                <p style={{ color: "#444", fontSize: "0.95rem" }}>
                  Your conversation is private and sealed inside the enclave.
                </p>
                <p style={{ color: "#333", fontSize: "0.8rem", marginTop: "8px" }}>
                  No one can read your messages — not even the server operator.
                </p>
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
                    : "#1a2a3a",
                  color: "#fff", fontSize: "0.95rem",
                  boxShadow: msg.role === "user"
                    ? "0 2px 12px rgba(123,47,247,0.4)"
                    : "0 2px 8px rgba(0,0,0,0.3)"
                }}>
                  {msg.text}
                </span>
                <div style={{ fontSize: "0.72rem", color: "#444", marginTop: "4px" }}>
                  {msg.role === "user" ? "You" : "Gemma (inside enclave) 🔒"}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ color: "#666", fontSize: "0.85rem", marginTop: "8px" }}>
                ⚙️ Gemma is thinking inside the sealed enclave...
              </div>
            )}
          </div>

          {/* Input with wavy placeholder */}
          <div style={{ display: "flex", gap: "8px", marginBottom: "1rem" }}>
            <div style={{ flex: 1, position: "relative" }}>
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && sendMessage()}
                placeholder="Type a message to Gemma..."
                style={{
                  width: "100%", padding: "14px 16px", borderRadius: "12px",
                  border: "1px solid #333", background: "#111",
                  color: "#ededed", fontSize: "1rem",
                  outline: "none", boxSizing: "border-box",
                  transition: "border-color 0.2s",
                }}
                onFocus={e => e.target.style.borderColor = "#7b2ff7"}
                onBlur={e => e.target.style.borderColor = "#333"}
              />
              {/* Wavy animation on placeholder text */}
              {!input && (
                <div style={{
                  position: "absolute", top: "50%", left: "16px",
                  transform: "translateY(-50%)",
                  pointerEvents: "none", color: "#444", fontSize: "1rem"
                }}>
                  {"Type a message to Gemma...".split("").map((char, i) => (
                    <span
                      key={i}
                      className="wave-char"
                      style={{ animationDelay: `${i * 0.05}s` }}
                    >
                      {char === " " ? "\u00A0" : char}
                    </span>
                  ))}
                </div>
              )}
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
                transition: "all 0.2s"
              }}
            >
              {loading ? "..." : "Send"}
            </button>
          </div>

          {/* Trust chain with flashing lights */}
          <div style={{
            display: "flex", gap: "8px", flexWrap: "wrap",
            justifyContent: "center"
          }}>
            {trustItems.map((item, i) => (
              <div
                key={i}
                style={{
                  padding: "6px 14px", borderRadius: "20px",
                  fontSize: "0.75rem", fontWeight: "600",
                  border: `1px solid ${item.color}`,
                  color: i === flashIndex ? "#000" : item.color,
                  background: i === flashIndex ? item.color : "transparent",
                  animation: i === flashIndex ? "flash 0.6s ease-in-out" : "none",
                  transition: "all 0.3s",
                  boxShadow: i === flashIndex ? `0 0 12px ${item.color}` : "none"
                }}
              >
                ✓ {item.label}
              </div>
            ))}
          </div>

        </div>
      </main>
    </>
  );
}
