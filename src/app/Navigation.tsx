"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type NavigationProps = {
  current: "/" | "/focus" | "/budget" | "/reminders" | "/goal-roulette";
  theme: "light" | "dark";
  onToggleTheme: () => void;
  className?: string;
};

const links = [
  { href: "/" as const, label: "Vocabulary" },
  { href: "/focus" as const, label: "Focus" },
  { href: "/budget" as const, label: "Budget" },
  { href: "/reminders" as const, label: "Reminders" },
  { href: "/goal-roulette" as const, label: "Goal Roulette" },
];

export default function Navigation({ current, theme, onToggleTheme, className = "" }: NavigationProps) {
  const [open, setOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installPlatform, setInstallPlatform] = useState<"ios-safari" | "ios-other" | "other">("other");
  const [installHelp, setInstallHelp] = useState("");
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const standaloneQuery = window.matchMedia("(display-mode: standalone)");
    const updateInstalledState = () => {
      const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean };
      setIsInstalled(standaloneQuery.matches || navigatorWithStandalone.standalone === true);
    };
    const userAgent = navigator.userAgent;
    const isIOS = /iphone|ipad|ipod/i.test(userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isSafari = /safari/i.test(userAgent) && !/crios|fxios|edgios|opios|chrome|chromium/i.test(userAgent);
    setInstallPlatform(isIOS ? isSafari ? "ios-safari" : "ios-other" : "other");
    const captureInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      setInstallHelp("");
      setOpen(false);
    };

    updateInstalledState();
    window.addEventListener("beforeinstallprompt", captureInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    standaloneQuery.addEventListener("change", updateInstalledState);
    return () => {
      window.removeEventListener("beforeinstallprompt", captureInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
      standaloneQuery.removeEventListener("change", updateInstalledState);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  async function installApp() {
    if (!installPrompt) {
      const instructions = installPlatform === "ios-safari"
        ? "In Safari, tap Share, choose Add to Home Screen, turn on Open as Web App, then tap Add."
        : installPlatform === "ios-other"
          ? "Open this page in Safari, tap Share, choose Add to Home Screen, turn on Open as Web App, then tap Add."
          : "In Chrome, open ⋮ and choose Install app or Add to Home screen.";
      setInstallHelp(instructions);
      return;
    }

    const prompt = installPrompt;
    setInstallPrompt(null);
    setInstallHelp("");
    setOpen(false);
    await prompt.prompt();
    await prompt.userChoice;
  }

  return (
    <nav ref={root} className={`site-navigation top-right ${className}`} aria-label="Main navigation">
      <button className={`site-navigation-toggle ${open ? "is-open" : ""}`} type="button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="site-navigation-menu" onClick={() => setOpen((value) => !value)}>
        <span /><span /><span />
      </button>
      <div id="site-navigation-menu" className={`site-navigation-menu ${open ? "is-open" : ""}`}>
        {links.map(({ href, label }) => <Link key={href} className={`site-nav-link ${current === href ? "active" : ""}`} href={href} aria-current={current === href ? "page" : undefined} onClick={() => setOpen(false)}>{label}</Link>)}
        {!isInstalled && <>
          <button className="install-app-button" type="button" onClick={installApp}>{installPlatform.startsWith("ios") ? "＋ Add to Home Screen" : "＋ Install app"}</button>
          {installHelp && <p className="install-app-help" role="status">{installHelp}</p>}
        </>}
        <button className="theme-toggle" type="button" onClick={() => { onToggleTheme(); setOpen(false); }} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`} aria-pressed={theme === "dark"}>{theme === "light" ? "☾ Dark mode" : "☀ Light mode"}</button>
      </div>
    </nav>
  );
}
