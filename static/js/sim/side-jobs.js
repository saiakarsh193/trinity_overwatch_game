// Side jobs: stranded scouts and enemy convoys.
import { SIDE_JOB } from './config.js';
import { flat } from './geometry.js';

export const sideJobMethods = {
  updateSideJob(dt) {
    const job = this.sideJob;
    if (!job) {
      return this.startSideJob(dt);
    }
    job.t -= dt;
    if (job.kind === 'scouts') {
      this.updateScouts(job, dt);
    } else {
      this.updateConvoy(job);
    }
    if (this.sideJob && job.t <= 0) {
      this.loseSideJob(`${job.name}: out of time`);
    }
  },

  winSideJob(text) {
    this.restockEveryone();
    this.restoreSpareLives();
    this.note(`${text} Repairs and spare lives for everyone`, 'both', 'good');
    this.emit('cleared', { side: true });
    this.sideJob = null;
  },

  loseSideJob(text) {
    this.note(text, 'both', 'warn');
    this.sideJob = null;
  },

  /** Hover low to pick the scouts up, then fly them to the pad. */
  updateScouts(job, dt) {
    const heli = this.hawk;
    if (!job.aboard) {
      const over = heli.hp > 0 && flat(heli, job) < 18 && heli.alt < 22;
      job.k = over ? job.k + dt : Math.max(0, job.k - dt);
      if (job.k > 4) {
        job.aboard = true;
        this.note('Scouts aboard. Fly them home', 'hawk', 'good');
      }
      return;
    }
    if (heli.hp <= 0) {
      return this.loseSideJob('The scouts were lost');
    }
    Object.assign(job, { x: this.pad.x, y: this.pad.y, z: this.pad.z });
    if (flat(heli, this.pad) < 20 && heli.alt < 26) {
      this.winSideJob('Scouts are safe.');
    }
  },

  updateConvoy(job) {
    const trucks = job.list.filter((e) => e.type === 'truck' && e.hp > 0);
    if (!trucks.length) {
      return this.winSideJob('Convoy destroyed.');
    }
    this.followOnMap(job, trucks[0]);
    if (trucks.some((e) => flat(e, job.to) < 45)) {
      for (const enemy of job.list) {
        if (enemy.hp > 0) {
          enemy.group.convoy = null;
        }
      }
      this.loseSideJob('The convoy got through');
    }
  },

  /** Keep a side job's or wave's marker on a moving vehicle. */
  followOnMap(job, unit) {
    job.x = unit.x;
    job.y = unit.y;
    job.z = unit.z;
  },

  /** Pick the next side job once the timer runs out. */
  startSideJob(dt) {
    const world = this.world;
    if (this.wave || this.tasks.every((t) => t.done) || (this.sideJobTimer -= dt) > 0) {
      return;
    }
    if (this.flagFight()) {
      return;
    }
    this.sideJobTimer = SIDE_JOB.every;
    if (this.job++ % 2 === 0) {
      const s = [...world.villages].sort((a, b) => flat(b, world.hq) - flat(a, world.hq))[
        Math.floor(Math.random() * 2)
      ];
      const p = world.spot(s.x, s.z, 50, 90);
      this.sideJob = {
        kind: 'scouts',
        name: 'Stranded scouts',
        x: p.x,
        y: world.heightAt(p.x, p.z),
        z: p.z,
        t: SIDE_JOB.scouts,
        k: 0,
        aboard: false,
      };
      this.note('Optional: helicopter, fly the stranded scouts home');
    } else {
      const [a, b] = [...world.bases].sort(() => Math.random() - 0.5);
      const group = { alert: 0, convoy: b };
      const start = world.path(a, b).slice(0, 9);
      const list = ['apc', 'truck', 'truck', 'truck', 'technical'].map((t, i) => {
        const p = start[Math.max(0, 8 - i * 2)] || a;
        const enemy = this.spawn(t, p.x, p.z, group);
        enemy.yaw = Math.atan2(b.x - a.x, b.z - a.z);
        this.reportContact(enemy, 'radar', 30);
        return enemy;
      });
      this.sideJob = { kind: 'convoy', name: 'Enemy convoy', list, to: b, t: SIDE_JOB.convoy };
      this.note('Optional: stop the enemy convoy');
    }
  },
};
