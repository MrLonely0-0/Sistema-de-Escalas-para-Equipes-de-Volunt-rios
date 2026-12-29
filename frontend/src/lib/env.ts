/**
 * Variáveis de ambiente em dois níveis:
 *   1. `window.__ENV__` — injetado em tempo de execução (Docker/Render, sem rebuild)
 *   2. `import.meta.env` — definido no build (Vite)
 * O primeiro que existir e não estiver vazio vence.
 */
type EnvMap = Record<string, string | undefined>;

declare global {
  interface Window {
    __ENV__?: EnvMap;
  }
}

export const env = (key: string, fallback = ''): string => {
  const runtime = typeof window !== 'undefined' ? window.__ENV__?.[key] : undefined;
  if (runtime && String(runtime).trim()) return String(runtime).trim();
  const build = (import.meta.env as EnvMap)[key];
  if (build && String(build).trim()) return String(build).trim();
  return fallback;
};
