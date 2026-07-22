import express from "express";
import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

const PORT = process.env.PORT || 3055;

// Simple JSON Database
const DB_FILE = join(__dirname, "database.json");
interface DBData {
  leaderboard: { username: string; gold: number; date: string }[];
  dailyChallenges: { id: string; desc: string; target: number; reward: number }[];
}
let db: DBData = {
  leaderboard: [
    { username: "Captain Jack", gold: 1250, date: "2026-07-20" },
    { username: "Blackbeard", gold: 980, date: "2026-07-21" },
    { username: "Anne Bonny", gold: 850, date: "2026-07-22" }
  ],
  dailyChallenges: [
    { id: "open_5", desc: "Open 5 chests in any match", target: 5, reward: 75 },
    { id: "gold_200", desc: "Collect 200g in a single match", target: 200, reward: 50 },
    { id: "avoid_traps", desc: "Finish a match without being trapped", target: 1, reward: 100 },
    { id: "use_bomb", desc: "Blow open 3 chests with a single Bomb", target: 3, reward: 80 },
    { id: "claim_relic", desc: "Claim the Ancient Relic in a match", target: 1, reward: 150 },
  ]
};

if (fs.existsSync(DB_FILE)) {
  try { db = JSON.parse(fs.readFileSync(DB_FILE, "utf-8")); }
  catch (e) { console.error("DB read error, using defaults", e); }
}
function saveDB() {
  try { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }
  catch (e) { console.error("DB save error", e); }
}

app.use(express.static(join(__dirname, "dist")));
app.use(express.json());

app.get("/api/leaderboard", (_req, res) => res.json(db.leaderboard));
app.post("/api/leaderboard", (req, res) => {
  const { username, gold } = req.body;
  if (username && typeof gold === "number") {
    db.leaderboard.push({ username, gold, date: new Date().toISOString().split("T")[0] });
    db.leaderboard.sort((a, b) => b.gold - a.gold);
    db.leaderboard = db.leaderboard.slice(0, 10);
    saveDB();
  }
  res.json(db.leaderboard);
});
app.get("/api/challenges", (_req, res) => res.json(db.dailyChallenges));

// ─────────────────────────────────────────────────────────────────────────────
// Type Definitions
// ─────────────────────────────────────────────────────────────────────────────

type ItemType =
  | "compass"   // shows dashed line to nearest chest
  | "boots"     // +speed 10s
  | "shield"    // absorb 1 spike/trap hit
  | "bomb"      // blast-open nearby chests
  | "lantern"   // reveals hidden/fake chests in radius for 15s
  | "ghost"     // invisible to other players for 8s
  | "rum"       // random: speed OR stun self (50/50 chance)
  | "map"       // marks exact location of the nearest Gold chest with a ping
  | "magnet"    // auto-collects items within 4 tiles for 10s
  | "anchor";   // throw: slows nearest enemy for 5s

type ChestType = "normal" | "gold" | "ancient" | "trap" | "fake" | "cursed";

interface Player {
  id: string;
  username: string;
  x: number; y: number;
  skin: string; hat: string; pet: string;
  gold: number;
  speed: number;
  bootsTimer: number;
  magnetTimer: number;
  ghostTimer: number;
  hasShield: boolean;
  isStunned: boolean; stunTimer: number;
  isCursed: boolean;  curseTimer: number;   // cursed: -2g every 2s
  chestsOpened: number;
  trapsAvoided: number; // incremented when match ends without trap
  relicHeld: boolean;
  activePuzzleId: string | null;
  ws: WebSocket;
}

interface Chest {
  id: string;
  x: number; y: number;
  type: ChestType;
  isLocked: boolean;
  isHidden: boolean;   // only revealed by lantern
  value: number;
  puzzleType: string;  // pre-assigned puzzle for this chest
}

interface Item {
  id: string;
  x: number; y: number;
  type: ItemType;
}

