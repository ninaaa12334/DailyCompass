import { APPEARANCE_KEY, createAppearanceStore, DEFAULT_APPEARANCE, PRESETS, resolveAppearance, naturallyDark } from './appearance.mjs';
import { storage, isDemo } from './runtime.mjs';

const media = window.matchMedia('(prefers-color-scheme: dark)');
let store;
let saved = { ...DEFAULT_APPEARANCE };
let loadError = false;
try { store = createAppearanceStore(storage); saved = store.get(); }
catch { loadError = true; }

function apply(value) {
  const theme = resolveAppearance(value, media.matches);
  const root = document.documentElement;
  root.dataset.mode = theme.dark ? 'dark' : 'light';
  root.dataset.theme = value.preset;
  root.dataset.palette = theme.warm ? 'warm' : 'colour';
  for (const [key, color] of Object.entries({ accent: theme.accent, 'accent-ink': theme.accentText, busy: theme.busy, 'busy-ink': theme.busyText, background: theme.background, tint: theme.tint, surface: theme.surface, 'surface-alt': theme.surfaceAlt, text: theme.text, muted: theme.muted, border: theme.border, 'ring-start': theme.accent, 'ring-end': theme.accent, 'ring-track': theme.tint, 'lilac-card': theme.tint, 'peach-card': theme.surfaceAlt, 'blue-wash': theme.tint, 'pink-wash': theme.background, wallpaper: theme.wallpaper || 'none' })) {
    root.style.setProperty(`--${key}`, color);
  }
}
apply(saved);
export function currentAppearance() { return { ...saved }; }
export function bindAccountAppearance(model) {
  try { store = createAppearanceStore(storage); }
  catch { storage.setItem(APPEARANCE_KEY, JSON.stringify(model.getSettings().appearance || DEFAULT_APPEARANCE)); store = createAppearanceStore(storage); }
  saved = model.getSettings().appearance || store.get();
  store.save(saved); apply(saved);
  model.subscribe(() => {
    const remote = model.getSettings().appearance;
    if (remote && JSON.stringify(remote) !== JSON.stringify(saved)) { saved = { ...remote }; store.save(saved); apply(saved); }
  });
  document.addEventListener('appearance-changed', () => {
    if (JSON.stringify(model.getSettings().appearance) !== JSON.stringify(saved)) model.saveSettings({ appearance: { ...saved } });
  });
}
media.addEventListener('change', () => apply(saved));
// Quick dark mode switch (the moon/sun button in the planner).
// Dark/light is what you actually see, so it also works for themes that are dark to begin with.
export function isDarkMode() { try { return resolveAppearance(saved, media.matches).dark; } catch { return saved.dark === true; } }
// Only remember a choice when it differs from how the theme looks on its own.
// Light themes remember "dark: true"; themes that are dark to begin with remember "light: true".
const withMode = (value, dark) => {
  const next = { ...value }; delete next.dark; delete next.light;
  const natural = naturallyDark(value.preset, media.matches);
  if (dark && !natural) next.dark = true; else if (!dark && natural) next.light = true;
  return next;
};
export function toggleDarkMode() {
  const next = withMode(saved, !isDarkMode());
  if (!store) { storage.setItem(APPEARANCE_KEY, JSON.stringify(next)); store = createAppearanceStore(storage); } else store.save(next);
  saved = next; loadError = false; apply(saved); document.dispatchEvent(new Event('appearance-changed'));
}
export function selectPreset(preset) {
  // A dark theme shows as designed when picked; a light theme keeps dark mode if it was on.
  const base = { ...saved, preset, customAccent: false, customBusy: false };
  const next = naturallyDark(preset, media.matches) ? withMode(base, true) : withMode(base, saved.dark === true);
  if (!store) { storage.setItem(APPEARANCE_KEY, JSON.stringify(next)); store = createAppearanceStore(storage); } else store.save(next);
  saved = next; loadError = false; apply(saved); document.dispatchEvent(new Event('appearance-changed'));
}

const dialog = document.createElement('dialog');
dialog.id = 'appearance-dialog';
dialog.setAttribute('aria-labelledby', 'appearance-title');
// This template is static UI. User-entered colours are only assigned through validated values.
dialog.innerHTML = `
  <div class="dialog-heading"><div><p class="widget-label">MAKE YOURSELF AT HOME</p><h2 id="appearance-title">Your colours, your space.</h2></div><button type="button" class="secondary" id="close-appearance">Close</button></div>
  <p class="muted">Soft daylight or a quieter evening. Find what feels comfortable.</p>
  <form id="appearance-form">
    <label class="hub-switch theme-dark-switch"><span><strong>Dark mode</strong><small>Turns whichever theme you pick dark</small></span><input type="checkbox" role="switch" name="dark"></label>
    <fieldset><legend>Theme</legend><p class="theme-group-label">Winter</p><div class="theme-options theme-cards" id="theme-winter"></div><p class="theme-group-label">Light</p><div class="theme-options theme-cards" id="theme-light"></div><p class="theme-group-label">Dark</p><div class="theme-options theme-cards" id="theme-dark"></div></fieldset>
    ${isDemo ? '' : '<a class="setup-again" href="onboarding.html?edit=1">Revisit welcome setup →</a>'}
    <p id="appearance-error" role="alert" hidden></p>
    <button type="submit">Save appearance</button>
  </form>`;
