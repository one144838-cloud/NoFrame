export type SessionUserData = {
  id: number;
  username: string;
  displayName: string;
  email: string;
  avatarHue: number;
  status: string;
  customStatus: string | null;
  bio: string | null;
};

export type ServerSummary = {
  id: number;
  name: string;
  iconHue: number;
  iconGlyph: string;
  description: string | null;
  role: string;
  memberCount: number;
  unread: number;
};

export type ClientChannel = {
  id: number;
  name: string;
  type: "text" | "voice";
  category: string;
  topic: string | null;
  position: number;
  unread: number;
};

export type ClientMember = {
  id: number;
  username: string;
  displayName: string;
  avatarHue: number;
  status: string;
  customStatus: string | null;
  bio: string | null;
  role: "owner" | "admin" | "member";
  nickname: string | null;
  joinedAt: string;
  voiceChannelId: number | null;
  voiceMuted: boolean;
  voiceDeafened: boolean;
};

export type ServerDetail = {
  server: {
    id: number;
    name: string;
    description: string | null;
    iconHue: number;
    iconGlyph: string;
    ownerId: number;
    myRole: "owner" | "admin" | "member";
    createdAt: string;
  };
  channels: ClientChannel[];
  members: ClientMember[];
};

export type ClientMessage = {
  id: number;
  channelId: number;
  content: string;
  createdAt: string;
  editedAt: string | null;
  replyToId: number | null;
  replyTo: { id: number; authorName: string; content: string } | null;
  author: { id: number; username: string; displayName: string; avatarHue: number };
  reactions: { emoji: string; count: number; me: boolean }[];
};

export type ServerGlyph = "sparkles" | "gamepad" | "coffee" | "palette" | "rocket" | "star";
export const SERVER_GLYPHS: ServerGlyph[] = ["sparkles", "gamepad", "coffee", "palette", "rocket", "star"];
