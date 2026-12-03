"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Hash,
  Volume2,
  ChevronDown,
  Plus,
  Mic,
  MicOff,
  Headphones,
  LogOut,
  Settings,
  UserPlus,
  Settings2,
  Trash2,
  PhoneOff,
  Loader2,
  Signal,
} from "lucide-react";
import Avatar from "@/components/avatar";
import type { ClientChannel, ServerDetail, SessionUserData } from "@/lib/types";

type Props = {
  detail: ServerDetail | null;
  loading: boolean;
  viewedChannelId: number | null;
  voiceChannelId: number | null;
  myMuted: boolean;
  myDeafened: boolean;
  onSelectTextChannel: (id: number) => void;
  onJoinVoiceChannel: (channel: ClientChannel) => void;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onDisconnectVoice: () => void;
  onOpenInvite: () => void;
  onOpenServerSettings: () => void;
  onOpenCreateChannel: (category?: string) => void;
  onDeleteChannel: (channel: ClientChannel) => void;
  onOpenUserSettings: () => void;
  user: SessionUserData;
};

export default function ChannelSidebar({
  detail,
  loading,
  viewedChannelId,
  voiceChannelId,
  myMuted,
  myDeafened,
  onSelectTextChannel,
  onJoinVoiceChannel,
  onToggleMute,
  onToggleDeafen,
  onDisconnectVoice,
  onOpenInvite,
  onOpenServerSettings,
  onOpenCreateChannel,
  onDeleteChannel,
  onOpenUserSettings,
  user,
}: Props) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [deleteCandidate, setDeleteCandidate] = useState<number | null>(null);
  const deleteTimer = useRef<number | null>(null);

  useEffect(() => () => { if (deleteTimer.current) window.clearTimeout(deleteTimer.current); }, []);

  const grouped = useMemo(() => {
    if (!detail) return [] as { category: string; channels: ClientChannel[] }[];
    const map = new Map<string, ClientChannel[]>();
    for (const c of detail.channels) {
      const list = map.get(c.category) ?? [];
      list.push(c);
      map.set(c.category, list);
    }
    const order = [...map.entries()];
    // Keep INFORMATION first, TEXT CHANNELS second, VOICE last, rest alphabetical
    const rank = (name: string) =>
      name === "INFORMATION" ? 0 : name === "TEXT CHANNELS" ? 1 : name === "VOICE" ? 2 : name === "STUDIO" ? 1 : name === "LOUNGE" ? 1 : name === "CRIT" ? 1 : 1.5;
    order.sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
    return order.map(([category, channels]) => ({ category, channels }));
  }, [detail]);

  const voiceOccupants = useMemo(() => {
    const m = new Map<number, { id: number; displayName: string; avatarHue: number; voiceMuted: boolean }[]>();
    if (!detail) return m;
    for (const member of detail.members) {
      if (member.voiceChannelId != null) {
        const list = m.get(member.voiceChannelId) ?? [];
        list.push({ id: member.id, displayName: member.displayName, avatarHue: member.avatarHue, voiceMuted: member.voiceMuted });
        m.set(member.voiceChannelId, list);
      }
    }
    return m;
  }, [detail]);

  const isAdmin = detail?.server.myRole === "owner" || detail?.server.myRole === "admin";
  const voiceChannel = detail?.channels.find((c) => c.id === voiceChannelId) ?? null;
  const voiceServerName = detail?.server.name ?? "";

  const askDelete = (channel: ClientChannel) => {
    if (deleteCandidate === channel.id) {
      onDeleteChannel(channel);
      setDeleteCandidate(null);
      if (deleteTimer.current) window.clearTimeout(deleteTimer.current);
      return;
    }
    setDeleteCandidate(channel.id);
    if (deleteTimer.current) window.clearTimeout(deleteTimer.current);
    deleteTimer.current = window.setTimeout(() => setDeleteCandidate(null), 3200);
  };

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col bg-[#2b2d31]">
      {/* server header */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-1 border-b border-black/30 px-3 shadow-[0_1px_0_rgba(255,255,255,0.02)]">
        {loading && !detail ? (
          <div className="h-4 w-32 animate-pulse rounded bg-[#383a40]" />
        ) : (
          <h1 className="min-w-0 flex-1 truncate text-[15px] font-bold text-[#f2f3f5]" title={detail?.server.name}>
            {detail?.server.name}
          </h1>
        )}
        <div className="flex shrink-0 items-center">
          <button
            onClick={onOpenInvite}
            title="Invite people"
            aria-label="Invite people"
            className="rounded-md p-1.5 text-[#b5bac1] transition hover:bg-[#35373c] hover:text-white"
          >
            <UserPlus className="h-[18px] w-[18px]" />
          </button>
          {isAdmin && (
            <button
              onClick={onOpenServerSettings}
              title="Server settings"
              aria-label="Server settings"
              className="rounded-md p-1.5 text-[#b5bac1] transition hover:bg-[#35373c] hover:text-white"
            >
              <Settings2 className="h-[18px] w-[18px]" />
            </button>
          )}
        </div>
      </div>

      {/* channels */}
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 pb-2 pt-1">
        {grouped.map(({ category, channels }) => {
          const isCollapsed = !!collapsed[category];
          return (
            <div key={category} className="mt-2">
              <div className="group/cat flex h-6 items-center justify-between pl-1 pr-0.5">
                <button
                  onClick={() => setCollapsed((s) => ({ ...s, [category]: !s[category] }))}
                  className="flex min-w-0 items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-[#949ba4] transition hover:text-[#dbdee1]"
                >
                  <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${isCollapsed ? "-rotate-90" : ""}`} strokeWidth={3} />
                  <span className="truncate">{category}</span>
                </button>
                {isAdmin && (
                  <button
                    onClick={() => onOpenCreateChannel(category)}
                    title="Create channel"
                    aria-label={`Add channel to ${category}`}
                    className="rounded p-0.5 text-[#949ba4] opacity-0 transition hover:text-white focus:opacity-100 group-hover/cat:opacity-100"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.5} />
                  </button>
                )}
              </div>

              {!isCollapsed &&
                channels.map((channel) => {
                  const isVoice = channel.type === "voice";
                  const viewed = channel.id === viewedChannelId;
                  const connected = channel.id === voiceChannelId;
                  const occupants = isVoice ? voiceOccupants.get(channel.id) ?? [] : [];
                  const unread = channel.unread > 0 && !isVoice;

                  return (
                    <div key={channel.id}>
                      <div
                        className={`group/ch relative flex w-full items-center gap-1.5 rounded-[5px] px-1.5 py-[5px] text-[15px] transition-colors ${
                          viewed
                            ? "bg-[#404249] text-[#f2f3f5]"
                            : connected
                              ? "text-[#23a55a] hover:bg-[#35373c]"
                              : unread
                                ? "text-[#f2f3f5] hover:bg-[#35373c]"
                                : "text-[#949ba4] hover:bg-[#35373c] hover:text-[#dbdee1]"
                        }`}
                      >
                        <button
                          onClick={() => (isVoice ? onJoinVoiceChannel(channel) : onSelectTextChannel(channel.id))}
                          className="flex min-w-0 flex-1 items-center gap-1.5 text-left outline-none"
                          aria-label={isVoice ? `Join voice channel ${channel.name}` : `Open channel ${channel.name}`}
                        >
                          {isVoice ? (
                            <Volume2 className={`h-[18px] w-[18px] shrink-0 ${connected ? "text-[#23a55a]" : "text-[#7f8288]"}`} />
                          ) : (
                            <Hash className="h-[18px] w-[18px] shrink-0 text-[#7f8288]" strokeWidth={2.4} />
                          )}
                          <span className={`truncate leading-snug ${unread ? "font-bold" : "font-medium"}`}>{channel.name}</span>
                          {connected && <span className="live-dot ml-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#23a55a]" />}
                        </button>

                        {/* unread dot or delete affordance */}
                        {deleteCandidate === channel.id ? (
                          <button
                            onClick={() => askDelete(channel)}
                            className="shrink-0 rounded bg-[#f23f43] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white"
                            title="Click again to delete"
                          >
                            Del?
                          </button>
                        ) : (
                          <>
                            {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-white group-hover/ch:hidden" />}
                            {isAdmin && (
                              <button
                                onClick={() => askDelete(channel)}
                                title="Delete channel"
                                aria-label={`Delete channel ${channel.name}`}
                                className="hidden shrink-0 rounded p-0.5 text-[#949ba4] hover:text-[#f23f43] group-hover/ch:block"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </>
                        )}
                      </div>

                      {/* voice occupants */}
                      {isVoice && occupants.length > 0 && (
                        <div className="mb-1 ml-6 mt-0.5 space-y-0.5">
                          {occupants.map((o) => (
                            <div key={o.id} className="flex items-center gap-1.5 rounded px-1 py-0.5">
                              <Avatar name={o.displayName} hue={o.avatarHue} size={18} ringColor="#2b2d31" />
                              <span className="truncate text-[13px] text-[#b5bac1]">{o.displayName}</span>
                              {o.voiceMuted && <MicOff className="h-3 w-3 text-[#f23f43]" />}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          );
        })}
        {!loading && grouped.length === 0 && (
          <p className="px-3 pt-6 text-center text-[13px] text-[#949ba4]">No channels yet. Create one with the + button.</p>
        )}
      </div>

      {/* voice connection panel */}
      {voiceChannel && (
        <div className="shrink-0 border-t border-black/30 bg-[#232428] px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="live-dot h-2 w-2 rounded-full bg-[#23a55a]" />
                <span className="text-[12px] font-bold leading-none text-[#23a55a]">Voice Connected</span>
                <Signal className="h-3.5 w-3.5 text-[#23a55a]" />
              </div>
              <button
                onClick={() => onJoinVoiceChannel(voiceChannel)}
                className="mt-1 block max-w-full truncate text-[11px] leading-tight text-[#949ba4] hover:text-[#dbdee1] hover:underline"
                title="Jump back to voice"
              >
                {voiceChannel.name} · {voiceServerName}
              </button>
            </div>
            <button
              onClick={onDisconnectVoice}
              title="Disconnect"
              aria-label="Disconnect from voice"
              className="rounded-md p-1.5 text-[#b5bac1] transition hover:bg-[#35373c] hover:text-[#f23f43]"
            >
              <PhoneOff className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* user bar */}
      <div className="flex h-[52px] shrink-0 items-center gap-1 border-t border-black/30 bg-[#232428] px-2">
        <button
          onClick={onOpenUserSettings}
          className="flex min-w-0 items-center gap-2 rounded-md px-1 py-1 transition hover:bg-[#35373c]"
          title="User settings"
        >
          <Avatar name={user.displayName} hue={user.avatarHue} size={32} status={user.status} ringColor="#232428" />
          <span className="min-w-0 text-left">
            <span className="block max-w-[86px] truncate text-[13px] font-bold leading-tight text-[#f2f3f5]">{user.displayName}</span>
            <span className="block max-w-[86px] truncate text-[11px] leading-tight text-[#949ba4]">{user.customStatus ?? `#${user.username}`}</span>
          </span>
        </button>
        <div className="ml-auto flex shrink-0 items-center">
          <button
            onClick={onToggleMute}
            title={myMuted ? "Unmute mic" : "Mute mic"}
            aria-pressed={myMuted}
            className="rounded-md p-1.5 text-[#b5bac1] transition hover:bg-[#35373c] hover:text-white"
          >
            {myMuted ? <MicOff className="h-5 w-5 text-[#f23f43]" /> : <Mic className="h-5 w-5" />}
          </button>
          <button
            onClick={onToggleDeafen}
            title={myDeafened ? "Undeafen" : "Deafen"}
            aria-pressed={myDeafened}
            className="rounded-md p-1.5 text-[#b5bac1] transition hover:bg-[#35373c] hover:text-white"
          >
            {myDeafened ? <Headphones className="h-5 w-5 text-[#f23f43]" /> : <Headphones className="h-5 w-5" />}
          </button>
          <button
            onClick={onOpenUserSettings}
            title="User settings"
            aria-label="User settings"
            className="rounded-md p-1.5 text-[#b5bac1] transition hover:bg-[#35373c] hover:text-white"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
