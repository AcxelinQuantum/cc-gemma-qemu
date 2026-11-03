package main

// Login + self-signup + server-side sessions for Confidential Gemma.
// Self-contained: main() needs a few lines to wire it in (see deploy notes).
// Dependency: golang.org/x/crypto/bcrypt

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"golang.org/x/crypto/bcrypt"
)

const (
	idleTTL   = 15 * time.Minute // logged out after this much inactivity
	maxTTL    = 8 * time.Hour    // hard cap regardless of activity
	usersFile = "/home/azureuser/cg_users.json"
)

type Session struct {
	Token        string
	Username     string
	CreatedAt    time.Time
	LastActivity time.Time
	Attested     bool
	Measurement  string
	Blocked      bool
}

var (
	sessions = map[string]*Session{}
	sessMu   sync.Mutex

	users   = map[string]string{} // username/email -> bcrypt hash
	usersMu sync.RWMutex
)

func initAuth() {
	loadUsers()
	usersMu.Lock()
	if pw := os.Getenv("CG_ADMIN_PASSWORD"); pw != "" {
		if h, err := bcrypt.GenerateFromPassword([]byte(pw), bcrypt.DefaultCost); err == nil {
			users["admin"] = string(h)
			saveUsersLocked()
			fmt.Println(" [auth] admin password set from CG_ADMIN_PASSWORD")
		}
	}
	if len(users) == 0 {
		h, _ := bcrypt.GenerateFromPassword([]byte("ChangeMe123!"), bcrypt.DefaultCost)
		users["admin"] = string(h)
		saveUsersLocked()
		fmt.Println(" [auth] seeded default login  admin / ChangeMe123!  — CHANGE THIS")
	}
	usersMu.Unlock()
	go sweepSessions()
	fmt.Println(" [auth] login + signup + sessions ready (idle 15m, max 8h)")
}

func loadUsers() {
	b, err := os.ReadFile(usersFile)
	if err != nil {
		return
	}
	var m map[string]string
	if json.Unmarshal(b, &m) == nil {
		usersMu.Lock()
		users = m
		usersMu.Unlock()
	}
}

func saveUsersLocked() {
	b, _ := json.MarshalIndent(users, "", "  ")
	_ = os.WriteFile(usersFile, b, 0600)
}

func newToken() string {
	b := make([]byte, 32)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func bearer(r *http.Request) string {
	h := r.Header.Get("Authorization")
	if strings.HasPrefix(h, "Bearer ") {
		return strings.TrimSpace(h[7:])
	}
	return ""
}

func writeJSON(w http.ResponseWriter, code int, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

func startSession(username string) *Session {
	now := time.Now()
	s := &Session{Token: newToken(), Username: username, CreatedAt: now, LastActivity: now}
	sessMu.Lock()
	sessions[s.Token] = s
	sessMu.Unlock()
	return s
}

// registerHandler: self-signup. Creates the account on this VM and logs in.
func registerHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST only", http.StatusMethodNotAllowed)
		return
	}
	var req struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if json.NewDecoder(r.Body).Decode(&req) != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bad_json"})
		return
	}
	u := strings.ToLower(strings.TrimSpace(req.Username))
	if len(u) < 3 || len(req.Password) < 8 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "username_min_3_password_min_8"})
		return
	}
	usersMu.Lock()
	if _, exists := users[u]; exists {
		usersMu.Unlock()
		writeJSON(w, http.StatusConflict, map[string]string{"error": "user_exists"})
		return
	}
	h, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		usersMu.Unlock()
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "hash_failed"})
		return
	}
	users[u] = string(h)
	saveUsersLocked()
	usersMu.Unlock()
	s := startSession(u)
	writeJSON(w, http.StatusOK, map[string]string{"token": s.Token, "username": u})
}

func loginHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST only", http.StatusMethodNotAllowed)
		return
	}
	var req struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if json.NewDecoder(r.Body).Decode(&req) != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bad_json"})
		return
	}
	u := strings.ToLower(strings.TrimSpace(req.Username))
	usersMu.RLock()
	hash, ok := users[u]
	usersMu.RUnlock()
	if !ok || bcrypt.CompareHashAndPassword([]byte(hash), []byte(req.Password)) != nil {
		time.Sleep(400 * time.Millisecond) // slow brute force
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid_credentials"})
		return
	}
	s := startSession(u)
	writeJSON(w, http.StatusOK, map[string]string{"token": s.Token, "username": u})
}

func logoutHandler(w http.ResponseWriter, r *http.Request) {
	sessMu.Lock()
	delete(sessions, bearer(r))
	sessMu.Unlock()
	w.WriteHeader(http.StatusNoContent)
}

func authMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		tok := bearer(r)
		now := time.Now()
		var reason string
		sessMu.Lock()
		s := sessions[tok]
		switch {
		case s == nil:
			reason = "unauthorized"
		case s.Blocked:
			reason = "blocked"
		case now.Sub(s.LastActivity) > idleTTL:
			delete(sessions, tok)
			reason = "session_expired"
		case now.Sub(s.CreatedAt) > maxTTL:
			delete(sessions, tok)
			reason = "session_expired"
		default:
			s.LastActivity = now
		}
		sessMu.Unlock()
		if reason != "" {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": reason})
			return
		}
		next.ServeHTTP(w, r)
	})
}

func sweepSessions() {
	for range time.Tick(time.Minute) {
		now := time.Now()
		sessMu.Lock()
		for t, s := range sessions {
			if now.Sub(s.LastActivity) > idleTTL || now.Sub(s.CreatedAt) > maxTTL {
				delete(sessions, t)
			}
		}
		sessMu.Unlock()
	}
}

// --- hooks for later phases ---

func markSessionAttested(token, measurement string) {
	sessMu.Lock()
	if s := sessions[token]; s != nil {
		s.Attested = true
		s.Measurement = measurement
	}
	sessMu.Unlock()
}

func blockUser(username string) {
	u := strings.ToLower(username)
	sessMu.Lock()
	for _, s := range sessions {
		if s.Username == u {
			s.Blocked = true
		}
	}
	sessMu.Unlock()
}
