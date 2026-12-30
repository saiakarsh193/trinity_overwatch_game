// Sound, vibration and messages for things that happen in the match.
import { LOW_HEALTH } from '../ui/damage.js';
import * as audio from '../audio.js';
import { showResults } from './match.js';
import { app, hud, input } from './state.js';
import { flat } from '../sim/geometry.js';

/** With a screen of their own, players only hear and feel what concerns their vehicle. */
function isForSomeoneElse(e) {
  const role = app.online?.role;
  if (!role) {
    return false;
  }
  const about = { hurt: e.u, hitmark: e.by, note: null }[e.type];
  return (e.to && e.to !== 'both' && e.to !== role) || (!!about && about.kind !== role);
}

export function reactTo(e) {
  app.stage.react(e);
  if (isForSomeoneElse(e)) {
    return;
  }
  const p = e.p || e.u || e.e || e.by;
  const ears = app.online ? [app.game[app.online.role]] : app.game.units;
  const near = p && 'x' in p ? Math.min(...ears.map((u) => flat(p, u))) : 0;
  const vol = Math.min(1, 60 / (60 + near));
  const seat = (r) =>
    app.solo ? (app.solo === r ? app.seats[0].id : null) : app.seats.find((s) => s.role === r)?.id;
  const buzz = (r, a, b, ms) => {
    const id = seat(r);
    if (id) {
      input.rumble(id, a, b, ms);
    }
  };
  if (e.type === 'note') {
    for (const r of e.to === 'both' ? app.game.units.map((u) => u.kind) : [e.to]) {
      hud.note(r, e.text, e.tone);
    }
    if (e.tone === 'good' || e.tone === 'alert') {
      audio.play(e.tone === 'good' ? 'perk' : 'alert');
    }
    return;
  }
  if (e.type === 'lightning') {
    return audio.play('lightning', { away: near });
  }
  if (e.type === 'fire') {
    audio.play('fire', { weapon: e.kind, vol });
    if (e.by.tank && e.kind === 'cannon') {
      buzz(e.by.kind, 0.9, 0.5, 170);
    } else if (!e.by.foe) {
      buzz(e.by.kind, 0.06, 0.25, 50);
    }
    return;
  }
  if (e.type === 'hitmark') {
    if (!e.by) {
      return;
    }
    hud.hits[e.by.kind] = 1.4;
    if (e.kill) {
      (hud.kill ||= {})[e.by.kind] = hud.clock + 0.5;
    }
    audio.play(e.kill ? 'killed' : 'hit', { vol: 0.7 });
    return;
  }
  if (e.type === 'hurt') {
    const { u: unit, from } = e;
    hud.hurt(unit.kind, from ? Math.atan2(from.x - unit.x, from.z - unit.z) : null, e.dmg / unit.max);
    if (unit.hp > 0 && unit.hp < unit.max * LOW_HEALTH && unit.hp + e.dmg >= unit.max * LOW_HEALTH) {
      audio.play('lowHealth');
    }
    buzz(e.u.kind, Math.min(1, e.dmg / 90), 0.5, 140);
    audio.play('struck', { vol: Math.min(1, 0.3 + e.dmg / 120) });
    return;
  }
  if (e.type === 'blast') {
    if (near < 50) {
      for (const { kind: r } of app.game.units) {
        buzz(r, 0.6, 0.3, 200);
      }
    }
  }
  if (e.type === 'choose') {
    return audio.play('click');
  }
  if (e.type === 'found') {
    return audio.play('cleared');
  }
  if (e.type === 'down') {
    hud.mapOpen[e.u.kind] = false;
    buzz(e.u.kind, 1, 1, 600);
  }
  if (e.type === 'launch') {
    buzz(e.u.kind, 0.5, 0.8, 320);
  }
  if (e.type === 'lock') {
    buzz(e.by?.kind || 'hawk', 0, 0.5, 70);
  }
  if (e.type === 'over') {
    return showResults();
  }
  audio.play(e.type, { ...e, vol });
}
