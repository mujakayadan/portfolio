type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;
function stroke(c: Pen, color: string, width = 1) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

// Draw in a camera space with a 1000-unit short side, origin at screen centre.
function arcade(c: Pen, t: number, travel = t * 6) {
  c.fillStyle = "#0b0521";
  c.fillRect(-2600, -2600, 5200, 5200);
  const sky = c.createRadialGradient(0, -65, 15, 0, -65, 680);
  sky.addColorStop(0, "#ff386d");
  sky.addColorStop(0.42, "#581677");
  sky.addColorStop(1, "#0a0622");
  c.fillStyle = sky;
  c.fillRect(-2200, -2200, 4400, 2400);
  for (let i = 0; i < 180; i++) {
    c.fillStyle = i % 2 ? "#de9bff" : "#ffffff";
    c.fillRect(
      Math.cos(i * 7.7) * (160 + i * 6) * (1 + t * 0.4),
      -95 - ((i * 113) % 590),
      1.8,
      1.8,
    );
  }
  c.save();
  c.beginPath();
  c.arc(0, -72, 164 + t * 64, 0, tau);
  c.clip();
  const sun = c.createLinearGradient(0, -250, 0, 90);
  sun.addColorStop(0, "#fff79d");
  sun.addColorStop(0.55, "#ff845b");
  sun.addColorStop(1, "#ff1889");
  c.fillStyle = sun;
  c.fillRect(-300, -400, 600, 265);
  for (let i = 0; i < 14; i++) c.fillRect(-300, -136 + i * 18, 600, 17 - i * 0.8);
  c.restore();
  c.fillStyle = "#100830";
  c.fillRect(-2200, 75, 4400, 2100);
  for (const side of [-1, 1]) {
    c.beginPath();
    for (let i = 0; i < 80; i++) {
      const x = 100 + i * 24;
      const y = 75 - Math.min(1, i / 12) * (145 + 66 * Math.sin(i * 0.32) + 30 * Math.sin(i * 4));
      c.lineTo(side * x * (0.84 + t * 0.35), y);
    }
    c.lineTo(side * 2200, 80);
    c.lineTo(side * 95, 80);
    c.fill();
    stroke(c, "#ad56ef", 2);
  }
  c.beginPath();
  for (let i = -22; i <= 22; i++) {
    c.moveTo(i * 38, 76);
    c.lineTo(i * 385, 1300);
  }
  for (let i = 0; i < 24; i++) {
    const y = 72 + 9 * 1.32 ** (i + (travel % 1));
    c.moveTo(-2200, y);
    c.lineTo(2200, y);
  }
  stroke(c, "#bd44f9", 1.8);
  c.fillStyle = "#66fff6";
  c.fillRect(-2200, 74, 4400, 3);
}

function system(c: Pen, t: number, clock = t) {
  c.fillStyle = "#031721";
  c.fillRect(-2200, -2200, 4400, 4400);
  c.scale(0.66 + t * 0.67, 0.66 + t * 0.67);
  c.rotate((t - 0.5) * 0.18);
  c.fillStyle = "#0b303c";
  for (let x = -1400; x <= 1400; x += 48)
    for (let y = -870; y <= 870; y += 48) c.fillRect(x, y, 3, 3);
  for (let side = 0; side < 4; side++) {
    c.rotate(Math.PI / 2);
    for (let pin = -9; pin <= 9; pin++) {
      const s = Math.sign(pin);
      const x = pin * 14;
      const bend = 220 + (9 - Math.abs(pin)) * 46;
      const length = Math.abs(pin) * 57;
      const shift = x + s * length;
      c.beginPath();
      c.moveTo(x, 142);
      c.lineTo(x, bend);
      c.lineTo(shift, bend + length);
      c.lineTo(shift, 2400);
      stroke(c, "#175162", 2.5);
      const pulse = 2700 * ((clock + (0.07 * pin + 0.31 * side) + 2) % 1);
      const ends = (y: number) => x + s * Math.max(0, Math.min(y - bend, length));
      const y = 152 + pulse;
      c.beginPath();
      for (let d = 0; d <= 100; d += 5) c.lineTo(ends(y + d), y + d);
      const accent = pin % 3 ? "#54ffe2" : "#a999ff";
      c.shadowColor = accent;
      c.shadowBlur = 9;
      stroke(c, accent, 3);
      c.shadowBlur = 0;
      c.fillStyle = accent;
      c.fillRect(x - 3, 145, 6, 14);
    }
  }
  c.strokeStyle = "#73fff2";
  c.lineWidth = 2;
  c.strokeRect(-138, -138, 276, 276);
  c.strokeRect(-123, -123, 246, 246);
  c.fillStyle = "#69ffeb";
  c.font = "bold 76px monospace";
  c.textAlign = "center";
  c.fillText("MK", 0, 24);
}