document.body.append(dialog);
const form = dialog.querySelector('form');
const error = dialog.querySelector('#appearance-error');
for (const [key, preset] of Object.entries(PRESETS)) {
  if (preset.hidden || !preset.group) continue; // older/replaced themes stay valid for existing saves but aren't offered
  const label = document.createElement('label');
  label.className = 'theme-option';
  const input = document.createElement('input');
  input.type = 'radio'; input.name = 'preset'; input.value = key; input.required = true;
  const swatch = document.createElement('span');
  swatch.className = 'theme-swatch'; swatch.setAttribute('aria-hidden', 'true');
  if (preset.group) {
    // A tiny "screen" preview: wallpaper, a card and the accent colour.
    label.classList.add('theme-card');
    const full = resolveAppearance({ ...DEFAULT_APPEARANCE, preset: key });
    for (const [name, value] of Object.entries({ bg: full.background, wall: full.wallpaper || 'none', surface: full.surface, accent: full.accent, tint: full.tint, line: full.border })) swatch.style.setProperty(`--sw-${name}`, value);
    swatch.innerHTML = '<i></i><i></i><i></i>';
    if (preset.badge) { const badge = document.createElement('b'); badge.className = 'theme-badge'; badge.textContent = preset.badge; swatch.append(badge); }
  } else swatch.style.background = preset.background ? `linear-gradient(135deg, ${preset.background} 0 40%, ${preset.tint} 40% 72%, ${preset.accent} 72%)` : 'linear-gradient(90deg,#365d4d 50%,#141e23 50%)';
  const name = document.createElement('span'); name.className = 'theme-name'; name.textContent = preset.label;
  label.append(input, swatch, name);
  dialog.querySelector(preset.group === 'winter' ? '#theme-winter' : preset.group === 'light' ? '#theme-light' : '#theme-dark').append(label);
}
function read() {
  // Custom colours are no longer offered in the picker; any existing ones are kept until a new theme is picked.
  const picked = form.elements.namedItem('preset').value;
  const changed = picked && picked !== saved.preset;
  return withMode({ preset: picked || saved.preset, customAccent: changed ? false : saved.customAccent, accent: saved.accent, customBusy: changed ? false : saved.customBusy, busy: saved.busy }, form.elements.namedItem('dark').checked);
}

function preview() { /* The whole page previews the chosen theme (see the input listener below). */ }

document.querySelectorAll('[data-open-appearance]').forEach(button => button.addEventListener('click', () => {
  for (const [key, value] of Object.entries(saved)) {
    const control = form.elements.namedItem(key);
    if (!control) continue;
    if (typeof value === 'boolean') control.checked = value;
    else control.value = PRESETS[value]?.replacedBy || value;
  }
  form.elements.namedItem('dark').checked = isDarkMode();
  error.hidden = !loadError;
  error.textContent = loadError ? 'Saved preferences could not be read. Saving a new choice will replace only appearance preferences; your tasks and calendar stay intact.' : '';
  preview();
  dialog.showModal();
}));
// Tapping a theme previews it on the whole page right away; closing without saving restores it.
form.addEventListener('input', event => {
  // Picking a dark theme turns the switch on; picking a light one keeps dark mode only if it was already on.
  if (event.target.name === 'preset') form.elements.namedItem('dark').checked = naturallyDark(event.target.value, media.matches) || saved.dark === true;
  preview(); try { apply(read()); } catch {}
});
dialog.addEventListener('close', () => { try { apply(saved); } catch {} });
form.addEventListener('submit', event => {
  event.preventDefault();
  const next = read();
  try {
    if (!store) {
      // Recovery is explicit: the user chooses to save new appearance preferences.
      storage.setItem(APPEARANCE_KEY, JSON.stringify(next));
      store = createAppearanceStore(storage);
    } else store.save(next);
    saved = next; loadError = false; apply(saved); dialog.close();
    document.dispatchEvent(new Event('appearance-changed'));
  } catch {
    error.hidden = false;
    error.textContent = 'Could not save your appearance. Check browser storage permissions or available space and try again.';
  }
});
dialog.querySelector('#close-appearance').addEventListener('click', () => dialog.close());
