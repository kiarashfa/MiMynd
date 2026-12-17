// Runs on every page: every new event marks the save as changed, and a connected cloud keeps
// saving in the background. The cloud code itself loads only when a cloud is connected.

import { onAppend } from '../data/events.ts';
import { cloudState, markChanged } from './cloud/state.ts';

onAppend(() => markChanged());

if (cloudState()) {
  void import('./cloud/index.ts').then((cloud) => cloud.startAutoSave());
}
