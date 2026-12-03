"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Hash,
  Volume2,
  Copy,
  Check,
  Crown,
  Shield,
  Loader2,
  Search,
  SearchX,
  LogOut,
  ChevronDown,
  Gamepad2,
  Sparkles,
  Coffee,
  Palette,
  Rocket,
  Star,
  type LucideIcon,
} from "lucide-react";
import Avatar, { STATUS_COLORS } from "@/components/avatar";
import type { ClientChannel, ClientMember, SessionUserData } from "@/lib/types";
import { readJson } from "@/lib/client-api";

/* ---------------------------------- wrapper ---------------------------------- */

export function Modal({
  title,
  onClose,
  children,
  width = "max-w-md",
}: {
  title?: string;
  onClose: () => void;
  children: React.ReactNode;
  width?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="overlay-in fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title ?? "Dialog"}
        className={`modal-in relative flex max-h-[92vh] w-full ${width} flex-col overflow-hidden rounded-xl bg-[#313338] text-[#dbdee1] shadow-[0_30px_80px_rgba(0,0,0,0.6)]`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="flex shrink-0 items-center justify-between border-b border-black/25 px-6 py-4">
            <h2 className="text-[17px] font-bold text-[#f2f3f5]">{title}</h2>
            <button onClick={onClose} className="rounded-md p-1 text-[#949ba4] transition hover:bg-[#383a40] hover:text-white" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/* ------------------------------- create server ------------------------------- */

export const GLYPH_MAP: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  gamepad: Gamepad2,
  coffee: Coffee,
  palette: Palette,
  rocket: Rocket,
  star: Star,
};
const HUES = [235, 280, 335, 0, 20, 40, 65, 100, 140, 165, 195, 220];

export function CreateServerModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (serverId: number) => void;
}) {
  const [name, setName] = useState("");
  const [glyph, setGlyph] = useState("sparkles");
  const [hue] = useState(() => HUES[Math.floor(Math.random() * HUES.length)]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const PreviewIcon = GLYPH_MAP[glyph];

  async function submit() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/servers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, iconGlyph: glyph }),
    });
    const data = await readJson<{ server: { id: number } }>(res);
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Couldn't create the server");
    onCreated(data.server.id);
  }

  return (
    <Modal title="Customize your server" onClose={onClose}>
      <div className="flex flex-col items-center px-6 py-6">
        <div
          className="grid h-20 w-20 place-items-center rounded-[28px] shadow-[0_10px_40px_rgba(88,101,242,0.35)]"
          style={{ background: `linear-gradient(150deg, hsl(${hue} 78% 62%), hsl(${(hue + 45) % 360} 70% 42%))` }}
        >
          <PreviewIcon className="h-10 w-10 text-white" strokeWidth={1.6} />
        </div>
        <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-[#949ba4]">Live preview</p>

        <label className="field-label mt-5 w-full" htmlFor="server-name">Server Name</label>
        <input
          id="server-name"
          className="discord-input"
          placeholder="e.g. Nebula HQ"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && name.trim().length >= 2 && submit()}
          maxLength={48}
        />

        <span className="field-label mt-4 w-full">Icon Glyph</span>
        <div className="flex w-full flex-wrap gap-2">
          {Object.entries(GLYPH_MAP).map(([key, Icon]) => (
            <button
              key={key}
              onClick={() => setGlyph(key)}
              aria-pressed={glyph === key}
              className={`grid h-11 w-11 place-items-center rounded-xl border transition ${
                glyph === key ? "border-[#5865f2] bg-[#5865f2]/25 text-[#b9c0ff]" : "border-white/10 bg-[#2b2d31] text-[#b5bac1] hover:border-white/25 hover:text-white"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={1.8} />
            </button>
          ))}
        </div>

        {error && <p className="mt-3 w-full text-[13px] font-medium text-[#ff8a8e]">{error}</p>}

        <div className="mt-6 flex w-full items-center justify-between gap-3">
          <button onClick={onClose} className="text-[14px] font-medium text-[#dbdee1] hover:underline">Back</button>
          <button onClick={submit} disabled={busy || name.trim().length < 2} className="btn-primary px-6 py-2.5 text-[14px]">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Server"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------- create channel ------------------------------ */

export function CreateChannelModal({
  serverId,
  existingCategories,
  initialCategory,
  onClose,
  onCreated,
}: {
  serverId: number;
  existingCategories: string[];
  initialCategory?: string;
  onClose: () => void;
  onCreated: (channel: ClientChannel) => void;
}) {
  const [type, setType] = useState<"text" | "voice">("text");
  const [name, setName] = useState("");
  const [categoryChoice, setCategoryChoice] = useState(initialCategory ?? existingCategories[0] ?? "GENERAL");
  const [newCategory, setNewCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slug = name.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9\-_]/g, "").replace(/-+/g, "-");
  const category = categoryChoice === "__new__" ? newCategory.trim().toUpperCase().slice(0, 40) : categoryChoice;

  async function submit() {
    if (!slug && type === "text") return setError("Channel name needs letters or numbers");
    if (type === "voice" && !name.trim()) return setError("Give the voice channel a name");
    if (categoryChoice === "__new__" && category.length < 2) return setError("Category name too short");
    setBusy(true);
    setError(null);
    const res = await fetch("/api/channels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serverId, name: type === "voice" ? name.trim() : slug, type, category }),
    });
    const data = await readJson<{ id: number; name: string; type: "text" | "voice"; category: string }>(res);
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Couldn't create the channel");
    onCreated({ id: data.id, name: data.name, type: data.type, category: data.category, topic: null, position: 99, unread: 0 });
  }

  const Option = ({ value, icon: Icon, label }: { value: "text" | "voice"; icon: LucideIcon; label: string }) => (
    <button
      onClick={() => setType(value)}
      aria-pressed={type === value}
      className={`flex flex-1 items-center gap-2 rounded-lg border px-3 py-2.5 text-[14px] font-semibold transition ${
        type === value ? "border-[#5865f2] bg-[#5865f2]/20 text-[#b9c0ff]" : "border-white/10 bg-[#2b2d31] text-[#b5bac1] hover:text-white"
      }`}
    >
      <Icon className="h-5 w-5" /> {label}
    </button>
  );

  return (
    <Modal title="Create Channel" onClose={onClose}>
      <div className="px-6 py-5">
        <span className="field-label">Channel Type</span>
        <div className="flex gap-3">
          <Option value="text" icon={Hash} label="Text" />
          <Option value="voice" icon={Volume2} label="Voice" />
        </div>

        <label className="field-label mt-4" htmlFor="channel-name">Channel Name</label>
        <div className="relative">
          {type === "text" && <Hash className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6d6f78]" />}
          <input
            id="channel-name"
            className={`discord-input ${type === "text" ? "pl-9" : ""}`}
            autoFocus
            placeholder={type === "text" ? "new-channel" : "Working Session"}
            value={name}
            maxLength={type === "text" ? 40 : 48}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
        </div>
        {type === "text" && name && (
          <p className="mt-1.5 text-[12px] text-[#949ba4]">Slug: <span className="font-mono text-[#b9c0ff]">#{slug || "…"}</span></p>
        )}

        <label className="field-label mt-4" htmlFor="channel-category">Category</label>
        <div className="relative">
          <select id="channel-category" value={categoryChoice} onChange={(e) => setCategoryChoice(e.target.value)} className="discord-input appearance-none pr-9">
            {existingCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
            <option value="__new__">＋ Create new category…</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#949ba4]" />
        </div>
        {categoryChoice === "__new__" && (
          <input className="discord-input mt-2" placeholder="NEW CATEGORY NAME" autoFocus value={newCategory} onChange={(e) => setNewCategory(e.target.value)} maxLength={40} />
        )}

        {error && <p className="mt-3 text-[13px] font-medium text-[#ff8a8e]">{error}</p>}

        <div className="mt-6 flex items-center justify-between">
          <button onClick={onClose} className="text-[14px] font-medium text-[#dbdee1] hover:underline">Cancel</button>
          <button onClick={submit} disabled={busy} className="btn-primary px-6 py-2.5 text-[14px]">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Channel"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------- server settings ------------------------------ */

export function ServerSettingsModal({
  server,
  onClose,
  onSaved,
}: {
  server: { id: number; name: string; description: string | null; iconHue: number; iconGlyph: string };
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(server.name);
  const [description, setDescription] = useState(server.description ?? "");
  const [hue, setHue] = useState(server.iconHue);
  const [glyph, setGlyph] = useState(server.iconGlyph);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const PreviewIcon = GLYPH_MAP[glyph] ?? Sparkles;

  async function submit() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/servers/${server.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description: description || null, iconHue: hue, iconGlyph: glyph }),
    });
    const data = await readJson(res);
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Couldn't save settings");
    onSaved();
  }

  return (
    <Modal title="Server Settings" onClose={onClose}>
      <div className="px-6 py-5">
        <div className="flex items-center gap-4">
          <div
            className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl"
            style={{ background: `linear-gradient(150deg, hsl(${hue} 78% 62%), hsl(${(hue + 45) % 360} 70% 42%))` }}
          >
            <PreviewIcon className="h-8 w-8 text-white" strokeWidth={1.6} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[16px] font-bold text-[#f2f3f5]">{name || "Unnamed"}</p>
            <p className="text-[11px] uppercase tracking-wider text-[#949ba4]">Server identity</p>
          </div>
        </div>

        <label className="field-label mt-5" htmlFor="srv-name">Server Name</label>
        <input id="srv-name" className="discord-input" value={name} maxLength={48} onChange={(e) => setName(e.target.value)} />

        <label className="field-label mt-4" htmlFor="srv-desc">Description</label>
        <textarea id="srv-desc" className="discord-input min-h-[72px] resize-y" value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} placeholder="What's this server about?" />
        <p className="mt-1 text-right text-[11px] text-[#6d6f78]">{description.length}/200</p>

        <span className="field-label">Icon Color</span>
        <div className="flex flex-wrap gap-2">
          {HUES.map((h) => (
            <button
              key={h}
              onClick={() => setHue(h)}
              aria-pressed={hue === h}
              aria-label={`Hue ${h}`}
              className={`h-7 w-7 rounded-full transition-transform hover:scale-125 ${hue === h ? "ring-2 ring-white ring-offset-2 ring-offset-[#313338]" : ""}`}
              style={{ background: `linear-gradient(145deg, hsl(${h} 78% 62%), hsl(${(h + 45) % 360} 70% 42%))` }}
            />
          ))}
        </div>

        <span className="field-label mt-4">Icon Glyph</span>
        <div className="flex flex-wrap gap-2">
          {Object.entries(GLYPH_MAP).map(([key, Icon]) => (
            <button
              key={key}
              onClick={() => setGlyph(key)}
              aria-pressed={glyph === key}
              className={`grid h-10 w-10 place-items-center rounded-lg border transition ${
                glyph === key ? "border-[#5865f2] bg-[#5865f2]/25 text-[#b9c0ff]" : "border-white/10 bg-[#2b2d31] text-[#b5bac1] hover:text-white"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={1.8} />
            </button>
          ))}
        </div>

        {error && <p className="mt-3 text-[13px] font-medium text-[#ff8a8e]">{error}</p>}

        <div className="mt-6 flex items-center justify-between">
          <button onClick={onClose} className="text-[14px] font-medium text-[#dbdee1] hover:underline">Cancel</button>
          <button onClick={submit} disabled={busy || name.trim().length < 2} className="btn-primary px-6 py-2.5 text-[14px]">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Changes"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* --------------------------------- invite ---------------------------------- */

const CODE_ADJ = ["cozy", "neon", "velvet", "lunar", "rapid", "golden", "pixel", "cosmic", "amber", "quiet"];
const CODE_NOUN = ["fox", "nebula", "otter", "falcon", "ember", "comet", "willow", "harbor", "echo", "meadow"];

export function InviteModal({
  serverName,
  iconHue,
  iconGlyph,
  onClose,
}: {
  serverName: string;
  iconHue: number;
  iconGlyph: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const code = useMemo(() => {
    const r = new Uint32Array(3);
    crypto.getRandomValues(r);
    return `${CODE_ADJ[r[0] % CODE_ADJ.length]}-${CODE_NOUN[r[1] % CODE_NOUN.length]}-${(r[2] % 900) + 100}`;
  }, []);
  const link = `concord.gg/${code}`;
  const Icon = GLYPH_MAP[iconGlyph] ?? Sparkles;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`https://${link}`);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = `https://${link}`;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <Modal onClose={onClose} width="max-w-sm">
      <div className="relative px-6 pb-6 pt-8 text-center">
        <button onClick={onClose} className="absolute right-4 top-4 rounded-md p-1 text-[#949ba4] transition hover:bg-[#383a40] hover:text-white" aria-label="Close">
          <X className="h-5 w-5" />
        </button>
        <div
          className="mx-auto grid h-20 w-20 place-items-center rounded-[26px] shadow-[0_14px_44px_rgba(88,101,242,0.4)]"
          style={{ background: `linear-gradient(150deg, hsl(${iconHue} 78% 62%), hsl(${(iconHue + 45) % 360} 70% 42%))` }}
        >
          <Icon className="h-10 w-10 text-white" strokeWidth={1.6} />
        </div>
        <h2 className="mt-4 text-[20px] font-extrabold tracking-tight text-[#f2f3f5]">Invite people to<br />{serverName}</h2>
        <p className="mt-1 text-[13px] text-[#949ba4]">Share this link and pull them into the chaos.</p>

        <button
          onClick={copy}
          className="group mt-5 flex w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#1e1f22] py-2.5 pl-4 pr-2 text-left transition hover:border-[#5865f2]/50"
          aria-label="Copy invite link"
        >
          <span className="truncate font-mono text-[14px] text-[#b9c0ff]">{link}</span>
          <span className={`flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-bold transition ${copied ? "bg-[#23a55a] text-white" : "bg-[#5865f2] text-white group-hover:bg-[#4752c4]"}`}>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied!" : "Copy"}
          </span>
        </button>
        <p className="mt-3 text-[11px] text-[#6d6f78]">Invite codes in this demo never expire. Be the cool admin.</p>
      </div>
    </Modal>
  );
}

/* ------------------------------- user settings ------------------------------- */

const STATUS_OPTIONS = [
  { value: "online", label: "Online" },
  { value: "idle", label: "Idle" },
  { value: "dnd", label: "Do Not Disturb" },
  { value: "invisible", label: "Invisible" },
];

export function UserSettingsModal({
  user,
  onClose,
  onSaved,
}: {
  user: SessionUserData;
  onClose: () => void;
  onSaved: (patch: Partial<SessionUserData>) => void;
}) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [customStatus, setCustomStatus] = useState(user.customStatus ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [hue, setHue] = useState(user.avatarHue);
  const [status, setStatus] = useState(user.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName, customStatus: customStatus || null, bio: bio || null, avatarHue: hue, status }),
    });
    const data = await readJson(res);
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Couldn't save your settings");
    onSaved({ displayName: displayName.trim(), customStatus: customStatus.trim() || null, bio: bio.trim() || null, avatarHue: hue, status });
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <Modal title="My Account" onClose={onClose} width="max-w-lg">
      <div className="px-6 py-5">
        {/* account card preview */}
        <div className="overflow-hidden rounded-xl border border-black/30 bg-[#1e1f22]">
          <div className="h-16" style={{ background: `linear-gradient(120deg, hsl(${hue} 70% 45%), hsl(${(hue + 60) % 360} 65% 32%))` }} />
          <div className="flex items-end gap-3 px-4 pb-3">
            <Avatar name={displayName || "?"} hue={hue} size={72} status={status} ringColor="#1e1f22" className="-mt-8 border-4 border-[#1e1f22]" />
            <div className="min-w-0 pb-0.5">
              <p className="truncate text-[17px] font-extrabold leading-tight text-[#f2f3f5]">{displayName || "Unnamed"}</p>
              <p className="text-[12px] text-[#949ba4]">@{user.username}</p>
            </div>
          </div>
        </div>

        <label className="field-label mt-5" htmlFor="us-name">Display Name</label>
        <input id="us-name" className="discord-input" value={displayName} maxLength={40} onChange={(e) => setDisplayName(e.target.value)} />

        <label className="field-label mt-4" htmlFor="us-status-text">Custom Status</label>
        <input id="us-status-text" className="discord-input" value={customStatus} maxLength={128} onChange={(e) => setCustomStatus(e.target.value)} placeholder="e.g. shipping v2.0 · 🎧 lofi" />

        <label className="field-label mt-4" htmlFor="us-bio">About Me</label>
        <textarea id="us-bio" className="discord-input min-h-[64px] resize-y" value={bio} maxLength={280} onChange={(e) => setBio(e.target.value)} placeholder="Say something interesting about yourself…" />
        <p className="mt-1 text-right text-[11px] text-[#6d6f78]">{bio.length}/280</p>

        <span className="field-label">Avatar Color</span>
        <div className="flex flex-wrap gap-2">
          {HUES.map((h) => (
            <button
              key={h}
              onClick={() => setHue(h)}
              aria-pressed={hue === h}
              aria-label={`Hue ${h}`}
              className={`h-7 w-7 rounded-full transition-transform hover:scale-125 ${hue === h ? "ring-2 ring-white ring-offset-2 ring-offset-[#313338]" : ""}`}
              style={{ background: `linear-gradient(145deg, hsl(${h} 78% 62%), hsl(${(h + 45) % 360} 68% 42%))` }}
            />
          ))}
        </div>

        <span className="field-label mt-4">Status</span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STATUS_OPTIONS.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setStatus(value)}
              aria-pressed={status === value}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-semibold transition ${
                status === value ? "border-[#5865f2] bg-[#5865f2]/20 text-[#b9c0ff]" : "border-white/10 bg-[#2b2d31] text-[#b5bac1] hover:text-white"
              }`}
            >
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: STATUS_COLORS[value] }} />
              {label}
            </button>
          ))}
        </div>

        {error && <p className="mt-3 text-[13px] font-medium text-[#ff8a8e]">{error}</p>}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button onClick={logout} className="flex items-center gap-1.5 text-[14px] font-semibold text-[#f23f43] transition hover:text-[#ff7a7e]">
            <LogOut className="h-4 w-4" /> Log Out
          </button>
          <button onClick={save} disabled={busy || displayName.trim().length < 1} className="btn-primary px-6 py-2.5 text-[14px]">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Changes"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ---------------------------------- search ---------------------------------- */

type SearchResult = {
  id: number;
  content: string;
  createdAt: string;
  channelId: number;
  channelName: string;
  authorName: string;
  avatarHue: number;
};

export function SearchModal({
  serverId,
  serverName,
  onClose,
  onJump,
}: {
  serverId: number;
  serverName: string;
  onClose: () => void;
  onJump: (channelId: number, messageId: number) => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const t = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?serverId=${serverId}&q=${encodeURIComponent(q.trim())}`, { signal: controller.signal });
        const data = await readJson<{ results: SearchResult[] }>(res);
        setResults(data.results ?? []);
      } catch {
        /* aborted */
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      window.clearTimeout(t);
      controller.abort();
    };
  }, [q, serverId]);

  const highlight = (text: string) => {
    const query = q.trim();
    if (!query) return text;
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="rounded-sm bg-[#f0b232]/80 px-0.5 text-[#1e1f22]">{text.slice(idx, idx + query.length)}</mark>
        {text.slice(idx + query.length)}
      </>
    );
  };

  return (
    <Modal onClose={onClose} width="max-w-xl">
      <div className="border-b border-black/25 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#949ba4]" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${serverName}…`}
            aria-label="Search messages"
            className="w-full rounded-lg border border-white/10 bg-[#1e1f22] py-3 pl-11 pr-4 text-[15px] text-[#f2f3f5] outline-none placeholder:text-[#6d6f78] focus:border-[#5865f2]"
          />
          {loading && <Loader2 className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin text-[#949ba4]" />}
        </div>
        <p className="mt-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-[#6d6f78]">Searching all channels in {serverName}</p>
      </div>
      <div className="scrollbar-thin max-h-96 min-h-40 overflow-y-auto p-2">
        {q.trim().length < 2 && <p className="px-3 py-8 text-center text-[13px] text-[#949ba4]">Type at least 2 characters to search messages.</p>}
        {results !== null && results.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-3 py-10 text-center">
            <SearchX className="h-8 w-8 text-[#6d6f78]" />
            <p className="text-[14px] font-semibold text-[#dbdee1]">No results for “{q.trim()}”</p>
            <p className="text-[12px] text-[#949ba4]">Try different words, or check spelling.</p>
          </div>
        )}
        {results?.map((r) => (
          <button
            key={r.id}
            onClick={() => onJump(r.channelId, r.id)}
            className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-[#383a40]"
          >
            <Avatar name={r.authorName} hue={r.avatarHue} size={32} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[13px] font-bold text-[#f2f3f5]">{r.authorName}</span>
                <time className="shrink-0 text-[10px] text-[#6d6f78]">{new Date(r.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time>
              </span>
              <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-[#b5bac1]">{highlight(r.content)}</span>
              <span className="mt-1 inline-flex items-center gap-1 rounded bg-[#1e1f22] px-1.5 py-0.5 text-[10px] font-semibold text-[#949ba4]"><Hash className="h-3 w-3" />{r.channelName}</span>
            </span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

/* ------------------------------- member profile ------------------------------ */

export function ProfileModal({
  member,
  channels,
  onClose,
}: {
  member: ClientMember;
  channels: ClientChannel[];
  onClose: () => void;
}) {
  const role = member.role === "owner" ? { label: "Owner", icon: Crown, color: "#f0b232" } : member.role === "admin" ? { label: "Admin", icon: Shield, color: "#eb459e" } : null;
  const voiceName = member.voiceChannelId != null ? channels.find((c) => c.id === member.voiceChannelId)?.name : null;
  const memberSince = new Date(member.joinedAt).toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <Modal onClose={onClose} width="max-w-sm">
      <div className="relative">
        <button onClick={onClose} className="absolute right-3 top-3 z-10 rounded-md bg-black/35 p-1 text-white/90 transition hover:bg-black/55" aria-label="Close profile">
          <X className="h-5 w-5" />
        </button>
        {/* banner */}
        <div className="h-24" style={{ background: `linear-gradient(130deg, hsl(${member.avatarHue} 72% 46%) 0%, hsl(${(member.avatarHue + 55) % 360} 68% 30%) 60%, #1e1f22 130%)` }} />
        <div className="relative px-5 pb-5">
          <div className="-mt-12 w-fit">
            <Avatar name={member.displayName} hue={member.avatarHue} size={88} status={member.status} ringColor="#313338" className="border-4 border-[#313338]" />
          </div>
          <h2 className="mt-2 text-[22px] font-extrabold leading-tight tracking-tight text-[#f2f3f5]">{member.displayName}</h2>
          <p className="text-[13px] font-medium text-[#b5bac1]">@{member.username}</p>

          {member.customStatus && (
            <p className="mt-3 rounded-lg border border-white/5 bg-[#2b2d31] px-3 py-2 text-[13px] italic text-[#dbdee1]">“{member.customStatus}”</p>
          )}

          <div className="mt-4 rounded-xl border border-white/5 bg-[#2b2d31] p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#949ba4]">About Me</p>
            <p className="mt-1 text-[13.5px] leading-snug text-[#dbdee1]">{member.bio ?? "This user hasn't written a bio yet. Mysterious."}</p>
            <div className="my-2.5 h-px bg-white/5" />
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#949ba4]">Member Since</p>
            <p className="mt-0.5 text-[13.5px] text-[#dbdee1]">{memberSince}</p>
            {voiceName && (
              <>
                <div className="my-2.5 h-px bg-white/5" />
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#949ba4]">In Voice</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[13.5px] font-semibold text-[#23a55a]"><Volume2 className="h-4 w-4" /> {voiceName}</p>
              </>
            )}
          </div>

          {role && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#1e1f22] px-2.5 py-1.5 text-[12px] font-bold" style={{ color: role.color }}>
              <role.icon className="h-4 w-4" strokeWidth={2.4} /> {role.label}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
