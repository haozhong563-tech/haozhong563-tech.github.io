"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Stats = { energy: number; food: number; clean: number; mood: number };
type Save = Stats & { xp: number; affection: number; credits: number; signed: string };
type Action = "充电" | "投喂" | "清洁" | "玩耍";
type MiniGame = "catch" | "clean" | null;

const clamp = (n: number) => Math.max(0, Math.min(100, n));
const initial: Save = { energy: 82, food: 74, clean: 88, mood: 78, xp: 0, affection: 12, credits: 160, signed: "" };
const statMeta = [
  ["energy", "能量", "⚡", "#ffd100"],
  ["food", "饱食", "◆", "#ff8c42"],
  ["clean", "清洁", "✦", "#36bfff"],
  ["mood", "心情", "♥", "#39ff88"],
] as const;

function levelFromXp(xp: number) {
  return Math.min(30, Math.floor(xp / 100) + 1);
}

export default function Game() {
  const [save, setSave] = useState<Save>(initial);
  const [ready, setReady] = useState(false);
  const [panel, setPanel] = useState(false);
  const [home, setHome] = useState(false);
  const [game, setGame] = useState<MiniGame>(null);
  const [bubble, setBubble] = useState("嗨，指挥官。今天也一起发光吧！");
  const [mood, setMood] = useState("idle");
  const [combo, setCombo] = useState(0);
  const [pos, setPos] = useState({ x: 54, y: 47 });
  const [dragging, setDragging] = useState(false);
  const [score, setScore] = useState(0);
  const [time, setTime] = useState(30);
  const scoreRef = useRef(0);
  const holdTimer = useRef<number | null>(null);
  const dragOffset = useRef({ x: 0, y: 0 });
  const clickTimer = useRef<number | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const level = levelFromXp(save.xp);
  const low = Math.min(save.energy, save.food, save.clean, save.mood) < 26;

  useEffect(() => {
    try {
      const stored = localStorage.getItem("tata-pet-save");
      if (stored) setSave({ ...initial, ...JSON.parse(stored) });
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem("tata-pet-save", JSON.stringify(save));
  }, [save, ready]);

  useEffect(() => {
    const decay = window.setInterval(() => {
      setSave(s => ({
        ...s,
        energy: clamp(s.energy - (level >= 5 ? .32 : .4)),
        food: clamp(s.food - (level >= 5 ? .32 : .4)),
        clean: clamp(s.clean - (level >= 10 ? .22 : .32)),
        mood: clamp(s.mood - .24),
      }));
    }, 8000);
    return () => window.clearInterval(decay);
  }, [level]);

  useEffect(() => {
    if (!game) return;
    setTime(game === "catch" ? 30 : 20);
    setScore(0);
    scoreRef.current = 0;
    const timer = window.setInterval(() => setTime(t => {
      if (t <= 1) {
        window.clearInterval(timer);
        const reward = Math.max(20, scoreRef.current * 3);
        setSave(s => ({ ...s, credits: s.credits + reward, affection: s.affection + 5, clean: game === "clean" ? 100 : s.clean }));
        setBubble(`小游戏完成！获得 ${reward} 能量`);
        window.setTimeout(() => setGame(null), 700);
        return 0;
      }
      return t - 1;
    }), 1000);
    return () => window.clearInterval(timer);
  }, [game]);

  const tone = useCallback((freq = 440) => {
    try {
      const Ctx = window.AudioContext || (window as typeof window & { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = audio.current || (audio.current = new Ctx());
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = "square"; osc.frequency.value = freq; gain.gain.value = .025;
      gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .12);
      osc.connect(gain).connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + .13);
    } catch {}
  }, []);

  const care = (action: Action) => {
    const map: Record<Action, keyof Stats> = { "充电": "energy", "投喂": "food", "清洁": "clean", "玩耍": "mood" };
    if (save.credits < 8 && action !== "玩耍") {
      setBubble("能量库存不足啦，去玩小游戏补充吧！");
      return;
    }
    const key = map[action];
    setSave(s => ({ ...s, [key]: clamp(s[key] + 24), credits: action === "玩耍" ? s.credits : s.credits - 8, affection: s.affection + 2 }));
    setBubble({ "充电": "电量满满！滋滋——", "投喂": "晶片好香！还想再来一片。", "清洁": "闪闪发光，机甲焕新！", "玩耍": "嘿嘿，被你发现啦！" }[action]);
    setMood("happy"); tone(action === "充电" ? 720 : 520);
    window.setTimeout(() => setMood("idle"), 900);
  };

  const petClick = () => {
    if (dragging) return;
    setCombo(c => c + 1);
    setSave(s => ({ ...s, mood: clamp(s.mood + 2), affection: s.affection + (combo > 5 ? 2 : 1) }));
    const lines = ["再摸一下嘛。", "机甲核心在发热！", "收到你的信号啦。", "塔塔今天状态超棒！", "滋——好感同步中。"];
    setBubble(lines[Math.floor(Math.random() * lines.length)]);
    setMood(combo > 6 ? "burst" : "happy"); tone(combo > 6 ? 880 : 560);
    if (clickTimer.current) window.clearTimeout(clickTimer.current);
    clickTimer.current = window.setTimeout(() => { setCombo(0); setMood("idle"); }, 700);
  };

  const pointerDown = (e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    holdTimer.current = window.setTimeout(() => { setPanel(true); setMood("happy"); }, 700);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const pointerMove = (e: React.PointerEvent) => {
    if (!(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) return;
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    setDragging(true);
    setPos({ x: clamp((e.clientX / innerWidth) * 100), y: clamp((e.clientY / innerHeight) * 100) });
  };

  const pointerUp = (e: React.PointerEvent) => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    if (dragging) {
      const x = pos.x < 50 ? Math.max(7, pos.x) : Math.min(93, pos.x);
      setPos({ x, y: Math.max(16, Math.min(84, pos.y)) });
      setBubble(x < 15 || x > 85 ? "贴边侦察模式启动。" : "软着陆完成！");
      tone(340);
      window.setTimeout(() => setDragging(false), 80);
    } else petClick();
  };

  const upgrade = () => {
    if (save.credits < 50 || level >= 30) return;
    setSave(s => ({ ...s, credits: s.credits - 50, xp: s.xp + 100 }));
    setMood("levelup"); setBubble("核心升级！新的流光协议已解锁。"); tone(980);
    window.setTimeout(() => setMood("idle"), 1600);
  };

  const sign = () => {
    const today = new Date().toISOString().slice(0, 10);
    if (save.signed === today) return;
    setSave(s => ({ ...s, signed: today, credits: s.credits + 60, affection: s.affection + 8 }));
    setBubble("今日签到完成，能量仓已补给！");
  };

  return (
    <main className="game-shell">
      <div className="scanlines" />
      <header className="topbar">
        <div className="brand"><span className="brand-mark">T</span><div><b>TATA</b><small>MECHA COMPANION</small></div></div>
        <div className="level-chip"><span>LV.{String(level).padStart(2, "0")}</span><div><i style={{ width: `${save.xp % 100}%` }} /></div></div>
        <button className="energy-chip" onClick={() => setHome(true)} aria-label="打开养成主页"><span>⚡</span>{Math.floor(save.credits)}</button>
      </header>

      <section className="status-dock">
        {statMeta.map(([key, label, icon, color]) => (
          <div className="status-item" key={key}>
            <span style={{ color }}>{icon}</span><div><b>{label}</b><div className="meter"><i style={{ width: `${save[key]}%`, background: color }} /></div></div><em>{Math.round(save[key])}</em>
          </div>
        ))}
      </section>

      <div className="mission-card">
        <small>DAILY SIGNAL</small><b>今日陪伴计划</b><p>完成 2 次照料互动</p><div className="mission-progress"><i style={{ width: `${Math.min(100, save.affection % 20 * 10)}%` }} /></div>
      </div>

      <div className={`pet-wrap ${mood} ${low ? "low" : ""} ${pos.x < 15 || pos.x > 85 ? "edge" : ""}`}
        style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
        onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}>
        {low && <div className="warning">!</div>}
        <div className="speech">{bubble}</div>
        <div className="pet-aura" />
        <img src="/tata-runner-v2.png" alt="塔塔机甲萌宠" draggable={false} />
        <div className="pet-shadow" />
        {combo > 1 && <div className="combo">COMBO × {combo}</div>}
      </div>

      <div className="tip"><span>◈</span> 拖动塔塔到任意位置 · 长按开启功能仓</div>
      <nav className="care-bar">
        {(["充电", "投喂", "清洁", "玩耍"] as Action[]).map((a, i) => <button key={a} onClick={() => care(a)}><span>{["⚡", "◆", "✦", "♥"][i]}</span>{a}<small>{a === "玩耍" ? "FREE" : "-8"}</small></button>)}
        <button onClick={() => setPanel(true)}><span>▦</span>更多<small>MENU</small></button>
      </nav>

      {panel && <div className="modal-backdrop" onClick={() => setPanel(false)}>
        <section className="panel" onClick={e => e.stopPropagation()}>
          <button className="close" onClick={() => setPanel(false)}>×</button><small>FUNCTION BAY</small><h2>机甲功能仓</h2>
          <div className="panel-grid">
            <button onClick={() => { setHome(true); setPanel(false); }}><span>⌁</span><b>养成主页</b><small>状态与成长</small></button>
            <button onClick={() => { setGame("catch"); setPanel(false); }}><span>⚡</span><b>电光接福</b><small>30 秒休闲挑战</small></button>
            <button onClick={() => { setGame("clean"); setPanel(false); }}><span>✦</span><b>机甲清洁</b><small>擦亮塔塔机身</small></button>
            <button onClick={sign}><span>▣</span><b>每日签到</b><small>{save.signed === new Date().toISOString().slice(0, 10) ? "今日已领取" : "领取能量补给"}</small></button>
          </div>
        </section>
      </div>}

      {home && <div className="modal-backdrop" onClick={() => setHome(false)}>
        <section className="panel wide" onClick={e => e.stopPropagation()}><button className="close" onClick={() => setHome(false)}>×</button>
          <small>COMPANION CORE</small><h2>塔塔养成中心</h2>
          <div className="identity"><img src="/tata-runner-v2.png" alt="" /><div><b>塔塔 · {level < 16 ? "幼体" : "成体"}形态</b><p>好感阶段：{save.affection < 50 ? "陌生" : save.affection < 120 ? "熟识" : save.affection < 240 ? "亲密" : "终极羁绊"}</p></div><strong>♥ {save.affection}</strong></div>
          <div className="skills"><b>休闲技能协议</b>{[5, 10, 15, 20, 25, 30].map((n, i) => <span className={level >= n ? "on" : ""} key={n}>{["续航", "净尘", "共振", "储能", "守护", "流光"][i]}<small>LV.{n}</small></span>)}</div>
          <button className="upgrade" onClick={upgrade} disabled={level >= 30 || save.credits < 50}>{level >= 30 ? "已达最高羁绊等级" : "核心升级 · 消耗 50 能量"}</button>
        </section>
      </div>}

      {game && <div className="minigame">
        <div className="mini-hud"><button onClick={() => setGame(null)}>×</button><b>{game === "catch" ? "电光接福" : "机甲清洁"}</b><span>{time}s</span><strong>{score} PTS</strong></div>
        {game === "catch" ? <CatchGame onScore={() => { scoreRef.current += 1; setScore(scoreRef.current); tone(760); }} /> : <CleanGame score={score} onScore={() => { scoreRef.current += 1; setScore(scoreRef.current); tone(620); }} />}
      </div>}
    </main>
  );
}

function CatchGame({ onScore }: { onScore: () => void }) {
  const [balls, setBalls] = useState(() => Array.from({ length: 8 }, (_, i) => ({ id: i, x: 8 + Math.random() * 84, y: -Math.random() * 90, d: 3 + Math.random() * 3 })));
  const hit = (id: number) => {
    onScore();
    setBalls(bs => bs.map(b => b.id === id ? { ...b, x: 8 + Math.random() * 84, y: -10, d: 3 + Math.random() * 3 } : b));
  };
  return <div className="catch-field"><p>点击下落的黄色电光球</p>{balls.map(b => <button key={b.id} className="light-ball" style={{ left: `${b.x}%`, animationDuration: `${b.d}s`, animationDelay: `${b.y / 30}s` }} onClick={() => hit(b.id)}>⚡</button>)}</div>;
}

function CleanGame({ score, onScore }: { score: number; onScore: () => void }) {
  const spots = Array.from({ length: 14 }, (_, i) => i);
  return <div className="clean-field"><p>点击灰尘，让塔塔恢复闪亮</p><img src="/tata-runner-v2.png" alt="待清洁的塔塔" />{spots.map(i => i >= score ? <button key={i} className="dust" style={{ left: `${28 + (i * 17) % 48}%`, top: `${25 + (i * 29) % 48}%` }} onClick={onScore}>✦</button> : null)}{score >= spots.length && <strong>洁净协议完成！</strong>}</div>;
}
