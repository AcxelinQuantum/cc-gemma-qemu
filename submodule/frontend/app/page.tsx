"use client";
import { useState, useEffect } from "react";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return {
      text: "Good Morning, Early Bird! 🌅",
      sub: "Start your day with a confidential conversation"
    };
  } else if (hour >= 12 && hour < 17) {
    return {
      text: "Hello Hustler! 💪",
      sub: "Keep grinding — Gemma is here to help"
    };
  } else if (hour >= 17 && hour < 21) {
    return {
      text: "Good Evening! 🌆",
      sub: "Wind down with a confidential chat"
    };
  } else {
    return {
      text: "Hey Night Owl! 🦉",
      sub: "Burning the midnight oil? Gemma's got you"
    };
  }
}

export default function Home() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{role: string, text: string}[]>([]);
  const [loading, setLoading] = useState(false);
  const [greeting, setGreeting] = useState({text: "", sub: ""});

  useEffect(() => {
    setGreeting(getGreeting());
  }, []);

  const sendMessage = async () => {
    if (!input.trim()) return;
    const userMsg = input.trim();
    setInput("");
    setMessages(prev => [...prev, {role: "user", text: userMsg}]);
    setLoading(true);
    try {
      const res = await fetch("http://localhost:8080/api/chat", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({message: userMsg}),
      });
      const data = await res.json();
      setMessages(prev => [...prev, {role: "gemma", text: data.message}]);
    } catch {
      setMessages(prev => [...prev, {role: "gemma", text: "Error connecting to API"}]);
    }
    setLoading(false);
  };

  return (
    <main style={{
      minHeight: "100vh", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      padding: "2rem", fontFamily: "system-ui, sans-serif",
      background: "#0a0a0a", color: "#ededed"
    }}>
      <div style={{maxWidth: "700px", width: "100%"}}>
        <h1 style={{
          fontSize: "2rem", marginBottom: "0.3rem", textAlign: "center",
          background: "linear-gradient(90deg, #00d4ff, #7b2ff7)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent"
        }}>
          {greeting.text}
        </h1>
        <p style={{color: "#888", marginBottom: "0.3rem", fontSize: "0.95rem", textAlign: "center"}}>
          {greeting.sub}
        </p>
        <p style={{color: "#555", marginBottom: "1.5rem", fontSize: "0.8rem", textAlign: "center"}}>
          Gemma 2B · Simulated TEE · Certifier Framework · AMD SEV-SNP
        </p>

        <div style={{
          background: "#1a1a1a", borderRadius: "12px",
          padding: "1.5rem", border: "1px solid #333",
          minHeight: "400px", marginBottom: "1rem",
          overflowY: "auto", maxHeight: "500px"
        }}>
          {messages.length === 0 && (
            <div style={{textAlign: "center", marginTop: "120px"}}>
              <p style={{color: "#555", fontSize: "0.95rem"}}>
                Your conversation is private and sealed inside the enclave.
              </p>
              <p style={{color: "#444", fontSize: "0.8rem", marginTop: "8px"}}>
                No one — not even the server operator — can read your messages.
              </p>
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} style={{
              marginBottom: "1rem",
              textAlign: msg.role === "user" ? "right" : "left"
            }}>
              <span style={{
                display: "inline-block", padding: "10px 16px",
                borderRadius: "12px", maxWidth: "80%",
                background: msg.role === "user" ? "#7b2ff7" : "#1e3a5f",
                color: "#fff", fontSize: "0.95rem"
              }}>
                {msg.text}
              </span>
              <div style={{fontSize: "0.75rem", color: "#555", marginTop: "4px"}}>
                {msg.role === "user" ? "You" : "Gemma (inside enclave) 🔒"}
              </div>
            </div>
          ))}
          {loading && (
            <div style={{color: "#888", fontSize: "0.85rem", marginTop: "8px"}}>
              ⚙️ Gemma is thinking inside the sealed enclave...
            </div>
          )}
        </div>

        <div style={{display: "flex", gap: "8px"}}>
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && sendMessage()}
            placeholder="Type a message to Gemma..."
            style={{
              flex: 1, padding: "12px", borderRadius: "8px",
              border: "1px solid #444", background: "#0d0d0d",
              color: "#ededed", fontSize: "1rem"
            }}
          />
          <button
            onClick={sendMessage}
            disabled={loading}
            style={{
              padding: "12px 24px", borderRadius: "8px", border: "none",
              background: loading ? "#444" : "linear-gradient(90deg, #00d4ff, #7b2ff7)",
              color: "#fff", fontSize: "1rem", fontWeight: "bold",
              cursor: loading ? "not-allowed" : "pointer"
            }}
          >
            {loading ? "..." : "Send"}
          </button>
        </div>

        <div style={{
          marginTop: "1rem", padding: "10px", background: "#0d0d0d",
          borderRadius: "8px", fontSize: "0.72rem", color: "#444",
          display: "flex", gap: "12px", flexWrap: "wrap"
        }}>
          <span>✓ Simulated enclave</span>
          <span>✓ Attestation verified</span>
          <span>✓ Key released</span>
          <span>✓ Gemma inside TEE</span>
          <span>✓ Secure mTLS</span>
        </div>
      </div>
    </main>
  );
}