interface SpikeTrap {
  id: string;
  x: number; y: number;
  isExtended: boolean;
  toggleCooldown: number;
  toggleInterval: number;
}

interface Relic {
  x: number; y: number;
  holderId: string | null;   // player currently holding it
  value: number;             // gold per second while held
}

type ObjectiveType = "hold_relic" | "open_most" | "gold_rush";
interface Objective {
  type: ObjectiveType;
  desc: string;
  bonusGold: number;
  completed: boolean;
  completedBy: string | null;
}

interface Lobby {
  id: string;
  isPrivate: boolean;
  players: Map<string, Player>;
  chests: Chest[];
  items: Item[];
  spikes: SpikeTrap[];
  relic: Relic | null;
  objective: Objective;
  status: "waiting" | "playing" | "finished";
  timer: number;
  mapSeed: number;
}

const lobbies = new Map<string, Lobby>();

// ─────────────────────────────────────────────────────────────────────────────
// Puzzle assignment pool
// ─────────────────────────────────────────────────────────────────────────────
const PUZZLE_POOL = ["timing", "memory", "sequence", "cannon", "safecracker", "whack", "ropebridge", "wordscramble"];

function randPuzzle() { return PUZZLE_POOL[Math.floor(Math.random() * PUZZLE_POOL.length)]; }

// ─────────────────────────────────────────────────────────────────────────────
// Random Objective generator
// ─────────────────────────────────────────────────────────────────────────────
function pickObjective(): Objective {
  const opts: Objective[] = [
    { type: "hold_relic", desc: "Claim the Ancient Relic — hold it for 30s to earn 90 bonus gold!", bonusGold: 90, completed: false, completedBy: null },
    { type: "open_most", desc: "Open the most chests before time expires — bonus 75 gold for the leader!", bonusGold: 75, completed: false, completedBy: null },
    { type: "gold_rush", desc: "Gold Rush! All chest rewards doubled for the next 60 seconds!", bonusGold: 0, completed: false, completedBy: null },
  ];
  return opts[Math.floor(Math.random() * opts.length)];
}

