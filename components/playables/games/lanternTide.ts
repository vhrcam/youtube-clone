import { between, clamp, H, lerp, type Make, TAU } from "../engine";

type Side = { left: number[]; right: number[] };
type Arch = { x: number; roof: number; floor: number; top: Side; bottom: Side; passed: boolean };
type Firefly = { x: number; y: number; phase: number };
type Drop = { x: number; y: number; vx: number; vy: number };

const STEPS = 6;
const SIZE = 1.2;
const STARS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 0.6180339) % 1, y: ((i * 0.7548776) % 1) * 380, r: 0.6 + ((i * 7) % 10) / 9 }));

const jagged = (): Side => ({
  left: Array.from({ length: STEPS + 1 }, (_, i) => between(-9, 9) * (1 - i / STEPS)),
  right: Array.from({ length: STEPS + 1 }, (_, i) => between(-9, 9) * (1 - i / STEPS)),
});

const width = (t: number) => lerp(96, 9, Math.pow(t, 1.5));

function rock(ctx: CanvasRenderingContext2D, x: number, base: number, tip: number, side: Side) {
  const at = (i: number) => lerp(base, tip, i / STEPS);
  const edge = (i: number, dir: -1 | 1) => x + dir * width(i / STEPS) + side[dir < 0 ? "left" : "right"][i];
  const outline = (from: (i: number) => number, to: (i: number) => number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i <= STEPS; i++) ctx.lineTo(from(i), at(i));
    for (let i = STEPS; i >= 0; i--) ctx.lineTo(to(i), at(i));
    ctx.closePath();
    ctx.fill();
  };
  const ridge = (i: number) => x + lerp(18, 0, i / STEPS) + side.left[i] * 1.8;
  outline((i) => edge(i, -1), (i) => edge(i, 1), "#30355c");
  outline(ridge, (i) => edge(i, 1), "#4c5484");
  outline((i) => lerp(ridge(i), edge(i, 1), 0.6), (i) => edge(i, 1), "#7d87b8");
}

