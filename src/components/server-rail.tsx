"use client";

import { Gamepad2, Coffee, Palette, Rocket, Sparkles, Star, Plus, type LucideIcon } from "lucide-react";
import type { ServerSummary } from "@/lib/types";

export const GLYPH_ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  gamepad: Gamepad2,
  coffee: Coffee,
  palette: Palette,
  rocket: Rocket,
  star: Star,
};

export default function ServerRail({
  servers,
  activeServerId,
  voiceServerId,
  onSelect,
  onAdd,
}: {
  servers: ServerSummary[];
  activeServerId: number | null;
  voiceServerId: number | null;
  onSelect: (id: number) => void;
  onAdd: () => void;
}) {
  return (
    <nav
      aria-label="Servers"
      className="scrollbar-thin flex h-full w-[74px] shrink-0 flex-col items-center gap-2 overflow-y-auto overflow-x-visible bg-[#1e1f22] py-3"
    >
      {servers.map((server) => {
        const Icon = GLYPH_ICONS[server.iconGlyph] ?? Sparkles;
        const active = server.id === activeServerId;
        const voiceHere = server.id === voiceServerId;
        return (
          <div key={server.id} className="group relative flex w-full items-center justify-center">
            {/* active / unread pill */}
            <span
              aria-hidden
              className={`server-pill absolute left-0 w-1 rounded-r-full bg-white ${
                active ? "h-10 opacity-100" : server.unread > 0 ? "h-5 opacity-100" : "h-0 opacity-0 group-hover:h-5 group-hover:opacity-100"
              }`}
            />
            <button
              onClick={() => onSelect(server.id)}
              aria-label={server.name}
              aria-current={active ? "true" : undefined}
              className={`server-icon relative grid h-12 w-12 place-items-center rounded-[50%] text-white outline-none ring-[#5865f2] transition-shadow focus-visible:ring-2 ${active ? "active" : ""}`}
              style={{
                background: `linear-gradient(150deg, hsl(${server.iconHue} 78% 62%) 0%, hsl(${(server.iconHue + 45) % 360} 70% 42%) 100%)`,
                boxShadow: "0 2px 6px rgba(0,0,0,0.4), inset 0 -3px 8px rgba(0,0,0,0.28)",
              }}
            >
              <Icon className="h-6 w-6 drop-shadow" strokeWidth={1.8} />
              {voiceHere && (
                <span
                  className="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full bg-[#23a55a] text-[8px] ring-2 ring-[#1e1f22]"
                  title="Voice connected"
                >
                  <svg viewBox="0 0 16 16" className="h-2.5 w-2.5 fill-white"><path d="M3 5.5v5h2.5l3 2.6V2.9L5.5 5.5H3z"/><path d="M11 5.2a3.4 3.4 0 010 5.6" stroke="#fff" strokeWidth="1.4" fill="none" strokeLinecap="round"/></svg>
                </span>
              )}
              {server.unread > 0 && (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full border-2 border-[#1e1f22] bg-[#f23f43] px-1 text-[10px] font-bold leading-none text-white">
                  {server.unread > 99 ? "99+" : server.unread}
                </span>
              )}
            </button>
            {/* tooltip */}
            <span
              role="tooltip"
              className="pointer-events-none absolute left-[calc(100%+10px)] z-50 whitespace-nowrap rounded-md bg-[#111214] px-3 py-1.5 text-[13px] font-semibold text-white opacity-0 shadow-xl transition-all duration-150 group-hover:translate-x-1 group-hover:opacity-100"
            >
              {server.name}
              {server.unread > 0 && <span className="ml-2 text-[#949ba4]">{server.unread} unread</span>}
            </span>
          </div>
        );
      })}

      {/* divider */}
      <div className="mx-auto h-0.5 w-8 rounded-full bg-[#35363c]" />

      {/* add server */}
      <div className="group relative flex w-full items-center justify-center">
        <button
          onClick={onAdd}
          aria-label="Add a server"
          className="server-icon grid h-12 w-12 place-items-center rounded-[50%] bg-[#2b2d31] text-[#23a55a] transition-colors hover:rounded-2xl hover:bg-[#23a55a] hover:text-white"
        >
          <Plus className="h-6 w-6" strokeWidth={2.2} />
        </button>
        <span
          role="tooltip"
          className="pointer-events-none absolute left-[calc(100%+10px)] z-50 whitespace-nowrap rounded-md bg-[#111214] px-3 py-1.5 text-[13px] font-semibold text-white opacity-0 shadow-xl transition-all duration-150 group-hover:translate-x-1 group-hover:opacity-100"
        >
          Add a Server
        </span>
      </div>
    </nav>
  );
}
