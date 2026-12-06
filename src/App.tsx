import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  type Timestamp,
} from "firebase/firestore";
import { ArrowUp, LogOut, MessageCircle, Radio, ShieldCheck } from "lucide-react";
import { auth, db, isFirebaseConfigured } from "./lib/firebase";

type ChatMessage = {
  id: string;
  userId: string;
  displayName: string;
  text: string;
  createdAt: Timestamp | null;
};

function AuthScreen() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!auth) return;
    setBusy(true);
    setError("");
    try {
      if (mode === "signup") {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(credential.user, {
          displayName: name.trim() || email.split("@")[0],
        });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="brand-mark"><MessageCircle size={23} /></div>
        <p className="eyebrow">YOUR SPACE TO CONNECT</p>
        <h1>N-CHAT<span>.</span></h1>
        <p className="muted auth-copy">A quieter place for real conversations.</p>
        <div className="auth-tabs">
          <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Sign in</button>
          <button className={mode === "signup" ? "active" : ""} onClick={() => setMode("signup")}>Create account</button>
        </div>
        <form onSubmit={submit} className="auth-form">
          {mode === "signup" && (
            <label>Display name<input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" maxLength={40} /></label>
          )}
          <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>
          <label>Password<input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={6} required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" /></label>
          {error && <p className="form-error">{error}</p>}
          <button className="primary-button" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Enter N-CHAT" : "Create account"} <ArrowUp size={17} /></button>
        </form>
        <p className="auth-foot"><ShieldCheck size={14} /> Your account is protected by Firebase Authentication.</p>
      </section>
    </main>
  );
}

function ChatScreen({ user }: { user: User }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const displayName = user.displayName || user.email?.split("@")[0] || "Member";

  useEffect(() => {
    if (!db) return;
    const messagesQuery = query(collection(db, "messages"), orderBy("createdAt", "desc"), limit(100));
    const unsubscribe = onSnapshot(messagesQuery, snapshot => {
      setMessages(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as ChatMessage)).reverse());
      setLoading(false);
      setError("");
    }, e => {
      setError(e.message);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function publishMessage(text: string) {
    if (!db || !text.trim()) return;
    await addDoc(collection(db, "messages"), {
      userId: user.uid,
      displayName,
      text: text.trim(),
      createdAt: serverTimestamp(),
    });
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      await publishMessage(draft);
      setDraft("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  }


  return (
    <main className="chat-shell">
      <header className="topbar">
        <a className="wordmark" href="#"><span className="brand-mark small"><MessageCircle size={17} /></span>N-CHAT<span className="dot">.</span></a>
        <div className="topbar-right">
          <span className="online-label"><i /> LIVE ROOM</span>
          <span className="user-chip">{displayName}</span>
          <button className="icon-button" onClick={() => auth && void signOut(auth)} title="Sign out" aria-label="Sign out"><LogOut size={17} /></button>
        </div>
      </header>
      <section className="chat-layout">
        <aside className="room-panel">
          <p className="eyebrow">WORKSPACE</p>
          <div className="room-selected"><span className="room-icon">#</span><span><strong>general</strong><small>Open conversation</small></span><i /></div>
          <div className="room-note"><Radio size={16} /><span>Messages update live for everyone in this room.</span></div>
          <div className="privacy-note"><ShieldCheck size={16} /><span>Only authenticated members can read and send messages.</span></div>
          <p className="side-footer">N-CHAT · FIREBASE EDITION</p>
        </aside>
        <section className="conversation">
          <div className="conversation-heading">
            <div><p className="eyebrow">PUBLIC CHANNEL</p><h2># general</h2><p className="muted">A shared room for the community.</p></div>
            <span className="secure-pill"><i /> Connected</span>
          </div>
          <div className="message-list">
            {loading ? <p className="empty-state">Loading conversation…</p> : messages.length === 0 ? (
              <div className="empty-state"><div className="empty-icon"><MessageCircle size={22} /></div><strong>The conversation starts here.</strong><span>Send the first message to the room.</span></div>
            ) : messages.map(message => {
              const mine = message.userId === user.uid;
              const time = message.createdAt?.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) || "";
              return (
                <article className={mine ? "message mine" : "message"} key={message.id}>
                  <div className="avatar">{(message.displayName || "M").slice(0, 1).toUpperCase()}</div>
                  <div className="message-body">
                    <div className="message-meta"><strong>{mine ? "You" : message.displayName}</strong><time>{time}</time></div>
                    {message.text && <p>{message.text}</p>}

                  </div>
                </article>
              );
            })}
            <div ref={bottomRef} />
          </div>
          {error && <p className="inline-error">{error}</p>}
          <form className="composer" onSubmit={sendMessage}>
            <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write a message…" maxLength={2000} aria-label="Message" />
            <span className="char-count">{draft.length}/2000</span>
            <button className="send-button" disabled={!draft.trim() || sending} aria-label="Send message"><ArrowUp size={19} /></button>
          </form>
          <p className="composer-hint">Text messages only for now. File and image sharing will be added later.</p>
        </section>
      </section>
    </main>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!auth) {
      setChecking(false);
      return;
    }
    return onAuthStateChanged(auth, nextUser => {
      setUser(nextUser);
      setChecking(false);
    });
  }, []);

  if (!isFirebaseConfigured) {
    return (
      <main className="setup-screen">
        <div className="setup-card">
          <div className="brand-mark"><MessageCircle size={23} /></div>
          <p className="eyebrow">FIREBASE CONNECTION REQUIRED</p>
          <h1>N-CHAT<span>.</span></h1>
          <h2>Connect your Firebase Web App.</h2>
          <p>Add the six <code>VITE_FIREBASE_*</code> configuration values from Firebase Console → Project settings → General → Your apps, then redeploy.</p>
          <p className="muted">No Supabase configuration is used in this version.</p>
        </div>
      </main>
    );
  }
  if (checking) return <main className="loading-screen">Preparing your space…</main>;
  return user ? <ChatScreen user={user} /> : <AuthScreen />;
}