export const lanternTide: Make = ({ score, over, sound }) => {
  let level = 430;
  let speed = 0;
  let held = false;
  let travelled = 0;
  let time = 0;
  let points = 0;
  let sinking = 0;
  let ahead = 0;
  let last = 400;
  let count = 0;
  let arches: Arch[] = [];
  let flies: Firefly[] = [];
  let drops: Drop[] = [];

  const surface = (x: number, shift = 0) => level + 7 * Math.sin(x * 0.011 + time * 1.7 + shift) + 4 * Math.sin(x * 0.026 - time * 1.2 + shift);

  const add = () => {
    count++;
    const gap = 305 - Math.min(125, count * 3.5);
    const reach = Math.min(195, 80 + count * 9);
    const middle = clamp(last + between(-reach, reach), 195, 535);
    last = middle;
    arches.push({ x: ahead, roof: middle - gap / 2 - 14, floor: middle + gap / 2, top: jagged(), bottom: jagged(), passed: false });
    if (Math.random() < 0.7) flies.push({ x: ahead + 215, y: clamp(middle + between(-130, 130), 150, 560), phase: between(0, TAU) });
    ahead += 430;
  };

  const hits = (x: number, y: number) =>
    arches.some((a) => {
      const inRoof = y < a.roof && Math.abs(x - a.x) < width(clamp((y + 20) / (a.roof + 20), 0, 1)) - 5;
      const inFloor = y > a.floor && Math.abs(x - a.x) < width(clamp((H + 20 - y) / (H + 20 - a.floor), 0, 1)) - 5;
      return inRoof || inFloor;
    });

  const crash = (x: number, y: number) => {
    sinking = 0.001;
    drops = Array.from({ length: 22 }, () => ({ x, y, vx: between(-190, 190), vy: between(-420, -120) }));
    sound.noise(0.5, 900, 0.35);
    sound.tone(220, 60, 0.7, { type: "triangle", gain: 0.25 });
    over("The boat hit a rock");
  };

  const sky = (ctx: CanvasRenderingContext2D, w: number) => {
    const g = ctx.createLinearGradient(0, 0, 0, 560);
    g.addColorStop(0, "#0a1233");
    g.addColorStop(0.55, "#1d3268");
    g.addColorStop(1, "#4d6ba3");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, H);
    for (const s of STARS) {
      ctx.globalAlpha = 0.45 + 0.35 * Math.sin(time * 1.4 + s.x * 40);
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(s.x * w, s.y, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const [mx, my] = [w * 0.77, 138];
    const halo = ctx.createRadialGradient(mx, my, 30, mx, my, 190);
    halo.addColorStop(0, "rgba(255,240,205,.34)");
    halo.addColorStop(1, "rgba(255,240,205,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(mx - 190, my - 190, 380, 380);
    ctx.fillStyle = "#f8edcf";
    ctx.beginPath();
    ctx.arc(mx, my, 46, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(214,196,158,.5)";
    for (const [x, y, r] of [[-14, -8, 9], [12, 12, 12], [16, -18, 6]]) {
      ctx.beginPath();
      ctx.arc(mx + x, my + y, r, 0, TAU);
      ctx.fill();
    }
    for (const [pace, base, size, color] of [[0.05, 440, 130, "#2a4379"], [0.13, 470, 90, "#1e3465"]] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= w + 12; x += 12) {
        const at = x + travelled * pace;
        ctx.lineTo(x, base - size * (0.5 + 0.5 * Math.sin(at * 0.0062)) * (0.65 + 0.35 * Math.sin(at * 0.0147 + 2)) - 7 * Math.sin(at * 0.041));
      }
      ctx.lineTo(w, H);
      ctx.fill();
    }
  };

  const water = (ctx: CanvasRenderingContext2D, w: number, lift: number, shift: number, near: string, deep: string, crest: string) => {
    const g = ctx.createLinearGradient(0, level - 10, 0, H);
    g.addColorStop(0, near);
    g.addColorStop(1, deep);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= w + 10; x += 10) ctx.lineTo(x, surface(x + travelled, shift) - lift);
    ctx.lineTo(w, H);
    ctx.fill();
    ctx.strokeStyle = crest;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 0; x <= w + 10; x += 10) ctx.lineTo(x, surface(x + travelled, shift) - lift);
    ctx.stroke();
  };

  const glow = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,205,120,${alpha})`);
    g.addColorStop(0.4, `rgba(255,170,80,${alpha * 0.36})`);
    g.addColorStop(1, "rgba(255,160,70,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  const boat = (ctx: CanvasRenderingContext2D, x: number, y: number, tilt: number, light: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(SIZE, SIZE);
    ctx.strokeStyle = "#5d3421";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-14, -70);
    ctx.quadraticCurveTo(-12, -78, 2, -76);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(2, -76);
    ctx.lineTo(2, -66);
    ctx.stroke();
    const paper = ctx.createLinearGradient(-12, 0, 16, 0);
    paper.addColorStop(0, light > 0.3 ? "#ff9f45" : "#7a6a5a");
    paper.addColorStop(0.5, light > 0.3 ? "#fff1bd" : "#9a8a76");
    paper.addColorStop(1, light > 0.3 ? "#ff9f45" : "#7a6a5a");
    ctx.fillStyle = paper;
    ctx.beginPath();
    ctx.ellipse(2, -49, 14, 17, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(170,82,30,.4)";
    ctx.lineWidth = 1;
    for (const r of [5, 10]) {
      ctx.beginPath();
      ctx.ellipse(2, -49, r, 17, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.fillStyle = "#5d3421";
    ctx.fillRect(-5, -68, 14, 4);
    ctx.fillRect(-5, -34, 14, 4);
    ctx.fillStyle = "#a35a35";
    ctx.beginPath();
    ctx.moveTo(-44, -11);
    ctx.quadraticCurveTo(-30, 21, 0, 21);
    ctx.quadraticCurveTo(30, 21, 46, -13);
    ctx.quadraticCurveTo(0, 5, -44, -11);
    ctx.fill();
    ctx.strokeStyle = "#e29a63";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-44, -11);
    ctx.quadraticCurveTo(0, 5, 46, -13);
    ctx.stroke();
    ctx.restore();
  };

  return {
    down: () => void (held = true),
    up: () => void (held = false),
    key(code, pressed) {
      if (code === "Space" || code === "ArrowUp") held = pressed;
    },
    frame(ctx, dt, w, playing) {
      const bx = Math.min(w * 0.3, 330);
      time += dt;
      if (playing) {
        speed = clamp((speed + (held ? -1300 : 1000) * dt) * Math.exp(-1.7 * dt), -430, 430);
        level += speed * dt;
        if (level < 90 || level > 655) speed = 0;
        level = clamp(level, 90, 655);
        travelled += (195 + Math.min(190, points * 3)) * dt;
        ahead ||= travelled + w + 260;
        while (ahead < travelled + w + 200) add();
      } else if (sinking) {
        sinking += dt;
        travelled += Math.max(0, 1 - sinking) * 120 * dt;
      } else {
        level = 440 + 26 * Math.sin(time * 0.7);
        travelled += 55 * dt;
      }
      arches = arches.filter((a) => a.x > travelled - 120);
      flies = flies.filter((f) => f.x > travelled - 40);

      const here = travelled + bx;
      const y = surface(here) + sinking * sinking * 130;
      const tilt = clamp((surface(here + 30) - surface(here - 30)) / 60 + speed * 0.0005, -0.4, 0.4) + Math.min(sinking, 1.2) * 0.9;
      const light = sinking ? Math.max(0, 1 - sinking * 1.8) : 0.92 + 0.08 * Math.sin(time * 9);

      if (playing) {
        for (const a of arches)
          if (!a.passed && a.x + 30 < here) {
            a.passed = true;
            score(++points);
            sound.tone(392, 440, 0.12, { gain: 0.07 });
          }
        flies = flies.filter((f) => {
          if (Math.hypot(f.x - here, f.y - (y - 36)) > 60) return true;
          score(++points);
          sound.tone(880, 1320, 0.16, { gain: 0.1 });
          sound.tone(1320, 1760, 0.2, { gain: 0.07, delay: 0.09 });
          return false;
        });
        if ([[42, -10], [-40, -8], [0, 16], [2, -66], [16, -48], [-14, -72]].some(([dx, dy]) => hits(here + dx * SIZE, y + dy * SIZE))) crash(bx, y - 20);
      }

      sky(ctx, w);
      water(ctx, w, 13, 1.9, "rgba(63,108,160,.95)", "rgba(20,40,88,1)", "rgba(178,212,240,.35)");
      for (const a of arches) {
        rock(ctx, a.x - travelled, -20, a.roof, a.top);
        rock(ctx, a.x - travelled, H + 20, a.floor, a.bottom);
      }
      ctx.globalCompositeOperation = "lighter";
      glow(ctx, bx, y - 48 * SIZE, 230, 0.55 * light);
      ctx.globalCompositeOperation = "source-over";
      boat(ctx, bx, y - 3, tilt, light);
      water(ctx, w, 0, 0, "rgba(38,120,164,.5)", "rgba(9,26,70,.74)", "rgba(205,236,248,.8)");
      ctx.globalCompositeOperation = "lighter";
      ctx.save();
      ctx.translate(bx, y + 8);
      ctx.scale(0.34, 1);
      glow(ctx, 0, 40, 120, 0.42 * light);
      ctx.restore();
      for (const f of flies) glow(ctx, f.x - travelled, f.y + 6 * Math.sin(time * 3 + f.phase), 34, 0.75);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#fff6d8";
      for (const f of flies) {
        ctx.beginPath();
        ctx.arc(f.x - travelled, f.y + 6 * Math.sin(time * 3 + f.phase), 4, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(205,236,248,.9)";
      for (const d of drops) {
        d.vy += 900 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 3.5, 0, TAU);
        ctx.fill();
      }
    },
  };
};
