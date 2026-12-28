// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Motor de tema
//  Aplica los design tokens como variables CSS en :root (dark/light) y expone
//  un hook React. Los componentes usan var(--c-*) → el toggle es instantáneo,
//  sin re-render. tokens.js sigue siendo la fuente única de los valores.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback } from "react";
import { color, font } from "./tokens";

const STORE_KEY = "ms_theme";

export function applyTheme(mode) {
  const c = color[mode] || color.dark;
  const root = document.documentElement;
  for (const [k, v] of Object.entries(c)) root.style.setProperty(`--c-${k}`, v);
  root.style.setProperty("--font-display", font.display);
  root.style.setProperty("--font-body", font.body);
  root.style.setProperty("--font-mono", font.mono);
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
}

function initialMode() {
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch (e) { /* ignore */ }
  return "dark"; // Stitch es dark-first
}

export function useTheme() {
  const [mode, setMode] = useState(initialMode);
  useEffect(() => {
    applyTheme(mode);
    try { localStorage.setItem(STORE_KEY, mode); } catch (e) { /* ignore */ }
  }, [mode]);
  const toggle = useCallback(() => setMode(m => (m === "dark" ? "light" : "dark")), []);
  return { mode, setMode, toggle, isDark: mode === "dark" };
}
