import { between, clamp, H, lerp, type Make, pick, TAU } from "../engine";

type Kind = { name: "boule" | "baguette" | "roll"; seconds: number };
type Loaf = { kind: Kind; heat: number; pace: number };
type Oven = { loaf: Loaf | null; wait: number; pulled: { loaf: Loaf; age: number; good: boolean; text: string } | null; smoke: number };
type Puff = { x: number; y: number; r: number; age: number; dark: boolean };

const KINDS: Kind[] = [
  { name: "roll", seconds: 3 },
  { name: "baguette", seconds: 3.9 },
  { name: "boule", seconds: 5 },
];
const GOLDEN = [1, 1.32];
const BEST = [1.08, 1.22];
const BURNT = 1.55;
const OPENS = [0, 3, 10];
const CRUST: [number, string][] = [[0, "#f4e4c1"], [0.7, "#eecd8f"], [1, "#dd9f49"], [1.22, "#c77a2b"], [1.38, "#7f431b"], [BURNT, "#241612"]];

const SHOWN: Loaf[] = [
  { kind: KINDS[2], heat: 1.14, pace: 1 },
  { kind: KINDS[1], heat: 0.88, pace: 1 },
  { kind: KINDS[0], heat: 0.5, pace: 1 },
];

const channels = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));

function crust(heat: number, light = 0) {
  const at = clamp(heat, 0, BURNT);
  const i = Math.max(1, CRUST.findIndex(([h]) => h >= at));
  const [[from, a], [to, b]] = [CRUST[i - 1], CRUST[i]];
  const end = channels(b);
  const mixed = channels(a).map((c, n) => lerp(c, end[n], (at - from) / (to - from)));
  return `rgb(${mixed.map((c) => Math.round(lerp(c, light < 0 ? 0 : 255, Math.abs(light)))).join(" ")})`;
}

