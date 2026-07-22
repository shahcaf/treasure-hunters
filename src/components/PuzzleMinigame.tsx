import React, { useState, useEffect, useRef, useCallback } from "react";
import { X, KeyRound, Flame, Zap } from "lucide-react";
import { gameAudio } from "../utils/audio";

interface Props {
  chestId: string;
  puzzleType: string;
  difficulty: "normal" | "hard";
  onSolve: (success: boolean) => void;
  onClose: () => void;
}

const PUZZLE_NAMES: Record<string, string> = {
  timing:      "⚙️ Vault Lockpick",
  memory:      "🃏 Treasure Memory",
  sequence:    "🔮 Rune Cipher",
  cannon:      "💣 Cannon Powder",
  safecracker: "🔐 Safe Cracker",
  whack:       "🦀 Whack-a-Crab",
  ropebridge:  "🌉 Rope Balance",
  wordscramble:"📜 Pirate Cipher",
};

export const PuzzleMinigame: React.FC<Props> = ({ puzzleType, difficulty, onSolve, onClose }) => {
  const [result, setResult] = useState<"win" | "fail" | null>(null);

  const handleResult = useCallback((success: boolean) => {
    setResult(success ? "win" : "fail");
    setTimeout(() => onSolve(success), 900);
  }, [onSolve]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
         style={{ background: "rgba(2,6,23,0.88)", backdropFilter: "blur(12px)" }}>
      <div style={{
        background: "linear-gradient(145deg, #0f1929 0%, #111827 100%)",
        border: "2px solid rgba(245,158,11,0.55)",
        borderRadius: 24,
        boxShadow: "0 0 60px rgba(245,158,11,0.2), inset 0 0 30px rgba(245,158,11,0.04)",
        width: "100%", maxWidth: 440, overflow: "hidden",
        animation: "pop-in 0.25s cubic-bezier(0.34,1.56,0.64,1) both"
      }}>
        {/* Header */}
        <div style={{
          background: "linear-gradient(90deg, rgba(245,158,11,0.15), rgba(234,88,12,0.1))",
          borderBottom: "1px solid rgba(245,158,11,0.3)",
          padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between"
        }}>
          <div>
            <div style={{ fontFamily:"Fredoka,cursive", fontSize: 20, color: "#fcd34d", letterSpacing: 1 }}>
              {PUZZLE_NAMES[puzzleType] || "🔒 Chest Lock"}
            </div>
            <div style={{ fontSize: 11, color: "#f59e0b", fontWeight: 800, textTransform: "uppercase", letterSpacing: 2 }}>
              {difficulty === "hard" ? "⚡ Hard Mode" : "Normal Mode"}
            </div>
          </div>
          <button onClick={onClose} style={{
            background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 50, width: 32, height: 32, color: "#94a3b8", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center"
          }}><X size={16} /></button>
        </div>

        {/* Result overlay */}
        {result && (
          <div style={{
            position: "absolute", inset: 0, zIndex: 10,
            background: result === "win" ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            borderRadius: 24, backdropFilter: "blur(4px)"
          }}>
            <div style={{ fontSize: 64 }}>{result === "win" ? "🏆" : "💥"}</div>
            <div style={{ fontFamily:"Fredoka,cursive", fontSize: 28, color: result === "win" ? "#34d399" : "#f87171", marginTop: 8 }}>
              {result === "win" ? "Chest Unlocked!" : "Lock Jammed!"}
            </div>
          </div>
        )}

        {/* Puzzle Body */}
        <div style={{ padding: 24 }}>
          {puzzleType === "timing"      && <TimingPuzzle      difficulty={difficulty} onResult={handleResult} />}
          {puzzleType === "memory"      && <MemoryPuzzle      difficulty={difficulty} onResult={handleResult} />}
          {puzzleType === "sequence"    && <SequencePuzzle    difficulty={difficulty} onResult={handleResult} />}
          {puzzleType === "cannon"      && <CannonMashPuzzle  difficulty={difficulty} onResult={handleResult} />}
          {puzzleType === "safecracker" && <SafeCrackerPuzzle difficulty={difficulty} onResult={handleResult} />}
          {puzzleType === "whack"       && <WhackCrabPuzzle   difficulty={difficulty} onResult={handleResult} />}
          {puzzleType === "ropebridge"  && <RopeBridgePuzzle  difficulty={difficulty} onResult={handleResult} />}
          {puzzleType === "wordscramble"&& <WordScramblePuzzle difficulty={difficulty} onResult={handleResult} />}
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Shared style helpers
// ─────────────────────────────────────────────────────────────────────────────
const goldBtn = (extra?: React.CSSProperties): React.CSSProperties => ({
  background: "linear-gradient(135deg,#f59e0b,#d97706)",
  color: "#09110a", fontWeight: 900, border: "none", borderRadius: 14, cursor: "pointer",
  fontSize: 14, padding: "12px 20px", transition: "transform .15s, box-shadow .15s",
  boxShadow: "0 4px 18px rgba(245,158,11,0.4)", width: "100%", textAlign: "center", ...extra
});
const hint = (text: string) => (
  <div style={{ fontSize: 12, color: "#94a3b8", textAlign: "center", marginBottom: 16, fontWeight: 600 }}>{text}</div>
);
const track = (pct: number, color = "#f59e0b"): React.CSSProperties => ({
  height: 14, borderRadius: 99, overflow: "hidden",
  background: "#0f172a", border: "2px solid rgba(255,255,255,0.08)", marginBottom: 16
});

// ─────────────────────────────────────────────────────────────────────────────
// 1. VAULT LOCKPICK — rotating needle, hit the green arc
// ─────────────────────────────────────────────────────────────────────────────
const TimingPuzzle: React.FC<{ difficulty: string; onResult: (b: boolean) => void }> = ({ difficulty, onResult }) => {
  const [angle, setAngle] = useState(0);
  const ref = useRef<number | null>(null);
  const speed = difficulty === "hard" ? 4.5 : 2.8;
  const arcMin = 120, arcMax = difficulty === "hard" ? 158 : 185;

  useEffect(() => {
    const tick = () => { setAngle(a => (a + speed) % 360); ref.current = requestAnimationFrame(tick); };
    ref.current = requestAnimationFrame(tick);
    return () => { if (ref.current) cancelAnimationFrame(ref.current); };
  }, [speed]);

  const attempt = useCallback(() => {
    if (ref.current) cancelAnimationFrame(ref.current);
    const ok = angle >= arcMin && angle <= arcMax;
    ok ? gameAudio.playPowerup() : gameAudio.playTrap();
    onResult(ok);
  }, [angle, onResult]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.code === "Space") { e.preventDefault(); attempt(); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [attempt]);

  const r = 90;
  const needleX = Math.cos(((angle - 90) * Math.PI) / 180) * r;
  const needleY = Math.sin(((angle - 90) * Math.PI) / 180) * r;
  const arcA1 = ((arcMin - 90) * Math.PI) / 180;
  const arcA2 = ((arcMax - 90) * Math.PI) / 180;
  const arcX1 = Math.cos(arcA1) * (r + 8); const arcY1 = Math.sin(arcA1) * (r + 8);
  const arcX2 = Math.cos(arcA2) * (r + 8); const arcY2 = Math.sin(arcA2) * (r + 8);

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
      {hint("Hit SPACE or tap PICK LOCK when the needle is in the green zone!")}
      <svg width={220} height={220} style={{ overflow: "visible" }}>
        {/* Background ring */}
        <circle cx={110} cy={110} r={r} fill="none" stroke="#1e293b" strokeWidth={20} />
        {/* Green arc */}
        <path
          d={`M ${110 + arcX1} ${110 + arcY1} A ${r+8} ${r+8} 0 ${arcMax - arcMin > 180 ? 1 : 0} 1 ${110 + arcX2} ${110 + arcY2}`}
          fill="none" stroke="#22c55e" strokeWidth={18} strokeLinecap="round"
          style={{ filter: "drop-shadow(0 0 8px #22c55e)" }}
        />
        {/* Tick marks */}
        {Array.from({ length: 24 }, (_, i) => {
          const a = ((i * 15 - 90) * Math.PI) / 180;
          const x1 = Math.cos(a) * (r - 14); const y1 = Math.sin(a) * (r - 14);
          const x2 = Math.cos(a) * (r - 6);  const y2 = Math.sin(a) * (r - 6);
          return <line key={i} x1={110+x1} y1={110+y1} x2={110+x2} y2={110+y2} stroke="#334155" strokeWidth={2} />;
        })}
        {/* Needle */}
        <line x1={110} y1={110} x2={110 + needleX} y2={110 + needleY}
          stroke="#f59e0b" strokeWidth={4} strokeLinecap="round"
          style={{ filter: "drop-shadow(0 0 6px #f59e0b)" }} />
        {/* Centre */}
        <circle cx={110} cy={110} r={14} fill="#0f172a" stroke="#f59e0b" strokeWidth={2.5} />
        <KeyRound x={102} y={102} size={16} color="#f59e0b" />
      </svg>
      <button style={goldBtn()} onMouseDown={attempt}>🔑 PICK LOCK</button>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. MEMORY MATCH — gold foil cards
// ─────────────────────────────────────────────────────────────────────────────
const MemoryPuzzle: React.FC<{ difficulty: string; onResult: (b: boolean) => void }> = ({ difficulty, onResult }) => {
  const icons = ["⚓","🦜","🪙","☠️","⚔️","🧭","🌋","🗺️","🐙","💎"];
  const pairs = difficulty === "hard" ? 4 : 3;
  const [cards, setCards] = useState<{ id: number; icon: string; flipped: boolean; matched: boolean }[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const pool = icons.slice(0, pairs);
    setCards([...pool, ...pool].map((ic, i) => ({ id: i, icon: ic, flipped: false, matched: false }))
      .sort(() => Math.random() - 0.5));
  }, [difficulty]);

  const flip = (id: number) => {
    if (locked || selected.length >= 2) return;
    const c = cards.find(c => c.id === id);
    if (!c || c.flipped || c.matched) return;
    setCards(cs => cs.map(c => c.id === id ? { ...c, flipped: true } : c));
    const ns = [...selected, id];
    setSelected(ns);

    if (ns.length === 2) {
      setLocked(true);
      const [a, b] = [cards.find(c => c.id === ns[0])!, cards.find(c => c.id === ns[1])!];
      if (a.icon === b.icon) {
        gameAudio.playCoin();
        setTimeout(() => {
          setCards(cs => cs.map(c => (c.id === ns[0] || c.id === ns[1]) ? { ...c, matched: true } : c));
          setSelected([]);
          setLocked(false);
        }, 300);
      } else {
        setTimeout(() => {
          setCards(cs => cs.map(c => (c.id === ns[0] || c.id === ns[1]) ? { ...c, flipped: false } : c));
          setSelected([]);
          setLocked(false);
        }, 750);
      }
    }
  };

  useEffect(() => {
    if (cards.length > 0 && cards.every(c => c.matched)) setTimeout(() => onResult(true), 400);
  }, [cards]);

  const cols = pairs === 4 ? 4 : 3;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      {hint("Match all pairs of identical treasure icons!")}
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 10, width: "100%" }}>
        {cards.map(c => (
          <button key={c.id} onClick={() => flip(c.id)} style={{
            height: 62, borderRadius: 14, fontSize: 24,
            background: c.flipped || c.matched
              ? "linear-gradient(135deg,#1e3a52,#0f2035)"
              : "linear-gradient(135deg,#7c3102,#451a03)",
            border: `2px solid ${c.matched ? "#22c55e" : c.flipped ? "#f59e0b" : "rgba(245,158,11,0.3)"}`,
            cursor: "pointer", transition: "all .2s",
            boxShadow: c.flipped || c.matched ? "0 0 14px rgba(245,158,11,0.3)" : "none",
            color: "#fff", transform: "scale(1)"
          }}>
            {(c.flipped || c.matched) ? c.icon : ""}
          </button>
        ))}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. RUNE CIPHER SEQUENCE — tap lit runes in order
// ─────────────────────────────────────────────────────────────────────────────
const SequencePuzzle: React.FC<{ difficulty: string; onResult: (b: boolean) => void }> = ({ difficulty, onResult }) => {
  const len = difficulty === "hard" ? 5 : 4;
  const [seq, setSeq] = useState<number[]>([]);
  const [input, setInput] = useState<number[]>([]);
  const [lit, setLit] = useState<number | null>(null);
  const [phase, setPhase] = useState<"watch"|"repeat">("watch");

  const runes = [
    { sym: "🔥", lbl: "Fire",  bg: "linear-gradient(135deg,#dc2626,#ea580c)" },
    { sym: "💧", lbl: "Wave",  bg: "linear-gradient(135deg,#1d4ed8,#0e7490)" },
    { sym: "☠️", lbl: "Skull", bg: "linear-gradient(135deg,#7e22ce,#1e1b4b)" },
    { sym: "🪙", lbl: "Coin",  bg: "linear-gradient(135deg,#ca8a04,#a16207)" },
  ];

  useEffect(() => {
    const s = Array.from({ length: len }, () => Math.floor(Math.random() * 4));
    setSeq(s);
    const play = async () => {
      setPhase("watch");
      await new Promise(r => setTimeout(r, 600));
      for (const i of s) {
        setLit(i); await new Promise(r => setTimeout(r, 480));
        setLit(null); await new Promise(r => setTimeout(r, 160));
      }
      setPhase("repeat");
    };
    play();
  }, [len]);

  const tap = (idx: number) => {
    if (phase !== "repeat") return;
    gameAudio.playCoin();
    const ni = [...input, idx];
    const step = ni.length - 1;
    if (ni[step] !== seq[step]) { gameAudio.playTrap(); onResult(false); return; }
    if (ni.length === seq.length) { gameAudio.playPowerup(); onResult(true); return; }
    setInput(ni);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      {hint(phase === "watch" ? "👁 Memorise the glowing rune sequence…" : "✋ Tap the runes in the same order!")}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, width: "100%" }}>
        {runes.map((r, i) => (
          <button key={i} disabled={phase === "watch"} onClick={() => tap(i)} style={{
            height: 80, borderRadius: 18, border: `2px solid ${lit === i ? "#fbbf24" : "rgba(255,255,255,0.1)"}`,
            background: r.bg, cursor: phase === "repeat" ? "pointer" : "not-allowed",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            gap: 4, transition: "all .15s",
            boxShadow: lit === i ? "0 0 28px rgba(251,191,36,0.8)" : "none",
            transform: lit === i ? "scale(1.08)" : "scale(1)"
          }}>
            <span style={{ fontSize: 26 }}>{r.sym}</span>
            <span style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: 1, color: "#f1f5f9" }}>{r.lbl}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 4. CANNON POWDER BLAST — button mash
// ─────────────────────────────────────────────────────────────────────────────
const CannonMashPuzzle: React.FC<{ difficulty: string; onResult: (b: boolean) => void }> = ({ difficulty, onResult }) => {
  const target = difficulty === "hard" ? 35 : 22;
  const [presses, setPresses] = useState(0);
  const [time, setTime] = useState(5.0);
  const done = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setTime(p => {
      const next = Math.max(0, +(p - 0.1).toFixed(1));
      if (next === 0 && !done.current) {
        done.current = true;
        const ok = presses >= target;
        ok ? gameAudio.playExplosion() : gameAudio.playTrap();
        onResult(ok);
      }
      return next;
    }), 100);
    return () => clearInterval(t);
  }, [presses, target]);

  const mash = () => { if (time > 0 && !done.current) { setPresses(p => p + 1); gameAudio.playCoin(); } };

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.code === "Space") { e.preventDefault(); mash(); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [time]);

  const pct = Math.min(1, presses / target);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      {hint("Mash SPACE or TAP the cannon to load powder before time runs out!")}
      <div style={track(pct)}>
        <div style={{ height: "100%", width: `${pct * 100}%`, background: pct >= 1 ? "#22c55e" : "linear-gradient(90deg,#f59e0b,#ea580c)", transition: "width .07s", borderRadius: 99 }} />
      </div>
      <div style={{ fontSize: 13, fontWeight: 800, color: presses >= target ? "#34d399" : "#f59e0b" }}>
        {presses} / {target} powder   ·   ⏱ {time.toFixed(1)}s
      </div>
      <button style={{ ...goldBtn(), background: "linear-gradient(135deg,#dc2626,#b91c1c)", boxShadow:"0 4px 20px rgba(239,68,68,0.5)" }}
        onMouseDown={mash}>
        <Flame size={16} style={{ marginRight: 6, verticalAlign: "middle" }} /> FIRE CANNON!
      </button>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 5. SAFE CRACKER — three sequential dials to crack in order
