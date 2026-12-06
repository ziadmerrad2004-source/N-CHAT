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
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { ArrowUp, LogOut, MessageCircle, Paperclip, Radio, ShieldCheck } from "lucide-react";
import { auth, db, isFirebaseConfigured, storage } from "./lib/firebase";

type ChatMessage = {
  id: string;
  userId: string;
  displayName: string;
  text: string;
  createdAt: Timestamp | null;
  attachmentUrl?: string;
  attachmentName?: string;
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
  const [uploading, setUploading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputFileRef = useRef<HTMLInputElement>(null);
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

  async function publishMessage(text: string, attachment?: { url: string; name: string }) {
    if (!db || (!text.trim() && !attachment)) return;
    await addDoc(collection(db, "messages"), {
      userId: user.uid,
      displayName,
      text: text.trim(),
      createdAt: serverTimestamp(),
      ...(attachment ? { attachmentUrl: attachment.url, attachmentName: attachment.name } : {}),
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

  async function uploadAttachment(file?: File) {
    if (!file || !storage) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("The file must be smaller than 10 MB.");
      return;
    }
    const allowed = file.type.startsWith("image/") || file.type === "application/pdf" || file.type === "text/plain";
    if (!allowed) {
      setError("Allowed files: images, PDF and plain text.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const uploadRef = ref(storage, `chat-attachments/${user.uid}/${Date.now()}-${safeName}`);
      await uploadBytes(uploadRef, file, { contentType: file.type });
      const url = await getDownloadURL(uploadRef);
      await publishMessage("", { url, name: file.name });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (inputFileRef.current) inputFileRef.current.value = "";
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
                    {message.attachmentUrl && (
                      <a className="attachment-link" href={message.attachmentUrl} target="_blank" rel="noreferrer">
                        {message.attachmentName?.match(/\.(png|jpe?g|gif|webp)$/i)
                          ? <img className="attachment-image" src={message.attachmentUrl} alt={message.attachmentName || "Attachment"} />
                          : <span className="attachment-file"><Paperclip size={15} />{message.attachmentName || "Open attachment"}</span>}
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
            <div ref={bottomRef} />
          </div>
          {error && <p className="inline-error">{error}</p>}
          <form className="composer" onSubmit={sendMessage}>
            <button type="button" className="attach-button" onClick={() => inputFileRef.current?.click()} disabled={uploading} aria-label="Attach a file"><Paperclip size={17} /></button>
            <input ref={inputFileRef} type="file" accept="image/*,.pdf,.txt" hidden onChange={e => void uploadAttachment(e.target.files?.[0])} />
            <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write a message…" maxLength={2000} aria-label="Message" />
            <span className="char-count">{draft.length}/2000</span>
            <button className="send-button" disabled={!draft.trim() || sending} aria-label="Send message"><ArrowUp size={19} /></button>
          </form>
          <p className="composer-hint">{uploading ? "Uploading attachment…" : "Attach an image, PDF or text file (max 10 MB)."}</p>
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