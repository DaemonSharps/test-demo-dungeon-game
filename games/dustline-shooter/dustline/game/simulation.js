// PROTOTYPE - NOT FOR PRODUCTION
// Deterministic, renderer-independent simulation for DUSTLINE. Load after config.js and arena.js.
// API: new window.DustSimulation({ arena, tune, rng }); reset(); step(dt, input); consumeEvents().
// tune may be CONFIG (entries with {value}) or a live proxy (plain numeric reads). Input drives
// actor 0: {moveX,moveZ,yaw,pitch,fire,aim,sprint,jump,reload,weapon}. jump/reload are edge actions.
// Events: shot {actor,from,to}, knife {actor}, hit {actor,target,damage,headshot},
// kill {actor,target,weapon}, reload {actor}, respawn {actor}, end {winner}; IDs are actor IDs.
(function (root) {
  'use strict';

  const DEFAULT_ARENA = {
    width: 48, depth: 40, obstacles: [],
    spawns: [[{ x: -7, z: 17 }, { x: -2, z: 17 }, { x: 3, z: 17 }, { x: 8, z: 17 }],
      [{ x: 7, z: -17 }, { x: 2, z: -17 }, { x: -3, z: -17 }, { x: -8, z: -17 }]],
  };

  class DustSimulation {
    constructor({ arena = root.DUST_ARENA || DEFAULT_ARENA, tune = {}, rng = null } = {}) {
      this.arena = arena || DEFAULT_ARENA;
      this.tune = tune || {};
      let seed = Number(this.value('seed', 1)) >>> 0;
      this.rng = typeof rng === 'function' ? rng : () => {
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      this._events = [];
      this.reset();
    }

    value(key, fallback) {
      const entry = this.tune && this.tune[key];
      const n = entry && typeof entry === 'object' && 'value' in entry ? entry.value : entry;
      return Number.isFinite(Number(n)) ? Number(n) : fallback;
    }

    reset() {
      this._events.length = 0;
      this.state = { actors: [], scores: [0, 0], time: 0,
        timeLeft: this.value('match_seconds', 300), ended: false, winner: null };
      const names = ['YOU', 'KITE', 'MICA', 'ROOK', 'VEX', 'NIX', 'SOL', 'ASH'];
      for (let id = 0; id < 8; id++) {
        const team = id < 4 ? 0 : 1;
        const spawn = this._spawnPoint(team, id % 4);
        this.state.actors.push({ id, name: names[id], team, x: spawn.x, y: 0, z: spawn.z,
          yaw: team === 0 ? 0 : Math.PI, pitch: 0, hp: this.value('max_health', 100), alive: true,
          weapon: 'pistol', ammo: this.value('pistol_magazine', 12),
          reserve: this.value('pistol_reserve', 120), reload: 0, respawn: 0,
          invuln: this.value('respawn_protection', 1.25), kills: 0, deaths: 0, shotTimer: 0, meleeTimer: 0, moving: false,
          _wasReloading: false,
          _vertical: 0, _botThink: 0, _reaction: 0, _pathTimer: 0, _path: [], _pathIndex: 0,
          _target: null, _strafe: this.rng() < 0.5 ? -1 : 1 });
      }
      return this.state;
    }

    consumeEvents() { const events = this._events; this._events = []; return events; }

    step(dt, input = {}) {
      if (this.state.ended || !(dt > 0)) return this.state;
      dt = Math.min(dt, 0.1);
      this.state.time += dt;
      this.state.timeLeft = Math.max(0, this.state.timeLeft - dt);
      const actors = this.state.actors;

      for (const actor of actors) {
        actor.moving = false;
        actor.shotTimer = Math.max(0, actor.shotTimer - dt);
        actor.meleeTimer = Math.max(0, actor.meleeTimer - dt);
        actor.invuln = Math.max(0, actor.invuln - dt);
        if (!actor.alive) {
          actor.respawn = Math.max(0, actor.respawn - dt);
          if (actor.respawn === 0) this._respawn(actor);
          continue;
        }
        actor.reload = Math.max(0, actor.reload - dt);
        if (actor.reload === 0 && actor._wasReloading) {
          const cap = this.value('pistol_magazine', 12);
          const amount = Math.min(cap - actor.ammo, actor.reserve);
          actor.ammo += amount; actor.reserve -= amount; actor._wasReloading = false;
        }
      }

      const human = actors[0];
      if (human.alive) {
        if (Number.isFinite(input.yaw)) human.yaw = input.yaw;
        if (Number.isFinite(input.pitch)) human.pitch = Math.max(-1.35, Math.min(1.35, input.pitch));
        if (input.weapon === 'knife' || input.weapon === 2 || input.weapon === '2') this._selectWeapon(human, 'knife');
        else if (input.weapon === 'pistol' || input.weapon === 1 || input.weapon === '1') this._selectWeapon(human, 'pistol');
        if (input.reload) this._reload(human);
        const speed = this.value('player_speed', 5.2) * (input.sprint ? this.value('sprint_multiplier', 1.48) : 1);
        this._move(human, Number(input.moveX) || 0, Number(input.moveZ) || 0, speed, dt, !!input.jump);
        if (input.fire) this._attack(human, !!input.aim, 0);
        if (this.state.scores[human.team] >= this.value('score_limit', 30)) this._end(human.team);
      }

      for (let id = 1; id < actors.length && !this.state.ended; id++) {
        const bot = actors[id];
        if (!bot.alive) continue;
        const intent = this._botIntent(bot, dt);
        this._move(bot, intent.mx, intent.mz, this.value('bot_speed', 3.65), dt, false);
        bot.yaw = intent.yaw; bot.pitch = intent.pitch;
        if (intent.reload) this._reload(bot);
        if (intent.fire) {
          const spreadScale = Math.max(0.7, Math.min(1.7, intent.distance / this.value('bot_accuracy_range', 30)));
          this._attack(bot, false, this.value('bot_spread', 0.035) * spreadScale);
          if (this.state.scores[bot.team] >= this.value('score_limit', 30)) this._end(bot.team);
        }
      }

      if (this.state.scores[0] >= this.value('score_limit', 30)) this._end(0);
      else if (this.state.scores[1] >= this.value('score_limit', 30)) this._end(1);
      else if (this.state.timeLeft <= 0) {
        this._end(this.state.scores[0] === this.state.scores[1] ? null : (this.state.scores[0] > this.state.scores[1] ? 0 : 1));
      }
      return this.state;
    }

    _spawnPoint(team, slot) {
      const points = this.arena.spawns && this.arena.spawns[team];
      const p = points && points[slot] || DEFAULT_ARENA.spawns[team][slot];
      return { x: p.x, z: p.z };
    }

    _selectWeapon(actor, weapon) { if (actor.weapon !== weapon) { actor.weapon = weapon; actor.reload = 0; actor._wasReloading = false; } }

    _reload(actor) {
      if (!actor.alive || actor.weapon !== 'pistol' || actor.reload > 0 || actor.ammo >= this.value('pistol_magazine', 12) || actor.reserve <= 0) return;
      actor.reload = this.value('pistol_reload', 1.35); actor._wasReloading = true;
      this._events.push({ type: 'reload', actor: actor.id });
    }

    _move(actor, mx, mz, speed, dt, jump) {
      const mag = Math.hypot(mx, mz);
      if (mag > 1) { mx /= mag; mz /= mag; }
      actor.moving = mag > 0.08;
      if (jump && actor.y <= 0.001) actor._vertical = this.value('jump_speed', 6.2);
      if (actor.y > 0 || actor._vertical > 0) {
        actor._vertical -= this.value('gravity', 18) * dt;
        actor.y += actor._vertical * dt;
        if (actor.y < 0) { actor.y = 0; actor._vertical = 0; }
      }
      const radius = this.value('actor_radius', 0.42), w = this.arena.width || 48, d = this.arena.depth || 40;
      let nx = actor.x + mx * speed * dt;
      nx = Math.max(-w / 2 + radius, Math.min(w / 2 - radius, nx));
      if (!this._blocked(nx, actor.z, radius)) actor.x = nx;
      let nz = actor.z + mz * speed * dt;
      nz = Math.max(-d / 2 + radius, Math.min(d / 2 - radius, nz));
      if (!this._blocked(actor.x, nz, radius)) actor.z = nz;
      this._separateFromActors(actor, radius);
      actor.x = Math.max(-w / 2 + radius, Math.min(w / 2 - radius, actor.x));
      actor.z = Math.max(-d / 2 + radius, Math.min(d / 2 - radius, actor.z));
    }

    _blocked(x, z, radius) {
      for (const o of this.arena.obstacles || []) {
        const cx = Math.max(o.x - o.w / 2, Math.min(x, o.x + o.w / 2));
        const cz = Math.max(o.z - o.d / 2, Math.min(z, o.z + o.d / 2));
        if ((x - cx) ** 2 + (z - cz) ** 2 < radius ** 2 - 1e-8) return true;
      }
      return false;
    }

    _separateFromActors(actor, radius) {
      for (const other of this.state.actors) {
        if (other === actor || !other.alive) continue;
        const dx = actor.x - other.x, dz = actor.z - other.z, min = radius * 1.65;
        const d2 = dx * dx + dz * dz;
        if (d2 > 1e-8 && d2 < min * min) {
          const d = Math.sqrt(d2), push = min - d;
          const x = actor.x + dx / d * push, z = actor.z + dz / d * push;
          if (!this._blocked(x, z, radius)) { actor.x = x; actor.z = z; }
        }
      }
    }

    _botIntent(bot, dt) {
      bot._botThink -= dt;
      const enemies = this.state.actors.filter(a => a.alive && a.team !== bot.team);
      let target = null, nearest = Infinity;
      for (const enemy of enemies) {
        const dist = Math.hypot(enemy.x - bot.x, enemy.z - bot.z);
        if (dist < nearest) { nearest = dist; target = enemy; }
      }
      if (!target) return { mx: 0, mz: 0, yaw: bot.yaw, pitch: bot.pitch, distance: Infinity, fire: false };
      const dx = target.x - bot.x, dz = target.z - bot.z;
      const yaw = Math.atan2(-dx, -dz);
      const los = this._lineClear({ x: bot.x, y: bot.y + 1.25, z: bot.z }, { x: target.x, y: target.y + 1.15, z: target.z });
      const knifeRange = this.value('bot_knife_range', 1.55);
      if (nearest < knifeRange * 0.8 || (bot.ammo <= 0 && bot.reserve <= 0)) this._selectWeapon(bot, 'knife');
      else this._selectWeapon(bot, 'pistol');
      if (bot.weapon === 'pistol' && bot.ammo <= 0 && bot.reserve > 0) this._reload(bot);

      let mx = 0, mz = 0;
      const engage = this.value('bot_engage_range', 40);
      const pitch = Math.atan2(target.y + this.value('bot_aim_height', 1.05) - (bot.y + this.value('camera_height', 1.65)), Math.max(0.01, nearest));
      if (!los || nearest > (bot.weapon === 'knife' ? knifeRange * this.value('bot_knife_approach_multiplier', 0.72) : this.value('bot_stop_distance', 14))) {
        if (bot._botThink <= 0 || bot._target !== target.id || !bot._path.length) {
          bot._path = this._findPath(bot.x, bot.z, target.x, target.z);
          bot._pathIndex = 0; bot._pathTimer = this.value('bot_repath_seconds', 0.6);
          bot._botThink = bot._pathTimer; bot._target = target.id;
        }
        bot._pathTimer -= dt;
        if (bot._pathTimer <= 0) {
          bot._path = this._findPath(bot.x, bot.z, target.x, target.z);
          bot._pathIndex = 0; bot._pathTimer = this.value('bot_repath_seconds', 0.6);
        }
        const point = bot._path[bot._pathIndex];
        if (point) {
          const px = point.x - bot.x, pz = point.z - bot.z, pd = Math.hypot(px, pz);
          if (pd < this.value('bot_waypoint_reach', 0.55)) bot._pathIndex++;
          else { mx = px / pd; mz = pz / pd; }
        } else if (nearest > engage) { mx = dx / (nearest || 1); mz = dz / (nearest || 1); }
      } else if (nearest < this.value('bot_strafe_range', 10)) {
        // Strafe while duelling so bots do not stand in a straight firing line.
        mx = -Math.cos(yaw) * bot._strafe * this.value('bot_strafe_speed', 0.35);
        mz = Math.sin(yaw) * bot._strafe * this.value('bot_strafe_speed', 0.35);
        if (this.rng() < this.value('bot_strafe_flip_chance', 0.01)) bot._strafe *= -1;
      }

      bot._reaction = Math.max(0, bot._reaction - dt);
      const canAttack = nearest <= engage && (bot.weapon === 'knife' ? nearest <= knifeRange : los && bot.reload <= 0);
      if (canAttack && bot._reaction <= 0) {
        bot._reaction = this.value('bot_reaction', 0.48) * (0.82 + this.rng() * 0.36);
        return { mx, mz, yaw, pitch, distance: nearest, fire: true };
      }
      return { mx, mz, yaw, pitch, distance: nearest, fire: false };
    }

    _findPath(sx, sz, tx, tz) {
      const step = this.value('bot_nav_cell_size', 2), cols = Math.floor((this.arena.width || 48) / step), rows = Math.floor((this.arena.depth || 40) / step);
      const toCell = (x, z) => ({ c: Math.max(0, Math.min(cols - 1, Math.floor((x + (this.arena.width || 48) / 2) / step))),
        r: Math.max(0, Math.min(rows - 1, Math.floor((z + (this.arena.depth || 40) / 2) / step))) });
      const center = (c, r) => ({ x: -((this.arena.width || 48) / 2) + (c + 0.5) * step,
        z: -((this.arena.depth || 40) / 2) + (r + 0.5) * step });
      const start = toCell(sx, sz), goal = toCell(tx, tz), key = (c, r) => `${c},${r}`;
      const walkable = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && !this._blocked(center(c, r).x, center(c, r).z, this.value('bot_nav_radius', 0.48));
      let goalCell = goal;
      if (!walkable(goal.c, goal.r)) {
        let best = Infinity;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (walkable(c, r)) {
          const score = Math.abs(c - goal.c) + Math.abs(r - goal.r);
          if (score < best) { best = score; goalCell = { c, r }; }
        }
      }
      const startKey = key(start.c, start.r), goalKey = key(goalCell.c, goalCell.r);
      const open = [{ c: start.c, r: start.r, f: 0 }], came = new Map(), cost = new Map([[startKey, 0]]), closed = new Set();
      while (open.length) {
        open.sort((a, b) => a.f - b.f);
        const cur = open.shift(), ck = key(cur.c, cur.r);
        if (closed.has(ck)) continue;
        if (ck === goalKey) break;
        closed.add(ck);
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const c = cur.c + dc, r = cur.r + dr, nk = key(c, r);
          if (!walkable(c, r) || closed.has(nk)) continue;
          const ng = cost.get(ck) + 1;
          if (ng >= (cost.get(nk) ?? Infinity)) continue;
          came.set(nk, ck); cost.set(nk, ng);
          open.push({ c, r, f: ng + Math.abs(c - goalCell.c) + Math.abs(r - goalCell.r) });
        }
      }
      let route = [], cursor = goalKey;
      if (cursor !== startKey && !came.has(cursor)) return [];
      while (cursor !== startKey) {
        const [c, r] = cursor.split(',').map(Number);
        route.unshift(center(c, r)); cursor = came.get(cursor);
        if (!cursor) return [];
      }
      return route;
    }

    _attack(actor, aim, spread) {
      if (!actor.alive || actor.reload > 0) return;
      if (actor.weapon === 'knife') {
        if (actor.meleeTimer > 0) return;
        actor.meleeTimer = this.value('knife_cooldown', 0.7);
        this._events.push({ type: 'knife', actor: actor.id });
        const fx = -Math.sin(actor.yaw), fz = -Math.cos(actor.yaw), range = this.value('knife_range', 1.8);
        let best = null, bestDist = Infinity;
        for (const other of this.state.actors) {
          if (!other.alive || other.team === actor.team) continue;
          const dx = other.x - actor.x, dz = other.z - actor.z, dist = Math.hypot(dx, dz);
          if (dist > range || dist > bestDist || dist < 1e-5 || (dx * fx + dz * fz) / dist < Math.cos(this.value('knife_arc', 1.25))) continue;
          if (!this._lineClear({ x: actor.x, y: actor.y + 1.1, z: actor.z }, { x: other.x, y: other.y + 1.0, z: other.z })) continue;
          best = other; bestDist = dist;
        }
        if (best) this._damage(actor, best, this.value('knife_damage', 60), false, 'knife');
        return;
      }
      if (actor.shotTimer > 0) return;
      if (actor.ammo <= 0) { this._reload(actor); return; }
      actor.shotTimer = this.value('pistol_fire_rate', 0.28); actor.ammo--;
      const yaw = actor.yaw + (this.rng() - 0.5) * 2 * spread + (this.rng() - 0.5) * 2 * this.value('pistol_spread', 0.009) * (aim ? this.value('aim_spread_multiplier', 0.45) : 1);
      const pitch = actor.pitch + (this.rng() - 0.5) * 2 * (spread + this.value('pistol_spread', 0.009));
      const cp = Math.cos(pitch), dir = { x: -Math.sin(yaw) * cp, y: Math.sin(pitch), z: -Math.cos(yaw) * cp };
      const origin = { x: actor.x, y: actor.y + this.value('camera_height', 1.65), z: actor.z };
      const max = this.value('pistol_range', 55);
      let endT = max, hit = null, hitHead = false;
      for (const obstacle of this.arena.obstacles || []) {
        const t = this._rayObstacle(origin, dir, obstacle, max);
        if (t !== null && t < endT) endT = t;
      }
      for (const other of this.state.actors) {
        if (!other.alive || other.team === actor.team || other.invuln > 0) continue;
        const body = this._raySphere(origin, dir, { x: other.x, y: other.y + 0.92, z: other.z }, 0.48, endT);
        const head = this._raySphere(origin, dir, { x: other.x, y: other.y + 1.52, z: other.z }, 0.24, endT);
        const t = head !== null && (body === null || head < body) ? head : body;
        if (t !== null && t < endT) { endT = t; hit = other; hitHead = head !== null && t === head; }
      }
      const to = { x: origin.x + dir.x * endT, y: origin.y + dir.y * endT, z: origin.z + dir.z * endT };
      this._events.push({ type: 'shot', actor: actor.id, from: origin, to });
      if (hit) this._damage(actor, hit, this.value(hitHead ? 'pistol_head_damage' : 'pistol_damage', hitHead ? 68 : 34), hitHead, 'pistol');
    }

    _raySphere(origin, dir, center, radius, max) {
      const ox = origin.x - center.x, oy = origin.y - center.y, oz = origin.z - center.z;
      const b = ox * dir.x + oy * dir.y + oz * dir.z;
      const c = ox * ox + oy * oy + oz * oz - radius * radius;
      const h = b * b - c;
      if (h < 0) return null;
      const t = -b - Math.sqrt(h);
      return t >= 0 && t <= max ? t : null;
    }

    _rayObstacle(o, d, box, max) {
      let lo = 0, hi = max;
      const slab = (start, delta, min, maxv) => {
        if (Math.abs(delta) < 1e-8) return start >= min && start <= maxv;
        let a = (min - start) / delta, b = (maxv - start) / delta;
        if (a > b) [a, b] = [b, a];
        lo = Math.max(lo, a); hi = Math.min(hi, b); return lo <= hi;
      };
      if (!slab(o.x, d.x, box.x - box.w / 2, box.x + box.w / 2) ||
          !slab(o.z, d.z, box.z - box.d / 2, box.z + box.d / 2) ||
          !slab(o.y, d.y, 0, box.h)) return null;
      return lo <= max && hi >= 0 ? lo : null;
    }

    _lineClear(from, to) {
      const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, len = Math.hypot(dx, dy, dz);
      if (!len) return true;
      const dir = { x: dx / len, y: dy / len, z: dz / len };
      for (const o of this.arena.obstacles || []) {
        const t = this._rayObstacle(from, dir, o, len);
        if (t !== null && t < len - 0.08) return false;
      }
      return true;
    }

    _damage(source, target, damage, headshot, weapon) {
      if (!target.alive || target.invuln > 0) return;
      target.hp = Math.max(0, target.hp - damage);
      this._events.push({ type: 'hit', actor: source.id, target: target.id, damage, headshot });
      if (target.hp <= 0) {
        target.alive = false; target.respawn = this.value('respawn_seconds', 3); target.deaths++;
        source.kills++; this.state.scores[source.team]++;
        this._events.push({ type: 'kill', actor: source.id, target: target.id, weapon });
      }
    }

    _respawn(actor) {
      const p = this._spawnPoint(actor.team, actor.id % 4);
      actor.x = p.x; actor.y = 0; actor.z = p.z;
      actor.yaw = actor.team === 0 ? 0 : Math.PI; actor.pitch = 0;
      actor.hp = this.value('max_health', 100); actor.alive = true;
      actor.weapon = 'pistol'; actor.ammo = this.value('pistol_magazine', 12);
      actor.reserve = this.value('pistol_reserve', 120); actor.reload = 0; actor._wasReloading = false;
      actor.invuln = this.value('respawn_protection', 1.25); actor.shotTimer = 0; actor.meleeTimer = 0;
      actor._vertical = 0; actor._path = []; actor._target = null; actor._reaction = 0.25; actor.moving = false;
      this._events.push({ type: 'respawn', actor: actor.id });
    }

    _end(winner) {
      if (this.state.ended) return;
      this.state.ended = true; this.state.winner = winner;
      this._events.push({ type: 'end', winner });
    }
  }

  root.DustSimulation = DustSimulation;
  if (typeof module !== 'undefined' && module.exports) module.exports = DustSimulation;
})(typeof window !== 'undefined' ? window : globalThis);
