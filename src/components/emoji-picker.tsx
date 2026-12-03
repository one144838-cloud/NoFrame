"use client";

import { useEffect, useRef, useState } from "react";
import { Smile, Search, X } from "lucide-react";

const KEYWORDS: Record<string, string> = {
  "🔥": "fire hot flame", "❤️": "love heart red", "😂": "laugh lol tears", "👍": "thumbs up yes ok", "🙏": "please thanks pray",
  "🚀": "rocket ship launch space", "😭": "cry sob tears sad", "💯": "hundred perfect 100", "✨": "sparkles shine stars", "👀": "eyes look see",
  "😍": "love heart eyes", "🤣": "rofl laugh floor", "💀": "skull dead dying", "🎉": "party tada celebration", "👏": "clap applause",
  "😅": "sweat laugh nervous", "😀": "grin happy smile", "😁": "grin beam", "😃": "smile happy", "😄": "smile happy",
  "😆": "laugh squint", "🥹": "proud tears hold", "😉": "wink", "😊": "blush smile", "🙂": "slight smile",
  "🙃": "upside down", "😌": "relieved peaceful", "🥰": "love smile hearts", "😘": "kiss", "😜": "tongue wink playful",
  "🤪": "crazy zany", "😝": "tongue squint", "🤑": "money rich", "🤗": "hug", "🫣": "peek hide",
  "🤔": "think hmm", "🫡": "salute yes sir", "🤫": "shh quiet", "🤭": "oops giggle", "🥱": "yawn tired",
  "😴": "sleep zzz", "😎": "cool sunglasses", "🤓": "nerd geek", "🧐": "monocle inspect", "😈": "devil mischief",
  "🫥": "dotted face invisible", "😐": "neutral", "😑": "expressionless", "😶": "no mouth", "🙄": "eye roll",
  "😏": "smirk", "👎": "thumbs down no", "👌": "ok perfect", "✌️": "peace victory", "🤞": "fingers crossed luck",
  "🤟": "love you gesture", "🤘": "rock horns metal", "🤙": "call me", "👈": "point left", "👉": "point right",
  "👆": "point up", "👇": "point down", "☝️": "point up one", "🙌": "raise hands praise", "🫶": "heart hands",
  "💪": "muscle strong flex", "🤝": "handshake deal", "✊": "fist power", "👊": "punch fist bump", "🫰": "finger heart",
  "🖐️": "hand five", "👋": "wave hi bye", "🫵": "point you", "💅": "nails fabulous",
  "🧡": "orange heart", "💛": "yellow heart", "💚": "green heart", "💙": "blue heart", "💜": "purple heart",
  "🖤": "black heart", "🤍": "white heart", "🤎": "brown heart", "💔": "broken heart", "❣️": "exclamation heart",
  "💕": "two hearts", "💞": "revolving hearts", "💓": "heartbeat", "💗": "growing heart", "💖": "sparkling heart",
  "⭐": "star", "🌟": "glowing star", "💫": "dizzy star", "🌈": "rainbow", "☀️": "sun",
  "🌙": "moon night", "☁️": "cloud", "⚡": "lightning zap", "🌊": "wave ocean", "🍀": "clover luck",
  "🛸": "ufo alien", "🎮": "game controller", "🕹️": "joystick arcade", "💻": "laptop code", "🖥️": "desktop monitor",
  "⌨️": "keyboard", "🖱️": "mouse", "🎧": "headphones music", "🎤": "mic sing", "🎸": "guitar rock",
  "🎵": "music note", "🎶": "music notes", "📀": "dvd disc", "📌": "pin", "📎": "paperclip attach",
  "🧠": "brain smart", "☕": "coffee", "🍵": "tea", "🍕": "pizza", "🍔": "burger",
  "🌮": "taco", "🍣": "sushi", "🍜": "ramen noodles", "🍩": "donut", "🧋": "boba bubble tea",
  "🍺": "beer", "🍷": "wine", "🥑": "avocado", "🍓": "strawberry", "🎂": "birthday cake",
  "🏆": "trophy win", "🎈": "balloon party", "🎁": "gift present",
};

