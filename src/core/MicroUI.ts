import { Sound } from './Sound.ts';
import { initCursor } from './Cursor.ts';

/**
 * The shared micro-UI of the film and The Roll: the sound toggle, the "i"
 * panel, their keys (M, I), and the custom cursor. Both buttons are hidden in
 * the HTML and shown here, since neither works without JavaScript.
 */
export interface MicroUI {
  sound: Sound;
  infoOpen(): boolean;
}

export function initMicroUI(opts: {
  /** pause page scrolling while the panel is open */
  onInfo?: (open: boolean) => void;
  /** a word for the cursor over special targets ("Open", "View"), or null */
  cursorWord?: (el: Element) => string | null;
} = {}): MicroUI {
  const sound = new Sound();
  const soundBtn = document.querySelector<HTMLButtonElement>('.ui-sound');
  const infoBtn = document.querySelector<HTMLButtonElement>('.ui-info');
  const info = document.querySelector<HTMLDialogElement>('dialog.info');

  const paint = (on: boolean) => {
    if (!soundBtn) return;
    soundBtn.setAttribute('aria-pressed', String(on));
    soundBtn.classList.toggle('is-on', on);
    soundBtn.querySelector('.ui-sound-state')!.textContent = on ? 'on' : 'off';
  };
  sound.onChange = paint;
  if (soundBtn) {
    soundBtn.hidden = false;
    paint(sound.on);
    soundBtn.addEventListener('click', () => sound.toggle());
  }

  const openInfo = () => {
    if (!info || info.open) return;
    info.showModal();
    info.classList.remove('is-closing');
    opts.onInfo?.(true);
    sound.tick();
  };
  const closeInfo = () => {
    if (!info?.open) return;
    // let the panel slide out before the dialog closes
    info.classList.add('is-closing');
    const done = () => { info.classList.remove('is-closing'); info.close(); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    else setTimeout(done, 280);
  };
  if (info) {
    info.addEventListener('close', () => opts.onInfo?.(false));
    info.addEventListener('cancel', (e) => { e.preventDefault(); closeInfo(); });
    info.addEventListener('click', (e) => {
      // a click on the backdrop (the dialog box itself, outside the panel) closes it
      if (e.target === info || (e.target as Element).closest('[data-close]')) closeInfo();
    });
  }
  if (infoBtn && info) {
    infoBtn.hidden = false;
    infoBtn.addEventListener('click', openInfo);
  }

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if ((e.target as Element).closest('input, textarea, select, [contenteditable]')) return;
    const k = e.key.toLowerCase();
    if (k === 'i') {
      if (info?.open) closeInfo();
      else if (!document.querySelector('dialog[open]')) openInfo();
    } else if (k === 'm') sound.toggle();
  });

  initCursor({ onHover: () => sound.hover(), word: opts.cursorWord });

  return { sound, infoOpen: () => !!document.querySelector('dialog[open]') };
}