// ─────────────────────────────────────────────────────────────────────────────
const SafeCrackerPuzzle: React.FC<{ difficulty: string; onResult: (b: boolean) => void }> = ({ difficulty, onResult }) => {
  const numDials = difficulty === "hard" ? 3 : 2;
  const [targets] = useState(() => Array.from({ length: numDials }, () => Math.floor(Math.random() * 10)));
  const [values, setValues] = useState(() => Array.from({ length: numDials }, () => 0));
  const [cracked, setCracked] = useState(() => Array.from({ length: numDials }, () => false));
  const [current, setCurrent] = useState(0);

  const spin = (dir: 1 | -1) => {
    setValues(v => {
      const nv = [...v];
      nv[current] = (nv[current] + dir + 10) % 10;
      return nv;
    });
  };

  const tryDial = () => {
    if (values[current] === targets[current]) {
      gameAudio.playCoin();
      const nc = [...cracked]; nc[current] = true; setCracked(nc);
      if (current + 1 >= numDials) {
        setTimeout(() => { gameAudio.playPowerup(); onResult(true); }, 400);
      } else {
        setCurrent(c => c + 1);
      }
    } else {
      gameAudio.playTrap();
      onResult(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      {hint(`Crack all ${numDials} dials! Spin to the right digit, then press CONFIRM.`)}
      <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
        {Array.from({ length: numDials }, (_, i) => (
          <div key={i} style={{
            background: cracked[i] ? "rgba(34,197,94,0.15)" : i === current ? "rgba(245,158,11,0.12)" : "rgba(255,255,255,0.04)",
            border: `2px solid ${cracked[i] ? "#22c55e" : i === current ? "#f59e0b" : "#334155"}`,
            borderRadius: 16, padding: "14px 18px", display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
            minWidth: 90, transition: "all .2s"
          }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase", letterSpacing: 1 }}>Dial {i + 1}</div>
            <div style={{ fontSize: 42, fontWeight: 900, color: cracked[i] ? "#22c55e" : i === current ? "#fbbf24" : "#475569", fontFamily: "monospace" }}>
              {cracked[i] ? "✓" : values[i]}
            </div>
            {!cracked[i] && i === current && (
              <div style={{ display: "flex", gap: 6 }}>
                <button onClick={() => spin(-1)} style={{ background:"#1e293b", border:"1px solid #334155", borderRadius:8, color:"#94a3b8", padding:"4px 10px", cursor:"pointer", fontSize:18 }}>−</button>
                <button onClick={() => spin(1)}  style={{ background:"#1e293b", border:"1px solid #334155", borderRadius:8, color:"#94a3b8", padding:"4px 10px", cursor:"pointer", fontSize:18 }}>+</button>
              </div>
            )}
          </div>
        ))}
      </div>
      {!cracked[current] && (
        <button style={goldBtn({ marginTop: 4 })} onClick={tryDial}>🔐 CONFIRM DIAL {current + 1}</button>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 6. WHACK-A-CRAB — click crabs before they hide
// ─────────────────────────────────────────────────────────────────────────────
const WhackCrabPuzzle: React.FC<{ difficulty: string; onResult: (b: boolean) => void }> = ({ difficulty, onResult }) => {
  const GRID = 9;
  const NEEDED = difficulty === "hard" ? 8 : 6;
  const SPEED  = difficulty === "hard" ? 900 : 1300;
  const [slots, setSlots] = useState<boolean[]>(Array(GRID).fill(false));
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [timeLeft, setTimeLeft] = useState(10);
  const done = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setTimeLeft(p => {
      if (p <= 1 && !done.current) { done.current = true; onResult(hits >= NEEDED); }
      return Math.max(0, p - 1);
    }), 1000);
    return () => clearInterval(t);
  }, [hits, NEEDED]);

  useEffect(() => {
    const spawn = () => {
      if (done.current) return;
      const idx = Math.floor(Math.random() * GRID);
      setSlots(s => { const ns = [...s]; ns[idx] = true; return ns; });
      setTimeout(() => {
        setSlots(s => { const ns = [...s]; if (ns[idx]) { ns[idx] = false; setMisses(m => m + 1); } return ns; });
      }, SPEED);
    };
    const i = setInterval(spawn, difficulty === "hard" ? 600 : 900);
    return () => clearInterval(i);
  }, [difficulty, SPEED]);

  useEffect(() => {
    if (misses >= 4 && !done.current) { done.current = true; gameAudio.playTrap(); onResult(false); }
    if (hits >= NEEDED && !done.current) { done.current = true; gameAudio.playPowerup(); onResult(true); }
  }, [hits, misses, NEEDED]);

  const whack = (i: number) => {
    if (!slots[i] || done.current) return;
    gameAudio.playCoin();
    setSlots(s => { const ns = [...s]; ns[i] = false; return ns; });
    setHits(h => h + 1);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      {hint(`Click the crabs before they hide! Hit ${NEEDED} to win. 4 misses = fail.`)}
      <div style={{ display:"flex", gap: 16, justifyContent:"center", fontSize:14, fontWeight:800 }}>
        <span style={{color:"#22c55e"}}>✅ {hits}/{NEEDED}</span>
        <span style={{color:"#94a3b8"}}>⏱ {timeLeft}s</span>
        <span style={{color:"#ef4444"}}>❌ {misses}/4</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, width: "100%" }}>
        {slots.map((active, i) => (
          <button key={i} onClick={() => whack(i)} style={{
            height: 70, borderRadius: 16, fontSize: 32, cursor: "pointer",
            background: active ? "linear-gradient(135deg,#0e4429,#15803d)" : "#0f172a",
            border: `2px solid ${active ? "#22c55e" : "#1e293b"}`,
            transition: "all .1s", transform: active ? "scale(1.1)" : "scale(0.95)",
            boxShadow: active ? "0 0 18px rgba(34,197,94,0.5)" : "none"
          }}>
            {active ? "🦀" : ""}
          </button>
        ))}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 7. ROPE BRIDGE BALANCE — keep a balance bar centred
// ─────────────────────────────────────────────────────────────────────────────
const RopeBridgePuzzle: React.FC<{ difficulty: string; onResult: (b: boolean) => void }> = ({ difficulty, onResult }) => {
  const [pos, setPos] = useState(0);        // -100 to +100
  const [velocity, setVelocity] = useState(() => (Math.random() > 0.5 ? 1.2 : -1.2));
  const [inZone, setInZone] = useState(0);  // ticks in the safe zone
  const NEED = difficulty === "hard" ? 40 : 30; // ticks (50ms each)
  const DRIFT = difficulty === "hard" ? 0.6 : 0.4;
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const done = useRef(false);

  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") keysRef.current.left = true;
      if (e.code === "ArrowRight"|| e.code === "KeyD") keysRef.current.right = true;
    };
    const ku = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") keysRef.current.left = false;
      if (e.code === "ArrowRight"|| e.code === "KeyD") keysRef.current.right = false;
    };
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    return () => { window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      if (done.current) return;
      setPos(p => {
        setVelocity(v => {
          let nv = v + (Math.random() - 0.5) * DRIFT;
          if (keysRef.current.left)  nv -= 1.5;
          if (keysRef.current.right) nv += 1.5;
          nv = Math.max(-5, Math.min(5, nv));
          return nv;
        });
        const np = Math.max(-100, Math.min(100, p + velocity));
        if (Math.abs(np) > 90) { done.current = true; gameAudio.playTrap(); onResult(false); }
        if (Math.abs(np) < 25) {
          setInZone(z => {
            if (z + 1 >= NEED) { done.current = true; gameAudio.playPowerup(); onResult(true); }
            return z + 1;
          });
        } else {
          setInZone(0);
        }
        return np;
      });
    }, 50);
    return () => clearInterval(t);
  }, [velocity, NEED, DRIFT]);

  const progress = inZone / NEED;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      {hint("Use ← → arrow keys to keep the plank centred. Don't fall!")}
      {/* Balance bar */}
      <div style={{ position:"relative", width:"100%", height: 40, background:"#0f172a", borderRadius: 99, border:"2px solid #1e293b", overflow:"hidden" }}>
        {/* Safe zone */}
        <div style={{ position:"absolute", left:"37.5%", width:"25%", height:"100%", background:"rgba(34,197,94,0.15)", borderLeft:"2px solid #22c55e", borderRight:"2px solid #22c55e" }} />
        {/* Marker */}
        <div style={{
          position:"absolute", top: 4, width: 32, height: 32, borderRadius: "50%",
          background: Math.abs(pos) < 25 ? "#22c55e" : "#ef4444",
          border: "3px solid rgba(255,255,255,0.3)",
          left: `calc(${((pos + 100) / 200) * 100}% - 16px)`,
          transition: "background .2s",
          boxShadow: Math.abs(pos) < 25 ? "0 0 14px #22c55e" : "0 0 14px #ef4444"
        }} />
      </div>
      {/* Hold progress */}
      <div style={track(progress)}>
        <div style={{ height:"100%", width:`${progress*100}%`, background:"linear-gradient(90deg,#22c55e,#16a34a)", borderRadius: 99 }} />
      </div>
      <div style={{ fontSize:13, fontWeight:800, color:"#94a3b8" }}>
        Hold steady: {Math.round(progress * 100)}% / 100%
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 8. PIRATE WORD SCRAMBLE — unscramble a pirate word
// ─────────────────────────────────────────────────────────────────────────────
const WORDS = [
  { word: "PLUNDER",  hint: "To raid and steal" },
  { word: "BUCCANEER",hint: "A pirate" },
  { word: "CUTLASS",  hint: "A curved sword" },
  { word: "DOUBLOON", hint: "A gold coin" },
  { word: "GALLEON",  hint: "A large ship" },
  { word: "MAROON",   hint: "Abandoned on an island" },
  { word: "TREASURE", hint: "What we seek!" },
  { word: "FREEBOOTER",hint:"Another word for pirate" },
  { word: "STARBOARD", hint:"Right side of the ship" },
  { word: "BOATSWAIN", hint:"Ship's officer" },
];

