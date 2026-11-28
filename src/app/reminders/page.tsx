"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import Navigation from "../Navigation";

type Reminder = { id: string; title: string; dueAt: string; completed: boolean; notified: boolean };

const STORAGE_KEY = "wordwise-reminders-v1";
const THEME_KEY = "wordwise-theme-v1";

function makeId() { return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function spokenDateTime(date: Date) {
  return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}

export default function RemindersPage() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const remindersRef = useRef<Reminder[]>([]);
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftWhen, setDraftWhen] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function saveReminders(next: Reminder[]) {
    remindersRef.current = next;
    setReminders(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { setError("Could not save reminders in this browser."); }
  }

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]") as Reminder[];
      if (Array.isArray(stored)) { remindersRef.current = stored; setReminders(stored); }
    } catch { /* Start with an empty list if saved reminder data is invalid. */ }
    const savedTheme = localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
    setTheme(savedTheme);
    document.documentElement.dataset.theme = savedTheme;
    setPermission("Notification" in window ? Notification.permission : "unsupported");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const checkDueReminders = () => {
      const now = Date.now();
      const dueNow = remindersRef.current.filter((reminder) => !reminder.completed && !reminder.notified && new Date(reminder.dueAt).getTime() <= now);
      if (!dueNow.length) return;
      dueNow.forEach((reminder) => {
        if (permission === "granted" && "Notification" in window) {
          const popup = new Notification(reminder.title, { body: "Your Wordwise reminder is due now.", icon: "/icon.svg", tag: `wordwise-${reminder.id}`, requireInteraction: true });
          popup.onclick = () => { window.focus(); popup.close(); };
        }
      });
      const ids = new Set(dueNow.map((reminder) => reminder.id));
      saveReminders(remindersRef.current.map((reminder) => ids.has(reminder.id) ? { ...reminder, notified: true } : reminder));
      setNotice(dueNow.length === 1 ? `Reminder: ${dueNow[0].title}` : `${dueNow.length} reminders are due now.`);
    };
    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 1000);
    return () => window.clearInterval(timer);
  }, [ready, permission]);

  const sortedReminders = useMemo(() => [...reminders].sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()), [reminders]);
  const upcoming = sortedReminders.filter((reminder) => !reminder.completed);
  const completed = sortedReminders.filter((reminder) => reminder.completed);
  const nextReminder = upcoming.find((reminder) => new Date(reminder.dueAt).getTime() > Date.now());

  function addReminder(title: string, dueAt: string) {
    const due = new Date(dueAt);
    if (!title.trim()) { setError("Add a short task name first."); return false; }
    if (!Number.isFinite(due.getTime()) || due.getTime() <= Date.now()) { setError("Choose a date and time in the future."); return false; }
    const next = [...remindersRef.current, { id: makeId(), title: title.trim(), dueAt: due.toISOString(), completed: false, notified: false }];
    saveReminders(next);
    setDraftTitle("");
    setDraftWhen("");
    setError("");
    setNotice(`Reminder set for ${spokenDateTime(due)}.`);
    return true;
  }

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    addReminder(draftTitle, draftWhen);
  }

  async function enableNotifications() {
    if (permission === "denied") {
      setNotice("In Chrome, open the tune or lock icon beside the address, set Notifications to Allow, then reload this page.");
      return;
    }
    if (!("Notification" in window)) { setPermission("unsupported"); return; }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      setNotice(result === "granted" ? "Browser notifications are on. Reminders will appear as popups." : "Notifications were not allowed. You can still see reminders while this page is open.");
    } catch { setNotice("Could not request notification permission in this browser."); }
  }

  function updateReminder(id: string, update: Partial<Reminder>) {
    saveReminders(remindersRef.current.map((reminder) => reminder.id === id ? { ...reminder, ...update } : reminder));
  }

  function snooze(reminder: Reminder) {
    const newDue = new Date(Date.now() + 10 * 60 * 1000);
    updateReminder(reminder.id, { dueAt: newDue.toISOString(), notified: false });
    setNotice(`Snoozed “${reminder.title}” for 10 minutes.`);
  }

  function removeReminder(id: string) {
    saveReminders(remindersRef.current.filter((reminder) => reminder.id !== id));
  }

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem(THEME_KEY, next);
    document.documentElement.dataset.theme = next;
  }

  return (
    <main className="reminder-page">
      <div className="reminder-shell">
        <header className="topbar reminder-topbar">
          <Link className="brand" href="/" aria-label="Wordwise home"><span className="brand-icon"><img className="brand-image" src="/wordwise-mark.svg" alt="" width="40" height="40" /></span><span>wordwise</span></Link>
          <Navigation current="/reminders" theme={theme} onToggleTheme={toggleTheme} className="reminder-nav" />
        </header>

        <section className="reminder-hero">
          <div className="reminder-heading"><span className="reminder-eyebrow"><i /> YOUR DAY, RIGHT ON TIME</span><h1>Remember the <em>important things.</em></h1><p>Add a task and we’ll remind you when it’s time.</p></div>
          <div className="reminder-next-card"><span className="reminder-next-icon">◷</span><div><small>NEXT REMINDER</small><strong>{nextReminder ? spokenDateTime(new Date(nextReminder.dueAt)) : "Nothing scheduled yet"}</strong><span>{nextReminder?.title ?? "Add a task to get started"}</span></div></div>
        </section>

        <section className="notification-banner" aria-live="polite">
          <div className={`notification-status-icon ${permission === "granted" ? "enabled" : ""}`}>{permission === "granted" ? "✓" : "◉"}</div>
          <div className="notification-copy"><strong>{permission === "granted" ? "Browser popups are enabled" : permission === "denied" ? "Browser notifications are blocked" : permission === "unsupported" ? "Notifications unavailable in this browser" : "Turn on browser notifications"}</strong><span>{permission === "granted" ? "We’ll show a popup when a reminder is due while this page is open." : permission === "denied" ? "Change this site’s notification permission in your browser settings." : "Allow notifications so your reminders can pop up over other tabs."}</span></div>
          {permission !== "granted" && permission !== "unsupported" && <button className="notification-enable" type="button" onClick={enableNotifications}>{permission === "denied" ? "How to enable" : "Enable popups"}</button>}
        </section>

        {notice && <div className="reminder-toast" role="status"><span>✦</span>{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice("")}>×</button></div>}

        <section className="reminder-workspace">
          <div className="reminder-create-column">
            <form className="reminder-card manual-card" onSubmit={handleManualSubmit}>
              <div className="reminder-card-kicker"><span>01</span> ADD A TASK</div>
              <h2>Write a reminder</h2>
              <label className="reminder-field"><span>What do you need to do?</span><input type="text" value={draftTitle} maxLength={120} onChange={(event) => setDraftTitle(event.target.value)} placeholder="e.g. Send the project update" required /></label>
              <label className="reminder-field"><span>When should I remind you?</span><input type="datetime-local" value={draftWhen} onChange={(event) => setDraftWhen(event.target.value)} required /></label>
              {error && <div className="reminder-error" role="alert">{error}</div>}
              <button className="reminder-save-button" type="submit">＋ Save reminder</button>
            </form>
          </div>

          <section className="reminder-list-card" aria-label="Your reminders">
            <div className="reminder-list-head"><div><span className="reminder-card-kicker"><span>03</span> YOUR TASKS</span><h2>Coming up</h2></div><span className="reminder-count">{upcoming.length} active</span></div>
            {upcoming.length ? <div className="reminder-list">{upcoming.map((reminder) => {
              const due = new Date(reminder.dueAt);
              const isDue = reminder.notified || due.getTime() <= Date.now();
              return <article key={reminder.id} className={`reminder-item ${isDue ? "due" : ""}`}>
                <button className="reminder-check" type="button" aria-label={`Mark ${reminder.title} as complete`} onClick={() => updateReminder(reminder.id, { completed: true })} />
                <div className="reminder-item-copy"><h3>{reminder.title}</h3><span className={isDue ? "reminder-due-label" : ""}>{isDue ? "Due now" : spokenDateTime(due)}</span></div>
                {isDue && <button className="reminder-snooze" type="button" onClick={() => snooze(reminder)}>Snooze 10m</button>}
                <button className="reminder-delete" type="button" aria-label={`Delete ${reminder.title}`} onClick={() => removeReminder(reminder.id)}>×</button>
              </article>;
            })}</div> : <div className="reminder-empty"><div>◷</div><strong>Your list is clear.</strong><span>Type a task to add your first reminder.</span></div>}
            {!!completed.length && <details className="reminder-completed"><summary>Completed ({completed.length})</summary>{completed.map((reminder) => <article className="reminder-item completed" key={reminder.id}><button className="reminder-check checked" type="button" aria-label={`Reopen ${reminder.title}`} onClick={() => updateReminder(reminder.id, { completed: false, notified: false })}>✓</button><div className="reminder-item-copy"><h3>{reminder.title}</h3><span>{spokenDateTime(new Date(reminder.dueAt))}</span></div><button className="reminder-delete" type="button" aria-label={`Delete ${reminder.title}`} onClick={() => removeReminder(reminder.id)}>×</button></article>)}</details>}
          </section>
        </section>

        <footer className="reminder-footer"><span>Reminders are saved in this browser on this device.</span><span>Keep this page open in a browser tab for scheduled alerts.</span></footer>
      </div>
    </main>
  );
}
