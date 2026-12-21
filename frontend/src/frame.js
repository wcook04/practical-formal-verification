// Full screen for the map: the browser's own full screen where it has one,
// and the whole window where it does not, which Escape leaves. Adapted from
// the Plectis site's assets/explorer.js.

const HOST = document.documentElement;
const element = () => document.fullscreenElement || document.webkitFullscreenElement || null;

/** Returns { toggle, on, destroy }. `onChange(on)` runs after every change. */
export function fullScreen(root, onChange) {
  let windowMode = false;
  const isOn = () => windowMode || element() === HOST;
  const sync = () => {
    HOST.classList.toggle('is-map-fullscreen', isOn());
    root.classList.toggle('is-fullscreen', isOn());
    onChange(isOn());
  };
  const leave = () => { const exit = document.exitFullscreen || document.webkitExitFullscreen; try { exit?.call(document)?.catch?.(() => {}); } catch { /* already left */ } };
  function toggle() {
    if (windowMode) { windowMode = false; sync(); return; }
    if (element()) { leave(); return; }
    const expand = () => { windowMode = true; sync(); };
    const request = HOST.requestFullscreen || HOST.webkitRequestFullscreen;
    if (!request || !(document.fullscreenEnabled || document.webkitFullscreenEnabled)) { expand(); return; }
    try { request.call(HOST)?.catch?.(expand); } catch { expand(); }
  }
  const key = (e) => {
    if (e.key !== 'Escape' || !windowMode) return;
    windowMode = false;
    sync();
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  document.addEventListener('keydown', key, true);
  return {
    toggle, get on() { return isOn(); },
    destroy() {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
      document.removeEventListener('keydown', key, true);
      HOST.classList.remove('is-map-fullscreen');
      if (element() === HOST) leave();
    },
  };
}