function drawLoaf(ctx: CanvasRenderingContext2D, { kind, heat }: Loaf, x: number, y: number, s: number) {
  const rise = lerp(0.72, 1, clamp(heat / 0.8, 0, 1));
  const size = s * clamp(0.5 + heat * 10, 0, 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  const shape = (rx: number, ry: number) => {
    ctx.fillStyle = "rgba(40,18,8,.35)";
    ctx.beginPath();
    ctx.ellipse(0, 4, rx * 1.04, 8, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-rx, 0);
    ctx.bezierCurveTo(-rx * 1.04, -ry * 1.25, rx * 1.04, -ry * 1.25, rx, 0);
    ctx.quadraticCurveTo(0, 12, -rx, 0);
    ctx.fillStyle = crust(heat);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = crust(heat, 0.24);
    ctx.beginPath();
    ctx.ellipse(-rx * 0.12, -ry * 0.92, rx * 0.8, ry * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = crust(heat, -0.2);
    ctx.beginPath();
    ctx.ellipse(0, 9, rx * 1.1, 11, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  };
  const cuts = (list: number[], ry: number, lean: number) => {
    ctx.strokeStyle = crust(heat * 0.55, 0.12);
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    for (const at of list) {
      ctx.beginPath();
      ctx.moveTo(at - lean, -ry * 0.48);
      ctx.quadraticCurveTo(at - lean * 0.1, -ry * 0.72, at + lean, -ry * 0.8);
      ctx.stroke();
    }
  };
  if (kind.name === "boule") {
    shape(62, 62 * rise);
    cuts([-24, 0, 24], 62 * rise, 9);
  } else if (kind.name === "baguette") {
    shape(80, 38 * rise);
    cuts([-46, -16, 14, 44], 38 * rise, 13);
  } else {
    shape(42, 48 * rise);
    cuts([0], 48 * rise, 15);
  }
  ctx.restore();
}

function arrange(w: number) {
  const tall = w < 560;
  const s = tall ? clamp((w - 16) / 520, 0.5, 0.82) : clamp((w - 24) / 810, 0.62, 1.25);
  const step = (tall ? 131 : 264) * s;
  return tall ? { x: [w / 2, w / 2 - step, w / 2 + step], y: [196, 398, 398], s, tall } : { x: [w / 2 - step, w / 2, w / 2 + step], y: [338, 338, 338], s, tall };
}

export const goldenCrust: Make = ({ score, over, sound }) => {
  const ovens: Oven[] = OPENS.map((_, i) => ({ loaf: null, wait: 0.4 + i * 0.5, pulled: null, smoke: 0 }));
  let puffs: Puff[] = [];
  const shelf: Loaf[] = [];
  let points = 0;
  let baked = 0;
  let spoiled = 0;
  let time = 0;
  let hover = -1;
  let started = false;
  let ended = false;
  let layout = arrange(1280);
  const doors = [1, 0, 0];

  const lit = (i: number) => !started || baked >= OPENS[i];
  const spoil = (i: number, text: string) => {
    spoiled++;
    ovens[i].pulled = { loaf: ovens[i].loaf!, age: 0, good: false, text };
    ovens[i].loaf = null;
    ovens[i].wait = 0.9;
    sound.tone(210, 120, 0.35, { type: "triangle", gain: 0.2 });
    if (spoiled < 3) return;
    ended = true;
    over("Three loaves were spoiled");
  };

  const take = (i: number) => {
    const { loaf } = ovens[i] ?? {};
    if (!loaf || loaf.heat < 0.12 || ended) return;
    if (loaf.heat < GOLDEN[0]) return spoil(i, "Too pale");
    if (loaf.heat > GOLDEN[1]) return spoil(i, "Too dark");
    const best = loaf.heat >= BEST[0] && loaf.heat <= BEST[1];
    points += best ? 3 : 1;
    baked++;
    score(points);
    ovens[i].pulled = { loaf, age: 0, good: true, text: best ? "+3" : "+1" };
    ovens[i].loaf = null;
    ovens[i].wait = between(0.5, 1.1);
    shelf.unshift(loaf);
    shelf.splice(9);
    sound.tone(best ? 784 : 587, best ? 784 : 587, 0.18, { gain: 0.12 });
    if (best) sound.tone(1175, 1175, 0.28, { gain: 0.1, delay: 0.09 });
    if (OPENS.includes(baked)) sound.tone(392, 784, 0.5, { type: "triangle", gain: 0.12, delay: 0.25 });
  };

  const under = (x: number, y: number) => layout.x.findIndex((ox, i) => Math.abs(x - ox) < 128 * layout.s && Math.abs(y - layout.y[i]) < 134 * layout.s);

  const room = (ctx: CanvasRenderingContext2D, w: number) => {
    ctx.fillStyle = "#a9573a";
    ctx.fillRect(0, 0, w, H);
    for (let row = 0; row < 19; row++)
      for (let x = -((row % 2) * 34); x < w; x += 68) {
        ctx.fillStyle = ["#b8644a", "#b05c41", "#bf6d51"][Math.abs(Math.round(Math.sin(row * 12.9 + x * 0.78) * 43)) % 3];
        ctx.fillRect(x, row * 27, 65, 24);
      }
    ctx.fillStyle = "#5c2f1d";
    ctx.fillRect(0, 504, w, 14);
    const wood = ctx.createLinearGradient(0, 518, 0, H);
    wood.addColorStop(0, "#c98d52");
    wood.addColorStop(1, "#8f5a30");
    ctx.fillStyle = wood;
    ctx.fillRect(0, 518, w, H);
    ctx.fillStyle = "rgba(90,45,18,.18)";
    for (let i = 0; i < 6; i++) ctx.fillRect(0, 552 + i * 32, w, 2);
    ctx.fillStyle = "rgba(255,255,255,.14)";
    ctx.fillRect(0, 518, w, 5);
  };

  const drawOven = (ctx: CanvasRenderingContext2D, i: number) => {
    const { x, y, s } = { x: layout.x[i], y: layout.y[i], s: layout.s };
    const on = lit(i);
    const door = started ? doors[i] : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const arch = (r: number, floor: number) => {
      ctx.beginPath();
      ctx.moveTo(-r, floor);
      ctx.lineTo(-r, -10);
      ctx.arc(0, -10, r, Math.PI, 0);
      ctx.lineTo(r, floor);
      ctx.closePath();
    };
    ctx.fillStyle = "#e6d3b1";
    arch(116, 108);
    ctx.fill();
    ctx.strokeStyle = "rgba(120,84,48,.4)";
    ctx.lineWidth = 2.5;
    for (let a = 0; a <= 8; a++) {
      const turn = Math.PI + (a / 8) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(Math.cos(turn) * 88, -10 + Math.sin(turn) * 88);
      ctx.lineTo(Math.cos(turn) * 115, -10 + Math.sin(turn) * 115);
      ctx.stroke();
    }
    ctx.fillStyle = "#2b1510";
    arch(86, 92);
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (on) {
      const flame = 0.82 + 0.18 * Math.sin(time * 7 + i * 2);
      const fire = ctx.createRadialGradient(0, 92, 8, 0, 92, 175);
      fire.addColorStop(0, `rgba(255,170,70,${0.95 * flame})`);
      fire.addColorStop(0.45, `rgba(224,88,28,${0.62 * flame})`);
      fire.addColorStop(1, "rgba(60,20,10,0)");
      ctx.fillStyle = fire;
      ctx.fillRect(-90, -100, 180, 200);
    }
    ctx.fillStyle = "#4a2c20";
    ctx.fillRect(-90, 66, 180, 30);
    ctx.fillStyle = on ? "#7a4327" : "#5b382a";
    ctx.fillRect(-90, 66, 180, 5);
    const loaf = started ? ovens[i].loaf : SHOWN[i];
    if (loaf) drawLoaf(ctx, loaf, 0, 62, 1);
    if (door < 1) {
      ctx.translate(0, -196 * door * door);
      ctx.fillStyle = "#4b3a33";
      arch(86, 92);
      ctx.fill();
      ctx.fillStyle = "#5e4a41";
      arch(74, 80);
      ctx.fill();
      ctx.fillStyle = "#2f2420";
      ctx.beginPath();
      ctx.roundRect(-30, 18, 60, 10, 5);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = "#cbb58e";
    ctx.beginPath();
    ctx.roundRect(-126, 92, 252, 20, 5);
    ctx.fill();
    if (on && hover === i) {
      ctx.strokeStyle = "rgba(255,240,205,.9)";
      ctx.lineWidth = 4;
      arch(89, 92);
      ctx.stroke();
    }
    ctx.restore();
  };

  return {
    down: (x, y) => take(under(x, y)),
    move: (x, y) => void (hover = under(x, y)),
    key(code, pressed) {
      if (!pressed) return;
      const i = (layout.tall ? ["ArrowUp", "ArrowLeft", "ArrowRight"] : ["ArrowLeft", "ArrowDown", "ArrowRight"]).indexOf(code);
      if (i >= 0) take(i);
      else if (code.startsWith("Digit")) take(Number(code.slice(5)) - 1);
      else if (code === "Space" || code === "Enter") take(ovens.map((o, n) => [o.loaf?.heat ?? -1, n]).sort((a, b) => b[0] - a[0])[0][1]);
    },
    frame(ctx, dt, w, playing) {
      time += dt;
      started ||= playing;
      layout = arrange(w);
      const { s, tall } = layout;

      ovens.forEach((o, i) => {
        if (o.pulled && (o.pulled.age += dt) > 1.1) o.pulled = null;
        if (!playing || !lit(i)) return;
        doors[i] = Math.min(1, doors[i] + dt * 1.8);
        if (!o.loaf) {
          o.wait -= dt;
          if (o.wait > 0) return;
          o.loaf = { kind: pick(KINDS), heat: 0, pace: between(0.92, 1.08) * (1 + Math.min(1.2, baked * 0.02)) };
          o.smoke = 0;
          return;
        }
        o.loaf.heat += (dt * o.loaf.pace) / o.loaf.kind.seconds;
        const dark = o.loaf.heat > GOLDEN[1];
        if (o.loaf.heat > GOLDEN[0] && (o.smoke -= dt) < 0) {
          o.smoke = dark ? 0.09 : 0.24;
          puffs.push({ x: layout.x[i] + between(-34, 34) * s, y: layout.y[i] - 8 * s, r: between(7, 13) * s, age: 0, dark });
        }
        if (o.loaf.heat >= BURNT) spoil(i, "Burnt");
      });

      room(ctx, w);
      layout.x.forEach((_, i) => drawOven(ctx, i));

      const row = shelf.slice(0, tall ? 5 : 9);
      const each = Math.min(128, w / (tall ? 5.4 : 9.4));
      row.forEach((loaf, i) => drawLoaf(ctx, loaf, w / 2 + (i - (row.length - 1) / 2) * each, 662, each / 176));

      for (const p of puffs) {
        p.age += dt;
        p.y -= 46 * dt;
        p.r += 9 * dt;
        ctx.fillStyle = p.dark ? `rgba(52,42,40,${0.5 * (1 - p.age / 1.3)})` : `rgba(255,248,235,${0.38 * (1 - p.age / 1.3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        ctx.fill();
      }
      puffs = puffs.filter((p) => p.age < 1.28);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ovens.forEach(({ pulled }, i) => {
        if (!pulled) return;
        const t = clamp(pulled.age / 0.45, 0, 1);
        const x = layout.x[i];
        ctx.globalAlpha = clamp((1.1 - pulled.age) * 3, 0, 1);
        drawLoaf(ctx, pulled.loaf, x, lerp(layout.y[i] + 62 * s, 612, 1 - (1 - t) ** 3), s * (1 + 0.14 * Math.sin(t * Math.PI)));
        ctx.font = `800 ${Math.max(26, 38 * s)}px Roboto, Arial, sans-serif`;
        ctx.lineWidth = 7;
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(43,21,16,.85)";
        ctx.fillStyle = pulled.good ? "#ffe9a8" : "#ffb3a1";
        const y = layout.y[i] - 142 * s - 22 * t;
        ctx.strokeText(pulled.text, x, y);
        ctx.fillText(pulled.text, x, y);
        ctx.globalAlpha = 1;
      });

      if (started)
        for (let i = 0; i < 3; i++) {
          ctx.globalAlpha = i < 3 - spoiled ? 1 : 0.28;
          drawLoaf(ctx, { kind: KINDS[0], heat: i < 3 - spoiled ? 1.1 : BURNT, pace: 1 }, w - 40 - i * 52, 52, 0.46);
          ctx.globalAlpha = 1;
        }
    },
  };
};
