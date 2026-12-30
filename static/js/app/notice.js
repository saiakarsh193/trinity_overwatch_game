// A short line at the top of the screen for things outside the match, such as a lost connection.
import { $ } from './state.js';

let timer = null;

/** Show a line, for some seconds or until it is replaced. An empty one hides it. */
export function showNotice(text, seconds = 0) {
  const line = $('notice');
  clearTimeout(timer);
  line.textContent = text;
  line.hidden = !text;
  if (text && seconds) {
    timer = setTimeout(() => (line.hidden = true), seconds * 1000);
  }
}
