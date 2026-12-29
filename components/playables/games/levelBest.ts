import { clamp, H, lerp, type Make, pick, TAU } from "../engine";

type Crate = { weight: number; turn: number };
type Flying = Crate & { x: number; y: number; vx: number; vy: number; delay: number; spin: number };

const REACH = [-4, -3, -2, -1, 1, 2, 3, 4];
const LIMIT = 16;
const RAIL = 58;
const BEAM = 516;
const COLORS = ["#f2b33d", "#ee9440", "#e4704a", "#cf4f55", "#a8457a", "#7a4a9e", "#4d56a8", "#2f6fa6", "#1f7f86"];

const mix = (color: string, target: number, amount: number) => `rgb(${[1, 3, 5].map((i) => Math.round(lerp(parseInt(color.slice(i, i + 2), 16), target, amount))).join(" ")})`;

export const levelBest: Make = ({ score, over, sound }) => {
  const heaviest = () => Math.min(9, 5 + Math.floor(shipped / 2));
  const next = (): Crate => ({ weight: 1 + Math.floor(Math.random() * heaviest()), turn: pick([-1, 1]) });

  let shipped = 0;
  let points = 0;
  let time = 0;
  let started = false;
  let slots: (Crate | null)[] = REACH.map(() => null);
  const queue = [next(), next(), next()];
  let cursor = 4;
  let hook = 0;
  let falling: { crate: Crate; slot: number; y: number; v: number } | null = null;
  let flying: Flying[] = [];
  let angle = 0;
  let spin = 0;
  let tipped = 0;
  let bonus = { text: "", age: 9 };
  let slotW = 96;
  let mid = 640;

  const pull = () => slots.reduce((sum, c, i) => sum + (c ? c.weight * REACH[i] : 0), 0);
  const size = (weight: number) => slotW * (0.5 + weight * 0.043);
  const slotX = (i: number) => (REACH[i] + (REACH[i] < 0 ? 0.5 : -0.5)) * slotW;
  const onBeam = (x: number, y: number) => [mid + x * Math.cos(angle) - y * Math.sin(angle), BEAM + x * Math.sin(angle) + y * Math.cos(angle)];

  const drop = () => {
    if (falling || tipped || slots[cursor]) return;
    falling = { crate: queue.shift()!, slot: cursor, y: RAIL + 96, v: 60 };
    queue.push(next());
  };

  const ship = (perfect: boolean) => {
    const load = slots.flatMap((c, i) => (c ? [{ ...c, at: i }] : []));
    const worth = load.reduce((sum, c) => sum + c.weight, 0) * load.length * (perfect ? 2 : 1);
    shipped++;
    points += worth;
    score(points);
    bonus = { text: perfect ? `Perfect! +${worth}` : `+${worth}`, age: 0 };
    flying = load.map((c, n) => {
      const [x, y] = onBeam(slotX(c.at), -size(c.weight) / 2 - 9);
      return { ...c, x, y, vx: 0, vy: -40, delay: n * 0.07, spin: 0 };
    });
    slots = REACH.map(() => null);
    load.forEach((_, n) => sound.tone(523 * 1.122 ** (n * 2), 523 * 1.122 ** (n * 2), 0.35, { gain: 0.1, delay: n * 0.07 }));
  };

  const tip = (reason: string) => {
    tipped = 0.001;
    sound.noise(0.6, 500, 0.35);
    sound.tone(180, 50, 0.8, { type: "sawtooth", gain: 0.08 });
    over(reason);
  };

  const land = ({ crate, slot }: { crate: Crate; slot: number }) => {
    slots[slot] = crate;
    spin += (REACH[slot] * crate.weight) / 90;
    sound.noise(0.12, 420, 0.3);
    const now = pull();
    const count = slots.filter(Boolean).length;
    if (Math.abs(now) > LIMIT) tip("The beam tipped over");
    else if (Math.abs(now) <= 1 && count > 2) ship(!now);
    else if (count === REACH.length) tip("No room left on the beam");
    else if (Math.abs(now) > LIMIT * 0.7) sound.tone(120, 95, 0.35, { type: "sawtooth", gain: 0.05 });
  };

  const crateAt = (ctx: CanvasRenderingContext2D, crate: Crate, x: number, y: number, turn = 0, alpha = 1) => {
    const s = size(crate.weight);
    const color = COLORS[crate.weight - 1];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = mix(color, 0, 0.22);
    ctx.beginPath();
    ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.09);
    ctx.fill();
    ctx.fillStyle = color;
    const [edge, gap] = [s * 0.1, s * 0.035];
    const plank = (s - 2 * edge - 2 * gap) / 3;
    for (let i = 0; i < 3; i++) ctx.fillRect(-s / 2 + edge, -s / 2 + edge + i * (plank + gap), s - 2 * edge, plank);
    ctx.fillStyle = mix(color, 255, 0.26);
    ctx.fillRect(-s / 2 + edge, -s / 2 + edge, s - 2 * edge, s * 0.035);
    ctx.fillStyle = "#fff";
    ctx.font = `800 ${s * 0.56}px Roboto, Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(crate.weight), 0, s * 0.04);
    ctx.restore();
  };

  const cloud = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number) => {
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.beginPath();
    for (const [dx, dy, r] of [[-46, 4, 22], [-16, -10, 30], [22, -4, 26], [50, 6, 18]]) {
      ctx.moveTo(x + (dx + r) * s, y + dy * s);
      ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
    }
    ctx.rect(x - 46 * s, y + 4 * s, 96 * s, 21 * s);
    ctx.fill();
  };

  const harbor = (ctx: CanvasRenderingContext2D, w: number) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 470);
    sky.addColorStop(0, "#86c6d8");
    sky.addColorStop(1, "#fbe9cc");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, H);
    ctx.fillStyle = "rgba(255,247,222,.9)";
    ctx.beginPath();
    ctx.arc(w * 0.2, 330, 44, 0, TAU);
    ctx.fill();
    for (const [at, y, s] of [[0.12, 170, 1], [0.55, 215, 0.7], [0.86, 150, 1.15]]) cloud(ctx, ((at * w + time * 6 * s) % (w + 200)) - 100, y, s);
    ctx.fillStyle = "#a9c7bd";
    ctx.beginPath();
    ctx.moveTo(0, 470);
    for (let x = 0; x <= w + 20; x += 20) ctx.lineTo(x, 440 - 34 * Math.sin(x * 0.0052 + 0.6) - 12 * Math.sin(x * 0.017));
    ctx.lineTo(w, 470);
    ctx.fill();
    const sea = ctx.createLinearGradient(0, 462, 0, 640);
    sea.addColorStop(0, "#6bb1bb");
    sea.addColorStop(1, "#2d7380");
    ctx.fillStyle = sea;
    ctx.fillRect(0, 462, w, H);
    ctx.fillStyle = "rgba(255,255,255,.28)";
    for (let i = 0; i < 26; i++) {
      const y = 474 + ((i * 47) % 150);
      ctx.fillRect(((i * 211 + time * (8 + (i % 5) * 3)) % (w + 120)) - 60, y, 26 + (y - 470) * 0.3, 2.5);
    }
    ctx.fillStyle = "#b9a385";
    ctx.fillRect(0, 634, w, H);
    ctx.fillStyle = "#d8c6a8";
    ctx.fillRect(0, 622, w, 16);
    ctx.fillStyle = "rgba(90,70,45,.22)";
    for (let x = -30; x < w; x += 92) {
      ctx.fillRect(x, 638, 3, 42);
      ctx.fillRect(x + 46, 680, 3, 40);
    }
    ctx.fillRect(0, 678, w, 3);
  };

  const beam = (ctx: CanvasRenderingContext2D) => {
    const half = slotW * 4.35;
    ctx.fillStyle = "#33475b";
    ctx.beginPath();
    ctx.moveTo(mid - 20, BEAM);
    ctx.lineTo(mid + 20, BEAM);
    ctx.lineTo(mid + 62, 634);
    ctx.lineTo(mid - 62, 634);
    ctx.fill();
    ctx.fillStyle = "#46607a";
    ctx.beginPath();
    ctx.moveTo(mid - 20, BEAM);
    ctx.lineTo(mid, BEAM);
    ctx.lineTo(mid - 14, 634);
    ctx.lineTo(mid - 62, 634);
    ctx.fill();

    ctx.save();
    ctx.translate(mid, BEAM);
    ctx.rotate(angle);
    ctx.fillStyle = "#8c5528";
    ctx.beginPath();
    ctx.roundRect(-half, -9, half * 2, 30, 6);
    ctx.fill();
    ctx.fillStyle = "#c98a4b";
    ctx.beginPath();
    ctx.roundRect(-half, -9, half * 2, 12, 5);
    ctx.fill();
    ctx.font = "700 13px Roboto, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    REACH.forEach((r, i) => {
      if (i === cursor && !slots[i] && !falling && !tipped) {
        ctx.fillStyle = "rgba(255,255,255,.5)";
        ctx.beginPath();
        ctx.roundRect(slotX(i) - slotW * 0.42, -17, slotW * 0.84, 7, 3.5);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,255,255,.92)";
      ctx.fillText(String(Math.abs(r)), slotX(i), 12);
    });
    ctx.restore();

    const now = pull();
    const danger = Math.abs(now) > LIMIT * 0.7;
    ctx.fillStyle = "#22303e";
    ctx.beginPath();
    ctx.roundRect(mid - 48, 574, 96, 28, 14);
    ctx.fill();
    ctx.fillStyle = danger ? "#f08a6b" : "#c9e86b";
    ctx.beginPath();
    ctx.roundRect(mid - 43, 579, 86, 18, 9);
    ctx.fill();
    ctx.fillStyle = "rgba(20,40,30,.5)";
    ctx.fillRect(mid - 15, 579, 2, 18);
    ctx.fillRect(mid + 13, 579, 2, 18);
    ctx.fillStyle = "rgba(255,255,255,.92)";
    ctx.beginPath();
    ctx.ellipse(mid - clamp((angle / 0.23) * 32, -32, 32), 588, 10, 7, 0, 0, TAU);
    ctx.fill();
  };

  return {
    down(x) {
      cursor = REACH.map((_, i) => i).sort((a, b) => Math.abs(mid + slotX(a) - x) - Math.abs(mid + slotX(b) - x))[0];
      drop();
    },
    move(x) {
      cursor = REACH.map((_, i) => i).sort((a, b) => Math.abs(mid + slotX(a) - x) - Math.abs(mid + slotX(b) - x))[0];
    },
    key(code, pressed) {
      if (!pressed) return;
      if (code === "ArrowLeft") cursor = Math.max(0, cursor - 1);
      else if (code === "ArrowRight") cursor = Math.min(REACH.length - 1, cursor + 1);
      else if (code === "Space" || code === "Enter" || code === "ArrowDown") drop();
    },
    frame(ctx, dt, w, playing) {
      time += dt;
      started ||= playing;
      slotW = clamp((w - 36) / 8.9, 38, 96);
      mid = w / 2;
      hook = lerp(hook || mid, playing ? mid + slotX(cursor) : mid + 60 * Math.sin(time * 0.6), Math.min(1, dt * 11));

      const aim = tipped ? Math.sign(pull() || 1) * 0.62 : (clamp(pull(), -LIMIT, LIMIT) / LIMIT) * 0.23 + (playing ? 0 : 0.02 * Math.sin(time));
      spin += (aim - angle) * 60 * dt;
      spin *= Math.exp(-7 * dt);
      angle += spin * dt;

      if (falling) {
        falling.v += 2300 * dt;
        falling.y += falling.v * dt;
        const [, top] = onBeam(slotX(falling.slot), -9);
        if (falling.y + size(falling.crate.weight) / 2 >= top) {
          const landed = falling;
          falling = null;
          land(landed);
        }
      }
      if (tipped) {
        tipped += dt;
        if (tipped > 0.18 && slots.some(Boolean)) {
          flying = slots.flatMap((c, i) => {
            if (!c) return [];
            const [x, y] = onBeam(slotX(i), -size(c.weight) / 2 - 9);
            return [{ ...c, x, y, vx: Math.sign(angle) * (160 + 20 * i), vy: -60, delay: 0, spin: 0 }];
          });
          slots = REACH.map(() => null);
        }
      }
      for (const f of flying) {
        if ((f.delay -= dt) > 0) continue;
        f.vy += (tipped ? 1500 : -900) * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (tipped) f.spin += f.turn * 4 * dt;
      }
      flying = flying.filter((f) => f.y > -120 && f.y < H + 120);
      bonus.age += dt;

      harbor(ctx, w);
      ctx.fillStyle = "#33475b";
      ctx.fillRect(0, RAIL - 12, w, 12);
      ctx.fillStyle = "#46607a";
      ctx.fillRect(0, RAIL - 12, w, 4);
      ctx.beginPath();
      ctx.roundRect(hook - 26, RAIL - 6, 52, 18, 5);
      ctx.fill();
      ctx.strokeStyle = "#22303e";
      ctx.lineWidth = 3;
      const hanging = queue[0];
      const hung = RAIL + 96;
      ctx.beginPath();
      ctx.moveTo(hook, RAIL + 12);
      ctx.lineTo(hook, hung - (falling ? 34 : size(hanging.weight) / 2));
      ctx.stroke();

      beam(ctx);
      slots.forEach((c, i) => {
        if (!c) return;
        const [x, y] = onBeam(slotX(i), -size(c.weight) / 2 - 9);
        crateAt(ctx, c, x, y, angle);
      });
      if (falling) crateAt(ctx, falling.crate, mid + slotX(falling.slot), falling.y);
      else if (!tipped) crateAt(ctx, hanging, hook, hung);
      for (const f of flying) crateAt(ctx, f, f.x, f.y, f.spin, tipped ? 1 : clamp((f.y + 100) / 300, 0, 1));

      if (started) {
        ctx.fillStyle = "rgba(34,48,62,.75)";
        ctx.font = "700 14px Roboto, Arial, sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText("Next", w - 24, RAIL + 26);
        const small = queue.slice(falling ? 0 : 1, falling ? 2 : 3);
        small.forEach((c, i) => {
          ctx.save();
          ctx.translate(w - 44 - i * 50, RAIL + 66);
          ctx.scale(36 / size(c.weight), 36 / size(c.weight));
          crateAt(ctx, c, 0, 0, 0, i ? 0.65 : 1);
          ctx.restore();
        });
      }
      if (bonus.age < 1.4) {
        ctx.globalAlpha = clamp(1.4 - bonus.age, 0, 1);
        ctx.fillStyle = "#22303e";
        ctx.font = "800 64px Roboto, Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(bonus.text, mid, 330 - bonus.age * 46);
        ctx.globalAlpha = 1;
      }
    },
  };
};
