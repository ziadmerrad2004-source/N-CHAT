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
import { ArrowUp, Bell, BriefcaseBusiness, Hash, LogOut, MessageCircle, Search, Settings, ShieldCheck, Sparkles, UserRound, Users } from "lucide-react";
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
  const [messages,setMessages]=useState<ChatMessage[]>([]),[draft,setDraft]=useState(""),[loading,setLoading]=useState(true),[sending,setSending]=useState(false),[error,setError]=useState(""),[section,setSection]=useState("communities"),[showNotices,setShowNotices]=useState(false),[unread,setUnread]=useState(0),[notices,setNotices]=useState<{id:string;title:string;body:string;time:string}[]>([]),[permission,setPermission]=useState<NotificationPermission>(typeof Notification!=="undefined"?Notification.permission:"default");
  const bottomRef=useRef<HTMLDivElement>(null),initialized=useRef(false),seenIds=useRef(new Set<string>());
  const displayName=user.displayName||user.email?.split("@")[0]||"Member";
  useEffect(()=>{if(!db)return;const q=query(collection(db,"messages"),orderBy("createdAt","desc"),limit(100));return onSnapshot(q,s=>{const next=s.docs.map(d=>({id:d.id,...d.data()} as ChatMessage)).reverse();if(initialized.current){const incoming=next.filter(m=>!seenIds.current.has(m.id)&&m.userId!==user.uid);if(incoming.length){setUnread(n=>n+incoming.length);setNotices(old=>[...incoming.map(m=>({id:m.id,title:m.displayName||"New message",body:m.text,time:m.createdAt?.toDate().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})||"Just now"})),...old].slice(0,12));if(document.hidden&&typeof Notification!=="undefined"&&Notification.permission==="granted")incoming.forEach(m=>new Notification(m.displayName||"New message",{body:m.text,tag:m.id}));}}next.forEach(m=>seenIds.current.add(m.id));initialized.current=true;setMessages(next);setLoading(false);setError("");},e=>{setError(e.message);setLoading(false);});},[user.uid]);
  useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:"smooth"});},[messages]);
  async function send(event:FormEvent){event.preventDefault();if(!db||!draft.trim()||sending)return;setSending(true);setError("");try{await addDoc(collection(db,"messages"),{userId:user.uid,displayName,text:draft.trim(),createdAt:serverTimestamp()});setDraft("");}catch(e){setError(e instanceof Error?e.message:"Could not send message.");}finally{setSending(false);}}
  async function enableNotifications(){if(typeof Notification!=="undefined")setPermission(await Notification.requestPermission());}
  const nav=[{id:"personal",label:"Personal",desc:"Private conversations",icon:UserRound},{id:"communities",label:"Communities",desc:"Groups and channels",icon:Users},{id:"workspace",label:"Workspace",desc:"Study and team spaces",icon:BriefcaseBusiness}];
  return <main className="app-shell"><header className="app-topbar"><a className="wordmark" href="#"><span className="brand-mark small"><MessageCircle size={17}/></span>N-CHAT<span className="dot">.</span></a><div className="topbar-search"><Search size={16}/><input placeholder="Search messages and spaces" aria-label="Search"/></div><div className="topbar-actions"><button className="icon-button notification-trigger" onClick={()=>{setShowNotices(v=>!v);setUnread(0);}} aria-label="Notifications"><Bell size={17}/>{unread>0&&<i className="notification-count">{unread>9?"9+":unread}</i>}</button><span className="user-chip">{displayName}</span><button className="icon-button" onClick={()=>auth&&void signOut(auth)} title="Sign out" aria-label="Sign out"><LogOut size={17}/></button></div></header>
  {showNotices&&<aside className="notification-popover"><div className="popover-heading"><strong>Notifications</strong><button onClick={()=>setNotices([])}>Clear</button></div>{notices.length===0?<p className="notice-empty">You’re all caught up.</p>:notices.map(n=><div className="notice-item" key={n.id}><span className="notice-dot"/><div><strong>{n.title}</strong><p>{n.body}</p><small>{n.time}</small></div></div>)}<div className="permission-row"><span>{permission==="granted"?"Browser notifications enabled":permission==="denied"?"Browser notifications blocked":"Enable browser notifications"}</span>{permission!=="granted"&&<button onClick={enableNotifications}><Bell size={14}/> Enable</button>}</div></aside>}
  <div className="app-body"><aside className="sidebar"><div className="sidebar-label">YOUR NEXUS</div>{nav.map(item=><button key={item.id} className={section===item.id?"nav-item selected":"nav-item"} onClick={()=>setSection(item.id)}><item.icon size={18}/><span><strong>{item.label}</strong><small>{item.desc}</small></span></button>)}<div className="sidebar-divider"/><div className="sidebar-label">QUICK ACCESS</div><button className="channel-item active" onClick={()=>setSection("communities")}><Hash size={16}/><span>general</span><i className="online-dot"/></button><div className="sidebar-bottom"><div className="sidebar-tip"><Sparkles size={16}/><span><strong>NEXUS AI</strong><small>Smart tools are coming soon.</small></span></div><button className="settings-link"><Settings size={16}/> Settings <span>Coming soon</span></button><p>N-CHAT · TEXT-FIRST PLATFORM</p></div></aside>
  <section className="main-panel">{section==="communities"?<><div className="conversation-heading"><div><p className="eyebrow">COMMUNITY CHANNEL</p><h2><Hash size={19}/> general</h2><p className="muted">A shared space for open conversations.</p></div><span className="secure-pill"><i/> Live</span></div><div className="message-list">{loading?<p className="empty-state">Loading conversation…</p>:messages.length===0?<div className="empty-state"><div className="empty-icon"><MessageCircle size={22}/></div><strong>The conversation starts here.</strong><span>Send the first text message.</span></div>:messages.map(m=>{const mine=m.userId===user.uid;const time=m.createdAt?.toDate().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})||"";return <article className={mine?"message mine":"message"} key={m.id}><div className="avatar">{(m.displayName||"M").slice(0,1).toUpperCase()}</div><div className="message-body"><div className="message-meta"><strong>{mine?"You":m.displayName}</strong><time>{time}</time></div><p>{m.text}</p></div></article>;})}<div ref={bottomRef}/></div>{error&&<p className="inline-error">{error}</p>}<form className="composer" onSubmit={send}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message…" maxLength={2000} aria-label="Message"/><span className="char-count">{draft.length}/2000</span><button className="send-button" disabled={!draft.trim()||sending} aria-label="Send text message"><ArrowUp size={19}/></button></form><p className="composer-hint"><ShieldCheck size={12}/> Text-only messaging · No photos, videos, audio or file attachments.</p></>:<div className="section-placeholder"><div className="placeholder-icon">{section==="personal"?<UserRound size={25}/>:<BriefcaseBusiness size={25}/>}</div><p className="eyebrow">{section==="personal"?"PERSONAL SPACE":"COLLABORATION"}</p><h2>{section==="personal"?"Private conversations":"Your workspace"}</h2><p>{section==="personal"?"Your direct messages and contacts will appear here.":"Create dedicated spaces for your study groups, teams and projects."}</p><span className="coming-soon">COMING IN THE NEXT PHASE</span></div>}</section></div></main>;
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