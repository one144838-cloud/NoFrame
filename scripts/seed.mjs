// Seed script for Concord — run with: node scripts/seed.mjs
import pg from "pg";
import crypto from "node:crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import "dotenv/config";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) throw new Error("DATABASE_URL is required. Set it in .env or your shell.");
const client = new pg.Client({ connectionString: DATABASE_URL });
const db = drizzle(client);

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
};

const q = async (text, params = []) => {
  const chunks = text.split(/(\$\d+)/g).map((part) => {
    if (/^\$\d+$/.test(part)) return sql`${sql.param(params[Number(part.slice(1)) - 1])}`;
    return sql.raw(part);
  });
  return db.execute(sql.join(chunks, sql.raw("")));
};

async function main() {
  await client.connect();
  const reset = process.argv.includes("--reset");
  const existing = await q("SELECT COUNT(*)::int AS count FROM users");
  if (!reset && Number(existing.rows[0]?.count ?? 0) > 0) {
    console.log("Database already contains users — skipping seed. Use --reset to explicitly wipe and reseed.");
    await client.end();
    return;
  }
  if (reset) {
    console.log("Reset requested. Wiping existing data…");
    await q(`TRUNCATE users, sessions, servers, server_members, channels, messages, reactions, read_states, typing_states, voice_states RESTART IDENTITY CASCADE`);
  } else {
    console.log("Connected. Seeding empty database…");
  }

  const P = hashPassword("concord123");
  const users = [
    ["nova", "Nova", "nova@concord.app", P, 235, "online", "shipping v2.0 🚀", "Founder-mode. I built this place."],
    ["rin", "Rin", "rin@concord.app", P, 160, "online", null, "Pixel artist. Permanently between projects."],
    ["kilo", "Kilo", "kilo@concord.app", P, 20, "online", null, "Backend goblin."],
    ["mochi", "Mochi", "mochi@concord.app", P, 330, "idle", "brb snack", "professional cozy curator"],
    ["pixel", "Pixel", "pixel@concord.app", P, 280, "online", null, "game feel > everything"],
    ["jinx", "Jinx", "jinx@concord.app", P, 0, "dnd", "deep work til friday", "do not ping. yes, this means you."],
    ["sage", "Sage", "sage@concord.app", P, 140, "online", null, "docs or it didn't happen"],
    ["atlas", "Atlas", "atlas@concord.app", P, 40, "online", "optimizing", "performance enjoyer"],
    ["wren", "Wren", "wren@concord.app", P, 190, "idle", null, "photo walks & type specimens"],
    ["theo", "Theo", "theo@concord.app", P, 260, "invisible", null, null],
    ["mira", "Mira", "mira@concord.app", P, 310, "online", "designing, not chatting", "design director @ studio miro"],
    ["dash", "Dash", "dash@concord.app", P, 100, "offline", null, null],
    ["echo", "Echo", "echo@concord.app", P, 220, "online", null, "audio gremlin 🎛️"],
    ["fable", "Fable", "fable@concord.app", P, 60, "dnd", "dnd — writing sprint", "narrative designer"],
    ["sable", "Sable", "sable@concord.app", P, 350, "invisible", null, null],
    ["juno", "Juno", "juno@concord.app", P, 120, "online", "casual", "playtester #1"],
  ];
  const uid = {};
  for (const [username, displayName, email, pw, hue, status, customStatus, bio] of users) {
    const r = await q(
      `INSERT INTO users (username, display_name, email, password_hash, avatar_hue, status, custom_status, bio)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [username, displayName, email, pw, hue, status, customStatus, bio]
    );
    uid[username] = r.rows[0].id;
  }
  console.log("Users:", Object.keys(uid).length);

  const servers = [
    ["Nebula HQ", "The official home of the Nebula team — shipping Nebula UI v2.0", 235, "sparkles", uid.nova],
    ["Pixel Forge", "Indie game dev collective — build in public, ship on friday", 280, "gamepad", uid.nova],
    ["The Cozy Café", "low-fi chat for humans — rain sounds and soft opinions", 20, "coffee", uid.mochi],
    ["Awwwards Design Club", "design critique, inspo and typography nerdery", 335, "palette", uid.mira],
  ];
  const sid = [];
  for (const [name, description, iconHue, iconGlyph, ownerId] of servers) {
    const r = await q(
      `INSERT INTO servers (name, description, icon_hue, icon_glyph, owner_id) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [name, description, iconHue, iconGlyph, ownerId]
    );
    sid.push(r.rows[0].id);
  }
  const [NEBULA, PIXEL, CAFE, DESIGN] = sid;

  const member = async (serverId, username, role = "member", nickname = null) =>
    q(`INSERT INTO server_members (server_id, user_id, role, nickname) VALUES ($1,$2,$3,$4)`, [serverId, uid[username], role, nickname]);

  // Nebula HQ members
  await member(NEBULA, "nova", "owner");
  await member(NEBULA, "kilo", "admin");
  await member(NEBULA, "atlas", "admin");
  for (const u of ["rin", "mochi", "pixel", "jinx", "sage", "wren", "mira", "echo", "juno", "fable", "dash", "sable"]) await member(NEBULA, u);
  // Pixel Forge
  await member(PIXEL, "nova", "owner");
  await member(PIXEL, "kilo", "admin");
  for (const u of ["pixel", "jinx", "atlas", "echo", "dash", "juno", "fable"]) await member(PIXEL, u);
  // Cozy Café
  await member(CAFE, "mochi", "owner");
  await member(CAFE, "wren", "admin");
  for (const u of ["nova", "theo", "sable", "mira", "sage"]) await member(CAFE, u);
  // Design Club
  await member(DESIGN, "mira", "owner");
  await member(DESIGN, "rin", "admin");
  for (const u of ["nova", "pixel", "jinx", "wren"]) await member(DESIGN, u);

  const channel = async (serverId, name, type, category, position, topic = null) => {
    const r = await q(
      `INSERT INTO channels (server_id, name, type, category, position, topic) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [serverId, name, type, category, position, topic]
    );
    return r.rows[0].id;
  };

  // Nebula HQ channels
  const general = await channel(NEBULA, "general", "text", "TEXT CHANNELS", 0, "Team-wide chatter, launch updates & celebrations");
  const dev = await channel(NEBULA, "dev-chat", "text", "TEXT CHANNELS", 1, "Engineering — incidents, reviews, deploys");
  const memes = await channel(NEBULA, "memes", "text", "TEXT CHANNELS", 2, "certified bangers only");
  const announce = await channel(NEBULA, "announcements", "text", "INFORMATION", -1, "Official Nebula updates — read-only-ish");
  const lounge = await channel(NEBULA, "Lounge", "voice", "VOICE", 0, null);
  const focus = await channel(NEBULA, "Focus Room", "voice", "VOICE", 1, null);
  // Pixel Forge
  const devlog = await channel(PIXEL, "dev-log", "text", "STUDIO", 0, "Daily progress — show what you shipped");
  const art = await channel(PIXEL, "art-pipeline", "text", "STUDIO", 1, "Sprites, shaders, mixamo fights");
  const working = await channel(PIXEL, "Working Session", "voice", "VOICE", 0, null);
  // Cozy Café
  const cafeGen = await channel(CAFE, "general", "text", "LOUNGE", 0, "pull up a chair");
  const books = await channel(CAFE, "book-nook", "text", "LOUNGE", 1, "currently reading threads");
  const music = await channel(CAFE, "music", "text", "LOUNGE", 2, "what are you listening to?");
  const fireplace = await channel(CAFE, "Fireplace 🔥", "voice", "VOICE", 0, null);
  // Design Club
  const feedback = await channel(DESIGN, "feedback", "text", "CRIT", 0, "post your work, get roasted (lovingly)");
  const inspo = await channel(DESIGN, "inspiration", "text", "CRIT", 1, "references & moodboards");
  const typeNerds = await channel(DESIGN, "type-nerds", "text", "CRIT", 2, "variable fonts, ligatures, the works");
  const critCall = await channel(DESIGN, "Critique Call", "voice", "VOICE", 0, null);

  const now = Date.now();
  const msg = async (channelId, username, content, minutesAgo, replyToId = null) => {
    const ts = new Date(now - minutesAgo * 60_000).toISOString();
    const r = await q(
      `INSERT INTO messages (channel_id, author_id, content, reply_to_id, created_at) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [channelId, uid[username], content, replyToId, ts]
    );
    return r.rows[0].id;
  };
  const react = (messageId, username, emoji) =>
    q(`INSERT INTO reactions (message_id, user_id, emoji) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [messageId, uid[username], emoji]);

  // ---------- NEBULA #announcements ----------
  await msg(announce, "nova", "**Nebula UI v2.0** ships friday at 15:00 UTC. Build freeze starts wednesday EOD — no non-critical merges after that. You've all been incredible. 🚀", 2880);
  await msg(announce, "nova", "Reminder: the **design system migration** is mandatory for all new work starting monday. Legacy `@nebula/ui` is officially deprecated.", 1560);

  // ---------- NEBULA #general ----------
  await msg(general, "sage", "ok since the v2.0 countdown is on: what is everyone's friday hype song. go.", 1500);
  await msg(general, "echo", "Interstellar soundtrack blasting on repeat. my neighbors know.", 1490);
  await msg(general, "juno", "cant hold us. do NOT judge this choice", 1485);
  await react((await q(`SELECT id FROM messages WHERE channel_id=$1 AND author_id=$2 ORDER BY id DESC LIMIT 1`, [general, uid.juno])).rows[0].id, "mochi", "😂");
  await msg(general, "mira", "mira's rule: the launch party playlist must contain at least 3 songs from 2008 or I riot", 1440);
  await react((await q(`SELECT id FROM messages WHERE channel_id=$1 AND author_id=$2 ORDER BY id DESC LIMIT 1`, [general, uid.mira])).rows[0].id, "juno", "🔥");
  await msg(general, "kilo", "the staging deploy from last night is stable. 99.2% error-free. i am so tired", 1300);
  await msg(general, "nova", "everyone who worked on the migration: standup at 10:30 instead of 9 tomorrow. sleep in (a little)", 1250);
  await msg(general, "atlas", "lcp down 340ms. the lazy-loading win was bigger than modeled", 900);
  await react((await q(`SELECT id FROM messages WHERE channel_id=$1 AND author_id=$2 ORDER BY id DESC LIMIT 1`, [general, uid.atlas])).rows[0].id, "nova", "🚀");
  await msg(general, "atlas", "(measured on p75 across 40k sessions, before anyone asks)", 899);
  await msg(general, "rin", "the new empty states illustrated themselves today, i just supervise", 400);
  await msg(general, "wren", "shot from my walk this morning — honestly it matches the v2 vibe perfectly", 300);
  await msg(general, "wren", "https://images.pexels.com/photos/7555429/pexels-photo-7555429.jpeg?auto=compress&cs=tinysrgb&w=1200", 299);
  await msg(general, "mochi", "wren i will be stealing this for the launch keynote backdrop, crediting you obviously", 250);
  await msg(general, "fable", "changelog draft is in notion. 47 entries. we did a LOT this cycle", 120);
  await msg(general, "nova", "launch checklist is green except legal sign-off. holding at 95%. almost there 🙏", 45);
  await msg(general, "juno", "is it friday yet", 12);
  await msg(general, "echo", "technically it's thursday where we all are", 11);

  // ---------- NEBULA #dev-chat ----------
  await msg(dev, "jinx", "p0 yesterday: connection pool exhaustion on the replica. root cause was a migration holding `ACCESS EXCLUSIVE` for 4s. added it to the runbook", 1700);
  await msg(dev, "kilo", "hotfix merged. we're now using `CREATE INDEX CONCURRENTLY` everywhere, obviously", 1650);
  await msg(dev, "nova", "incident review moved to 14:00 today btw — bring your theories", 1600);
  await msg(dev, "atlas", "rolled out the query planner hint for the search endpoint. p99 went from 890ms → 210ms. postgres is a game engine honestly", 1100);
  await react((await q(`SELECT id FROM messages WHERE channel_id=$1 AND author_id=$2 ORDER BY id DESC LIMIT 1`, [dev, uid.atlas])).rows[0].id, "kilo", "🚀");
  await msg(dev, "kilo", "code review request: the new retry logic for webhooks\n```\nasync function deliver(event, attempt = 1) {\n  const res = await fetch(event.url, {\n    method: 'POST',\n    body: JSON.stringify(event),\n    signal: AbortSignal.timeout(8000),\n  });\n  if (!res.ok && attempt < 5) {\n    await sleep(2 ** attempt * 1000 + jitter());\n    return deliver(event, attempt + 1);\n  }\n  return res;\n}\n```\nfeedback welcome on the backoff curve", 800);
  await msg(dev, "atlas", "looks solid. one nit: cap the total elapsed time so a dead endpoint doesn't hold a worker for 2^5s", 750, null);
  await msg(dev, "kilo", "good call, added a 60s deadline. pushing in 10", 700);
  await msg(dev, "sage", "documenting the webhook retry semantics now — should go out with friday's changelog", 500);
  await msg(dev, "nova", "v2.0 rc2 build is 118. if rc2 soaks clean through tonight we tag tomorrow morning 🤞", 95);

  // ---------- NEBULA #memes ----------
  await msg(memes, "juno", "my battlestation after the v2.0 crunch. worth it.", 3000);
  await msg(memes, "juno", "https://images.pexels.com/photos/9794458/pexels-photo-9794458.jpeg?auto=compress&cs=tinysrgb&w=1200", 2999);
  await react((await q(`SELECT id FROM messages WHERE channel_id=$1 AND author_id=$2 ORDER BY id DESC LIMIT 1 OFFSET 1`, [memes, uid.juno])).rows[0].id, "echo", "😂");
  await react((await q(`SELECT id FROM messages WHERE channel_id=$1 AND author_id=$2 ORDER BY id DESC LIMIT 1 OFFSET 1`, [memes, uid.juno])).rows[0].id, "mira", "🔥");
  await msg(memes, "dash", "\"it's a 5 minute build\" — the build, 40 minutes later", 2800);
  await react((await q(`SELECT id FROM messages WHERE channel_id=$1 AND author_id=$2 ORDER BY id DESC LIMIT 1`, [memes, uid.dash])).rows[0].id, "kilo", "😭");
  await msg(memes, "pixel", "frontend moment: it works on my machine. ship the machine", 2400);
  await react((await q(`SELECT id FROM messages WHERE channel_id=$1 AND author_id=$2 ORDER BY id DESC LIMIT 1`, [memes, uid.pixel])).rows[0].id, "atlas", "😂");
  await msg(memes, "echo", "name three javascript types without saying 'undefined'", 1800);
  await msg(memes, "kilo", "string number boolean", 1795, null);
  await msg(memes, "echo", "wrong, those are the only three you can actually trust", 1790);

  // ---------- PIXEL FORGE #dev-log ----------
  await msg(devlog, "pixel", "day 41: dash rollout FINALLY feels weighty. tuned the gravity against the jump arc for two evenings straight. worth every jitter frame", 2000);
  await react((await q(`SELECT id FROM messages WHERE channel_id=$1 AND author_id=$2 ORDER BY id DESC LIMIT 1`, [devlog, uid.pixel])).rows[0].id, "jinx", "🔥");
  await msg(devlog, "jinx", "the boss arena camera shake is subtle now, not earthquake. ship it", 1800);
  await msg(devlog, "juno", "playtested the new movement build for 3 hours and lost the run to the crusher room again. no notes. 10/10", 1500);
  await msg(devlog, "fable", "codex entries for the lantern keeper line are done. the tragedy is checked in", 1000);
  await msg(devlog, "atlas", "profiled the physics step — was running at 240hz on M-series for no reason. now fixed timestep 120hz, cpu headroom gained", 600);
  await msg(devlog, "echo", "new footstep mix: grass has weight now. sand dissolves. stone rings. send screenshots of your best speedrun lines", 180);
  await msg(devlog, "pixel", "build 0.9.4-rc uploaded for the friday showcase. patch notes are human-written for once", 25);

  // ---------- PIXEL FORGE #art-pipeline ----------
  await msg(art, "pixel", "palette pass on the sunken market: brought the teal saturation down 15% so the lantern oranges pop. before/after in the figma", 1200);
  await msg(art, "echo", "mixamo retargeting the lantern keeper idle — fingers crossed it doesn't do the jazz hands thing again", 700);

  // ---------- COZY CAFÉ #general ----------
  await msg(cafeGen, "mochi", "rain all day in lisbon and the café playlist is 90% boards of canada. correct behavior.", 900);
  await msg(cafeGen, "wren", "hot take: the café literally does not allow bad takes. house rules", 880);
  await react((await q(`SELECT id FROM messages WHERE channel_id=$1 AND author_id=$2 ORDER BY id DESC LIMIT 1`, [cafeGen, uid.wren])).rows[0].id, "mochi", "❤️");
  await msg(cafeGen, "sage", "current status: rereading the same paragraph about tudor plumbing for the fourth time. rain is winning", 500);
  await msg(cafeGen, "theo", "anyone else hear that thunder and just immediately want soup", 300);
  await react((await q(`SELECT id FROM messages WHERE channel_id=$1 AND author_id=$2 ORDER BY id DESC LIMIT 1`, [cafeGen, uid.theo])).rows[0].id, "wren", "🍲");

  // ---------- COZY CAFÉ #book-nook ----------
  await msg(books, "mochi", "currently reading: Piranesi. if you haven't and you love mystery + kindness you have been warned", 700);
  await msg(books, "sage", "adding it to the list. also Piranesi people, festival of the… you know what, no spoilers in this channel, house rules", 650);

  // ---------- COZY CAFÉ #music ----------
  await msg(music, "echo", "today's rotation: Boards of Canada → Tycho → lo-fi rain. a perfect gradient into sleep", 400);

  // ---------- DESIGN CLUB #feedback ----------
  await msg(feedback, "pixel", "honest crit wanted: new landing hero — full-bleed 3D render, headline over the fold, CTA bottom-left. or too much?", 1300);
  await msg(feedback, "mira", "full-bleed 3D is fine, but headline contrast against the render will be the whole battle. sample the pixels behind the text and force the ink to pass AA on every frame", 1250);
  await msg(feedback, "rin", "+1 to mira. also bottom-left CTA is a brave choice, i support it emotionally but my eye says bottom-center", 1200);

  // ---------- DESIGN CLUB #inspiration ----------
  await msg(inspo, "wren", "this skyline is the palette we've been chasing for the rebrand — that cloud-burn orange against the indigo towers", 1000);
  await msg(inspo, "wren", "https://images.pexels.com/photos/36985230/pexels-photo-36985230.jpeg?auto=compress&cs=tinysrgb&w=1200", 999);
  await react((await q(`SELECT id FROM messages WHERE channel_id=$1 AND author_id=$2 ORDER BY id DESC LIMIT 1 OFFSET 1`, [inspo, uid.wren])).rows[0].id, "mira", "❤️");
  await msg(inspo, "mira", "references board updated with this + 14 others. the mood is officially 'dusk metropolis'", 800);

  // ---------- DESIGN CLUB #type-nerds ----------
  await msg(typeNerds, "mira", "hot take: every brand site in 2026 needs one moment of ridiculous type confidence. one. serif headline, 12 degrees italic, go home", 600);
  await msg(typeNerds, "rin", "fraunces italic at 144pt with -2 tracking and i'll die happy", 550);

  // ---------- Voice presence ----------
  await q(`INSERT INTO voice_states (user_id, channel_id, muted, deafened) VALUES ($1,$2,false,false)`, [uid.kilo, lounge]);
  await q(`INSERT INTO voice_states (user_id, channel_id, muted, deafened) VALUES ($1,$2,false,false)`, [uid.echo, lounge]);
  await q(`INSERT INTO voice_states (user_id, channel_id, muted, deafened) VALUES ($1,$2,true,false)`, [uid.mochi, fireplace]);
  await q(`INSERT INTO voice_states (user_id, channel_id, muted, deafened) VALUES ($1,$2,true,false)`, [uid.mira, critCall]);

  // ---------- Read states for the demo user (nova) ----------
  const allChannels = [announce, general, dev, memes, lounge, focus, devlog, art, working, cafeGen, books, music, fireplace, feedback, inspo, typeNerds, critCall];
  for (const ch of allChannels) {
    await q(`INSERT INTO read_states (user_id, channel_id, last_read_at) VALUES ($1,$2, now()) ON CONFLICT DO NOTHING`, [uid.nova, ch]);
  }
  // Two stale channels → unread badges for Nova
  await q(`UPDATE read_states SET last_read_at = now() - interval '3 hours' WHERE user_id=$1 AND channel_id=$2`, [uid.nova, general]);
  await q(`UPDATE read_states SET last_read_at = now() - interval '1 hour' WHERE user_id=$1 AND channel_id=$2`, [uid.nova, devlog]);

  console.log("Seed complete ✔");
  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
