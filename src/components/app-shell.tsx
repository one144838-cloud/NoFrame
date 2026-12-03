"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Hash,
  Volume2,
  Search,
  Users,
  Plus,
  Menu,
  CheckCircle2,
  Info,
  AlertCircle,
  X,
} from "lucide-react";
import ServerRail from "@/components/server-rail";
import ChannelSidebar from "@/components/channel-sidebar";
import ChatArea from "@/components/chat-area";
import MemberList from "@/components/member-list";
import VoiceView from "@/components/voice-view";
import {
  CreateServerModal,
  CreateChannelModal,
  ServerSettingsModal,
  UserSettingsModal,
  InviteModal,
  SearchModal,
  ProfileModal,
} from "@/components/modals";
import type { ClientChannel, ServerDetail, ServerSummary, SessionUserData } from "@/lib/types";
import { readJson } from "@/lib/client-api";

type Toast = { id: number; text: string; kind: "success" | "info" | "error" };
type ModalKind = null | "createServer" | "createChannel" | "serverSettings" | "userSettings" | "invite" | "search";

export default function AppShell({ user }: { user: SessionUserData }) {
  const router = useRouter();
  const [me, setMe] = useState<SessionUserData>(user);
  const [servers, setServers] = useState<ServerSummary[] | null>(null);
  const [activeServerId, setActiveServerId] = useState<number | null>(null);
  const [detail, setDetail] = useState<ServerDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [viewedChannelId, setViewedChannelId] = useState<number | null>(null);
  const [voiceContext, setVoiceContext] = useState<{ channelId: number; serverId: number; channelName: string; serverName: string } | null>(null);
  const [myMuted, setMyMuted] = useState(false);
  const [myDeafened, setMyDeafened] = useState(false);
  const [showMembers, setShowMembers] = useState<boolean>(() => (typeof window !== "undefined" ? window.localStorage.getItem("concord.showMembers") !== "0" : true));
  const [modal, setModal] = useState<ModalKind>(null);
  const [createChannelCategory, setCreateChannelCategory] = useState<string | undefined>(undefined);
  const [profileMemberId, setProfileMemberId] = useState<number | null>(null);
  const [jumpTarget, setJumpTarget] = useState<{ channelId: number; messageId: number } | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [mobileNav, setMobileNav] = useState(false);

  const toastId = useRef(0);
  const detailRef = useRef<ServerDetail | null>(null);
  detailRef.current = detail;

  const pushToast = useCallback((text: string, kind: Toast["kind"] = "info") => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, text, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  /* ------------------------------ data fetching ----------------------------- */

  const loadServers = useCallback(async () => {
    try {
      const res = await fetch("/api/servers", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const data = await readJson<{ servers: ServerSummary[] }>(res);
      const list: ServerSummary[] = data.servers ?? [];
      setServers(list);
      setActiveServerId((prev) => (prev && list.some((s) => s.id === prev) ? prev : list[0]?.id ?? null));
    } catch {
      /* offline hiccup — retried on interval */
    }
  }, [router]);

  const fetchDetail = useCallback(async (serverId: number) => {
    try {
      const res = await fetch(`/api/servers/${serverId}`, { cache: "no-store" });
      if (!res.ok) return;
      const d = await readJson<ServerDetail>(res);
      setDetail(d);
      // adopt voice connection from the DB (survives reloads)
      const myVoice = d.members.find((m) => m.id === me.id)?.voiceChannelId ?? null;
      setVoiceContext((prev) => {
        if (myVoice != null) {
          const ch = d.channels.find((c) => c.id === myVoice);
          return { channelId: myVoice, serverId: d.server.id, channelName: ch?.name ?? "voice", serverName: d.server.name };
        }
        // connection may live in a different server — keep prev otherwise
        return prev && prev.serverId === d.server.id ? null : prev;
      });
      setViewedChannelId((prev) => {
        if (prev && d.channels.some((c) => c.id === prev)) return prev;
        const texts = d.channels.filter((c) => c.type === "text");
        const general = texts.find((c) => c.name === "general");
        return (general ?? texts[0])?.id ?? d.channels[0]?.id ?? null;
      });
    } catch {
      /* transient */
    } finally {
      setDetailLoading(false);
    }
  }, [me.id]);

  useEffect(() => {
    loadServers();
    const t = window.setInterval(loadServers, 5000);
    return () => window.clearInterval(t);
  }, [loadServers]);

  useEffect(() => {
    if (activeServerId == null) {
      setDetail(null);
      return;
    }
    setDetailLoading(true);
    fetchDetail(activeServerId);
    const t = window.setInterval(() => fetchDetail(activeServerId), 8000);
    return () => window.clearInterval(t);
  }, [activeServerId, fetchDetail]);

  useEffect(() => {
    window.localStorage.setItem("concord.showMembers", showMembers ? "1" : "0");
  }, [showMembers]);

  // Cmd/Ctrl+K opens quick search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setModal("search");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* --------------------------------- actions -------------------------------- */

  const markChannelRead = useCallback((channelId: number) => {
    setDetail((d) => (d ? { ...d, channels: d.channels.map((c) => (c.id === channelId ? { ...c, unread: 0 } : c)) } : d));
  }, []);

  const handleSelectServer = useCallback((id: number) => {
    setActiveServerId(id);
    setMobileNav(false);
  }, []);

  const handleSelectTextChannel = useCallback((id: number) => {
    setViewedChannelId(id);
    setMobileNav(false);
  }, []);

  const handleJoinVoice = useCallback(
    async (channel: ClientChannel) => {
      if (channel.type !== "voice") return;
      setViewedChannelId(channel.id);
      // already connected here? just view the stage
      if (voiceContext?.channelId === channel.id) return;
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId: channel.id }),
      });
      if (!res.ok) {
        const data = await readJson(res);
        pushToast(data.error ?? "Couldn't join voice", "error");
        return;
      }
      const d = detailRef.current;
      setVoiceContext({ channelId: channel.id, serverId: d?.server.id ?? activeServerId ?? 0, channelName: channel.name, serverName: d?.server.name ?? "" });
      setMyMuted(false);
      setMyDeafened(false);
      pushToast(`Connected to ${channel.name}`, "success");
      if (activeServerId != null) fetchDetail(activeServerId);
    },
    [voiceContext?.channelId, activeServerId, fetchDetail, pushToast]
  );

  const handleToggleMute = useCallback(() => {
    setMyMuted((prev) => {
      const next = !prev;
      if (voiceContext) {
        fetch("/api/voice/state", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ muted: next }),
        }).catch(() => {});
      }
      return next;
    });
  }, [voiceContext]);

  const handleToggleDeafen = useCallback(() => {
    setMyDeafened((prev) => {
      const next = !prev;
      if (next) setMyMuted(true);
      if (voiceContext) {
        fetch("/api/voice/state", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deafened: next, ...(next ? { muted: true } : {}) }),
        }).catch(() => {});
      }
      return next;
    });
  }, [voiceContext]);

  const handleDisconnectVoice = useCallback(async () => {
    await fetch("/api/voice", { method: "DELETE" });
    setVoiceContext(null);
    setMyMuted(false);
    setMyDeafened(false);
    pushToast("Disconnected from voice", "info");
    if (activeServerId != null) fetchDetail(activeServerId);
  }, [activeServerId, fetchDetail, pushToast]);

  const handleDeleteChannel = useCallback(
    async (channel: ClientChannel) => {
      const res = await fetch(`/api/channels/${channel.id}`, { method: "DELETE" });
      const data = await readJson(res);
      if (!res.ok) {
        pushToast(data.error ?? "Couldn't delete the channel", "error");
        return;
      }
      pushToast(`#${channel.name} deleted`, "info");
      if (viewedChannelId === channel.id) setViewedChannelId(null);
      if (activeServerId != null) fetchDetail(activeServerId);
      loadServers();
    },
    [activeServerId, viewedChannelId, fetchDetail, loadServers, pushToast]
  );

  const handleChannelCreated = useCallback(
    (channel: ClientChannel) => {
      setModal(null);
      pushToast(channel.type === "voice" ? `Voice channel ${channel.name} created` : `#${channel.name} created`, "success");
      if (activeServerId != null) fetchDetail(activeServerId).then(() => setViewedChannelId(channel.id));
    },
    [activeServerId, fetchDetail, pushToast]
  );

  const handleServerCreated = useCallback(
    (serverId: number) => {
      setModal(null);
      pushToast("Your server is ready. Welcome, founder.", "success");
      loadServers().then(() => setActiveServerId(serverId));
    },
    [loadServers, pushToast]
  );

  const handleJumpFromSearch = useCallback((channelId: number, messageId: number) => {
    setModal(null);
    setViewedChannelId(channelId);
    setJumpTarget({ channelId, messageId });
  }, []);

  const viewedChannel = detail?.channels.find((c) => c.id === viewedChannelId) ?? null;
  const voiceServerId = voiceContext?.serverId ?? null;
  const profileMember = profileMemberId != null ? detail?.members.find((m) => m.id === profileMemberId) ?? null : null;
  const existingCategories = useMemo(() => [...new Set(detail?.channels.map((c) => c.category) ?? [])], [detail]);
  const isAdmin = detail?.server.myRole === "owner" || detail?.server.myRole === "admin";

  /* --------------------------------- renders -------------------------------- */

  if (servers === null) {
    return (
      <main className="grid h-screen w-screen place-items-center bg-[#1e1f22]">
        <div className="flex flex-col items-center gap-4">
          <svg viewBox="0 0 100 100" className="h-16 w-16 animate-pulse"><rect width="100" height="100" rx="24" fill="#5865F2" /><path fill="#fff" d="M24 50c0-15 8-24 17-28l4 6c-8 3.4-13 9.4-15.5 17 5.5-2 11.4-3 16.5-3s11 1 16.5 3C60 36.4 55 31.4 47 28l4-6c9 4 17 13 17 28v6c0 5-3 8.5-8 8.5-2.5 0-4.7-1-6.4-3l-2.3-3.2c-6 1.2-12 1.2-18 0l-2.3 3.2c-1.7 2-3.9 3-6.4 3-5 0-8-3.5-8-8.5v-6z" /><circle cx="38" cy="48" r="3.4" fill="#5865F2" /><circle cx="62" cy="48" r="3.4" fill="#5865F2" /></svg>
          <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[#6d6f78]">Concord</p>
        </div>
      </main>
    );
  }

  if (servers.length === 0) {
    return (
      <main className="grid h-screen w-screen place-items-center bg-[#1e1f22] text-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[#f2f3f5]">No servers yet</h1>
          <p className="mt-1 text-[#949ba4]">Found a community — or create your own.</p>
          <button onClick={() => setModal("createServer")} className="btn-primary mt-5 px-6 py-3">Create a Server</button>
        </div>
        {modal === "createServer" && <CreateServerModal onClose={() => setModal(null)} onCreated={handleServerCreated} />}
      </main>
    );
  }

  return (
    <main className="flex h-screen w-screen overflow-hidden bg-[#313338] text-[#dbdee1]">
      <ServerRail servers={servers} activeServerId={activeServerId} voiceServerId={voiceServerId} onSelect={handleSelectServer} onAdd={() => setModal("createServer")} />

      {/* mobile backdrop for channel sidebar */}
      {mobileNav && <button aria-label="Close channel list" onClick={() => setMobileNav(false)} className="fixed inset-0 z-30 cursor-default bg-black/60 md:hidden" />}
      <div
        className={`fixed bottom-0 left-[74px] top-0 z-40 transition-transform duration-200 ease-out md:static md:z-auto md:translate-x-0 ${
          mobileNav ? "translate-x-0" : "-translate-x-[130%] md:translate-x-0"
        }`}
      >
        <ChannelSidebar
          detail={detail}
          loading={detailLoading}
          viewedChannelId={viewedChannelId}
          voiceChannelId={voiceContext?.channelId ?? null}
          myMuted={myMuted}
          myDeafened={myDeafened}
          onSelectTextChannel={handleSelectTextChannel}
          onJoinVoiceChannel={handleJoinVoice}
          onToggleMute={handleToggleMute}
          onToggleDeafen={handleToggleDeafen}
          onDisconnectVoice={handleDisconnectVoice}
          onOpenInvite={() => setModal("invite")}
          onOpenServerSettings={() => setModal("serverSettings")}
          onOpenCreateChannel={(category) => {
            setCreateChannelCategory(category);
            setModal("createChannel");
          }}
          onDeleteChannel={handleDeleteChannel}
          onOpenUserSettings={() => setModal("userSettings")}
          user={me}
        />
      </div>

      {/* center column */}
      <section className="flex h-full min-w-0 flex-1 flex-col bg-[#313338]">
        {/* header */}
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-black/30 bg-[#313338] px-3 shadow-[0_1px_2px_rgba(0,0,0,0.25)] md:px-4">
          <button onClick={() => setMobileNav((v) => !v)} className="rounded-md p-1.5 text-[#b5bac1] transition hover:bg-[#35373c] hover:text-white md:hidden" aria-label="Toggle channels">
            <Menu className="h-5 w-5" />
          </button>
          {viewedChannel ? (
            <>
              {viewedChannel.type === "text" ? (
                <Hash className="h-6 w-6 shrink-0 text-[#7f8288]" strokeWidth={2.2} />
              ) : (
                <Volume2 className="h-6 w-6 shrink-0 text-[#23a55a]" />
              )}
              <h2 className="max-w-56 truncate text-[16px] font-bold leading-none text-[#f2f3f5]">{viewedChannel.name}</h2>
              {viewedChannel.type === "voice" && (
                <span className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#949ba4]">Simulated</span>
              )}
              {viewedChannel.topic && (
                <>
                  <span aria-hidden className="hidden h-6 w-px shrink-0 bg-[#3f4147] sm:block" />
                  <p className="hidden min-w-0 truncate text-[13px] leading-none text-[#949ba4] sm:block" title={viewedChannel.topic}>{viewedChannel.topic}</p>
                </>
              )}
            </>
          ) : (
            <div className="h-4 w-40 animate-pulse rounded bg-[#383a40]" />
          )}

          <div className="ml-auto flex shrink-0 items-center gap-1">
            <button
              onClick={() => setModal("search")}
              className="flex items-center gap-2 rounded-md bg-[#1e1f22] py-1.5 pl-2.5 pr-2 text-[13px] text-[#949ba4] transition hover:bg-[#232428] hover:text-[#dbdee1]"
              aria-label="Search messages (Ctrl+K)"
              title="Search messages (Ctrl/⌘ K)"
            >
              <Search className="h-4 w-4" />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden rounded border border-white/10 bg-white/5 px-1 text-[10px] font-semibold md:inline">⌘K</kbd>
            </button>
            {isAdmin && (
              <button
                onClick={() => { setCreateChannelCategory(undefined); setModal("createChannel"); }}
                className="hidden rounded-md p-2 text-[#b5bac1] transition hover:bg-[#35373c] hover:text-white sm:block"
                title="Create channel"
                aria-label="Create channel"
              >
                <Plus className="h-5 w-5" />
              </button>
            )}
            <button
              onClick={() => setShowMembers((v) => !v)}
              className={`rounded-md p-2 transition ${showMembers ? "text-[#b9c0ff]" : "text-[#b5bac1] hover:bg-[#35373c] hover:text-white"}`}
              title="Toggle member list"
              aria-label="Toggle member list"
              aria-pressed={showMembers}
            >
              <Users className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* body */}
        {viewedChannel?.type === "voice" && detail ? (
          <VoiceView
            channel={viewedChannel}
            detail={detail}
            meId={me.id}
            connected={voiceContext?.channelId === viewedChannel.id}
            myMuted={myMuted}
            myDeafened={myDeafened}
            onToggleMute={handleToggleMute}
            onToggleDeafen={handleToggleDeafen}
            onDisconnect={handleDisconnectVoice}
            onConnect={() => handleJoinVoice(viewedChannel)}
            onInvite={() => setModal("invite")}
          />
        ) : viewedChannel ? (
          <ChatArea
            key={viewedChannel.id}
            channel={viewedChannel}
            me={me}
            myRole={detail?.server.myRole ?? "member"}
            onToast={pushToast}
            onMarkRead={markChannelRead}
            onShowProfile={(id) => setProfileMemberId(id)}
            jumpToMessageId={jumpTarget?.channelId === viewedChannel.id ? jumpTarget.messageId : null}
            onConsumeJump={() => setJumpTarget(null)}
          />
        ) : (
          <div className="grid flex-1 place-items-center text-[#949ba4]">
            <p>Pick a channel to start talking.</p>
          </div>
        )}
      </section>

      {/* member list */}
      {showMembers && detail && <MemberList detail={detail} onShowProfile={(id) => setProfileMemberId(id)} />}

      {/* ------------------------------- modals ------------------------------- */}
      {modal === "createServer" && <CreateServerModal onClose={() => setModal(null)} onCreated={handleServerCreated} />}
      {modal === "createChannel" && activeServerId != null && (
        <CreateChannelModal
          serverId={activeServerId}
          existingCategories={existingCategories.length ? existingCategories : ["GENERAL"]}
          initialCategory={createChannelCategory}
          onClose={() => setModal(null)}
          onCreated={handleChannelCreated}
        />
      )}
      {modal === "serverSettings" && detail && (
        <ServerSettingsModal
          server={detail.server}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            pushToast("Server settings saved", "success");
            if (activeServerId != null) fetchDetail(activeServerId);
            loadServers();
          }}
        />
      )}
      {modal === "userSettings" && (
        <UserSettingsModal
          user={me}
          onClose={() => setModal(null)}
          onSaved={(patch) => {
            setMe((prev) => ({ ...prev, ...patch }));
            setModal(null);
            pushToast("Settings saved", "success");
            if (activeServerId != null) fetchDetail(activeServerId);
          }}
        />
      )}
      {modal === "invite" && detail && (
        <InviteModal serverName={detail.server.name} iconHue={detail.server.iconHue} iconGlyph={detail.server.iconGlyph} onClose={() => setModal(null)} />
      )}
      {modal === "search" && detail && (
        <SearchModal serverId={detail.server.id} serverName={detail.server.name} onClose={() => setModal(null)} onJump={handleJumpFromSearch} />
      )}
      {profileMember && <ProfileModal member={profileMember} channels={detail?.channels ?? []} onClose={() => setProfileMemberId(null)} />}

      {/* toasts */}
      <div aria-live="polite" className="pointer-events-none fixed bottom-6 left-1/2 z-[70] flex w-full max-w-md -translate-x-1/2 flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div key={t.id} className="toast-in pointer-events-auto flex w-auto max-w-full items-center gap-2.5 rounded-lg border border-black/50 bg-[#111214]/95 py-2 pl-3 pr-4 shadow-[0_10px_30px_rgba(0,0,0,0.5)] backdrop-blur">
            {t.kind === "success" && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#23a55a]" />}
            {t.kind === "info" && <Info className="h-5 w-5 shrink-0 text-[#00a8fc]" />}
            {t.kind === "error" && <AlertCircle className="h-5 w-5 shrink-0 text-[#f23f43]" />}
            <p className="truncate text-[13px] font-medium text-[#dbdee1]">{t.text}</p>
            <button onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))} className="ml-1 rounded p-0.5 text-[#949ba4] hover:text-white" aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </main>
  );
}
