const key = 'still-garden';

/** Whether the owner asked for a garden that does not move. Kept on this device; CSS reads it from <html>. */
export const isStill = () => document.documentElement.hasAttribute('data-still');

export function setStill(still: boolean) {
  document.documentElement.toggleAttribute('data-still', still);
  if (still) localStorage.setItem(key, 'yes');
  else localStorage.removeItem(key);
}

export const rememberStillness = () => setStill(localStorage.getItem(key) !== null);
