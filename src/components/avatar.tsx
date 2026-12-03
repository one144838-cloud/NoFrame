import { CSSProperties } from "react";

export const STATUS_COLORS: Record<string, string> = {
  online: "#23a55a",
  idle: "#f0b232",
  dnd: "#f23f43",
  offline: "#80848e",
  invisible: "#80848e",
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function Avatar({
  name,
  hue,
  size,
  status,
  ringColor = "#2b2d31",
  square = false,
  className = "",
  style,
}: {
  name: string;
  hue: number;
  size: number;
  status?: string | null;
  ringColor?: string;
  square?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const gradient = `linear-gradient(145deg, hsl(${hue} 78% 64%) 0%, hsl(${(hue + 45) % 360} 68% 45%) 100%)`;
  const dot = Math.max(10, Math.round(size * 0.3));
  const showDot = !!status;
  return (
    <div
      className={`relative inline-grid shrink-0 place-items-center select-none ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: square ? size * 0.28 : "50%",
        background: gradient,
        boxShadow: "inset 0 -2px 6px rgba(0,0,0,0.25), 0 1px 2px rgba(0,0,0,0.3)",
        ...style,
      }}
      aria-hidden
    >
      <span
        className="font-bold text-white/95"
        style={{ fontSize: Math.round(size * 0.4), letterSpacing: "-0.02em", textShadow: "0 1px 2px rgba(0,0,0,0.35)" }}
      >
        {initials(name)}
      </span>
      {showDot && (
        <span
          className="absolute rounded-full"
          style={{
            width: dot,
            height: dot,
            bottom: square ? -dot * 0.12 : -dot * 0.08,
            right: square ? -dot * 0.12 : -dot * 0.08,
            background: STATUS_COLORS[status ?? "offline"] ?? STATUS_COLORS.offline,
            border: `${Math.max(2, Math.round(dot / 4.2))}px solid ${ringColor}`,
          }}
        />
      )}
    </div>
  );
}