const CATEGORIES: { name: string; emojis: string[] }[] = [
  {
    name: "Frequent",
    emojis: ["🔥", "❤️", "😂", "👍", "🙏", "🚀", "😭", "💯", "✨", "👀", "😍", "🤣", "💀", "🎉", "👏", "😅"],
  },
  {
    name: "Smileys",
    emojis: ["😀", "😁", "😂", "🤣", "😃", "😄", "😅", "😆", "🥹", "😉", "😊", "🙂", "🙃", "😉", "😌", "😍", "🥰", "😘", "😜", "🤪", "😝", "🤑", "🤗", "🫣", "🤔", "🫡", "🤫", "🤭", "🥱", "😴", "😎", "🤓", "🧐", "😈", "🫥", "😐", "😑", "😶", "🙄", "😏"],
  },
  {
    name: "Gestures",
    emojis: ["👍", "👎", "👌", "✌️", "🤞", "🤟", "🤘", "🤙", "👈", "👉", "👆", "👇", "☝️", "🙌", "🫶", "👏", "🙏", "💪", "🤝", "✊", "👊", "🫰", "🖐️", "👋", "🫵", "💅"],
  },
  {
    name: "Hearts & Vibes",
    emojis: ["❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎", "💔", "❣️", "💕", "💞", "💓", "💗", "💖", "✨", "⭐", "🌟", "💫", "🌈", "☀️", "🌙", "☁️", "🔥", "⚡", "🌊", "🍀"],
  },
  {
    name: "Objects & Food",
    emojis: ["🚀", "🛸", "🎮", "🕹️", "💻", "🖥️", "⌨️", "🖱️", "🎧", "🎤", "🎸", "🎵", "🎶", "📀", "📌", "📎", "🧠", "☕", "🍵", "🍕", "🍔", "🌮", "🍣", "🍜", "🍩", "🧋", "🍺", "🍷", "🥑", "🍓", "🎂", "🏆", "🎉", "🎈", "🎁", "🕹️"],
  },
];

export default function EmojiPicker({
  onPick,
  onClose,
  title = "Pick an emoji",
  placement = "up",
}: {
  onPick: (emoji: string) => void;
  onClose?: () => void;
  title?: string;
  placement?: "up" | "down";
}) {
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose?.();
    }
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, [onClose]);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? [
        {
          name: "Results",
          emojis: [...new Set(CATEGORIES.flatMap((c) => c.emojis))].filter((e) =>
            (KEYWORDS[e] ?? "").toLowerCase().includes(q)
          ),
        },
      ].filter((c) => c.emojis.length)
    : CATEGORIES;

  return (
    <div
      ref={ref}
      className={`absolute z-50 w-[300px] overflow-hidden rounded-xl border border-black/40 bg-[#2b2d31] shadow-[0_12px_40px_rgba(0,0,0,0.55)] ${
        placement === "up" ? "bottom-full mb-2" : "top-full mt-2"
      } right-0`}
      role="dialog"
      aria-label={title}
    >
      <div className="flex items-center gap-2 border-b border-black/30 px-3 py-2">
        <Smile className="h-4 w-4 shrink-0 text-[#949ba4]" />
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6d6f78]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search emojis…"
            autoFocus
            className="w-full rounded-md bg-[#1e1f22] py-1.5 pl-7 pr-7 text-[12px] text-[#dbdee1] outline-none placeholder:text-[#6d6f78]"
          />
          {query && (
            <button onClick={() => setQuery("")} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#949ba4] hover:text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
      <div className="scrollbar-thin max-h-64 overflow-y-auto p-2">
        {filtered.map((cat) => (
          <div key={cat.name} className="mb-1">
            <p className="px-1 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-[#949ba4]">{cat.name}</p>
            <div className="grid grid-cols-8 gap-0.5">
              {cat.emojis.map((e, i) => (
                <button
                  key={`${cat.name}-${i}`}
                  onClick={() => onPick(e)}
                  className="grid h-8 w-8 place-items-center rounded-md text-[19px] leading-none transition hover:scale-125 hover:bg-[#383a40]"
                  aria-label={`React with ${e}`}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="border-t border-black/30 px-3 py-1.5 text-[10px] text-[#6d6f78]">Pick an emoji — it lands on the message instantly</p>
    </div>
  );
}