function research(c: Pen, t: number, phase = (t - 0.4) * 5) {
  const paper = "#f6f1e5",
    ink = "#203653";
  c.fillStyle = paper;
  c.fillRect(-2500, -2500, 5000, 5000);
  c.save();
  c.rotate(0.085 - 0.2 * t);
  c.beginPath();
  for (let i = -54; i <= 54; i++) {
    c.moveTo(-2200, i * 40);
    c.lineTo(2200, i * 40);
    c.moveTo(i * 40, -2200);
    c.lineTo(i * 40, 2200);
  }
  stroke(c, "#74859a24");
  c.font = "italic 31px Georgia,serif";
  c.fillStyle = ink;
  c.fillText("Fig. 1", -410, -350);
  c.fillRect(-300, -359, 706, 1);
  // Project a damped radial wave one row at a time, back to front.

  const project = (x: number, z: number) => {
    const radius = Math.sqrt(x * x + z * z);
    const height = Math.cos(phase + radius * 6) * Math.exp(-2.1 * radius * radius);
    return [320 * x - 122 * z, 82 + 174 * z - height * 265];
  };
  let prior: number[][] = [];
  for (let i = 0; i <= 58; i++) {
    const row = Array.from({ length: 121 }, (_, j) => project(j / 60 - 1, i / 29 - 1));
    c.beginPath();
    for (const [x, y] of row) c.lineTo(x, y);
    if (prior.length) {
      for (let j = prior.length - 1; j >= 0; j--) c.lineTo(prior[j][0], prior[j][1]);
      c.fillStyle = paper;
      c.fill();
      c.beginPath();
      for (const [x, y] of row) c.lineTo(x, y);
    }
    stroke(c, i === 29 ? "#cf4226" : ink, i === 29 ? 4 : 2.3);
    prior = row;
  }
  c.fillStyle = ink;
  c.fillRect(-410, 347, 820, 1);
  c.font = "italic 32px Georgia,serif";
  c.fillText("f (r, t) = exp(−2.1r²) cos(6r + t)", -410, 404);
  c.restore();
}

function home(c: Pen, t: number, travel?: number) {
  c.fillStyle = "#070b14";
  c.fillRect(-2400, -2400, 4800, 4800);
  c.save();
  c.rotate((t - 0.45) * 0.32);
  for (let i = 1; i <= 460; i++) {
    const a = i * 2.39996;
    const p = ((travel ?? t * 1.28) + i * 0.754877666) % 1;
    const d = 85 + 1700 * p ** 3;
    const x = Math.cos(a),
      y = Math.sin(a);
    c.beginPath();
    c.moveTo(x * d, y * d);
    c.lineTo(x * d * (1 + p * 0.42), y * d * (1 + p * 0.42));
    c.globalAlpha = 0.12 + 0.85 * p;
    stroke(c, i % 4 ? "#71fbe2" : "#bca3ff", 1 + 3 * p);
  }
  c.restore();
  if (travel !== undefined) return;
  c.fillStyle = "#8affdb";
  c.font = "bold 76px monospace";
  c.fillText(">_", -48, 20);
}

export const scenes = { arcade, system, papers: research, portfolio: home };
