// The settings and help screen.
import { diagram } from './controller-diagram.js';
import { KEYS, TABS, brief } from './help-text.js';

const $ = (id) => document.getElementById(id);

export class Settings {
  /** rows: [{ name, get, step }]. done: called when the screen closes. */
  constructor(rows, click, done) {
    Object.assign(this, { rows, click, done, row: 0, tab: 'win', kind: 'xbox' });
    $('settingsBack').onclick = done;
  }

  open(tab) {
    if (tab) {
      this.tab = tab;
    }
    this.render();
  }

  render() {
    $('setRows').replaceChildren(
      ...this.rows.map((o, i) => {
        const el = document.createElement('div');
        el.className = `opt${i === this.row ? ' on' : ''}`;
        el.innerHTML = `<span>${o.name}</span><button aria-label="Lower ${o.name}">‹</button><b>${o.get()}</b><button aria-label="Raise ${o.name}">›</button>`;
        const [l, r] = el.querySelectorAll('button');
        l.onclick = () => this.change(i, -1);
        r.onclick = () => this.change(i, 1);
        return el;
      }),
    );
    $('setTabs').replaceChildren(
      ...Object.entries(TABS).map(([k, [name]]) => {
        const b = document.createElement('button');
        b.textContent = name;
        b.className = k === this.tab ? 'on' : '';
        b.setAttribute('aria-pressed', k === this.tab);
        b.onclick = () => {
          this.tab = k;
          this.click();
          this.render();
        };
        return b;
      }),
    );
    $('pad').innerHTML =
      this.tab === 'win'
        ? brief()
        : this.tab === 'keys'
          ? `<table>${KEYS.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join('')}</tr>`).join('')}</table>`
          : diagram(TABS[this.tab][1], this.kind, this.known);
    this.parts = [...$('pad').querySelectorAll('[data-b]')];
    this.knobs = Object.fromEntries([...$('pad').querySelectorAll('[data-s]')].map((e) => [e.dataset.s, e]));
  }

  change(i, d) {
    this.row = i;
    this.rows[i].step(d);
    this.click();
    this.render();
  }

  tick(devices) {
    const on = {};
    const pads = [];
    const tilt = { ls: [0, 0], rs: [0, 0] };
    const tabs = Object.keys(TABS);
    for (const [id, d] of devices) {
      if (d.pad) {
        if (this.tab === 'win') {
          $('settings').scrollTop += d.aim[1] * 14; // the diagrams use the stick to show it moving
        }
        const kind = /054c|sony|dualsense|dualshock|playstation/i.test(d.pad.id) ? 'sony' : 'xbox';
        if (
          (kind !== this.kind || !this.known) &&
          (devices.size <= 2 || Object.values(d.hit).some(Boolean))
        ) {
          this.kind = kind;
          this.known = true;
          this.render();
        } // draw the controller being used
        pads.push(+id.slice(3) + 1);
        for (const k of ['a', 'b', 'x', 'y', 'lb', 'rb', 'back', 'start', 'map', 'order']) {
          on[k] ||= d.down[k];
        }
        on.lt ||= d.item;
        on.rt ||= d.fire;
        on.rs ||= d.down.r3;
        for (const [k, v] of [
          ['ls', d.move],
          ['rs', d.aim],
        ]) {
          if (v[0] || v[1]) {
            tilt[k] = v;
            on[k] = true;
          }
        }
      }
      const h = { ...d.hit };
      if (h.b || h.pause) {
        return this.done();
      }
      if (d.pad && !d.dpad[0] && !d.dpad[1]) {
        h.lu = h.ld = h.ll = h.lr = false;
      } // sticks only light up the diagram, so testing them changes nothing
      if (h.lu || h.ld) {
        this.row = (this.row + (h.ld ? 1 : this.rows.length - 1)) % this.rows.length;
        this.click();
        this.render();
      }
      if (h.ll || h.lr) {
        this.change(this.row, h.lr ? 1 : -1);
      }
      if (h.lb || h.rb) {
        this.tab = tabs[(tabs.indexOf(this.tab) + (h.rb ? 1 : tabs.length - 1)) % tabs.length];
        this.click();
        this.render();
      }
    }
    for (const p of this.parts) {
      p.classList.toggle('on', !!on[p.dataset.b]);
    }
    for (const k in this.knobs) {
      this.knobs[k].setAttribute('transform', `translate(${tilt[k][0] * 11} ${tilt[k][1] * 11})`);
    }
    const text = !this.parts.length
      ? ''
      : pads.length
        ? `${pads.length === 1 ? 'Controller' : 'Controllers'} ${pads.join(', ').replace(/, (\d+)$/, ' and $1')} connected. Press anything to see it light up`
        : 'No controller found. Connect one and press any button';
    if ($('setPads').textContent !== text) {
      $('setPads').textContent = text;
    }
  }
}