// ─────────────────────────────────────────────────────────────────────────────
// Map Object Generation
// ─────────────────────────────────────────────────────────────────────────────
function generateMapObjects(lobby: Lobby) {
  lobby.chests = [];
  lobby.items  = [];
  lobby.spikes = [];

  const chestTypes: ChestType[] = ["normal", "normal", "normal", "gold", "gold", "ancient", "trap", "fake", "cursed"];
  for (let i = 0; i < 12; i++) {
    const type = chestTypes[Math.floor(Math.random() * chestTypes.length)];
    lobby.chests.push({
      id: `chest_${i}_${Date.now()}`,
      x: Math.floor(Math.random() * 26) + 3,
      y: Math.floor(Math.random() * 26) + 3,
      type,
      isLocked: true,
      isHidden: type === "fake" && Math.random() > 0.5,
      value: type === "gold" ? 80
           : type === "ancient" ? 130
           : type === "normal"  ? 30
           : type === "trap"    ? -25
           : type === "cursed"  ? 20
           : 0,
      puzzleType: randPuzzle()
    });
  }

  // Spawn 10 diverse items
  const itemTypes: ItemType[] = ["compass", "boots", "shield", "bomb", "lantern", "ghost", "rum", "map", "magnet", "anchor"];
  for (let i = 0; i < 10; i++) {
    lobby.items.push({
      id: `item_${i}_${Date.now()}`,
      x: Math.floor(Math.random() * 26) + 3,
      y: Math.floor(Math.random() * 26) + 3,
      type: itemTypes[i % itemTypes.length]
    });
  }

  // Spawn 10 spike traps with independent toggle timers
  for (let i = 0; i < 10; i++) {
    const interval = 40 + Math.floor(Math.random() * 60); // 2-5 seconds at 20Hz
    lobby.spikes.push({
      id: `spike_${i}`,
      x: Math.floor(Math.random() * 24) + 4,
      y: Math.floor(Math.random() * 24) + 4,
      isExtended: i % 2 === 0,
      toggleInterval: interval,
      toggleCooldown: Math.floor(Math.random() * interval)
    });
  }

  // Place Relic for hold_relic objective
  if (lobby.objective.type === "hold_relic") {
    lobby.relic = {
      x: Math.floor(Math.random() * 20) + 6,
      y: Math.floor(Math.random() * 20) + 6,
      holderId: null,
      value: 5 // gold per second while holding
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Serialisers (strip internal server fields before sending to clients)
// ─────────────────────────────────────────────────────────────────────────────
function serSpikes(spikes: SpikeTrap[]) {
  return spikes.map(s => ({ id: s.id, x: s.x, y: s.y, isExtended: s.isExtended }));
}
function serChests(chests: Chest[], showHidden = false) {
  return chests.filter(c => showHidden || !c.isHidden).map(c => ({
    id: c.id, x: c.x, y: c.y, type: c.type, isLocked: c.isLocked, value: c.value, puzzleType: c.puzzleType
  }));
}

// ─────────────────────────────────────────────────────────────────────────────
// Broadcast helpers
// ─────────────────────────────────────────────────────────────────────────────
function broadcastToLobby(lobby: Lobby, msg: object) {
  const data = JSON.stringify(msg);
  lobby.players.forEach(p => {
    if (p.ws.readyState === WebSocket.OPEN) p.ws.send(data);
  });
}
function sendTo(player: Player, msg: object) {
  if (player.ws.readyState === WebSocket.OPEN) player.ws.send(JSON.stringify(msg));
}

// ─────────────────────────────────────────────────────────────────────────────
// Game Tick – 20Hz
// ─────────────────────────────────────────────────────────────────────────────
setInterval(() => {
  lobbies.forEach((lobby) => {
    if (lobby.status !== "playing") return;

    lobby.players.forEach((player) => {
      // ── Boot / magnet / ghost / curse timers ──
      if (player.bootsTimer > 0) {
        player.bootsTimer = Math.max(0, player.bootsTimer - 0.05);
        player.speed = player.bootsTimer > 0 ? 13 : 7;
      }
      if (player.magnetTimer > 0) player.magnetTimer = Math.max(0, player.magnetTimer - 0.05);
      if (player.ghostTimer   > 0) player.ghostTimer  = Math.max(0, player.ghostTimer  - 0.05);
      if (player.isStunned) {
        player.stunTimer = Math.max(0, player.stunTimer - 0.05);
        if (player.stunTimer === 0) player.isStunned = false;
      }
      if (player.isCursed) {
        player.curseTimer = Math.max(0, player.curseTimer - 0.05);
        if (player.curseTimer === 0) player.isCursed = false;
      }

      // ── Item pickup collision ──
      lobby.items.forEach((item, idx) => {
        const dist = Math.hypot(player.x - item.x, player.y - item.y);
        const pickupRadius = player.magnetTimer > 0 ? 4.0 : 1.2;
        if (dist < pickupRadius) {
          lobby.items.splice(idx, 1);
          broadcastToLobby(lobby, { type: "ITEM_REMOVED", id: item.id });
          sendTo(player, { type: "ITEM_COLLECTED", itemType: item.type });
        }
      });

      // ── Relic pickup / passive gold ──
      if (lobby.relic && !lobby.relic.holderId) {
        const dist = Math.hypot(player.x - lobby.relic.x, player.y - lobby.relic.y);
        if (dist < 1.5 && !player.isStunned) {
          lobby.relic.holderId = player.id;
          player.relicHeld = true;
          broadcastToLobby(lobby, { type: "RELIC_PICKED_UP", playerId: player.id, relic: lobby.relic });
        }
      }
      if (lobby.relic?.holderId === player.id) {
        // Passive gold trickle while holding
        if (Math.random() < lobby.relic.value / 20) { // ~value gold/sec at 20Hz
          player.gold += 1;
        }
        // Stunned players drop the relic
        if (player.isStunned) {
          lobby.relic.holderId = null;
          player.relicHeld = false;
          broadcastToLobby(lobby, { type: "RELIC_DROPPED", x: player.x, y: player.y });
          lobby.relic.x = player.x;
          lobby.relic.y = player.y;
        }
      }

      // ── Spike trap collision ──
      lobby.spikes.forEach((spike) => {
        if (!spike.isExtended || player.isStunned) return;
        const dist = Math.hypot(player.x - spike.x, player.y - spike.y);
        if (dist < 0.65) {
          if (player.hasShield) {
            player.hasShield = false;
            sendTo(player, { type: "SHIELD_BROKEN" });
          } else {
            player.isStunned = true;
            player.stunTimer = 1.0;
            // Drop relic on spike hit
            if (lobby.relic?.holderId === player.id) {
              lobby.relic.holderId = null;
              player.relicHeld = false;
              broadcastToLobby(lobby, { type: "RELIC_DROPPED", x: player.x, y: player.y });
            }
            player.gold = Math.max(0, player.gold - 20);
            sendTo(player, { type: "TRAPPED", gold: player.gold, message: "⚠️ Spike trap! -20 Gold" });
          }
        }
      });

      // ── Curse drain (every 2 seconds ~= 1/40 chance per tick) ──
      if (player.isCursed && Math.random() < 0.025) {
        player.gold = Math.max(0, player.gold - 2);
        sendTo(player, { type: "CURSE_DRAIN", gold: player.gold });
      }
    });

    // ── Spike toggle timers ──
    let spikesChanged = false;
    lobby.spikes.forEach((spike) => {
      spike.toggleCooldown--;
      if (spike.toggleCooldown <= 0) {
        spike.isExtended = !spike.isExtended;
        spike.toggleCooldown = spike.toggleInterval;
        spikesChanged = true;
      }
    });
    if (spikesChanged) {
      broadcastToLobby(lobby, { type: "SPIKES_TOGGLED", spikes: serSpikes(lobby.spikes) });
    }

    // ── Replenish items if too few remain ──
    if (lobby.items.length < 5) {
      const allTypes: ItemType[] = ["compass","boots","shield","bomb","lantern","ghost","rum","map","magnet","anchor"];
      const type = allTypes[Math.floor(Math.random() * allTypes.length)];
      const newItem: Item = {
        id: `item_spawn_${Date.now()}`,
        x: Math.floor(Math.random() * 26) + 3,
        y: Math.floor(Math.random() * 26) + 3,
        type
      };
      lobby.items.push(newItem);
      broadcastToLobby(lobby, { type: "ITEM_SPAWNED", item: newItem });
    }

    // ── Replenish chests if too few locked ones ──
    if (lobby.chests.filter(c => c.isLocked).length < 5) {
      const types: ChestType[] = ["normal", "gold", "trap", "ancient"];
      const ct = types[Math.floor(Math.random() * types.length)];
      const nc: Chest = {
        id: `chest_spawn_${Date.now()}`,
        x: Math.floor(Math.random() * 26) + 3,
        y: Math.floor(Math.random() * 26) + 3,
        type: ct,
        isLocked: true,
        isHidden: false,
        value: ct === "gold" ? 80 : ct === "ancient" ? 130 : ct === "normal" ? 30 : -25,
        puzzleType: randPuzzle()
      };
      lobby.chests.push(nc);
      broadcastToLobby(lobby, { type: "CHEST_SPAWNED", chest: serChests([nc])[0] });
    }

    // ── Broadcast player state ──
    const playersList = Array.from(lobby.players.values()).map(p => ({
      id: p.id, username: p.username, x: p.x, y: p.y,
      skin: p.skin, hat: p.hat, pet: p.pet,
      gold: p.gold, speed: p.speed,
      bootsTimer: p.bootsTimer, magnetTimer: p.magnetTimer, ghostTimer: p.ghostTimer,
      hasShield: p.hasShield, isStunned: p.isStunned,
      isCursed: p.isCursed, relicHeld: p.relicHeld,
      chestsOpened: p.chestsOpened
    }));
    broadcastToLobby(lobby, { type: "GAME_STATE_UPDATE", players: playersList });
  });
}, 50);

// ─────────────────────────────────────────────────────────────────────────────
// Timer Tick – 1Hz
// ─────────────────────────────────────────────────────────────────────────────
setInterval(() => {
  lobbies.forEach((lobby) => {
    if (lobby.status !== "playing") return;
    lobby.timer = Math.max(0, lobby.timer - 1);
    broadcastToLobby(lobby, { type: "TIMER_TICK", timer: lobby.timer });

    // ── Check open_most objective (award at end) ──
    if (lobby.timer === 0) {
      lobby.status = "finished";

      if (lobby.objective.type === "open_most") {
        let topPlayer: Player | null = null;
        let topCount = 0;
        lobby.players.forEach(p => { if (p.chestsOpened > topCount) { topCount = p.chestsOpened; topPlayer = p; } });
        if (topPlayer) {
          (topPlayer as Player).gold += lobby.objective.bonusGold;
          broadcastToLobby(lobby, { type: "OBJECTIVE_COMPLETE", winner: (topPlayer as Player).username, desc: `Opened ${topCount} chests!`, bonus: lobby.objective.bonusGold });
        }
      }
      // Award hold_relic bonus to whoever holds it at end
      if (lobby.objective.type === "hold_relic" && lobby.relic?.holderId) {
        const relicHolder = lobby.players.get(lobby.relic.holderId);
        if (relicHolder) {
          relicHolder.gold += lobby.objective.bonusGold;
          broadcastToLobby(lobby, { type: "OBJECTIVE_COMPLETE", winner: relicHolder.username, desc: "Held the Ancient Relic!", bonus: lobby.objective.bonusGold });
        }
      }

      const ranking = Array.from(lobby.players.values())
        .map(p => ({ username: p.username, gold: p.gold, chestsOpened: p.chestsOpened }))
        .sort((a, b) => b.gold - a.gold);

      broadcastToLobby(lobby, { type: "GAME_OVER", ranking });

      // Submit top player to leaderboard
      if (ranking[0]) {
        db.leaderboard.push({ username: ranking[0].username, gold: ranking[0].gold, date: new Date().toISOString().split("T")[0] });
        db.leaderboard.sort((a, b) => b.gold - a.gold);
        db.leaderboard = db.leaderboard.slice(0, 10);
        saveDB();
      }
    }
  });
}, 1000);

// ─────────────────────────────────────────────────────────────────────────────
// WebSocket Connections
// ─────────────────────────────────────────────────────────────────────────────
wss.on("connection", (ws) => {
  let playerRef: Player | null = null;
  let lobbyRef:  Lobby  | null = null;

  ws.on("message", (message) => {
    try {
      const data = JSON.parse(message.toString());
      switch (data.type) {

        // ── JOIN ──────────────────────────────────────────────────────────
        case "JOIN_LOBBY": {
          const { username, skin, hat, pet, lobbyId, isPrivate } = data;
          let targetLobbyId = lobbyId || `lobby_${Math.random().toString(36).substring(2,8)}`;
          let lobby = lobbies.get(targetLobbyId);
          if (!lobby) {
            lobby = {
              id: targetLobbyId,
              isPrivate: !!isPrivate,
              players: new Map(),
              chests: [], items: [], spikes: [],
              relic: null,
              objective: pickObjective(),
              status: "waiting",
              timer: 300,
              mapSeed: Math.floor(Math.random() * 10000)
            };
            lobbies.set(targetLobbyId, lobby);
          }
          if (lobby.players.size >= 8) { ws.send(JSON.stringify({ type: "ERROR", message: "Lobby is full" })); return; }

          const playerId = `player_${Math.random().toString(36).substring(2,9)}`;
          playerRef = {
            id: playerId,
            username: username || "Pirate",
            x: 16 + (Math.random() - 0.5) * 4,
            y: 16 + (Math.random() - 0.5) * 4,
            skin: skin || "default", hat: hat || "none", pet: pet || "none",
            gold: 0, speed: 7,
            bootsTimer: 0, magnetTimer: 0, ghostTimer: 0,
            hasShield: false,
            isStunned: false, stunTimer: 0,
            isCursed: false,  curseTimer: 0,
            chestsOpened: 0,
            trapsAvoided: 0,
            relicHeld: false,
            activePuzzleId: null,
            ws
          };

          lobby.players.set(playerId, playerRef);
          lobbyRef = lobby;

          ws.send(JSON.stringify({
            type: "LOBBY_JOINED",
            playerId, lobbyId: lobby.id,
            mapSeed: lobby.mapSeed,
            status: lobby.status,
            objective: lobby.objective,
            chests: serChests(lobby.chests),
            items: lobby.items,
            spikes: serSpikes(lobby.spikes),
            relic: lobby.relic
          }));

          broadcastToLobby(lobby, {
            type: "PLAYER_JOINED",
            player: { id: playerId, username: playerRef.username, skin, hat, pet, x: playerRef.x, y: playerRef.y }
          });

          if (lobby.status === "waiting" && lobby.players.size >= 2) {
            _startGame(lobby);
          }
          break;
        }

        // ── FORCE START ───────────────────────────────────────────────────
        case "FORCE_START": {
          if (lobbyRef && lobbyRef.status === "waiting") _startGame(lobbyRef);
          break;
        }

        // ── MOVE ─────────────────────────────────────────────────────────
        case "MOVE": {
          if (!playerRef || !lobbyRef || lobbyRef.status !== "playing" || playerRef.isStunned) return;
          const { x, y } = data;
          const dist = Math.hypot(x - playerRef.x, y - playerRef.y);
          if (dist <= playerRef.speed * 0.1 + 2.0) {
            playerRef.x = x;
            playerRef.y = y;
          }
          break;
        }

        // ── INTERACT CHEST ────────────────────────────────────────────────
        case "INTERACT_CHEST": {
          if (!playerRef || !lobbyRef || lobbyRef.status !== "playing" || playerRef.isStunned) return;
          const chest = lobbyRef.chests.find(c => c.id === data.chestId);
          if (!chest || !chest.isLocked) return;
          if (Math.hypot(playerRef.x - chest.x, playerRef.y - chest.y) > 2.5) return;
          playerRef.activePuzzleId = chest.id;
          sendTo(playerRef, {
            type: "PUZZLE_START",
            chestId: chest.id,
            puzzleType: chest.puzzleType,
            difficulty: (chest.type === "gold" || chest.type === "ancient") ? "hard" : "normal"
          });
          break;
        }

        // ── SOLVE PUZZLE ──────────────────────────────────────────────────
        case "SOLVE_PUZZLE": {
          if (!playerRef || !lobbyRef || lobbyRef.status !== "playing" || playerRef.activePuzzleId !== data.chestId) return;
          const { chestId, success } = data;
          playerRef.activePuzzleId = null;

          if (!success) {
            // Failed attempt: small stun
            playerRef.isStunned = true;
            playerRef.stunTimer = 1.0;
            sendTo(playerRef, { type: "PUZZLE_FAILED" });
            break;
          }

          const ci = lobbyRef.chests.findIndex(c => c.id === chestId);
          if (ci === -1 || !lobbyRef.chests[ci].isLocked) break;
          const chest = lobbyRef.chests[ci];
          chest.isLocked = false;
          playerRef.chestsOpened++;

          const goldRush = lobbyRef.objective.type === "gold_rush";
          const multiplier = goldRush ? 2 : 1;

          if (chest.type === "trap") {
            if (playerRef.hasShield) {
              playerRef.hasShield = false;
              sendTo(playerRef, { type: "SHIELD_BROKEN" });
            } else {
              playerRef.isStunned = true;
              playerRef.stunTimer = 3.0;
              playerRef.gold = Math.max(0, playerRef.gold + chest.value);
              sendTo(playerRef, { type: "TRAPPED", gold: playerRef.gold, message: "💀 Trapped! -40 Gold" });
            }
          } else if (chest.type === "cursed") {
            playerRef.gold += chest.value * multiplier;
            playerRef.isCursed = true;
            playerRef.curseTimer = 20;  // 20 seconds curse
            sendTo(playerRef, { type: "CURSED", gold: playerRef.gold, message: "☠️ Cursed chest! -2g every 2s for 20s" });
          } else if (chest.type === "fake") {
            sendTo(playerRef, { type: "FAKE_CHEST", message: "🕳️ It was empty! Nothing inside." });
          } else {
            playerRef.gold += chest.value * multiplier;
            sendTo(playerRef, { type: "GOLD_EARNED", amount: chest.value * multiplier, gold: playerRef.gold });
          }

          lobbyRef.chests.splice(ci, 1);
          broadcastToLobby(lobbyRef, {
            type: "CHEST_OPENED", chestId, openerId: playerRef.id, chestType: chest.type, openerGold: playerRef.gold
          });
          break;
        }

        // ── USE ITEM ──────────────────────────────────────────────────────
        case "USE_ITEM": {
          if (!playerRef || !lobbyRef || lobbyRef.status !== "playing") return;
          const { itemType } = data;

          switch (itemType) {
            case "boots":
              playerRef.bootsTimer = 10;
              playerRef.speed = 13;
              break;

            case "shield":
              playerRef.hasShield = true;
              break;

            case "bomb": {
              const blasted: string[] = [];
              lobbyRef.chests.forEach(c => {
                if (!c.isLocked) return;
                if (Math.hypot(playerRef!.x - c.x, playerRef!.y - c.y) < 4.5) {
                  c.isLocked = false;
                  playerRef!.chestsOpened++;
                  if (c.type !== "trap" && c.type !== "fake") playerRef!.gold += c.value;
                  blasted.push(c.id);
                }
              });
              lobbyRef.chests = lobbyRef.chests.filter(c => !blasted.includes(c.id));
              broadcastToLobby(lobbyRef, { type: "BOMB_EXPLODED", playerId: playerRef.id, chestIds: blasted, newGold: playerRef.gold });
              break;
            }

            case "lantern": {
              // Reveal hidden chests within radius 6 for this player
              const revealed = lobbyRef.chests.filter(c => c.isHidden && Math.hypot(playerRef!.x - c.x, playerRef!.y - c.y) < 6);
              revealed.forEach(c => c.isHidden = false);
              sendTo(playerRef, { type: "LANTERN_USED", revealedChests: serChests(revealed), duration: 15 });
              break;
            }

            case "ghost":
              playerRef.ghostTimer = 8;
              sendTo(playerRef, { type: "GHOST_ACTIVE", duration: 8 });
              broadcastToLobby(lobbyRef, { type: "PLAYER_GHOST", playerId: playerRef.id, duration: 8 });
              break;

            case "rum": {
              // 50/50 random effect
              if (Math.random() > 0.5) {
                playerRef.bootsTimer = 6;
                playerRef.speed = 15; // fast
                sendTo(playerRef, { type: "RUM_EFFECT", effect: "speed", message: "🍺 Rum gives you wings! +Speed 6s" });
              } else {
                playerRef.isStunned = true;
                playerRef.stunTimer = 2.5; // drunk stun
                sendTo(playerRef, { type: "RUM_EFFECT", effect: "stun", message: "🍺 Too much rum! Stunned 2.5s" });
              }
              break;
            }

            case "map": {
              // Reveal nearest gold/ancient chest location
              let best: Chest | null = null;
              let bestDist = Infinity;
              lobbyRef.chests.forEach(c => {
                if (c.type === "gold" || c.type === "ancient") {
                  const d = Math.hypot(playerRef!.x - c.x, playerRef!.y - c.y);
                  if (d < bestDist) { bestDist = d; best = c; }
                }
              });
              if (best) sendTo(playerRef, { type: "MAP_PING", x: (best as Chest).x, y: (best as Chest).y, chestType: (best as Chest).type });
              else       sendTo(playerRef, { type: "MAP_PING", x: null, y: null });
              break;
            }

            case "magnet":
              playerRef.magnetTimer = 10;
              sendTo(playerRef, { type: "MAGNET_ACTIVE", duration: 10 });
              break;

            case "anchor": {
              // Slow nearest non-stunned enemy for 5s
              let target: Player | null = null;
              let nearDist = 8; // only works if enemy within 8 tiles
              lobbyRef.players.forEach(p => {
                if (p.id === playerRef!.id || p.isStunned) return;
                const d = Math.hypot(playerRef!.x - p.x, playerRef!.y - p.y);
                if (d < nearDist) { nearDist = d; target = p; }
              });
              if (target) {
                (target as Player).speed = 3;
                (target as Player).bootsTimer = 5; // repurpose timer to count down slowness
                sendTo(target, { type: "ANCHOR_HIT", message: "⚓ Hit by an anchor! Slowed 5s" });
                sendTo(playerRef, { type: "ANCHOR_THROWN", success: true });
              } else {
                sendTo(playerRef, { type: "ANCHOR_THROWN", success: false, message: "No enemies in range!" });
              }
              break;
            }

            case "compass":
              // Handled client-side (draws line to nearest chest)
              sendTo(playerRef, { type: "COMPASS_ACTIVE", duration: 20 });
              break;
          }
          break;
        }

        // ── RELIC DROP (player intentionally drops) ───────────────────────
        case "DROP_RELIC": {
          if (!playerRef || !lobbyRef || !lobbyRef.relic) return;
          if (lobbyRef.relic.holderId === playerRef.id) {
            lobbyRef.relic.holderId = null;
            lobbyRef.relic.x = playerRef.x;
            lobbyRef.relic.y = playerRef.y;
            playerRef.relicHeld = false;
            broadcastToLobby(lobbyRef, { type: "RELIC_DROPPED", x: playerRef.x, y: playerRef.y });
          }
          break;
        }

        // ── CHAT EMOTE ────────────────────────────────────────────────────
        case "CHAT_EMOTE": {
          if (lobbyRef && playerRef) {
            broadcastToLobby(lobbyRef, { type: "EMOTE_SPAWNED", playerId: playerRef.id, emote: data.emote });
          }
          break;
        }
      }
    } catch (e) {
      console.error("Socket message error:", e);
    }
  });

  ws.on("close", () => {
    if (lobbyRef && playerRef) {
      // Drop relic if held
      if (lobbyRef.relic?.holderId === playerRef.id) {
        lobbyRef.relic.holderId = null;
      }
      lobbyRef.players.delete(playerRef.id);
      broadcastToLobby(lobbyRef, { type: "PLAYER_LEFT", playerId: playerRef.id });
      if (lobbyRef.players.size === 0) lobbies.delete(lobbyRef.id);
    }
  });
});

function _startGame(lobby: Lobby) {
  lobby.status = "playing";
  generateMapObjects(lobby);
  broadcastToLobby(lobby, {
    type: "GAME_START",
    objective: lobby.objective,
    chests: serChests(lobby.chests),
    items: lobby.items,
    spikes: serSpikes(lobby.spikes),
    relic: lobby.relic
  });
}

server.listen(PORT, () => {
  console.log(`Treasure Hunters game server running on port ${PORT}`);
});