const WordScramblePuzzle: React.FC<{ difficulty: string; onResult: (b: boolean) => void }> = ({ difficulty, onResult }) => {
  const [entry] = useState(() => WORDS[Math.floor(Math.random() * WORDS.length)]);
  const [scrambled] = useState(() => entry.word.split("").sort(() => Math.random() - 0.5).join(""));
  const [guess, setGuess] = useState("");
  const [shake, setShake] = useState(false);
  const maxLen = difficulty === "hard" ? 0 : Infinity; // in hard mode no hints shown

  const submit = () => {
    if (guess.toUpperCase() === entry.word) { gameAudio.playPowerup(); onResult(true); }
    else {
      gameAudio.playTrap();
      setShake(true);
      setGuess("");
      setTimeout(() => setShake(false), 500);
    }
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:14 }}>
      {hint("Unscramble the pirate word to crack the code!")}
      <div style={{ fontFamily:"monospace", fontSize: 32, fontWeight: 900, letterSpacing: 8,
        color: "#f59e0b", textShadow: "0 0 20px rgba(245,158,11,0.6)",
        padding: "10px 20px", background:"#0f172a", borderRadius:12, border:"2px solid rgba(245,158,11,0.3)"
      }}>
        {scrambled}
      </div>
      {difficulty !== "hard" && (
        <div style={{ fontSize:12, color:"#64748b" }}>💡 Hint: {entry.hint}</div>
      )}
      <input
        value={guess}
        onChange={e => setGuess(e.target.value.toUpperCase())}
        onKeyDown={e => { if (e.key === "Enter") submit(); }}
        maxLength={entry.word.length}
        placeholder="Type your answer…"
        style={{
          width:"100%", padding:"12px 16px", borderRadius:12, fontSize:18, fontWeight:800,
          background:"#0f172a", border:`2px solid ${shake ? "#ef4444" : "rgba(245,158,11,0.4)"}`,
          color:"#f1f5f9", textAlign:"center", letterSpacing:4, outline:"none",
          fontFamily:"monospace", transition:"border .2s",
          animation: shake ? "shake 0.4s" : "none"
        }}
      />
      <style>{`@keyframes shake { 0%,100%{transform:translateX(0)} 20%,60%{transform:translateX(-8px)} 40%,80%{transform:translateX(8px)} }`}</style>
      <button style={goldBtn()} onClick={submit}>📜 SUBMIT ANSWER</button>
    </div>
  );
};
