// Runs on every page: every new event marks the save as changed, and a connected cloud keeps
// saving in the background. The cloud code itself loads only when a cloud is connected.

import { onAppend } from '../data/events.ts';
import { useT } from '../i18n/index.ts';
import { cloudConfig } from './cloud/config.ts';
import { cloudDot, cloudState, markChanged, PROVIDERS } from './cloud/state.ts';

onAppend(() => markChanged());

// The avatar menu's second line says how the save is doing; without a cloud it stays "Your profile".
function paintNavStatus(): void {
  const el = document.querySelector<HTMLElement>('[data-profile-sub]');
  if (!el) return;
  const t = useT();
  const s = cloudState();
  const dot = cloudDot(s);
  el.textContent =
    s && dot
      ? t(`nav.cloud.${dot}`, { provider: PROVIDERS[s.provider] })
      : (el.dataset['fallback'] ?? '');
}
paintNavStatus();
addEventListener(cloudConfig.events.cloud, paintNavStatus);
addEventListener(cloudConfig.events.changed, paintNavStatus);
addEventListener('storage', paintNavStatus);

if (cloudState()) {
  void import('./cloud/index.ts').then((cloud) => cloud.startAutoSave());
}
