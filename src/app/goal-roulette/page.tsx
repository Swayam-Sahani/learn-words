"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Navigation from "../Navigation";

const palette = ["#e9a44b", "#73a79d", "#e47764", "#8e83bd", "#d9bd64", "#5989a0", "#c57b9a", "#79a86b"];
type Goal = { id: string; text: string };

export default function GoalRoulettePage() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [goals, setGoals] = useState<Goal[]>([]);
  const [ownerId, setOwnerId] = useState("");
  const [input, setInput] = useState("");
  const [turn, setTurn] = useState(0);
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingGoals, setLoadingGoals] = useState(true);
  const [savingGoal, setSavingGoal] = useState(false);
  const [deletingGoal, setDeletingGoal] = useState("");
  const [storageError, setStorageError] = useState("");
  const slice = 360 / Math.max(1, goals.length);
  const gradient = goals.map((_, i) => `${palette[i % palette.length]} ${i * slice}deg ${(i + 1) * slice}deg`).join(", ");

  useEffect(() => {
    const savedTheme = localStorage.getItem("wordwise-theme-v1") === "dark" ? "dark" : "light";
    setTheme(savedTheme);
    document.documentElement.dataset.theme = savedTheme;

    const savedOwnerId = localStorage.getItem("wordwise-goal-owner-v1");
    const nextOwnerId = savedOwnerId || crypto.randomUUID();
    if (!savedOwnerId) localStorage.setItem("wordwise-goal-owner-v1", nextOwnerId);
    setOwnerId(nextOwnerId);
    fetch(`/api/goals?ownerId=${encodeURIComponent(nextOwnerId)}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load saved goals.");
        setGoals(Array.isArray(data.goals) ? data.goals : []);
      })
      .catch((error: unknown) => setStorageError(error instanceof Error ? error.message : "Could not load saved goals."))
      .finally(() => setLoadingGoals(false));
  }, []);

  function toggleTheme() {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    localStorage.setItem("wordwise-theme-v1", nextTheme);
    document.documentElement.dataset.theme = nextTheme;
  }

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || !ownerId || savingGoal) return;
    setSavingGoal(true);
    setStorageError("");
    try {
      const response = await fetch("/api/goals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ownerId, text }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this goal.");
      setGoals((items) => [...items, data.goal as Goal]);
      setInput("");
      setResult("");
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not save this goal.");
    } finally {
      setSavingGoal(false);
    }
  }

  async function removeGoal(goal: Goal) {
    if (!ownerId || deletingGoal) return;
    setDeletingGoal(goal.id);
    setStorageError("");
    try {
      const response = await fetch("/api/goals", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ownerId, id: goal.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete this goal.");
      setGoals((items) => items.filter((item) => item.id !== goal.id));
      setResult("");
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not delete this goal.");
    } finally {
      setDeletingGoal("");
    }
  }

  function spin() {
    if (busy || !goals.length) return;
    const winner = Math.floor(Math.random() * goals.length);
    const target = 360 - (winner * slice + slice / 2);
    setTurn((current) => current + 1800 + ((target - current % 360 + 360) % 360));
    setBusy(true);
    window.setTimeout(() => { setResult(goals[winner].text); setBusy(false); }, 4200);
  }

  return <main className="page"><div className="app-shell">
    <header className="topbar goal-topbar"><Link className="brand" href="/" aria-label="Wordwise home"><span className="brand-icon"><img className="brand-image" src="/wordwise-mark.svg" alt="" width="40" height="40" /></span><span>wordwise</span></Link><Navigation current="/goal-roulette" theme={theme} onToggleTheme={toggleTheme} className="goal-nav" /></header>
    <section className="intro"><div className="eyebrow">✦ &nbsp; YOUR DAY, IN MOTION</div><h1>Make it <em>happen.</em></h1><p>Put your goals on the wheel. Give it a spin. Then show up for what comes around.</p></section>
    <section className="layout">
      <div className="wheel-column"><div className="wheel-wrap"><i className="pointer"/><div className="wheel" style={{ background: `conic-gradient(${gradient || "#e9a44b 0deg 360deg"})`, transform: `rotate(${turn}deg)` }}>
        {goals.map((goal, i) => {
          const angle = i * slice + slice / 2;
          return <span className="label" key={goal.id} style={{ "--angle": `${angle}deg`, "--counter-angle": `${-angle}deg` } as React.CSSProperties}>{goal.text}</span>;
        })}<b className={`hub ${result ? "hub-result" : ""}`} aria-live="polite">{result || "✳"}</b>
      </div></div><button className="spin" onClick={spin} disabled={busy || !goals.length}>{busy ? "SPINNING…" : "SPIN THE WHEEL"}<span>↗</span></button><small>{goals.length} goals in the mix</small>
      <div className="result" aria-live="polite">{result && <><span>THE WHEEL HAS SPOKEN</span><strong>{result}</strong><small>One thing at a time. You’ve got this.</small></>}</div></div>
      <aside><div className="heading"><div><div className="eyebrow">YOUR LINEUP</div><h2>Goals to go</h2></div><b>{String(goals.length).padStart(2, "0")}</b></div>
        <form onSubmit={add}><label className="sr" htmlFor="goal">Add a goal</label><input id="goal" value={input} onChange={(e) => setInput(e.target.value)} placeholder="What do you want to do?" maxLength={64}/><button aria-label="Add goal" disabled={savingGoal || !ownerId}>{savingGoal ? "…" : "+"}</button></form>
        {storageError && <p className="storage-error" role="status">{storageError}</p>}
        <div className="list">{loadingGoals ? <p className="empty">Loading saved goals…</p> : goals.length ? goals.map((goal, i) => <div className="row" key={goal.id}><i style={{ background: palette[i % palette.length] }}/><span>{goal.text}</span><button className="remove" aria-label={`Delete ${goal.text}`} title="Delete goal" disabled={deletingGoal === goal.id} onClick={() => void removeGoal(goal)}>{deletingGoal === goal.id ? "…" : "×"}</button></div>) : <p className="empty">Your wheel is waiting.<br/>Add a goal above to begin.</p>}</div>
        <div className="foot">✦ &nbsp; Every spin is a fresh start.</div></aside>
    </section><footer>SMALL STEPS STILL MOVE YOU FORWARD &nbsp; ✳</footer>
    <style jsx>{`
      @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600;1,700&display=swap');
      *{box-sizing:border-box}.page{min-height:100vh;background:#f6f3ec;color:#202a27;font-family:'DM Sans',sans-serif;padding:0 7vw 28px;overflow:hidden}header{height:82px;border-bottom:1px solid #dfded6;display:flex;align-items:center;justify-content:space-between}.brand{font-size:15px;font-weight:700;color:inherit;text-decoration:none}header>span{font:10px 'DM Mono',monospace;color:#8e9288}.intro{padding:48px 0 28px;text-align:center}.eyebrow{font:10px 'DM Mono',monospace;letter-spacing:.16em;color:#8e9288}.intro h1{font:700 clamp(43px,5vw,68px)/1.08 'Playfair Display',Georgia,serif;letter-spacing:-2px;margin:16px 0 9px}.intro em{color:#d8874c}.intro p{font-size:14px;color:#81847d;margin:0}.layout{max-width:1080px;margin:auto;display:grid;grid-template-columns:1.2fr .8fr;gap:clamp(35px,8vw,110px);align-items:center}.wheel-column{display:flex;align-items:center;flex-direction:column}.wheel-wrap{width:min(390px,72vw);height:min(390px,72vw);position:relative;display:grid;place-items:center}.wheel{height:100%;width:100%;border-radius:50%;position:relative;border:9px solid #fffdf8;box-shadow:0 12px 35px #33321b18,0 0 0 1px #ddd9ce;transition:transform 4.2s cubic-bezier(.12,.72,.12,1);overflow:hidden}.pointer{position:absolute;z-index:2;top:-7px;left:50%;transform:translateX(-50%);width:0;height:0;border-left:13px solid transparent;border-right:13px solid transparent;border-top:27px solid #273b36;filter:drop-shadow(0 2px 2px #0003)}.label{position:absolute;top:50%;left:50%;width:1px;height:1px;transform-origin:0 0;color:#fffdf8;text-shadow:0 1px 3px #26333065;font-size:clamp(8px,1vw,11px);font-weight:700;text-align:center;white-space:nowrap;max-width:105px;text-overflow:ellipsis;overflow:hidden}.hub{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:48px;height:48px;border-radius:50%;background:#fffdf8;box-shadow:0 2px 10px #1c201c26;display:grid;place-items:center;color:#d8874c;font-size:25px}.hub-result{width:124px;height:124px;padding:14px;border:2px solid #d8874c;color:#263a35;font:600 14px/1.25 'Playfair Display',Georgia,serif;text-align:center;overflow-wrap:anywhere}.spin{margin-top:22px;padding:15px 22px;border:0;border-radius:3px;background:#263a35;color:#fffdf8;font:500 11px 'DM Mono',monospace;letter-spacing:.11em;cursor:pointer;min-width:210px}.spin:disabled{opacity:.7;cursor:wait}.spin span{font-size:17px;margin-left:20px}.wheel-column>small{font-size:11px;color:#9b9c93;margin-top:10px}.result{min-height:79px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:4px;text-align:center}.result span{font:9px 'DM Mono',monospace;letter-spacing:.15em;color:#c17e48}.result strong{font:600 20px 'Playfair Display',Georgia,serif}.result small{color:#95968f;font-size:10px}aside{border:1px solid #e2dfd6;background:#fbfaf6;padding:27px 26px 18px;min-height:348px;box-shadow:0 8px 25px #39372b08}.heading{display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:20px}.heading h2{font:600 28px 'Playfair Display',Georgia,serif;margin:6px 0 0}.heading>b{font:12px 'DM Mono',monospace;color:#d18a52;padding-bottom:4px}form{display:flex;gap:8px;margin-bottom:15px}form input{min-width:0;flex:1;padding:12px;border:1px solid #e4e0d7;background:#fffefa;font:12px 'DM Sans',sans-serif;outline:none}form input:focus{border-color:#90aaa0}form>button{width:42px;border:0;background:#e8ede8;color:#476258;font-size:23px;cursor:pointer}.list{min-height:142px}.row{display:flex;align-items:center;gap:11px;padding:11px 2px;border-bottom:1px solid #eeece5;font-size:13px}.row>i{height:7px;width:7px;border-radius:50%;flex:none}.row>span{flex:1;line-height:1.4;overflow-wrap:anywhere}.remove{border:0;background:none;color:#b4b3aa;font-size:19px;cursor:pointer}.remove:hover{color:#c66c57}.empty{font-size:12px;line-height:1.8;color:#999a91;padding:23px 0}.foot{border-top:1px solid #eeece5;margin-top:9px;padding-top:14px;color:#96978e;font-size:10px}footer{max-width:1080px;margin:30px auto 0;text-align:center;color:#a0a097;font:9px 'DM Mono',monospace;letter-spacing:.15em}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}@media(max-width:760px){.page{padding:0 22px 24px}header{height:65px}header>span{font-size:8px}.intro{padding:36px 0 25px}.intro p{max-width:340px;margin:auto;line-height:1.6}.layout{grid-template-columns:1fr;gap:20px}.wheel-wrap{width:min(330px,78vw);height:min(330px,78vw)}aside{max-width:460px;width:100%;margin:auto}footer{margin-top:23px}}@media(prefers-reduced-motion:reduce){.wheel{transition:none}}
    `}</style>
    <style jsx global>{`
      .page.page { min-height: 100vh; padding: 0; background: var(--paper); color: var(--ink); font-family: 'DM Sans', sans-serif; }
      .page .app-shell { max-width: 1240px; margin: 0 auto; padding: 0 42px; }
      .page .goal-topbar { height: 82px; border-color: var(--line); }
      .page .goal-topbar .brand { font: 800 19px Manrope, sans-serif; letter-spacing: -.6px; }
      .page .intro { padding: 48px 0 28px; }
      .page .intro .eyebrow { color: var(--muted); font: 700 11px 'DM Sans', sans-serif; letter-spacing: 1.3px; }
      .page .intro h1 { font: 700 clamp(34px, 4vw, 48px)/1.15 Manrope, sans-serif; letter-spacing: -1.5px; color: var(--ink); }
      .page .intro h1 em { color: var(--green); }
      .page .intro p { color: var(--muted); font-size: 15px; line-height: 1.55; }
      .page .layout { grid-template-columns: minmax(0, 1.1fr) minmax(310px, .9fr); gap: 38px; }
      .page aside { background: var(--white); color: var(--ink); border-color: var(--line); border-radius: 16px; box-shadow: var(--shadow); }
      .page .heading h2 { color: var(--ink); font: 700 24px Manrope, sans-serif; }
      .page .heading .eyebrow, .page .foot, .page .spin-caption, .page footer { color: var(--muted); }
      .page form input { color: var(--ink); background: var(--white); border-color: var(--line); border-radius: 9px; }
      .page form input:focus { border-color: var(--green); box-shadow: 0 0 0 3px var(--green2); }
      .page form > button { background: var(--green2); color: var(--green); border-radius: 9px; }
      .page .row { border-color: var(--line); }
      .page .spin { background: var(--green); border-radius: 9px; font: 700 13px 'DM Sans', sans-serif; letter-spacing: 0; }
      .page .spin:hover:not(:disabled) { filter: brightness(1.08); }
      .page .wheel { border-color: var(--white); }
      .page .label { --label-offset: -112px; width: min(126px, 33vw); height: auto; padding: 5px 8px; border-radius: 7px; background: #18372bd9; box-shadow: 0 2px 8px #13231d55; transform-origin: center; transform: translate(-50%, -50%) rotate(var(--angle)) translateY(var(--label-offset)) rotate(var(--counter-angle)); color: #fff; font-size: clamp(11px, 1.15vw, 14px); font-weight: 700; line-height: 1.2; white-space: normal; overflow-wrap: anywhere; text-overflow: clip; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
      .page .hub { background: var(--white); color: var(--green); }
      .page .hub-result { color: var(--ink); border-color: var(--green); font: 700 13px/1.25 Manrope, sans-serif; }
      .page .result span { color: var(--green); font-family: 'DM Sans', sans-serif; font-weight: 700; }
      .page .result strong { color: var(--ink); font: 700 18px Manrope, sans-serif; }
      .page .result small, .page .empty { color: var(--muted); }
      .page .foot { border-color: var(--line); }
      .page .row { font-size: 15px; }
      .page form input { font-size: 14px; }
      .page .spin-caption, .page .empty, .page .foot { font-size: 13px; }
      .page .spin { font-size: 14px; }
      .page .result span { font-size: 11px; }
      .page .result strong { font-size: 21px; }
      .page .result small { font-size: 12px; }
      .page .storage-error { margin: -3px 0 12px; color: #a33f35; font-size: 13px; line-height: 1.45; }
      @media (max-width: 800px) { .page .app-shell { padding: 0 22px; } .page .layout { grid-template-columns: 1fr; gap: 20px; } .page .label { --label-offset: -94px; width: min(104px, 31vw); font-size: 11px; padding: 4px 6px; } }
      @media (max-width: 480px) { .page .app-shell { padding: 0 16px; } }
    `}</style>
  </div></main>;
}
