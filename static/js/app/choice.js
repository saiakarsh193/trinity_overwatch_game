// Picking a button on the pause and results screens with the D-pad, a stick or the arrow keys.
import * as audio from '../audio.js';
import { $, app } from './state.js';

let chosen = 0;

const buttonsOf = (screen) => [...$(screen).querySelectorAll('button')];

/** Highlight one button. Each screen opens with its first one chosen. */
export function highlight(screen, i = 0) {
  chosen = i;
  document.activeElement?.blur?.(); // or Enter would press the last clicked button as well
  buttonsOf(screen).forEach((b, k) => b.classList.toggle('on', k === i));
}

/** Handle one device. Returns true when it pressed a button. */
export function chooseButton(screen, { id, hit }) {
  const buttons = buttonsOf(screen);
  const next = hit.lr || hit.ld || hit.rr || hit.rd;
  const previous = hit.ll || hit.lu || hit.rl || hit.ru;
  if (next || previous) {
    highlight(screen, (chosen + (next ? 1 : buttons.length - 1)) % buttons.length);
    audio.play('click');
  }
  if (hit.ok || (id === 'kb' && hit.start)) {
    app.chooser = id;
    buttons[chosen].click();
    app.chooser = null;
    return true;
  }
  return false;
}
