import React, { useState, useEffect, useRef } from "react";
import { 
  Trophy, Shield, Compass, Zap, Flame, Users, Calendar, Award, 
  Volume2, VolumeX, Play, LogOut, ArrowRight, Sparkles, Smile, MessageCircle, Map, KeyRound, Skull
} from "lucide-react";
import { PuzzleMinigame } from "./components/PuzzleMinigame";
import { gameAudio } from "./utils/audio";
import { generateIslandMap } from "./utils/map";
import { DiscordSDK } from '@discord/embedded-app-sdk';

// Initialize Discord SDK (if Client ID is provided in .env)
let discordSdk: DiscordSDK | null = null;
if (import.meta.env.VITE_DISCORD_CLIENT_ID) {
  discordSdk = new DiscordSDK(import.meta.env.VITE_DISCORD_CLIENT_ID);
}
import type { TileType, BiomeType } from "./utils/map";

// Player settings types
interface Customization {
  unlockedHats: string[];
  unlockedSkins: string[];
  unlockedPets: string[];
  unlockedBiomes: string[];
  selectedHat: string;
  selectedSkin: string;
  selectedPet: string;
}

// Local Storage progression
interface Progression {
  xp: number;
  level: number;
  totalGold: number;
  unlockedAchievements: string[];
  completedChallenges: string[];
}

