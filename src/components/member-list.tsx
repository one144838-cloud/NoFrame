"use client";

import { useMemo } from "react";
import { Crown, Shield, Volume2 } from "lucide-react";
import Avatar from "@/components/avatar";
import type { ClientMember, ServerDetail } from "@/lib/types";

const isOffline = (m: ClientMember) => m.status === "offline" || m.status === "invisible";

export default function MemberList({
  detail,
  onShowProfile,
}: {
  detail: ServerDetail;
  onShowProfile: (memberId: number) => void;
}) {
  const sections = useMemo(() => {
    const owner = detail.members.filter((m) => m.role === "owner");
    const admins = detail.members.filter((m) => m.role === "admin");
    const online = detail.members.filter((m) => m.role === "member" && !isOffline(m));
    const offline = detail.members.filter((m) => m.role === "member" && isOffline(m));
    const byName = (a: ClientMember, b: ClientMember) => a.displayName.localeCompare(b.displayName);
    return [
      { label: "Owner", members: owner.sort(byName), accent: "#f0b232", icon: Crown },
      { label: "Admins", members: admins.sort(byName), accent: "#eb459e", icon: Shield },
      { label: "Members — Online", members: online.sort(byName), accent: undefined, icon: undefined },
      { label: "Members — Offline", members: offline.sort(byName), accent: undefined, icon: undefined },
    ].filter((s) => s.members.length > 0);
  }, [detail.members]);

  const voiceName = (channelId: number | null) =>
    channelId == null ? null : detail.channels.find((c) => c.id === channelId)?.name ?? null;

  return (
    <aside className="scrollbar-thin hidden h-full w-60 shrink-0 select-none overflow-y-auto bg-[#2b2d31] px-2 py-4 lg:block" aria-label="Members">
      {sections.map(({ label, members, accent, icon: Icon }) => (
        <div key={label} className="mb-4">
          <p className="mb-1 flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wide text-[#949ba4]">
            {Icon && <Icon className="h-3 w-3" style={{ color: accent }} strokeWidth={2.5} />}
            {label} — {members.length}
          </p>
          <ul className="space-y-[2px]">
            {members.map((m) => {
              const offline = isOffline(m);
              return (
                <li key={m.id}>
                  <button
                    onClick={() => onShowProfile(m.id)}
                    className="group flex w-full items-center gap-2 rounded-md px-2 py-[6px] text-left transition hover:bg-[#35373c]"
                    aria-label={`View profile of ${m.displayName}`}
                  >
                    <Avatar name={m.displayName} hue={m.avatarHue} size={32} status={m.status} ringColor="#2b2d31" />
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate text-[15px] font-medium leading-tight ${
                          offline ? "text-[#6d6f78]" : accent ? "" : "text-[#b5bac1] group-hover:text-[#dbdee1]"
                        }`}
                        style={offline ? undefined : accent ? { color: accent } : undefined}
                      >
                        {m.displayName}
                      </span>
                      {m.customStatus && !offline && (
                        <span className="mt-0.5 block truncate text-[11px] leading-tight text-[#949ba4]">{m.customStatus}</span>
                      )}
                      {m.voiceChannelId != null && (
                        <span className="mt-0.5 flex items-center gap-1 text-[11px] leading-tight text-[#23a55a]">
                          <Volume2 className="h-3 w-3" /> {voiceName(m.voiceChannelId)}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </aside>
  );
}
