"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  SmilePlus,
  Reply,
  Pencil,
  Trash2,
  X,
  ArrowDown,
  Hash,
  Smile,
  Paperclip,
  SendHorizontal,
  Loader2,
  CornerUpLeft,
} from "lucide-react";
import Avatar from "@/components/avatar";
import EmojiPicker from "@/components/emoji-picker";
import type { ClientChannel, ClientMessage, SessionUserData } from "@/lib/types";
import { readJson } from "@/lib/client-api";

const IMAGE_RE = /https?:\/\/[^\s<]+?\.(?:png|jpe?g|gif|webp|avif)(?:\?[^\s<]*)?/gi;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Minimal markdown-ish renderer: escapes first, then bold/italic/inline-code/codeblocks/links. */
function renderBody(raw: string): string {
  const blocks: string[] = [];
  let s = escapeHtml(raw);
  // fenced code blocks first
  s = s.replace(/```([\s\S]*?)```/g, (_m, code) => {
    blocks.push(`<pre>${code.replace(/^\n+|\n+$/g, "")}</pre>`);
    return `\u0000CB${blocks.length - 1}\u0000`;
  });
  // inline code
  s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>");
  // bold then italic
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
  // links
  s = s.replace(/https?:\/\/[^\s<]+/g, (url) => `<a href="${url}" target="_blank" rel="noreferrer noopener">${url}</a>`);
  // restore code blocks
  s = s.replace(/\u0000CB(\d+)\u0000/g, (_m, i) => blocks[Number(i)]);
  return s;
}

function extractImages(raw: string): string[] {
  const found = raw.match(IMAGE_RE) ?? [];
  const pexels = raw.match(/https?:\/\/images\.pexels\.com\/[^\s<]+/gi) ?? [];
  return [...new Set([...found, ...pexels])].slice(0, 4);
}

function dayLabel(ts: string): string {
  const d = new Date(ts);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

function timeLabel(ts: string): string {
  const d = new Date(ts);
  const today = new Date();
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === today.toDateString()) return `Today at ${time}`;
  return `${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })} ${time}`;
}

function sameGroup(a: ClientMessage, b: ClientMessage): boolean {
  return a.author.id === b.author.id && new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() < 7 * 60_000;
}

