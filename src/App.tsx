import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { ArrowUp, LogOut, MessageCircle, Radio, ShieldCheck } from "lucide-react";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type ChatMessage = {
  id: string;
  user_id: string;
  display_name: string;
  content: string;
  created_at: string;
};

function AuthScreen() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: name.trim() || email.split("@")[0] } },
        });
        if (authError) throw authError;
        if (!data.session) {
          setNotice("Account created. Check your email to confirm your address, then sign in.");
        }
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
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
          {notice && <p className="form-notice">{notice}</p>}
          <button className="primary-button" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Enter N-CHAT" : "Create account"} <ArrowUp size={17} /></button>
        </form>
        <p className="auth-foot"><ShieldCheck size={14} /> Your conversations are available to signed-in members.</p>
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
  const displayName = String(user.user_metadata?.display_name || user.email?.split("@")[0] || "Member");

  useEffect(() => {
    if (!supabase) return;
    let alive = true;

    async function loadMessages() {
      const { data, error: queryError } = await supabase!
        .from("messages")
        .select("id,user_id,display_name,content,created_at")
        .order("created_at", { ascending: true })
        .limit(100);
      if (!alive) return;
      if (queryError) setError(queryError.message);
      else setMessages((data || []) as ChatMessage[]);
      setLoading(false);
    }

    void loadMessages();
    const channel = supabase
      .channel("n-chat-live-room")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, payload => {
        const incoming = payload.new as ChatMessage;
        setMessages(current => current.some(item => item.id === incoming.id) ? current : [...current, incoming]);
      })
      .subscribe();

    return () => {
      alive = false;
      void supabase!.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !draft.trim() || sending) return;
    const content = draft.trim();
    setSending(true);
    setError("");
    const { error: insertError } = await supabase.from("messages").insert({
      user_id: user.id,
      display_name: displayName,
      content,
    });
    if (insertError) setError(insertError.message);
    else setDraft("");
    setSending(false);
  }

  async function signOut() {
    await supabase?.auth.signOut();
  }

  return (
    <main className="chat-shell">
      <header className="topbar">
        <a className="wordmark" href="#"><span className="brand-mark small"><MessageCircle size={17} /></span>N-CHAT<span className="dot">.</span></a>
        <div className="topbar-right">
          <span className="online-label"><i /> LIVE ROOM</span>
          <span className="user-chip">{displayName}</span>
          <button className="icon-button" onClick={signOut} title="Sign out" aria-label="Sign out"><LogOut size={17} /></button>
        </div>
      </header>
      <section className="chat-layout">
        <aside className="room-panel">
          <p className="eyebrow">WORKSPACE</p>
          <div className="room-selected"><span className="room-icon">#</span><span><strong>general</strong><small>Open conversation</small></span><i /></div>
          <div className="room-note"><Radio size={16} /><span>Messages update live for everyone in this room.</span></div>
          <div className="privacy-note"><ShieldCheck size={16} /><span>Only authenticated members can read and send messages.</span></div>
          <p className="side-footer">N-CHAT · FIRST RELEASE</p>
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
              const mine = message.user_id === user.id;
              return (
                <article className={mine ? "message mine" : "message"} key={message.id}>
                  <div className="avatar">{(message.display_name || "M").slice(0, 1).toUpperCase()}</div>
                  <div className="message-body">
                    <div className="message-meta"><strong>{mine ? "You" : message.display_name}</strong><time>{new Date(message.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time></div>
                    <p>{message.content}</p>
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
          <p className="composer-hint">Press send when you are ready. Keep it thoughtful.</p>
        </section>
      </section>
    </main>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setChecking(false);
      return;
    }
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setChecking(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  if (!isSupabaseConfigured) {
    return <main className="setup-screen"><div className="setup-card"><div className="brand-mark"><MessageCircle size={23} /></div><p className="eyebrow">ONE LAST CONNECTION</p><h1>N-CHAT<span>.</span></h1><h2>Supabase is not connected yet.</h2><p>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to your Netlify environment variables, then redeploy.</p><p className="muted">Use your Supabase Project URL and publishable key (or legacy anon key). Never use the service_role key here.</p></div></main>;
  }
  if (checking) return <main className="loading-screen">Preparing your space…</main>;
  return session ? <ChatScreen user={session.user} /> : <AuthScreen />;
}