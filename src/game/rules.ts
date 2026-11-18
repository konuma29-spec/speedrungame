export const EYES_REQUIRED = 12;
export const WRONG_GUESS_PENALTY_MS = 30_000;
export const START_BLOCKS = 64;

export const normalizeGuess = (g: string) => g.trim().toUpperCase();
export const isCorrectGuess = (word: string, guess: string) => normalizeGuess(guess) === word;
export const canExit = (eyes: number) => eyes >= EYES_REQUIRED;
export const penaltyAfterGuess = (penaltyMs: number, correct: boolean) => (correct ? penaltyMs : penaltyMs + WRONG_GUESS_PENALTY_MS);
export const elapsedMs = (startAt: number, now: number, penaltyMs: number) => Math.max(0, now - startAt) + penaltyMs;
export function formatTime(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