export default function ChatArea({
  channel,
  me,
  myRole,
  onToast,
  onMarkRead,
  onShowProfile,
  jumpToMessageId,
  onConsumeJump,
}: {
  channel: ClientChannel;
  me: SessionUserData;
  myRole: "owner" | "admin" | "member";
  onToast: (text: string, kind?: "success" | "info" | "error") => void;
  onMarkRead: (channelId: number) => void;
  onShowProfile: (userId: number) => void;
  jumpToMessageId: number | null;
  onConsumeJump: () => void;
}) {
  const [messages, setMessages] = useState<ClientMessage[] | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<ClientMessage | null>(null);
  const [editing, setEditing] = useState<ClientMessage | null>(null);
  const [typers, setTypers] = useState<string[]>([]);
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);
  const [messageEmojiFor, setMessageEmojiFor] = useState<number | null>(null);
  const [showJumpButton, setShowJumpButton] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const didInitialScroll = useRef(false);
  const lastTypingPing = useRef(0);

  const isAdmin = myRole === "owner" || myRole === "admin";

  const scrollToBottom = useCallback((smooth: boolean) => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  const loadMessages = useCallback(
    async (initial: boolean) => {
      try {
        const res = await fetch(`/api/channels/${channel.id}/messages?limit=80`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await readJson<{ messages: ClientMessage[] }>(res);
        const fetched: ClientMessage[] = data.messages ?? [];
        setMessages((prev) => {
          if (!prev) return fetched;
          // Rebuild from the freshest snapshot; keep only unsynced local echoes (<30s old).
          const localOnly = prev.filter(
            (p) => !fetched.some((f) => f.id === p.id) && Date.now() - new Date(p.createdAt).getTime() < 30_000
          );
          return [...fetched, ...localOnly].sort((a, b) => a.id - b.id);
        });
        if (initial) {
          requestAnimationFrame(() => {
            scrollToBottom(false);
            didInitialScroll.current = true;
          });
        }
        // mark read in the background
        fetch(`/api/channels/${channel.id}/read`, { method: "POST" }).then(() => onMarkRead(channel.id)).catch(() => {});
      } catch {
        /* transient network hiccup — next poll retries */
      }
    },
    [channel.id, onMarkRead, scrollToBottom]
  );

  // load + poll
  useEffect(() => {
    setMessages(null);
    setHasMore(true);
    didInitialScroll.current = false;
    setInput("");
    setReplyTo(null);
    setEditing(null);
    setMessageEmojiFor(null);
    loadMessages(true);
    const t = window.setInterval(() => loadMessages(false), 2500);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel.id]);

  // typing poll
  useEffect(() => {
    const t = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/channels/${channel.id}/typing`, { cache: "no-store" });
        if (res.ok) setTypers((await readJson<{ typers: string[] }>(res)).typers ?? []);
      } catch {
        /* ignore */
      }
    }, 2000);
    return () => window.clearInterval(t);
  }, [channel.id]);

  // jump to message from search
  useEffect(() => {
    if (jumpToMessageId == null || !messages) return;
    const el = document.getElementById(`msg-${jumpToMessageId}`);
    if (el) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      el.classList.add("msg-flash");
      window.setTimeout(() => el.classList.remove("msg-flash"), 1700);
    } else {
      onToast("That message is further up in history", "info");
    }
    onConsumeJump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpToMessageId, messages]);

  // autofocus composer on channel switch
  useEffect(() => {
    inputRef.current?.focus();
  }, [channel.id]);

  const messagesRef = useRef<ClientMessage[] | null>(null);
  messagesRef.current = messages;

  const loadOlder = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    const current = messagesRef.current;
    if (!current?.length) return;
    setLoadingMore(true);
    const el = listRef.current;
    const prevHeight = el?.scrollHeight ?? 0;
    try {
      const res = await fetch(`/api/channels/${channel.id}/messages?limit=50&before=${current[0].id}`, { cache: "no-store" });
      const data = await readJson<{ messages: ClientMessage[] }>(res);
      const older: ClientMessage[] = data.messages ?? [];
      setHasMore(older.length === 50);
      setMessages((prev) => {
        const seen = new Set<number>();
        return [...older, ...(prev ?? [])].filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
      });
      requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight - prevHeight;
      });
    } catch {
      /* transient — user can scroll again */
    } finally {
      setLoadingMore(false);
    }
  }, [channel.id, hasMore, loadingMore]);

  const onScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    setShowJumpButton(el.scrollHeight - el.scrollTop - el.clientHeight > 260);
    if (el.scrollTop < 60) loadOlder();
  }, [loadOlder]);

  const pingTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingPing.current > 2500) {
      lastTypingPing.current = now;
      fetch(`/api/channels/${channel.id}/typing`, { method: "POST" }).catch(() => {});
    }
  }, [channel.id]);

  const send = useCallback(async () => {
    const content = input.trim();
    if (!content || sending) return;
    if (editing) {
      const res = await fetch(`/api/messages/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const data = await readJson<{ message: ClientMessage }>(res);
      if (res.ok) {
        setMessages((prev) => (prev ?? []).map((m) => (m.id === editing.id ? data.message : m)));
        setEditing(null);
        setInput("");
      } else onToast(data.error ?? "Couldn't save edit", "error");
      return;
    }
    setSending(true);
    try {
      const res = await fetch(`/api/channels/${channel.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, replyToId: replyTo?.id ?? null }),
      });
      const data = await readJson<{ message: ClientMessage }>(res);
      if (!res.ok) {
        onToast(data.error ?? "Message failed to send", "error");
        return;
      }
      setMessages((prev) => {
        const base = prev ?? [];
        if (base.some((m) => m.id === data.message.id)) return base;
        return [...base, data.message];
      });
      setInput("");
      setReplyTo(null);
      lastTypingPing.current = 0;
      requestAnimationFrame(() => scrollToBottom(true));
      if (inputRef.current) inputRef.current.style.height = "auto";
    } finally {
      setSending(false);
    }
  }, [input, sending, editing, channel.id, replyTo, onToast, scrollToBottom]);

  const toggleReaction = useCallback(
    async (messageId: number, emoji: string) => {
      const res = await fetch(`/api/messages/${messageId}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      if (!res.ok) {
        const data = await readJson(res);
        onToast(data.error ?? "Couldn't add reaction", "error");
        return;
      }
      const data = await readJson<{ reactions: ClientMessage["reactions"] }>(res);
      setMessages((prev) => (prev ?? []).map((m) => (m.id === messageId ? { ...m, reactions: data.reactions } : m)));
      setMessageEmojiFor(null);
    },
    [onToast]
  );

  const deleteMessage = useCallback(
    async (messageId: number) => {
      const res = await fetch(`/api/messages/${messageId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await readJson(res);
        onToast(data.error ?? "Couldn't delete message", "error");
        return;
      }
      setMessages((prev) => (prev ?? []).filter((m) => m.id !== messageId));
      onToast("Message deleted", "info");
    },
    [onToast]
  );

  const startEdit = useCallback((m: ClientMessage) => {
    setEditing(m);
    setReplyTo(null);
    setInput(m.content);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      const el = inputRef.current;
      if (el) {
        el.style.height = "auto";
        el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
      }
    });
  }, []);

  const onComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    } else if (e.key === "Escape" && editing) {
      setEditing(null);
      setInput("");
    }
  };

  const autoGrow = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
    pingTyping();
  };

  const scrollToMessage = (id: number) => {
    const el = document.getElementById(`msg-${id}`);
    if (el) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      el.classList.add("msg-flash");
      window.setTimeout(() => el.classList.remove("msg-flash"), 1700);
    }
  };

  const rendered = useMemo(() => {
    if (!messages) return null;
    const out: React.ReactNode[] = [];
    let lastDay = "";
    let prev: ClientMessage | null = null;
    for (const m of messages) {
      const day = new Date(m.createdAt).toDateString();
      if (day !== lastDay) {
        out.push(
          <li key={`day-${day}`} className="flex select-none items-center px-4 pt-5" aria-hidden>
            <span className="h-px flex-1 bg-[#3f4147]" />
            <span className="mx-3 text-[11px] font-bold uppercase tracking-wide text-[#949ba4]">{dayLabel(m.createdAt)}</span>
            <span className="h-px flex-1 bg-[#3f4147]" />
          </li>
        );
        lastDay = day;
        prev = null;
      }
      const grouped = !!prev && sameGroup(prev, m) && prev.replyToId == null && m.replyToId == null;
      const mine = m.author.id === me.id;
      const images = extractImages(m.content);
      const reply = m.replyTo;
      out.push(
        <li
          key={m.id}
          id={`msg-${m.id}`}
          className={`group relative px-4 transition-colors hover:bg-[#2e3035] ${grouped ? "py-[2px]" : "pt-3 pb-[2px]"}`}
        >
          {/* hover toolbar */}
          <div className="absolute -top-3 right-4 z-10 hidden items-center overflow-hidden rounded-md border border-black/40 bg-[#2b2d31] shadow-lg group-hover:flex">
            {["🔥", "❤️", "😂"].map((e) => (
              <button key={e} onClick={() => toggleReaction(m.id, e)} className="px-2 py-1 text-[15px] transition hover:bg-[#383a40]" aria-label={`React ${e}`}>
                {e}
              </button>
            ))}
            <button onClick={() => setMessageEmojiFor((v) => (v === m.id ? null : m.id))} className="px-2 py-1.5 text-[#b5bac1] transition hover:bg-[#383a40] hover:text-white" title="Add reaction" aria-label="Add reaction">
              <SmilePlus className="h-4 w-4" />
            </button>
            <button onClick={() => { setReplyTo(m); setEditing(null); inputRef.current?.focus(); }} className="px-2 py-1.5 text-[#b5bac1] transition hover:bg-[#383a40] hover:text-white" title="Reply" aria-label="Reply">
              <Reply className="h-4 w-4" />
            </button>
            {mine && (
              <button onClick={() => startEdit(m)} className="px-2 py-1.5 text-[#b5bac1] transition hover:bg-[#383a40] hover:text-white" title="Edit" aria-label="Edit message">
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {(mine || isAdmin) && (
              <button onClick={() => deleteMessage(m.id)} className="px-2 py-1.5 text-[#b5bac1] transition hover:bg-[#383a40] hover:text-[#f23f43]" title="Delete" aria-label="Delete message">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            {messageEmojiFor === m.id && (
              <div className="absolute right-0 top-full z-30">
                <EmojiPicker onPick={(e) => toggleReaction(m.id, e)} onClose={() => setMessageEmojiFor(null)} placement="down" />
              </div>
            )}
          </div>

          {/* reply preview */}
          {reply && (
            <button onClick={() => scrollToMessage(reply.id)} className="mb-1 ml-14 flex max-w-full items-center gap-1.5 text-left text-[12px] text-[#949ba4] transition hover:text-[#dbdee1]">
              <CornerUpLeft className="h-3 w-3 shrink-0 rotate-180" />
              <span className="shrink-0 font-semibold text-[#b5bac1]">{reply.authorName}</span>
              <span className="truncate">{reply.content.replace(/\s+/g, " ")}</span>
            </button>
          )}

          <div className="flex items-start gap-4">
            {/* avatar or gutter */}
            {grouped ? (
              <div className="flex w-10 shrink-0 justify-center pt-0.5">
                <span className="select-none text-[10px] leading-5 text-[#949ba4] opacity-0 transition group-hover:opacity-100">
                  {new Date(m.createdAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                </span>
              </div>
            ) : (
              <button onClick={() => onShowProfile(m.author.id)} className="mt-0.5 shrink-0 rounded-full transition hover:shadow-[0_0_0_3px_rgba(88,101,242,0.45)]" aria-label={`View ${m.author.displayName}'s profile`}>
                <Avatar name={m.author.displayName} hue={m.author.avatarHue} size={40} ringColor="#313338" />
              </button>
            )}

            <div className="min-w-0 flex-1">
              {!grouped && (
                <div className="flex items-baseline gap-2">
                  <button onClick={() => onShowProfile(m.author.id)} className="text-[15px] font-semibold text-[#f2f3f5] hover:underline">
                    {m.author.displayName}
                  </button>
                  <time className="text-[11px] text-[#949ba4]" dateTime={m.createdAt}>{timeLabel(m.createdAt)}</time>
                  {m.editedAt && <span className="text-[10px] text-[#6d6f78]">(edited)</span>}
                </div>
              )}
              <div className="msg-body" dangerouslySetInnerHTML={{ __html: renderBody(m.content) }} />
              {images.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {images.map((src) => (
                    <a key={src} href={src} target="_blank" rel="noreferrer noopener">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt="attachment" loading="lazy" className="max-h-72 max-w-md rounded-lg border border-black/40 object-cover shadow-md transition hover:border-[#5865f2]/60" />
                    </a>
                  ))}
                </div>
              )}
              {m.reactions.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {m.reactions.map((r) => (
                    <button key={r.emoji} onClick={() => toggleReaction(m.id, r.emoji)} className={`reaction-pill ${r.me ? "me" : ""}`} aria-pressed={r.me}>
                      <span className="text-[15px] leading-none">{r.emoji}</span>
                      <span className="text-[12px] font-semibold text-[#dbdee1]">{r.count}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </li>
      );
      prev = m;
    }
    return out;
  }, [messages, me.id, isAdmin, toggleReaction, deleteMessage, startEdit, messageEmojiFor, onShowProfile]);

  const remaining = 2000 - input.length;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* message list */}
      <div ref={listRef} onScroll={onScroll} className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2">
        {messages === null ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-[#949ba4]">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-[13px]">Summoning messages…</p>
          </div>
        ) : (
          <ul className="flex min-h-full flex-col justify-end">
            {loadingMore && (
              <li className="flex items-center justify-center gap-2 py-3 text-[12px] text-[#949ba4]">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading earlier messages
              </li>
            )}
            {messages.length === 0 && (
              <li className="px-4 pb-6 pt-16">
                <div className="grid h-20 w-20 place-items-center rounded-full bg-[#41434a]">
                  <Hash className="h-11 w-11 text-[#dbdee1]" strokeWidth={2.5} />
                </div>
                <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#f2f3f5]">Welcome to #{channel.name}!</h2>
                <p className="mt-1 text-[15px] text-[#949ba4]">This is the start of the #{channel.name} channel.</p>
                {channel.topic && <p className="mt-3 max-w-md rounded-md border border-white/5 bg-[#2b2d31] px-3 py-2 text-[13px] text-[#b5bac1]"><span className="font-bold text-[#dbdee1]">Topic: </span>{channel.topic}</p>}
              </li>
            )}
            {rendered}
          </ul>
        )}
      </div>

      {/* jump to present */}
      {showJumpButton && (
        <button
          onClick={() => scrollToBottom(true)}
          className="absolute bottom-28 right-6 z-10 grid h-10 w-10 place-items-center rounded-full border border-black/40 bg-[#2b2d31] text-[#dbdee1] shadow-[0_8px_24px_rgba(0,0,0,0.5)] transition hover:bg-[#383a40] hover:text-white"
          aria-label="Jump to present"
          title="Jump to present"
        >
          <ArrowDown className="h-5 w-5" />
        </button>
      )}

      {/* composer */}
      <div className="relative shrink-0 px-4 pb-2 pt-0">
        {/* reply / edit bar */}
        {(replyTo || editing) && (
          <div className="flex items-center gap-2 rounded-t-lg bg-[#2b2d31] px-4 py-2 text-[13px] text-[#949ba4]">
            {editing ? (
              <>
                <Pencil className="h-3.5 w-3.5 shrink-0 text-[#f0b232]" />
                <span className="truncate">Editing message — <span className="text-[#b5bac1]">Enter to save · Esc to cancel</span></span>
              </>
            ) : (
              <>
                <Reply className="h-3.5 w-3.5 shrink-0 -scale-x-100" />
                <span className="truncate">Replying to <span className="font-semibold text-[#dbdee1]">{replyTo?.author.displayName}</span></span>
              </>
            )}
            <button
              onClick={() => { setReplyTo(null); setEditing(null); setInput(""); }}
              className="ml-auto rounded p-1 transition hover:bg-[#383a40] hover:text-white"
              aria-label="Cancel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className={`flex items-end gap-3 bg-[#383a40] px-4 py-[10px] shadow-[0_2px_0_rgba(0,0,0,0.15)] ${replyTo || editing ? "rounded-b-lg" : "rounded-lg"}`}>
          <div className="relative">
            {composerEmojiOpen && (
              <div className="absolute bottom-full left-0 z-30 mb-2">
                <EmojiPicker placement="up" onPick={(e) => { setInput((v) => (v + e).slice(0, 2000)); setComposerEmojiOpen(false); inputRef.current?.focus(); }} onClose={() => setComposerEmojiOpen(false)} />
              </div>
            )}
            <button onClick={() => setComposerEmojiOpen((v) => !v)} className="rounded-full p-1 text-[#b5bac1] transition hover:text-white" title="Emoji" aria-label="Insert emoji">
              <Smile className="h-6 w-6" strokeWidth={1.8} />
            </button>
          </div>
          <textarea
            ref={inputRef}
            value={input}
            rows={1}
            onChange={(e) => { setInput(e.target.value); autoGrow(e.target); }}
            onKeyDown={onComposerKeyDown}
            placeholder={`Message #${channel.name}`}
            aria-label={`Message #${channel.name}`}
            className="scrollbar-thin max-h-80 min-h-[24px] flex-1 resize-none bg-transparent py-0.5 text-[15px] leading-6 text-[#f2f3f5] outline-none placeholder:text-[#6d6f78]"
          />
          {remaining <= 350 && (
            <span className={`select-none pb-1 text-[12px] font-semibold tabular-nums ${remaining <= 0 ? "text-[#f23f43]" : "text-[#f0b232]"}`}>
              {remaining}
            </span>
          )}
          <button onClick={() => onToast("Attachments land next update — for now, paste an image URL and it embeds", "info")} className="rounded-full p-1 text-[#b5bac1] transition hover:text-white" title="Upload a file" aria-label="Upload a file">
            <Paperclip className="h-6 w-6" strokeWidth={1.8} />
          </button>
          {input.trim() && (
            <button onClick={send} disabled={sending || remaining < 0} className="rounded-full p-1 text-[#5865f2] transition hover:text-[#7884ff] disabled:opacity-40" title="Send" aria-label="Send message">
              {sending ? <Loader2 className="h-6 w-6 animate-spin" /> : <SendHorizontal className="h-6 w-6" strokeWidth={2} />}
            </button>
          )}
        </div>
        {/* typing line */}
        <div className="flex h-5 items-center gap-1.5 pl-2 text-[12px] text-[#949ba4]" aria-live="polite">
          {typers.length > 0 && (
            <>
              <span className="flex gap-[3px] self-center pb-0.5">
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#dbdee1]" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#dbdee1]" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#dbdee1]" />
              </span>
              <span className="truncate">
                <strong className="text-[#dbdee1]">{typers.length === 1 ? typers[0] : typers.slice(0, 2).join(" and ") + (typers.length > 2 ? ` +${typers.length - 2}` : "")}</strong>
                {typers.length === 1 ? " is" : " are"} typing…
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
