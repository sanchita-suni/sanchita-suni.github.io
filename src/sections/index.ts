// Sections below the hero. Each one is independent; a failure in one never affects the others
// (or the hero).

import { initAbout } from './about';
import { initContact } from './contact';
import { initHeader } from './header';
import { initWaveforms } from './waveform';
import { initWork } from './work';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

for (const init of [
  initHeader,
  () => initWork(reduced),
  () => initWaveforms(reduced),
  () => initAbout(reduced),
  () => initContact(finePointer),
]) {
  try {
    init();
  } catch (err) {
    console.warn('Section init failed:', err);
  }
}
