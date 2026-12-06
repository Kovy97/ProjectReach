// claude:2026-12-05T15:30:00+01:00 — 1.5: Sprung zum Jägerkodex-Reiter der Slayer-Seite (Begleiter-Hinweis am Altar). Einmal-Wunsch: der Aufrufer setzt ihn
// vor der Navigation, die frisch gemountete SlayerPage liest ihn im Initialwert (peek, StrictMode-sicher) und löscht ihn danach per Effekt.
let wantBook = false;

export function requestSlayerBookTab(): void {
  wantBook = true;
}

export function peekSlayerBookTab(): boolean {
  return wantBook;
}

export function consumeSlayerBookTab(): boolean {
  const w = wantBook;
  wantBook = false;
  return w;
}