export default function App() {
  // Navigation & User State
  const [screen, setScreen] = useState<"menu" | "lobby" | "playing" | "finished">("menu");
  const [username, setUsername] = useState(() => localStorage.getItem("th_username") || `Captain_${Math.floor(Math.random() * 900) + 100}`);
  const [gold, setGold] = useState(() => Number(localStorage.getItem("th_wallet_gold")) || 350);
  const [progression, setProgression] = useState<Progression>(() => {
    const saved = localStorage.getItem("th_progression");
    const parsed = saved ? JSON.parse(saved) : {};
    return {
      xp: parsed.xp || 0,
      level: parsed.level || 1,
      totalGold: parsed.totalGold || 0,
      unlockedAchievements: parsed.unlockedAchievements || [],
      completedChallenges: parsed.completedChallenges || []
    };
  });

  const [customization, setCustomization] = useState<Customization>(() => {
    const saved = localStorage.getItem("th_customization");
    const p = saved ? JSON.parse(saved) : {};
    return {
      unlockedHats: p.unlockedHats || ["none"],
      unlockedSkins: p.unlockedSkins || ["default"],
      unlockedPets: p.unlockedPets || ["none"],
      unlockedBiomes: p.unlockedBiomes || ["tropical", "arctic"],
      selectedHat: p.selectedHat || "none",
      selectedSkin: p.selectedSkin || "default",
      selectedPet: p.selectedPet || "none"
    };
  });

  const unlockItem = (type: "hat" | "skin" | "pet" | "biome", key: string, price: number) => {
    if (gold < price) {
      setTrapToast({ msg: `❌ Need 🪙${price} Gold!`, id: Date.now() });
      setTimeout(() => setTrapToast(null), 2000);
      return;
    }
    setGold(g => g - price);
    setCustomization(prev => {
      const next = { ...prev };
      if (type === "hat") next.unlockedHats = [...prev.unlockedHats, key];
      if (type === "skin") next.unlockedSkins = [...prev.unlockedSkins, key];
      if (type === "pet") next.unlockedPets = [...prev.unlockedPets, key];
      if (type === "biome") next.unlockedBiomes = [...prev.unlockedBiomes, key];
      return next;
    });
    if (type === "biome") {
      setSelectedBiome(key as BiomeType);
    } else if (type === "hat") {
      setCustomization(prev => ({ ...prev, selectedHat: key }));
    } else if (type === "skin") {
      setCustomization(prev => ({ ...prev, selectedSkin: key }));
    } else if (type === "pet") {
      setCustomization(prev => ({ ...prev, selectedPet: key }));
    }
    if (soundEnabled) gameAudio.playPowerup();
  };

  const selectItem = (type: "hat" | "skin" | "pet" | "biome", key: string) => {
    if (type === "biome") {
      setSelectedBiome(key as BiomeType);
    } else if (type === "hat") {
      setCustomization(prev => ({ ...prev, selectedHat: key }));
    } else if (type === "skin") {
      setCustomization(prev => ({ ...prev, selectedSkin: key }));
    } else if (type === "pet") {
      setCustomization(prev => ({ ...prev, selectedPet: key }));
    }
    if (soundEnabled) gameAudio.playCoin();
  };

  const handlePromoCode = (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoCode.toUpperCase().trim();
    if (!code) return;
    if (progression.unlockedAchievements.includes(`CODE_${code}`)) {
      setTrapToast({ msg: `❌ Code already redeemed!`, id: Date.now() });
    } else if (code === "TREASURE2026") {
      setGold(g => g + 1000);
      setProgression(prev => ({ ...prev, unlockedAchievements: [...prev.unlockedAchievements, `CODE_${code}`] }));
      setTrapToast({ msg: `🎉 Redeemed! +1000 Gold`, id: Date.now() });
      if (soundEnabled) gameAudio.playCoin();
    } else if (code === "PIRATEKING") {
      setGold(g => g + 5000);
      setProgression(prev => ({ ...prev, unlockedAchievements: [...prev.unlockedAchievements, `CODE_${code}`] }));
      setTrapToast({ msg: `👑 PIRATE KING! +5000 Gold`, id: Date.now() });
      if (soundEnabled) gameAudio.playCoin();
    } else if (code === "GIMMELOOT") {
      setGold(g => g + 500);
      setProgression(prev => ({ ...prev, unlockedAchievements: [...prev.unlockedAchievements, `CODE_${code}`] }));
      setTrapToast({ msg: `💰 Loot secured! +500 Gold`, id: Date.now() });
      if (soundEnabled) gameAudio.playCoin();
    } else if (code === "MEGAPIRATE") {
      setGold(g => g + 10000);
      setProgression(prev => ({ ...prev, unlockedAchievements: [...prev.unlockedAchievements, `CODE_${code}`] }));
      setTrapToast({ msg: `🏴‍☠️ MEGA PIRATE! +10000 Gold`, id: Date.now() });
      if (soundEnabled) gameAudio.playCoin();
    } else if (code === "SECRETISLAND") {
      setGold(g => g + 2000);
      setProgression(prev => ({ ...prev, unlockedAchievements: [...prev.unlockedAchievements, `CODE_${code}`] }));
      setTrapToast({ msg: `🏝️ Secret discovered! +2000 Gold`, id: Date.now() });
      if (soundEnabled) gameAudio.playCoin();
    } else if (code === "AHOYMATEY") {
      setGold(g => g + 750);
      setProgression(prev => ({ ...prev, unlockedAchievements: [...prev.unlockedAchievements, `CODE_${code}`] }));
      setTrapToast({ msg: `⚓ Ahoy! +750 Gold`, id: Date.now() });
      if (soundEnabled) gameAudio.playCoin();
    } else {
      setTrapToast({ msg: `❌ Invalid code`, id: Date.now() });
    }
    setPromoCode("");
    setTimeout(() => setTrapToast(null), 3000);
  };

  // Selected Map Biome
  const [selectedBiome, setSelectedBiome] = useState<BiomeType>("tropical");

  // Sound Config
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Matchmaking & Multiplayer WebSocket
  const [lobbyId, setLobbyId] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const playerIdRef = useRef<string | null>(null);  // ref so WS closure always reads latest
  const [matchGold, setMatchGold] = useState(0);    // gold earned IN this match (shown in HUD)
  const [gameState, setGameState] = useState<{
    players: any[];
    chests: any[];
    items: any[];
    spikes: any[];
    timer: number;
    mapSeed: number;
    status: string;
  }>({
    players: [],
    chests: [],
    items: [],
    spikes: [],
    timer: 300,
    mapSeed: 1234,
    status: "waiting"
  });

  // Active Game State Variables
  const [localInventory, setLocalInventory] = useState<{
    compass: number; boots: number; shield: number; bomb: number;
    lantern: number; ghost: number; rum: number; map: number; magnet: number; anchor: number;
  }>({ compass: 0, boots: 0, shield: 0, bomb: 0, lantern: 0, ghost: 0, rum: 0, map: 0, magnet: 0, anchor: 0 });

  const [objective, setObjective] = useState<any>(null);
  const [relic, setRelic] = useState<any>(null);
  const [mapPing, setMapPing] = useState<{ x: number; y: number } | null>(null);

  const [activePuzzle, setActivePuzzle] = useState<{
    chestId: string;
    puzzleType: string;
    difficulty: "normal" | "hard";
  } | null>(null);

  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [challenges, setChallenges] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"customize" | "biomes" | "leaderboard" | "challenges">("customize");

  const [floatEmotes, setFloatEmotes] = useState<{ id: number; emote: string; x: number; y: number; time: number }[]>([]);
  const [trapToast, setTrapToast] = useState<{ msg: string; id: number } | null>(null);
  const [promoCode, setPromoCode] = useState("");


  // Canvas Refs & Frame Logic
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const localPlayerPos = useRef({ x: 16, y: 16 });
  const mapDataRef = useRef<any>(null);
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const gameLoopRef = useRef<number | null>(null);
  const animFrameRef = useRef<number>(0);

  // Sync Progression to localStorage
  useEffect(() => {
    localStorage.setItem("th_username", username);
    localStorage.setItem("th_wallet_gold", gold.toString());
    localStorage.setItem("th_progression", JSON.stringify(progression));
    localStorage.setItem("th_customization", JSON.stringify(customization));
  }, [username, gold, progression, customization]);

  // Discord Setup
  useEffect(() => {
    async function setupDiscord() {
      if (!discordSdk) return;
      try {
        await discordSdk.ready();
        console.log("Discord SDK is ready!");
        // We can request authorization from the user if we want their true Discord Username
        // const { code } = await discordSdk.commands.authorize({...});
      } catch (err) {
        console.error("Discord SDK setup failed:", err);
      }
    }
    setupDiscord();
  }, []);

  // Fetch leaderboard and challenges from API
  useEffect(() => {
    fetch("./api/leaderboard")
      .then(res => res.json())
      .then(data => setLeaderboard(data))
      .catch(() => {
        setLeaderboard([
          { username: "Captain Jack", gold: 1250, date: "2026-07-20" },
          { username: "Blackbeard", gold: 980, date: "2026-07-21" },
          { username: "Anne Bonny", gold: 850, date: "2026-07-22" }
        ]);
      });

    fetch("./api/challenges")
      .then(res => res.json())
      .then(data => setChallenges(data))
      .catch(() => {
        setChallenges([
          { id: "find_chests", desc: "Open 5 chests in a single match", target: 5 },
          { id: "collect_gold", desc: "Collect 200 gold in a single match", target: 200 }
        ]);
      });
  }, [screen]);

  // Music toggle
  useEffect(() => {
    if (soundEnabled && screen === "playing") {
      gameAudio.startMusic();
    } else {
      gameAudio.stopMusic();
    }
    return () => gameAudio.stopMusic();
  }, [soundEnabled, screen]);

  // Join server matchmaking
  const handleJoinGame = (selectedLobbyId?: string) => {
    if (!username.trim()) return;
    setScreen("lobby");
    
    // Handle Desktop (Electron) & Local Dev Connections
    let wsUrl = "";
    if (window.location.protocol === "file:") {
      // Production Electron build: Connect to your live Render server!
      wsUrl = "wss://treasure-hunters-1.onrender.com/"; // <-- UPDATE THIS URL
    } else if (window.location.port === "5173") {
      // Local dev with Vite/Electron: Connect to local backend
      wsUrl = "ws://localhost:3055/";
    } else {
      // Web & Discord Proxy Connection
      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      let basePath = window.location.pathname;
      if (!basePath.endsWith('/')) basePath += '/';
      wsUrl = basePath.includes('.proxy') 
        ? `${wsProtocol}//${window.location.host}${basePath}`
        : `${wsProtocol}//${window.location.host}/`;
    }
      
    const ws = new WebSocket(wsUrl);
    setSocket(ws);

    ws.onopen = () => {
      ws.send(JSON.stringify({
        type: "JOIN_LOBBY",
        username,
        skin: customization.selectedSkin,
        hat: customization.selectedHat,
        pet: customization.selectedPet,
        lobbyId: selectedLobbyId || lobbyId,
        isPrivate
      }));
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      switch (msg.type) {
        case "LOBBY_JOINED":
          playerIdRef.current = msg.playerId;
          setPlayerId(msg.playerId);
          setMatchGold(0);
          setLobbyId(msg.lobbyId);
          setScreen("lobby");
          mapDataRef.current = generateIslandMap(msg.mapSeed, selectedBiome);
          setObjective(msg.objective || null);
          setRelic(msg.relic || null);
          setGameState(prev => ({
            ...prev,
            mapSeed: msg.mapSeed,
            chests: msg.chests || [],
            items: msg.items || [],
            spikes: msg.spikes || [],
            status: msg.status
          }));
          break;

        case "GAME_START":
          setScreen("playing");
          setObjective(msg.objective || null);
          setRelic(msg.relic || null);
          setGameState(prev => ({ ...prev, status: "playing", chests: msg.chests, items: msg.items, spikes: msg.spikes || [] }));
          break;

        case "SPIKES_TOGGLED":
          setGameState(prev => ({ ...prev, spikes: msg.spikes }));
          break;

        case "TIMER_TICK":
          setGameState(prev => ({ ...prev, timer: msg.timer }));
          break;

        case "GAME_STATE_UPDATE":
          setGameState(prev => ({ ...prev, players: msg.players }));
          break;

        case "CHEST_SPAWNED":
          setGameState(prev => ({ ...prev, chests: [...prev.chests, msg.chest] }));
          break;

        case "CHEST_OPENED":
          setGameState(prev => ({
            ...prev,
            chests: prev.chests.filter((c: any) => c.id !== msg.chestId)
          }));
          // If this player opened it, update in-match gold from the authoritative server value
          if (msg.openerId === playerIdRef.current && msg.openerGold !== undefined) {
            setMatchGold(msg.openerGold);
            if (soundEnabled) gameAudio.playCoin();
          }
          break;

        case "GOLD_EARNED":
          // Direct gold update from server (chest, bomb, relic, etc.)
          setMatchGold(msg.gold);
          if (soundEnabled) gameAudio.playCoin();
          break;

        case "TRAPPED":
          setMatchGold(msg.gold);
          if (soundEnabled) gameAudio.playTrap();
          setTrapToast({ msg: `⚠️ Spike trap! -${Math.abs(msg.gold - matchGold)} Gold`, id: Date.now() });
          setTimeout(() => setTrapToast(null), 2200);
          break;

        case "CURSED":
          setMatchGold(msg.gold);
          setTrapToast({ msg: msg.message || "☠️ Cursed! Gold draining...", id: Date.now() });
          setTimeout(() => setTrapToast(null), 2500);
          break;

        case "FAKE_CHEST":
          setTrapToast({ msg: msg.message || "🕳️ Empty chest!", id: Date.now() });
          setTimeout(() => setTrapToast(null), 2000);
          break;

        case "SHIELD_BROKEN":
          setTrapToast({ msg: "🛡️ Shield absorbed the trap!", id: Date.now() });
          setTimeout(() => setTrapToast(null), 2000);
          break;

        case "ITEM_COLLECTED":
          setLocalInventory(prev => ({
            ...prev,
            [msg.itemType]: (prev[msg.itemType as keyof typeof prev] || 0) + 1
          }));
          if (soundEnabled) gameAudio.playPowerup();
          break;

        case "ITEM_REMOVED":
          setGameState(prev => ({
            ...prev,
            items: prev.items.filter((item: any) => item.id !== msg.id)
          }));
          break;

        case "ITEM_SPAWNED":
          setGameState(prev => ({ ...prev, items: [...prev.items, msg.item] }));
          break;

        case "PUZZLE_START":
          setActivePuzzle({
            chestId: msg.chestId,
            puzzleType: msg.puzzleType,
            difficulty: msg.difficulty
          });
          break;

        case "SHIELD_BROKEN":
          setLocalInventory(prev => ({ ...prev, shield: Math.max(0, prev.shield - 1) }));
          if (soundEnabled) gameAudio.playTrap();
          break;

        case "TRAPPED":
          if (soundEnabled) gameAudio.playTrap();
          if (msg.gold !== undefined) {
            setGameState(prev => ({
              ...prev,
              players: prev.players.map((p: any) =>
                p.id === playerId ? { ...p, gold: msg.gold } : p
              )
            }));
          }
          setTrapToast({ msg: msg.message || "⚠️ Spike trap hit!", id: Date.now() });
          setTimeout(() => setTrapToast(null), 2200);
          break;

        case "CURSED":
          if (soundEnabled) gameAudio.playTrap();
          setTrapToast({ msg: msg.message || "☠️ You are cursed!", id: Date.now() });
          setTimeout(() => setTrapToast(null), 2500);
          break;

        case "CURSE_DRAIN":
          if (msg.gold !== undefined) {
            setGameState(prev => ({
              ...prev,
              players: prev.players.map((p: any) => p.id === playerId ? { ...p, gold: msg.gold } : p)
            }));
          }
          break;

        case "RUM_EFFECT":
          if (soundEnabled) msg.effect === "speed" ? gameAudio.playPowerup() : gameAudio.playTrap();
          setTrapToast({ msg: msg.message || "🍺 Rum effect!", id: Date.now() });
          setTimeout(() => setTrapToast(null), 2200);
          break;

        case "ANCHOR_HIT":
          if (soundEnabled) gameAudio.playTrap();
          setTrapToast({ msg: msg.message || "⚓ Slowed!", id: Date.now() });
          setTimeout(() => setTrapToast(null), 2000);
          break;

        case "MAP_PING":
          if (msg.x !== null) {
            setMapPing({ x: msg.x, y: msg.y });
            setTimeout(() => setMapPing(null), 8000);
          }
          break;

        case "RELIC_PICKED_UP":
          setRelic(msg.relic);
          break;

        case "RELIC_DROPPED":
          setRelic((prev: any) => prev ? { ...prev, x: msg.x, y: msg.y, holderId: null } : prev);
          break;

        case "OBJECTIVE_COMPLETE":
          setTrapToast({ msg: `🏆 ${msg.winner} — ${msg.desc} (+${msg.bonus}g bonus!)`, id: Date.now() });
          setTimeout(() => setTrapToast(null), 4000);
          break;

        case "PUZZLE_FAILED":
          if (soundEnabled) gameAudio.playTrap();
          setTrapToast({ msg: "💀 Puzzle failed! Stunned 1s", id: Date.now() });
          setTimeout(() => setTrapToast(null), 1500);
          break;

        case "BOMB_EXPLODED":
          if (soundEnabled) gameAudio.playExplosion();
          setGameState(prev => ({
            ...prev,
            chests: prev.chests.filter((c: any) => !msg.chestIds.includes(c.id))
          }));
          if (msg.playerId === playerId) {
            setGold(msg.newGold);
          }
          break;

        case "EMOTE_SPAWNED":
          const player = gameState.players.find(p => p.id === msg.playerId);
          if (player) {
            setFloatEmotes(prev => [...prev, {
              id: Math.random(),
              emote: msg.emote,
              x: player.x,
              y: player.y,
              time: Date.now()
            }]);
          }
          break;

        case "GAME_OVER":
          setScreen("finished");
          const playerStats = msg.ranking.find((r: any) => r.username === username);
          if (playerStats) {
            processMatchResults(playerStats.gold, playerStats.chestsOpened || 0);
          }
          break;
      }
    };

    ws.onclose = () => {
      resetToMenu();
    };
  };

  const processMatchResults = (finalGold: number, chestsOpened: number) => {
    if (finalGold <= 0 && chestsOpened <= 0) return;

    // Daily Tasks Processing
    const newCompletedTasks: string[] = [];
    const completed = progression.completedChallenges || [];
    if (chestsOpened >= 5 && !completed.includes("find_chests")) {
      newCompletedTasks.push("find_chests");
    }
    if (finalGold >= 200 && !completed.includes("collect_gold")) {
      newCompletedTasks.push("collect_gold");
    }

    const taskReward = newCompletedTasks.length * 150; // 150 gold per task

    setProgression(prev => {
      const earnedXP = finalGold + taskReward;
      const newXP = prev.xp + earnedXP;
      const newLevel = Math.floor(newXP / 1000) + 1;
      
      const allCompleted = Array.from(new Set([...prev.completedChallenges, ...newCompletedTasks]));

      return {
        ...prev,
        xp: newXP,
        level: newLevel,
        totalGold: prev.totalGold + finalGold + taskReward,
        completedChallenges: allCompleted
      };
    });

    setGold(prev => prev + finalGold + taskReward);

    if (newCompletedTasks.length > 0) {
      setTrapToast({ msg: `🎉 Completed ${newCompletedTasks.length} Daily Task(s)! +${taskReward} Gold`, id: Date.now() });
      setTimeout(() => setTrapToast(null), 3500);
    }
  };

  const resetToMenu = () => {
    if (socket) {
      try { socket.close(); } catch (e) {}
      setSocket(null);
    }
    setScreen("menu");
    setPlayerId(null);
    setLobbyId("");
    setGameState({
      players: [], chests: [], items: [], spikes: [],
      timer: 300, mapSeed: 1234, status: "waiting"
    });
    setLocalInventory({
      compass: 0, boots: 0, shield: 0, bomb: 0,
      lantern: 0, ghost: 0, rum: 0, map: 0, magnet: 0, anchor: 0
    });
    setObjective(null);
    setRelic(null);
    setMapPing(null);
    setActivePuzzle(null);
    setTrapToast(null);
    setFloatEmotes([]);
    setMatchGold(0);
    playerIdRef.current = null;
  };

  const handleLeaveGame = () => {
    const me = gameState.players.find(p => p.id === playerIdRef.current);
    processMatchResults(matchGold, me?.chestsOpened || 0);
    resetToMenu();
  };

  const forceStart = () => {
    if (socket) socket.send(JSON.stringify({ type: "FORCE_START" }));
  };

  // Keyboard input listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressed.current[e.key.toLowerCase()] = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.key.toLowerCase()] = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // Use Item
  const handleUseItem = (itemType: "boots" | "shield" | "bomb") => {
    if (localInventory[itemType] <= 0) return;
    setLocalInventory(prev => ({ ...prev, [itemType]: prev[itemType] - 1 }));
    if (socket) socket.send(JSON.stringify({ type: "USE_ITEM", itemType }));
  };

  // Puzzle finished callback
  const handlePuzzleSolve = (success: boolean) => {
    if (socket && activePuzzle) {
      socket.send(JSON.stringify({
        type: "SOLVE_PUZZLE",
        chestId: activePuzzle.chestId,
        success
      }));
    }
    setActivePuzzle(null);
  };

  // Send Emote
  const handleSendEmote = (emote: string) => {
    if (socket) socket.send(JSON.stringify({ type: "CHAT_EMOTE", emote }));
  };

  // High-Performance 60FPS Canvas Render Loop
  useEffect(() => {
    if (screen !== "playing" || !canvasRef.current || !mapDataRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const tileSize = 32;

    const loop = () => {
      animFrameRef.current += 1;
      const frame = animFrameRef.current;

      // 1. Local Player Movement & Physics
      let dx = 0;
      let dy = 0;
      if (keysPressed.current["w"] || keysPressed.current["arrowup"]) dy = -1;
      if (keysPressed.current["s"] || keysPressed.current["arrowdown"]) dy = 1;
      if (keysPressed.current["a"] || keysPressed.current["arrowleft"]) dx = -1;
      if (keysPressed.current["d"] || keysPressed.current["arrowright"]) dx = 1;

      if (dx !== 0 && dy !== 0) {
        dx *= 0.707;
        dy *= 0.707;
      }

      const me = gameState.players.find(p => p.id === playerId);
      const currentSpeed = me?.speed || 7;
      const isStunned = me?.isStunned || false;

      if (!isStunned && (dx !== 0 || dy !== 0)) {
        const nextX = localPlayerPos.current.x + dx * (currentSpeed * 0.016);
        const nextY = localPlayerPos.current.y + dy * (currentSpeed * 0.016);

        const tileX = Math.floor(nextX);
        const tileY = Math.floor(nextY);

        if (tileX >= 0 && tileX < 32 && tileY >= 0 && tileY < 32) {
          const tile = mapDataRef.current.tiles[tileY][tileX];
          const isPassable = tile !== "deep_water" && tile !== "mountain" && tile !== "forest"
            && tile !== "skull_rock" && tile !== "lava" && tile !== "abyssal_trench"
            && tile !== "jungle_foliage" && tile !== "lightning_reef";

          if (isPassable) {
            localPlayerPos.current.x = nextX;
            localPlayerPos.current.y = nextY;

            if (socket && socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({
                type: "MOVE",
                x: nextX,
                y: nextY
              }));
            }
          }
        }
      }

      // 2. Render World
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const camX = localPlayerPos.current.x * tileSize - canvas.width / 2;
      const camY = localPlayerPos.current.y * tileSize - canvas.height / 2;

      const biome = mapDataRef.current.biome || "tropical";

      // Render Animated Tile Map
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const type: TileType = mapDataRef.current.tiles[y][x];
          let color = "#0d1b2a";

          if (type === "deep_water") {
            color = biome === "haunted" ? "#1e1b4b" : biome === "volcano" ? "#450a0a" : biome === "arctic" ? "#0c4a6e" : biome === "jungle" ? "#064e3b" : biome === "atlantis" ? "#0f172a" : biome === "storm" ? "#172554" : "#0f172a";
          } else if (type === "water") {
            color = biome === "haunted" ? "#312e81" : biome === "volcano" ? "#7f1d1d" : biome === "arctic" ? "#0284c7" : biome === "jungle" ? "#047857" : biome === "atlantis" ? "#0369a1" : biome === "storm" ? "#1e40af" : "#1d4ed8";
          } else if (type === "sand") {
            color = biome === "haunted" ? "#475569" : biome === "volcano" ? "#262626" : biome === "arctic" ? "#bae6fd" : biome === "jungle" ? "#78350f" : biome === "atlantis" ? "#0e7490" : biome === "storm" ? "#334155" : "#fef08a";
          } else if (type === "grass") {
            color = biome === "haunted" ? "#334155" : biome === "volcano" ? "#404040" : biome === "arctic" ? "#e0f2fe" : biome === "jungle" ? "#15803d" : biome === "atlantis" ? "#0891b2" : biome === "storm" ? "#1e293b" : "#22c55e";
          } else if (type === "forest") {
            color = biome === "haunted" ? "#1e293b" : biome === "volcano" ? "#171717" : biome === "arctic" ? "#7dd3fc" : biome === "jungle" ? "#065f46" : biome === "atlantis" ? "#155e75" : biome === "storm" ? "#0f172a" : "#15803d";
          } else if (type === "mountain") {
            color = biome === "haunted" ? "#0f172a" : biome === "volcano" ? "#525252" : biome === "arctic" ? "#94a3b8" : biome === "jungle" ? "#365314" : biome === "atlantis" ? "#164e63" : biome === "storm" ? "#312e81" : "#4b5563";
          } else if (type === "lava") {
            color = "#dc2626";
          } else if (type === "skull_rock") {
            color = "#581c87";
          } else if (type === "ice") {
            color = "#7dd3fc";
          } else if (type === "snow") {
            color = "#f8fafc";
          } else if (type === "poison_bog") {
            color = "#84cc16";
          } else if (type === "jungle_foliage") {
            color = "#065f46";
          } else if (type === "biolum_coral") {
            color = "#ec4899";
          } else if (type === "abyssal_trench") {
            color = "#0284c7";
          } else if (type === "lightning_reef") {
            color = "#6366f1";
          }

          ctx.fillStyle = color;
          ctx.fillRect(x * tileSize - camX, y * tileSize - camY, tileSize, tileSize);

          // Tile borders for subtle grid depth
          ctx.strokeStyle = "rgba(0, 0, 0, 0.08)";
          ctx.strokeRect(x * tileSize - camX, y * tileSize - camY, tileSize, tileSize);

          // Animated shoreline wave foam
          if (type === "water") {
            const waveOffset = Math.sin((frame * 0.05) + x + y) * 2.5;
            ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
            ctx.fillRect(x * tileSize - camX, y * tileSize - camY + 14 + waveOffset, tileSize, 3);
          }

          // Grass blade details
          if (type === "grass") {
            ctx.fillStyle = "rgba(16, 185, 129, 0.35)";
            ctx.fillRect(x * tileSize + 6 - camX, y * tileSize + 8 - camY, 2, 6);
            ctx.fillRect(x * tileSize + 20 - camX, y * tileSize + 18 - camY, 2, 6);
          }

          // Sand dune ripples
          if (type === "sand") {
            ctx.fillStyle = "rgba(234, 179, 8, 0.2)";
            ctx.fillRect(x * tileSize + 4 - camX, y * tileSize + 12 - camY, 14, 2);
          }

          // Lava pulse animation
          if (type === "lava") {
            const lavaPulse = Math.sin((frame * 0.1) + x) * 0.25 + 0.75;
            ctx.fillStyle = `rgba(239, 68, 68, ${lavaPulse})`;
            ctx.fillRect(x * tileSize - camX + 2, y * tileSize - camY + 2, tileSize - 4, tileSize - 4);
          }

          // Forest swaying palm trees
          if (type === "forest") {
            const sway = Math.sin((frame * 0.04) + x) * 2.5;
            // Tree trunk
            ctx.fillStyle = "#78350f";
            ctx.fillRect(x * tileSize + 14 - camX, y * tileSize + 16 - camY, 4, 12);
            // Leaves
            ctx.fillStyle = biome === "haunted" ? "#1e293b" : biome === "volcano" ? "#0a0a0a" : "#15803d";
            ctx.beginPath();
            ctx.arc(x * tileSize + 16 + sway - camX, y * tileSize + 12 - camY, 12, 0, Math.PI * 2);
            ctx.fill();
          }

          // Ice — reflective sparkle
          if (type === "ice") {
            const sparkle = Math.abs(Math.sin((frame * 0.08) + x * 1.3 + y));
            ctx.fillStyle = `rgba(255,255,255,${sparkle * 0.4})`;
            ctx.fillRect(x * tileSize + 8 - camX, y * tileSize + 8 - camY, 4, 4);
            ctx.fillRect(x * tileSize + 20 - camX, y * tileSize + 22 - camY, 3, 3);
          }

          // Snow — soft shimmer overlay
          if (type === "snow") {
            ctx.fillStyle = "rgba(255,255,255,0.18)";
            ctx.fillRect(x * tileSize + 2 - camX, y * tileSize + 2 - camY, tileSize - 4, 4);
          }

          // Jungle foliage — swaying canopy
          if (type === "jungle_foliage") {
            const sway = Math.sin((frame * 0.04) + x * 0.7) * 3;
            ctx.fillStyle = "#14532d";
            ctx.fillRect(x * tileSize + 14 - camX, y * tileSize + 18 - camY, 4, 10);
            ctx.fillStyle = "#15803d";
            ctx.beginPath();
            ctx.arc(x * tileSize + 16 + sway - camX, y * tileSize + 14 - camY, 11, 0, Math.PI * 2);
            ctx.fill();
          }

          // Poison bog — rising bubble
          if (type === "poison_bog") {
            const bubbleY = ((frame * 0.08 + x + y * 2) % 1) * tileSize;
            ctx.fillStyle = "rgba(132,204,22,0.55)";
            ctx.beginPath();
            ctx.arc(x * tileSize + 8 - camX, y * tileSize + tileSize - bubbleY - camY, 3, 0, Math.PI * 2);
            ctx.fill();
          }

          // Bioluminescent coral — pink pulse
          if (type === "biolum_coral") {
            const pulse = Math.sin((frame * 0.1) + x + y) * 0.3 + 0.55;
            ctx.fillStyle = `rgba(236,72,153,${pulse})`;
            ctx.fillRect(x * tileSize + 6 - camX, y * tileSize + 12 - camY, 4, 14);
            ctx.fillRect(x * tileSize + 18 - camX, y * tileSize + 8 - camY, 4, 18);
          }

          // Lightning reef — random flash
          if (type === "lightning_reef") {
            if (Math.sin((frame * 0.2) + x * 3.1 + y * 1.7) > 0.85) {
              ctx.fillStyle = "rgba(250,204,21,0.65)";
              ctx.fillRect(x * tileSize - camX, y * tileSize - camY, tileSize, tileSize);
            }
          }
        }
      }

      // Draw Spike Traps
      (gameState.spikes || []).forEach((spike) => {
        const sx = spike.x * tileSize - camX;
        const sy = spike.y * tileSize - camY;

        ctx.fillStyle = "#334155";
        ctx.fillRect(sx - 14, sy - 14, 28, 28);
        ctx.strokeStyle = spike.isExtended ? "#ef4444" : "#64748b";
        ctx.lineWidth = 2;
        ctx.strokeRect(sx - 14, sy - 14, 28, 28);

        if (spike.isExtended) {
          ctx.fillStyle = "#f87171";
          ctx.beginPath();
          ctx.moveTo(sx - 10, sy - 4); ctx.lineTo(sx - 6, sy - 12); ctx.lineTo(sx - 2, sy - 4);
          ctx.moveTo(sx + 2, sy - 4); ctx.lineTo(sx + 6, sy - 12); ctx.lineTo(sx + 10, sy - 4);
          ctx.moveTo(sx - 10, sy + 4); ctx.lineTo(sx - 6, sy + 12); ctx.lineTo(sx - 2, sy + 4);
          ctx.moveTo(sx + 2, sy + 4); ctx.lineTo(sx + 6, sy + 12); ctx.lineTo(sx + 10, sy + 4);
          ctx.fill();

          ctx.font = "12px Arial";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("⚠️", sx, sy);
        } else {
          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(sx - 6, sy - 6, 2.5, 0, Math.PI * 2);
          ctx.arc(sx + 6, sy - 6, 2.5, 0, Math.PI * 2);
          ctx.arc(sx - 6, sy + 6, 2.5, 0, Math.PI * 2);
          ctx.arc(sx + 6, sy + 6, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Draw Items (all 10 types)
      const ITEM_EMOJI: Record<string, string> = {
        compass: "🧭", boots: "🥾", shield: "🛡️", bomb: "💣",
        lantern: "🪔", ghost: "👻", rum: "🍺", map: "🗺️", magnet: "🧲", anchor: "⚓"
      };
      gameState.items.forEach((item) => {
        const bob = Math.sin((frame * 0.1) + item.x) * 3;
        ctx.font = "20px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(ITEM_EMOJI[item.type] || "❓", item.x * tileSize - camX, item.y * tileSize - camY + bob);
      });

      // Draw Chests — distinct emoji per type with glow
      const CHEST_EMOJI: Record<string, string> = {
        gold: "🪙", ancient: "💎", normal: "📦", trap: "💀", fake: "📭", cursed: "☠️"
      };
      gameState.chests.forEach((chest) => {
        const glow = chest.type === "gold" ? "#eab308" : chest.type === "ancient" ? "#a78bfa" : chest.type === "cursed" ? "#7c3aed" : null;
        if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 20; }
        const bob = Math.sin((frame * 0.06) + chest.x) * 2;
        ctx.font = "24px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(CHEST_EMOJI[chest.type] || "📦", chest.x * tileSize - camX, chest.y * tileSize - camY + bob);
        ctx.shadowBlur = 0;
      });

      // Draw Compass Vector Line
      if (localInventory.compass > 0 && gameState.chests.length > 0) {
        let nearestChest = gameState.chests[0];
        let minDist = Math.hypot(localPlayerPos.current.x - nearestChest.x, localPlayerPos.current.y - nearestChest.y);
        gameState.chests.forEach((c) => {
          const d = Math.hypot(localPlayerPos.current.x - c.x, localPlayerPos.current.y - c.y);
          if (d < minDist) { minDist = d; nearestChest = c; }
        });
        ctx.strokeStyle = "rgba(245, 158, 11, 0.7)";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(localPlayerPos.current.x * tileSize - camX, localPlayerPos.current.y * tileSize - camY);
        ctx.lineTo(nearestChest.x * tileSize - camX, nearestChest.y * tileSize - camY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw Map Ping beacon
      if (mapPing) {
        const px = mapPing.x * tileSize - camX;
        const py = mapPing.y * tileSize - camY;
        const pulse = Math.sin(frame * 0.15) * 6 + 14;
        ctx.strokeStyle = "rgba(167, 139, 250, 0.9)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px, py, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = "20px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("💎", px, py);
      }

      // Draw Relic
      if (relic && !relic.holderId) {
        const rx = relic.x * tileSize - camX;
        const ry = relic.y * tileSize - camY;
        const rot = (frame * 0.05) % (Math.PI * 2);
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(rot);
        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 24;
        ctx.font = "26px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("⭐", 0, 0);
        ctx.shadowBlur = 0;
        ctx.restore();
        // Label
        ctx.fillStyle = "#fcd34d";
        ctx.font = "bold 10px Outfit,sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("RELIC", rx, ry + 20);
      }

      // Draw Players & Animated Avatars
      gameState.players.forEach((p) => {
        const renderX = p.id === playerId ? localPlayerPos.current.x : p.x;
        const renderY = p.id === playerId ? localPlayerPos.current.y : p.y;

        const screenPX = renderX * tileSize - camX;
        const screenPY = renderY * tileSize - camY;

        // Proximity Voice Indicator Circle
        ctx.strokeStyle = "rgba(34, 197, 94, 0.2)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(screenPX, screenPY, 75, 0, Math.PI * 2);
        ctx.stroke();

        // Speed boots particle trail
        if (p.bootsTimer > 0) {
          ctx.fillStyle = "rgba(59, 130, 246, 0.3)";
          ctx.beginPath();
          ctx.arc(screenPX - 6, screenPY + 4, 10, 0, Math.PI * 2);
          ctx.fill();
        }

        // Base Player Avatar
        ctx.fillStyle = p.skin === "skeleton" ? "#e2e8f0" : p.skin === "phantom" ? "#818cf8" : "#f59e0b";
        ctx.beginPath();
        ctx.arc(screenPX, screenPY, 13, 0, Math.PI * 2);
        ctx.fill();

        // Animated walking legs
        const legSwing = Math.sin(frame * 0.2) * 5;
        ctx.strokeStyle = p.skin === "skeleton" ? "#cbd5e1" : "#d97706";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(screenPX - 4, screenPY + 10);
        ctx.lineTo(screenPX - 4 + legSwing, screenPY + 16);
        ctx.moveTo(screenPX + 4, screenPY + 10);
        ctx.lineTo(screenPX + 4 - legSwing, screenPY + 16);
        ctx.stroke();

        // Hat Accessories
        if (p.hat === "captain") {
          ctx.font = "16px Arial";
          ctx.fillText("⚓", screenPX, screenPY - 18);
        } else if (p.hat === "crown") {
          ctx.font = "16px Arial";
          ctx.fillText("👑", screenPX, screenPY - 18);
        } else if (p.hat === "bandana") {
          ctx.font = "16px Arial";
          ctx.fillText("🧣", screenPX, screenPY - 18);
        }

        // Pet Bobbing
        if (p.pet === "parrot") {
          const petBob = Math.sin(frame * 0.15) * 2;
          ctx.font = "12px Arial";
          ctx.fillText("🦜", screenPX + 16, screenPY + 6 + petBob);
        } else if (p.pet === "monkey") {
          const petBob = Math.sin(frame * 0.15) * 2;
          ctx.font = "12px Arial";
          ctx.fillText("🐒", screenPX + 16, screenPY + 6 + petBob);
        }

        if (p.isStunned) {
          ctx.font = "14px Arial";
          ctx.fillText("💫", screenPX, screenPY - 30);
        }

        // Username Label
        ctx.fillStyle = p.id === playerId ? "#fbbf24" : "#ffffff";
        ctx.font = "bold 11px Outfit, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${p.username} (${p.gold}g)`, screenPX, screenPY + 26);
      });

      // Floating Emotes
      const now = Date.now();
      setFloatEmotes((prev) => {
        const active = prev.filter(e => now - e.time < 1500);
        active.forEach((e) => {
          const age = now - e.time;
          const floatY = e.y * tileSize - camY - 25 - (age * 0.03);
          const floatX = e.x * tileSize - camX;
          ctx.font = "24px Arial";
          ctx.fillText(e.emote, floatX, floatY);
        });
        return active;
      });

      gameLoopRef.current = requestAnimationFrame(loop);
    };

    gameLoopRef.current = requestAnimationFrame(loop);
    return () => {
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, [screen, gameState, localInventory]);

  // Click on Canvas to Interact
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !mapDataRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const tileSize = 32;
    const camX = localPlayerPos.current.x * tileSize - canvas.width / 2;
    const camY = localPlayerPos.current.y * tileSize - canvas.height / 2;

    const gameX = (clickX + camX) / tileSize;
    const gameY = (clickY + camY) / tileSize;

    const clickedChest = gameState.chests.find((chest) => {
      return Math.hypot(chest.x - gameX, chest.y - gameY) < 1.6;
    });

    if (clickedChest && socket) {
      socket.send(JSON.stringify({
        type: "INTERACT_CHEST",
        chestId: clickedChest.id
      }));
    }
  };

  return (
    <div className="min-h-screen text-slate-100 flex flex-col items-center justify-center p-4">
      {/* Sound Controller */}
      <button 
        onClick={() => setSoundEnabled(!soundEnabled)} 
        className="fixed top-5 right-5 bg-slate-900/90 hover:bg-slate-800 p-3 rounded-full border border-amber-500/40 text-amber-400 shadow-lg transition-colors z-40"
      >
        {soundEnabled ? <Volume2 size={22} /> : <VolumeX size={22} />}
      </button>

      {/* 1. MAIN MENU SCREEN */}
      {screen === "menu" && (
        <div className="w-full max-w-5xl grid md:grid-cols-12 gap-8 items-center glass-panel-glow p-8 rounded-3xl animate-pop">
          {/* Left panel - Cartoon Pirate Art Header */}
          <div className="md:col-span-6 flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <span className="text-6xl animate-float">🏴‍☠️</span>
              <div>
                <h1 className="font-pirate text-5xl tracking-wide gold-gradient-text drop-shadow">
                  TREASURE HUNTERS
                </h1>
                <p className="text-amber-400/90 text-xs font-black tracking-widest uppercase flex items-center gap-1.5 mt-0.5">
                  <Sparkles size={14} /> Discord Multiplayer Activity
                </p>
              </div>
            </div>

            <p className="text-slate-300 text-sm leading-relaxed">
              Set sail with your crew on randomly generated pirate islands! Compete to find chests, bypass deadly spike traps, solve vault locks, and haul the most gold before time expires.
            </p>

            {/* Matchmaking Inputs */}
            <div className="flex flex-col gap-4.5 mt-2">
              <div>
                <label className="block text-xs font-extrabold text-amber-400 uppercase tracking-wider mb-1.5">Pirate Name</label>
                <input 
                  type="text" 
                  value={username} 
                  onChange={(e) => setUsername(e.target.value)} 
                  maxLength={14}
                  className="w-full px-4.5 py-3.5 bg-slate-950/90 border border-amber-500/30 rounded-2xl focus:border-amber-400 focus:outline-none transition-colors text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-amber-400 uppercase tracking-wider mb-1.5">Lobby Code</label>
                <div className="flex gap-2.5">
                  <input 
                    type="text" 
                    placeholder="Enter code to join friends" 
                    value={lobbyId}
                    onChange={(e) => setLobbyId(e.target.value.toUpperCase())}
                    className="flex-1 px-4.5 py-3.5 bg-slate-950/90 border border-amber-500/30 rounded-2xl focus:border-amber-400 focus:outline-none transition-colors text-sm font-mono tracking-wider"
                  />
                  <button 
                    onClick={() => handleJoinGame()}
                    className="px-7 gold-button rounded-2xl text-sm uppercase tracking-wider flex items-center gap-2"
                  >
                    Play <Play size={18} fill="currentColor" />
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Stats Summary */}
            <div className="flex items-center gap-6 mt-2 pt-4 border-t border-amber-500/20">
              <div>
                <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Level</div>
                <div className="text-2xl font-black text-amber-400 flex items-center gap-1.5">
                  <Award size={20} /> {progression.level}
                </div>
              </div>
              <div className="h-8 w-px bg-slate-800" />
              <div>
                <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">XP</div>
                <div className="text-2xl font-black text-indigo-400">
                  {progression.xp % 1000}/1000
                </div>
              </div>
              <div className="h-8 w-px bg-slate-800" />
              <div>
                <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Gold Vault</div>
                <div className="text-2xl font-black text-amber-500">
                  🪙 {gold}
                </div>
              </div>
            </div>
          </div>

          {/* Right panel - Dynamic Tabs (Customize, Biomes, Leaderboard, Challenges) */}
          <div className="md:col-span-6 bg-slate-950/70 border border-amber-500/30 rounded-2xl p-6 flex flex-col h-[400px]">
            {/* Tabs Selector */}
            <div className="flex border-b border-slate-800 pb-2 mb-4 gap-1.5">
              <button 
                onClick={() => setActiveTab("customize")}
                className={`flex-1 py-2 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all ${activeTab === "customize" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "text-slate-400 hover:text-slate-200"}`}
              >
                Cabin
              </button>
              <button 
                onClick={() => setActiveTab("biomes")}
                className={`flex-1 py-2 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all ${activeTab === "biomes" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "text-slate-400 hover:text-slate-200"}`}
              >
                Biomes
              </button>
              <button 
                onClick={() => setActiveTab("leaderboard")}
                className={`flex-1 py-2 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all ${activeTab === "leaderboard" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "text-slate-400 hover:text-slate-200"}`}
              >
                Ranking
              </button>
              <button 
                onClick={() => setActiveTab("challenges")}
                className={`flex-1 py-2 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all ${activeTab === "challenges" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "text-slate-400 hover:text-slate-200"}`}
              >
                Tasks
              </button>
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto pr-1">
              {/* Tab 1: Customize Cabin */}
              {activeTab === "customize" && (
                <div className="flex flex-col gap-4 text-sm">
                  {/* Hats Section */}
                  <div>
                    <h4 className="font-extrabold text-slate-300 text-xs mb-2 uppercase tracking-wide">Pirate Hats</h4>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { key: "none", label: "None", emoji: "❌", price: 0 },
                        { key: "captain", label: "Captain", emoji: "⚓", price: 100 },
                        { key: "crown", label: "Crown", emoji: "👑", price: 250 },
                        { key: "bandana", label: "Bandana", emoji: "🧣", price: 50 },
                      ].map((item) => {
                        const isUnlocked = customization.unlockedHats.includes(item.key);
                        const isSelected = customization.selectedHat === item.key;
                        return (
                          <button
                            key={item.key}
                            onClick={() => isUnlocked ? selectItem("hat", item.key) : unlockItem("hat", item.key, item.price)}
                            className={`p-2.5 border rounded-2xl flex flex-col items-center justify-center transition-all ${
                              isSelected ? "border-amber-400 bg-amber-500/15" : "border-slate-800 hover:border-slate-700 bg-slate-900/60"
                            }`}
                          >
                            <span className="text-2xl mb-1">{item.emoji}</span>
                            <span className="text-[10px] font-extrabold text-slate-300 truncate w-full text-center">{item.label}</span>
                            {!isUnlocked && <span className="text-[9px] text-amber-400 font-black mt-0.5">🪙{item.price}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Skins Section */}
                  <div>
                    <h4 className="font-extrabold text-slate-300 text-xs mb-2 uppercase tracking-wide">Pirate Skins</h4>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { key: "default", label: "Default", emoji: "🧔", price: 0 },
                        { key: "skeleton", label: "Skeleton", emoji: "💀", price: 150 },
                        { key: "phantom", label: "Phantom", emoji: "👻", price: 300 },
                      ].map((item) => {
                        const isUnlocked = customization.unlockedSkins.includes(item.key);
                        const isSelected = customization.selectedSkin === item.key;
                        return (
                          <button
                            key={item.key}
                            onClick={() => isUnlocked ? selectItem("skin", item.key) : unlockItem("skin", item.key, item.price)}
                            className={`p-2.5 border rounded-2xl flex flex-col items-center justify-center transition-all ${
                              isSelected ? "border-amber-400 bg-amber-500/15" : "border-slate-800 hover:border-slate-700 bg-slate-900/60"
                            }`}
                          >
                            <span className="text-2xl mb-1">{item.emoji}</span>
                            <span className="text-[10px] font-extrabold text-slate-300 truncate w-full text-center">{item.label}</span>
                            {!isUnlocked && <span className="text-[9px] text-amber-400 font-black mt-0.5">🪙{item.price}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pets Section */}
                  <div>
                    <h4 className="font-extrabold text-slate-300 text-xs mb-2 uppercase tracking-wide">Pirate Pets</h4>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { key: "none", label: "None", emoji: "❌", price: 0 },
                        { key: "parrot", label: "Parrot", emoji: "🦜", price: 120 },
                        { key: "monkey", label: "Monkey", emoji: "🐒", price: 200 },
                      ].map((item) => {
                        const isUnlocked = customization.unlockedPets.includes(item.key);
                        const isSelected = customization.selectedPet === item.key;
                        return (
                          <button
                            key={item.key}
                            onClick={() => isUnlocked ? selectItem("pet", item.key) : unlockItem("pet", item.key, item.price)}
                            className={`p-2.5 border rounded-2xl flex flex-col items-center justify-center transition-all ${
                              isSelected ? "border-amber-400 bg-amber-500/15" : "border-slate-800 hover:border-slate-700 bg-slate-900/60"
                            }`}
                          >
                            <span className="text-2xl mb-1">{item.emoji}</span>
                            <span className="text-[10px] font-extrabold text-slate-300 truncate w-full text-center">{item.label}</span>
                            {!isUnlocked && <span className="text-[9px] text-amber-400 font-black mt-0.5">🪙{item.price}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Promo Code Input */}
                  <div className="mt-2 pt-4 border-t border-slate-800">
                    <h4 className="font-extrabold text-slate-300 text-xs mb-2 uppercase tracking-wide">Enter Promo Code</h4>
                    <form onSubmit={handlePromoCode} className="flex gap-2">
                      <input 
                        type="text" 
                        value={promoCode} 
                        onChange={(e) => setPromoCode(e.target.value)} 
                        placeholder="Secret code..." 
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs uppercase text-amber-400 placeholder-slate-600 focus:outline-none focus:border-amber-500"
                      />
                      <button type="submit" className="bg-amber-500/20 text-amber-400 border border-amber-500/40 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-amber-500/30">
                        Redeem
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* Tab 2: Map Biomes Selector */}
              {activeTab === "biomes" && (
                <div className="flex flex-col gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                  {[
                    { key: "tropical", title: "Tropical Paradise", desc: "Turquoise waters & lush green palms", icon: "🏝️", difficulty: "Normal", price: 0 },
                    { key: "arctic", title: "Frostbite Tundra", desc: "Frozen icy shores & snow crystals", icon: "❄️", difficulty: "Easy", price: 0 },
                    { key: "jungle", title: "Jungle Ruins", desc: "Rainforest canopy & toxic moss bogs", icon: "🌿", difficulty: "Medium", price: 100 },
                    { key: "haunted", title: "Cursed Skull Island", desc: "Purple waters & ghost fog", icon: "☠️", difficulty: "Medium", price: 150 },
                    { key: "volcano", title: "Volcanic Inferno", desc: "Lava rivers & active magma hazards", icon: "🌋", difficulty: "Hard", price: 250 },
                    { key: "atlantis", title: "Abyssal Atlantis", desc: "Sunken floor & neon biolum coral", icon: "🌊", difficulty: "Hard", price: 350 },
                    { key: "storm", title: "Lightning Reef", desc: "Tempest clouds & electric storm reefs", icon: "⚡", difficulty: "Extreme", price: 500 },
                  ].map((biome) => {
                    const isUnlocked = (customization.unlockedBiomes || ["tropical", "arctic"]).includes(biome.key);
                    const isSelected = selectedBiome === biome.key;
                    return (
                      <button
                        key={biome.key}
                        onClick={() => isUnlocked ? selectItem("biome", biome.key) : unlockItem("biome", biome.key, biome.price)}
                        className={`p-3 rounded-2xl border flex items-center justify-between transition-all ${
                          isSelected
                            ? "border-amber-400 bg-amber-500/15 shadow-[0_0_15px_rgba(245,158,11,0.2)]"
                            : "border-slate-800 bg-slate-900/40 hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-3 text-left">
                          <span className="text-2xl">{biome.icon}</span>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-200 text-xs">{biome.title}</span>
                              <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                                biome.difficulty === "Easy" || biome.difficulty === "Normal"
                                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                                  : biome.difficulty === "Medium"
                                  ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                                  : "bg-red-500/20 text-red-400 border border-red-500/30"
                              }`}>
                                {biome.difficulty}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">{biome.desc}</div>
                          </div>
                        </div>
                        {isSelected ? (
                          <span className="text-[10px] font-black text-amber-400 uppercase tracking-wider bg-amber-500/20 px-2 py-1 rounded-lg">Active</span>
                        ) : isUnlocked ? (
                          <span className="text-[10px] font-extrabold text-slate-400 hover:text-slate-200 bg-slate-800 px-2.5 py-1 rounded-lg">Select</span>
                        ) : (
                          <span className="text-[10px] font-black text-amber-400 bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 rounded-lg flex items-center gap-1">
                            🪙 {biome.price}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Tab 3: Leaderboard */}
              {activeTab === "leaderboard" && (
                <div className="flex flex-col gap-2">
                  {leaderboard.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-slate-900/80 border border-slate-800 p-3 rounded-2xl">
                      <div className="flex items-center gap-3">
                        <span className={`w-7 h-7 flex items-center justify-center rounded-xl text-xs font-black ${
                          idx === 0 ? "bg-amber-500 text-slate-950" : idx === 1 ? "bg-slate-300 text-slate-950" : idx === 2 ? "bg-amber-700 text-slate-950" : "bg-slate-800 text-slate-400"
                        }`}>
                          {idx + 1}
                        </span>
                        <span className="font-bold text-slate-200 text-sm">{item.username}</span>
                      </div>
                      <span className="font-black text-amber-400 text-sm">🪙 {item.gold}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Tab 4: Challenges */}
              {activeTab === "challenges" && (
                <div className="flex flex-col gap-2.5">
              {challenges.map((c, idx) => {
                const isComplete = (progression.completedChallenges || []).includes(c.id);
                return (
                  <div key={idx} className={`bg-slate-900/80 border ${isComplete ? "border-emerald-500/50" : "border-slate-800"} p-3.5 rounded-2xl flex items-center gap-3 relative overflow-hidden`}>
                    {isComplete && <div className="absolute inset-0 bg-emerald-500/10 pointer-events-none" />}
                    <div className={`p-2.5 rounded-xl border ${isComplete ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40" : "bg-amber-500/15 text-amber-400 border-amber-500/30"}`}>
                      {isComplete ? <span className="text-xl">✅</span> : <Calendar size={20} />}
                    </div>
                    <div className="flex-1">
                      <div className="font-extrabold text-slate-200 text-xs uppercase tracking-wide">Daily Task</div>
                      <div className="text-slate-400 text-xs mt-0.5">{c.desc}</div>
                    </div>
                    {isComplete ? (
                      <span className="text-xs font-black text-emerald-400 bg-emerald-500/20 px-2 py-1 rounded">DONE</span>
                    ) : (
                      <span className="text-[10px] font-black text-amber-400 bg-amber-500/20 px-2 py-1 rounded">150g</span>
                    )}
                  </div>
                );
              })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. LOBBY WAITING SCREEN */}
      {screen === "lobby" && (
        <div className="w-full max-w-md glass-panel-glow p-8 rounded-3xl flex flex-col gap-6 animate-pop text-center">
          <div className="flex flex-col items-center">
            <span className="text-6xl animate-float">⛵</span>
            <h2 className="font-pirate text-3xl gold-gradient-text mt-3">Crew Assembly</h2>
            <p className="text-xs text-slate-400 mt-1 uppercase font-extrabold tracking-wider">Room Code: <span className="text-amber-400 font-mono text-sm">{lobbyId}</span></p>
          </div>

          <div className="bg-slate-950 border border-amber-500/30 rounded-2xl p-4 flex flex-col gap-2 max-h-48 overflow-y-auto">
            {gameState.players.map((p, idx) => (
              <div key={idx} className="flex items-center justify-between text-sm py-2 px-3 bg-slate-900/60 rounded-xl border border-slate-800">
                <span className="font-bold text-slate-200">{p.username}</span>
                <span className="text-xs text-emerald-400 flex items-center gap-1.5 font-extrabold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" /> Ready
                </span>
              </div>
            ))}
          </div>

          <div className="flex gap-2.5">
            <button 
              onClick={handleLeaveGame}
              className="flex-1 py-3.5 border border-slate-700 hover:bg-slate-800 text-slate-300 font-bold rounded-2xl transition-all text-xs uppercase tracking-wide"
            >
              Leave
            </button>
            <button 
              onClick={forceStart}
              className="flex-1 py-3.5 gold-button rounded-2xl text-xs font-black uppercase tracking-wide"
            >
              Force Start
            </button>
          </div>
        </div>
      )}

      {/* 3. ACTIVE GAME PLAYING ARENA */}
      {screen === "playing" && (
        <div className="w-full max-w-5xl flex flex-col gap-4 animate-pop">
          {/* Top Interface Bar */}
          <div className="w-full glass-panel rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div>
                <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Pirate</div>
                <div className="font-extrabold text-slate-200 text-sm">{username}</div>
              </div>
              <div className="h-6 w-px bg-slate-800" />
              <div>
                <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Loot Gold</div>
                <div className="font-black text-amber-400 text-xl flex items-center gap-1">
                  🪙 {matchGold}
                </div>
              </div>
            </div>

            {/* Timer */}
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-extrabold text-amber-400 uppercase tracking-widest">Remaining Time</span>
              <span className="text-2xl font-black font-mono tracking-wide text-slate-100">
                {Math.floor(gameState.timer / 60)}:{(gameState.timer % 60).toString().padStart(2, "0")}
              </span>
            </div>

            {/* Full 10-item Hotbar */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {([
                { key: "boots",   emoji: "🥾", label: "Boots",   color: "#3b82f6" },
                { key: "shield",  emoji: "🛡️", label: "Shield",  color: "#22c55e" },
                { key: "bomb",    emoji: "💣", label: "Bomb",    color: "#ef4444" },
                { key: "compass", emoji: "🧭", label: "Compass", color: "#f59e0b" },
                { key: "lantern", emoji: "🪔", label: "Lantern", color: "#f97316" },
                { key: "ghost",   emoji: "👻", label: "Ghost",   color: "#a78bfa" },
                { key: "rum",     emoji: "🍺", label: "Rum",     color: "#dc2626" },
                { key: "map",     emoji: "🗺️", label: "Map",     color: "#06b6d4" },
                { key: "magnet",  emoji: "🧲", label: "Magnet",  color: "#ec4899" },
                { key: "anchor",  emoji: "⚓", label: "Anchor",  color: "#64748b" },
              ] as const).map(({ key, emoji, label, color }) => {
                const count = localInventory[key];
                return (
                  <button
                    key={key}
                    onClick={() => handleUseItem(key as any)}
                    disabled={count <= 0}
                    title={`${label} (${count})`}
                    className="relative w-10 h-10 rounded-xl flex items-center justify-center text-lg border transition-all disabled:opacity-30"
                    style={{
                      background: count > 0 ? `${color}22` : "rgba(15,23,42,0.9)",
                      borderColor: count > 0 ? color : "#1e293b",
                      boxShadow: count > 0 ? `0 0 10px ${color}44` : "none"
                    }}
                  >
                    {emoji}
                    {count > 0 && (
                      <span className="absolute -top-1 -right-1 text-[9px] font-black text-white rounded-full w-4 h-4 flex items-center justify-center border border-slate-900"
                        style={{ background: color }}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Objective Banner */}
          {objective && (
            <div className="w-full glass-panel rounded-2xl px-5 py-2.5 flex items-center gap-3 border border-amber-500/30">
              <span className="text-xl">🎯</span>
              <div className="flex-1">
                <span className="text-xs font-black text-amber-400 uppercase tracking-wider">Round Objective · </span>
                <span className="text-xs text-slate-300 font-semibold">{objective.desc}</span>
              </div>
              {relic?.holderId && (
                <span className="text-xs font-extrabold text-amber-300 bg-amber-500/15 px-2.5 py-1 rounded-lg border border-amber-500/30">
                  ⭐ {gameState.players.find(p => p.id === relic.holderId)?.username || "??"} holds the Relic
                </span>
              )}
            </div>
          )}

          {/* Interactive Game World Section */}
          <div className="w-full flex flex-col lg:flex-row gap-4 items-stretch">
            <div className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden relative min-h-[420px] flex items-center justify-center shadow-2xl">
              <canvas
                ref={canvasRef}
                width={1024}
                height={576}
                onClick={handleCanvasClick}
                className="w-full h-full object-contain bg-slate-950 cursor-crosshair rounded-2xl border border-amber-500/30 shadow-2xl touch-none select-none"
                style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
              />

              {/* Guide prompt */}
              <div className="absolute top-4 left-4 bg-slate-900/90 border border-slate-800 px-3.5 py-1.5 rounded-xl text-[11px] font-bold text-slate-300 pointer-events-none hidden md:block">
                Use WASD/Arrow Keys to Move. Click chests to unlock.
              </div>

              {/* VIRTUAL D-PAD FOR MOBILE */}
              {('ontouchstart' in window || navigator.maxTouchPoints > 0) && (
                <div 
                  className="absolute bottom-4 left-4 z-50 flex flex-col items-center gap-1 opacity-50 hover:opacity-100 transition-opacity select-none touch-none"
                  onContextMenu={(e) => e.preventDefault()}
                  style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
                >
                  <button 
                    className="w-10 h-10 bg-slate-900/80 rounded-full border border-amber-500/50 flex items-center justify-center text-amber-400 active:bg-amber-500/40 text-lg shadow-lg select-none"
                    onPointerDown={(e) => { e.preventDefault(); keysPressed.current["w"] = true; }}
                    onPointerUp={(e) => { e.preventDefault(); keysPressed.current["w"] = false; }}
                    onPointerLeave={(e) => { e.preventDefault(); keysPressed.current["w"] = false; }}
                    style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
                  >
                    ▲
                  </button>
                  <div className="flex gap-1">
                    <button 
                      className="w-10 h-10 bg-slate-900/80 rounded-full border border-amber-500/50 flex items-center justify-center text-amber-400 active:bg-amber-500/40 text-lg shadow-lg select-none"
                      onPointerDown={(e) => { e.preventDefault(); keysPressed.current["a"] = true; }}
                      onPointerUp={(e) => { e.preventDefault(); keysPressed.current["a"] = false; }}
                      onPointerLeave={(e) => { e.preventDefault(); keysPressed.current["a"] = false; }}
                      style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
                    >
                      ◀
                    </button>
                    <button 
                      className="w-10 h-10 bg-slate-900/80 rounded-full border border-amber-500/50 flex items-center justify-center text-amber-400 active:bg-amber-500/40 text-lg shadow-lg select-none"
                      onPointerDown={(e) => { e.preventDefault(); keysPressed.current["s"] = true; }}
                      onPointerUp={(e) => { e.preventDefault(); keysPressed.current["s"] = false; }}
                      onPointerLeave={(e) => { e.preventDefault(); keysPressed.current["s"] = false; }}
                      style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
                    >
                      ▼
                    </button>
                    <button 
                      className="w-10 h-10 bg-slate-900/80 rounded-full border border-amber-500/50 flex items-center justify-center text-amber-400 active:bg-amber-500/40 text-lg shadow-lg select-none"
                      onPointerDown={(e) => { e.preventDefault(); keysPressed.current["d"] = true; }}
                      onPointerUp={(e) => { e.preventDefault(); keysPressed.current["d"] = false; }}
                      onPointerLeave={(e) => { e.preventDefault(); keysPressed.current["d"] = false; }}
                      style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
                    >
                      ▶
                    </button>
                  </div>
                </div>
              )}

              {/* TRAP TOAST — visible red flash */}
              {trapToast && (
                <div key={trapToast.id} className="absolute top-6 left-1/2 -translate-x-1/2 bg-red-600/95 border-2 border-red-400 text-white font-black text-sm px-5 py-3 rounded-2xl shadow-[0_0_30px_rgba(239,68,68,0.7)] pointer-events-none animate-pop flex items-center gap-2">
                  <span>⚠️</span> {trapToast.msg}
                </div>
              )}

              {/* Custom Emote Action overlay */}
              <div className="absolute bottom-4 right-4 flex gap-1 bg-slate-900/90 border border-slate-800 p-1.5 rounded-xl">
                {["😀", "☠️", "⚓", "🦜", "💣"].map(e => (
                  <button 
                    key={e}
                    onClick={() => handleSendEmote(e)}
                    className="hover:scale-125 active:scale-90 transition-transform p-1 text-base"
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>

            {/* Side crew leaderboard & stats */}
            <div className="w-full lg:w-72 glass-panel rounded-2xl p-4 flex flex-col gap-4">
              <div>
                <h3 className="font-extrabold text-slate-300 text-xs mb-3 uppercase tracking-wider flex items-center gap-1.5">
                  <Users size={16} /> Active Pirates
                </h3>
                <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                  {gameState.players.map((p, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs py-2 px-3 bg-slate-950/60 rounded-xl border border-slate-800">
                      <span className="font-bold text-slate-200">{p.username}</span>
                      <span className="font-black text-amber-400">🪙 {p.gold}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-auto border-t border-slate-800 pt-4 flex gap-2">
                <button 
                  onClick={handleLeaveGame}
                  className="w-full py-3 border border-slate-700 hover:bg-slate-800 text-slate-300 font-extrabold rounded-xl transition-all text-xs uppercase tracking-wide flex items-center justify-center gap-1.5"
                >
                  <LogOut size={14} /> Quit Match
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. PODIUM SUMMARY WINNER CEREMONY */}
      {screen === "finished" && (
        <div className="w-full max-w-md glass-panel-glow p-8 rounded-3xl flex flex-col gap-6 animate-pop text-center">
          <div className="flex flex-col items-center">
            <span className="text-6xl animate-float">🏆</span>
            <h2 className="font-pirate text-3xl gold-gradient-text mt-3">Match Victory</h2>
            <p className="text-xs text-slate-400 mt-1 uppercase font-bold tracking-wider">The spoils have been divided!</p>
          </div>

          {/* Animated Podium Standings */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex flex-col gap-2">
            <h4 className="text-left font-black text-slate-400 text-[10px] uppercase tracking-wider mb-1">Final Standings</h4>
            {gameState.players.map((p, idx) => (
              <div key={idx} className="flex items-center justify-between text-sm py-2.5 px-3 bg-slate-900/60 rounded-xl border border-slate-800">
                <div className="flex items-center gap-2.5">
                  <span className={`w-6 h-6 flex items-center justify-center rounded-xl text-xs font-black ${
                    idx === 0 ? "bg-amber-500 text-slate-950" : "bg-slate-800 text-slate-400"
                  }`}>
                    {idx + 1}
                  </span>
                  <span className="font-bold text-slate-200">{p.username}</span>
                </div>
                <span className="font-black text-amber-400">🪙 {p.gold}</span>
              </div>
            ))}
          </div>

          {/* XP Gained Progress */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl text-left flex flex-col gap-2">
            <div className="flex justify-between items-center text-xs font-bold text-slate-400">
              <span>EXP Gained</span>
              <span className="text-amber-400 font-extrabold">+{gameState.players.find(p => p.id === playerId)?.gold || 0} XP</span>
            </div>
            <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
              <div 
                className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500" 
                style={{ width: `${(progression.xp % 1000) / 10}%` }}
              />
            </div>
          </div>

          <button 
            onClick={resetToMenu}
            className="w-full py-3.5 gold-button rounded-2xl text-xs uppercase tracking-wide flex items-center justify-center gap-1.5"
          >
            Return to Cabin <ArrowRight size={16} />
          </button>
        </div>
      )}

      {/* PUZZLE OVERLAY IF ACTIVE */}
      {activePuzzle && (
        <PuzzleMinigame
          chestId={activePuzzle.chestId}
          puzzleType={activePuzzle.puzzleType}
          difficulty={activePuzzle.difficulty}
          onSolve={handlePuzzleSolve}
          onClose={() => setActivePuzzle(null)}
        />
      )}
    </div>
  );
}
