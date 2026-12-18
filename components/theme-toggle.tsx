"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "specgrid-theme";

function playPixelRipple(ox: number, oy: number, oldPaper: string, oldSurface: string, oldAccent: string) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const w = window.innerWidth;
  const h = window.innerHeight;
  const size = Math.max(44, Math.min(68, Math.round(Math.min(w, h) / 14)));
  const cols = Math.ceil(w / size);
  const rows = Math.ceil(h / size);
  const maxDist = Math.hypot(Math.max(ox, w - ox), Math.max(oy, h - oy));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.style.cssText =
    "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999;";
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }

  const start = performance.now();
  const duration = 420;

  function frame(now: number) {
    const elapsed = now - start;
    const progress = Math.min(1, elapsed / duration);
    ctx!.clearRect(0, 0, w, h);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5) * size;
        const cy = (r + 0.5) * size;
        const dist = Math.hypot(cx - ox, cy - oy);
        const delay = (dist / maxDist) * 0.55;
        const local = Math.max(0, Math.min(1, (progress - delay) / 0.45));
        if (local >= 1) continue;

        const scaleX = Math.abs(Math.cos(local * Math.PI));
        if (scaleX < 0.04) continue;

        ctx!.save();
        ctx!.translate(cx, cy);
        ctx!.scale(scaleX, 1);
        ctx!.globalAlpha = 1 - local * 0.35;
        ctx!.fillStyle = (r + c) % 7 === 0 ? oldAccent : (r + c) % 2 === 0 ? oldPaper : oldSurface;
        ctx!.fillRect(-size / 2, -size / 2, size + 0.5, size + 0.5);
        ctx!.restore();
      }
    }

    if (progress < 1) {
      requestAnimationFrame(frame);
    } else {
      canvas.remove();
    }
  }

  requestAnimationFrame(frame);
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const initial =
      saved === "dark" || saved === "light"
        ? saved
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    setTheme(initial);
    document.documentElement.setAttribute("data-theme", initial);
  }, []);

  function toggleTheme(e: React.MouseEvent<HTMLButtonElement>) {
    const styles = getComputedStyle(document.documentElement);
    const oldPaper = styles.getPropertyValue("--paper").trim() || "#f3f5f2";
    const oldSurface = styles.getPropertyValue("--surface").trim() || "#ffffff";
    const oldAccent = styles.getPropertyValue("--blue").trim() || "#155e42";

    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.setAttribute("data-theme", next);

    playPixelRipple(e.clientX || window.innerWidth - 40, e.clientY || 30, oldPaper, oldSurface, oldAccent);
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
      title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
      className="secondary-btn"
      style={{ width: 36, height: 36, padding: 0 }}
    >
      {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
    </button>
  );
}
