// Fetching, browser storage and the clipboard.

export async function fetchBytes(url) {
  let res;
  try {
    res = await fetch(url);
  } catch {
    throw new Error('Couldn\'t fetch that URL. The server probably blocks cross-origin requests (CORS); download the file and choose it instead.');
  }
  if (!res.ok) throw new Error(`The server answered ${res.status} ${res.statusText}.`);
  return res.arrayBuffer();
}
export const fetchText = async (url) => new TextDecoder().decode(await fetchBytes(url));

export function remember(key, text) {
  try { localStorage.setItem(key, text); } catch { /* storage unavailable or full: fine */ }
}
export function recall(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

/** Copy text, and say so on the button for a moment. */
export async function copy(text, button) {
  const old = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied ✓';
  } catch {
    button.textContent = 'Copy failed';
  }
  setTimeout(() => { button.textContent = old; }, 1500);
}

/** A URL relative to the page (for presets and examples in public/). */
export const pageUrl = (path) => new URL(path, location.href).href;
