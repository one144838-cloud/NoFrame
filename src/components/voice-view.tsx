"use client";

import { useEffect, useMemo, useState } from "react";
import { Mic, MicOff, Headphones, UserPlus, PhoneOff, Volume2 } from "lucide-react";
import Avatar from "@/components/avatar";
import type { ClientChannel, ClientMember, ServerDetail } from "@/lib/types";

export default function VoiceView({
  channel,
  detail,
  meId,
  connected,
  myMuted,
  myDeafened,
  onToggleMute,
  onToggleDeafen,
  onDisconnect,
  onConnect,
  onInvite,
}: {
  channel: ClientChannel;
  detail: ServerDetail;
  meId: number;
  connected: boolean;
  myMuted: boolean;
  myDeafened: boolean;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onDisconnect: () => void;
  onConnect: () => void;
  onInvite: () => void;
}) {
  const participants = useMemo(
    () => detail.members.filter((m) => m.voiceChannelId === channel.id),
    [detail.members, channel.id]
  );

  // gentle pseudo-random "speaking" pulse for realism — derived from joined time + wall clock
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setTick((v) => v + 1), 900);
    return () => window.clearInterval(t);
  }, []);
  const isSpeaking = (m: ClientMember) => {
    if (m.voiceMuted || m.voiceDeafened) return false;
    const seed = (m.id * 2654435761 + tick * 97) % 100;
    return seed < 38;
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#1e1f22]">
      {/* ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(720px 420px at 18% -10%, hsl(${detail.server.iconHue} 70% 40% / 0.35), transparent 60%), radial-gradient(720px 420px at 85% 110%, hsl(${(detail.server.iconHue + 60) % 360} 70% 38% / 0.3), transparent 60%)`,
        }}
      />

      {/* stage */}
      <div className="scrollbar-thin relative z-10 flex min-h-0 flex-1 flex-wrap content-center items-center justify-center gap-6 overflow-y-auto p-6">
        {participants.length === 0 && (
          <div className="max-w-sm text-center">
            <div className="mx-auto grid h-28 w-28 place-items-center rounded-full border-2 border-dashed border-[#5865f2]/40 text-[#5865f2]">
              <Mic className="h-10 w-10" strokeWidth={1.5} />
            </div>
            <h2 className="mt-5 text-xl font-bold text-[#f2f3f5]">It's quiet in {channel.name}</h2>
            <p className="mt-1 text-[14px] text-[#949ba4]">Nobody is connected yet — you'll be the first voice in the room.</p>
          </div>
        )}

        {participants.map((m) => {
          const speaking = isSpeaking(m);
          const isMe = m.id === meId;
          return (
            <figure
              key={m.id}
              className="group relative flex h-52 w-48 flex-col items-center justify-center gap-4 rounded-2xl border border-white/[0.06] bg-[#2b2d31]/80 shadow-[0_18px_50px_rgba(0,0,0,0.45)] backdrop-blur transition hover:border-white/10"
            >
              <div
                className={`rounded-full transition-shadow duration-300 ${speaking ? "speaking" : ""}`}
                style={{ boxShadow: speaking ? undefined : "0 0 0 3px #313338" }}
              >
                <Avatar name={m.displayName} hue={m.avatarHue} size={92} ringColor="#2b2d31" />
              </div>
              <div className="px-3 text-center">
                <figcaption className="max-w-[10rem] truncate text-[15px] font-semibold text-[#f2f3f5]">
                  {m.displayName}
                  {isMe && <span className="ml-1.5 rounded bg-[#5865f2]/20 px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase text-[#b9c0ff]">You</span>}
                </figcaption>
                <p className="mt-0.5 text-[11px] text-[#949ba4]">@{m.username}</p>
              </div>
              {/* badges */}
              <div className="absolute bottom-3 right-3 flex gap-1.5">
                {m.voiceMuted && (
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-[#f23f43] shadow" title="Muted">
                    <MicOff className="h-3.5 w-3.5 text-white" />
                  </span>
                )}
                {m.voiceDeafened && (
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-[#f23f43] shadow" title="Deafened">
                    <Headphones className="h-3.5 w-3.5 text-white" />
                  </span>
                )}
              </div>
            </figure>
          );
        })}
      </div>

      {/* control dock */}
      <div className="relative z-10 flex shrink-0 items-center justify-center gap-3 border-t border-white/5 bg-black/25 px-4 py-4 backdrop-blur">
        {!connected && (
          <button
            onClick={onConnect}
            className="group flex items-center gap-3 rounded-2xl bg-[#5865f2] py-3 pl-5 pr-7 text-[16px] font-bold text-white shadow-[0_10px_36px_rgba(88,101,242,0.45)] transition hover:bg-[#4752c4] active:scale-[0.98]"
          >
            <Volume2 className="h-6 w-6 transition-transform group-hover:scale-110" />
            Connect to {channel.name}
          </button>
        )}
        {connected && (
          <>
        <div className="flex flex-col items-center gap-1.5">
          <button
            onClick={onToggleMute}
            aria-pressed={myMuted}
            title={myMuted ? "Unmute" : "Mute"}
            className={`grid h-14 w-14 place-items-center rounded-2xl transition active:scale-95 ${
              myMuted ? "bg-[#f23f43] text-white shadow-[0_0_18px_rgba(242,63,67,0.4)]" : "bg-[#383a40] text-[#f2f3f5] hover:bg-[#464950]"
            }`}
          >
            {myMuted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
          </button>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#949ba4]">{myMuted ? "Unmute" : "Mute"}</span>
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <button
            onClick={onToggleDeafen}
            aria-pressed={myDeafened}
            title={myDeafened ? "Undeafen" : "Deafen"}
            className={`grid h-14 w-14 place-items-center rounded-2xl transition active:scale-95 ${
              myDeafened ? "bg-[#f23f43] text-white shadow-[0_0_18px_rgba(242,63,67,0.4)]" : "bg-[#383a40] text-[#f2f3f5] hover:bg-[#464950]"
            }`}
          >
            <Headphones className="h-6 w-6" strokeWidth={myDeafened ? 2.4 : 2} />
          </button>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#949ba4]">{myDeafened ? "Undeafen" : "Deafen"}</span>
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <button
            onClick={onInvite}
            title="Invite people to this channel"
            className="grid h-14 w-14 place-items-center rounded-2xl bg-[#383a40] text-[#f2f3f5] transition hover:bg-[#464950] active:scale-95"
          >
            <UserPlus className="h-6 w-6" />
          </button>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#949ba4]">Invite</span>
        </div>
        <div className="mx-2 h-10 w-px bg-white/10" />
        <div className="flex flex-col items-center gap-1.5">
          <button
            onClick={onDisconnect}
            title="Disconnect from voice"
            className="grid h-14 w-14 place-items-center rounded-2xl bg-[#f23f43] text-white shadow-[0_0_24px_rgba(242,63,67,0.45)] transition hover:bg-[#d8363c] active:scale-95"
          >
            <PhoneOff className="h-6 w-6" />
          </button>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#ff9a9d]">Leave</span>
        </div>
          </>
        )}
      </div>
    </div>
  );
}
