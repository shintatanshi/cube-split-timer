import { CURRENT_SCRAMBLE_STORAGE_KEY, TUTORIAL_STORAGE_KEY } from "./constants";

export function hasSeenTutorial(): boolean {
  try {
    return localStorage.getItem(TUTORIAL_STORAGE_KEY) === "true";
  } catch {
    return true;
  }
}

export function markTutorialSeen(): void {
  try {
    localStorage.setItem(TUTORIAL_STORAGE_KEY, "true");
  } catch {
    // localStorage may be unavailable in private modes; the timer should still work.
  }
}

export function pickRandomItem<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function loadImageCandidate(source: string): Promise<string | null> {
  return new Promise((resolve) => {
    const image = new Image();

    image.onload = () => resolve(source);
    image.onerror = () => resolve(null);
    image.src = source;
  });
}

export function loadCurrentScramble(): string | null {
  try {
    return sessionStorage.getItem(CURRENT_SCRAMBLE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveCurrentScramble(scramble: string): void {
  try {
    sessionStorage.setItem(CURRENT_SCRAMBLE_STORAGE_KEY, scramble);
  } catch {
    // Session storage is only used to keep navigation previews stable.
  }
}

export function copyTextWithFallback(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text);
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);

  return Promise.resolve();
}
