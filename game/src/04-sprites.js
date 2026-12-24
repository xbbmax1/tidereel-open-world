// 04-sprites.js — everything with a face or a roof, drawn in code: the courier
// cat (scarf, satchel, opinions), 4 vehicles, villages, landmark structures.
// Slight top-down 3/4 view: soft shadows fall south-east, roofs catch the light.

const TAU = Math.PI * 2;
export function shadow(g, x, y, rx, ry, a = 0.22) {
  g.fillStyle = `rgba(30,50,40,${a})`;
  g.beginPath(); g.ellipse(x + rx * 0.35, y + ry * 0.5, rx, ry, 0, 0, TAU); g.fill();
}
function circ(g, x, y, r, fill) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
function rrect(g, x, y, w, h, r, fill) {
  g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
}

// ---- Vegetation & clutter --------------------------------------------------
export function drawDecor(g, d, t, night) {
  const { x, y, s, v } = d;
  switch (d.kind) {
    case 'pine': {
      shadow(g, x, y, 20 * s, 8 * s);
      g.fillStyle = '#7a5230'; g.fillRect(x - 3 * s, y - 8 * s, 6 * s, 12 * s);
      const greens = ['#2f7a4a', '#359155', '#43a866'];
      for (let i = 0; i < 3; i++) {
        const w = (30 - i * 7) * s, top = y - (34 + i * 22) * s;
        g.fillStyle = greens[i];
        g.beginPath(); g.moveTo(x - w, y - i * 18 * s); g.lineTo(x + w, y - i * 18 * s);
        g.lineTo(x, top); g.closePath(); g.fill();
      }
      circ(g, x - 6 * s, y - 62 * s, 4 * s, 'rgba(255,255,220,0.35)');
      break;
    }
    case 'tree': case 'plum': {
      shadow(g, x, y, 24 * s, 9 * s);
      g.strokeStyle = '#7a5230'; g.lineWidth = 7 * s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 20 * s); g.stroke();
      const base = d.kind === 'plum' ? ['#e89bb4', '#f2b3c6', '#f7c9d6'] : ['#4da35c', '#5cb56b', '#71c47e'];
      circ(g, x - 15 * s, y - 30 * s, 19 * s, base[0]);
      circ(g, x + 15 * s, y - 30 * s, 19 * s, base[0]);
      circ(g, x, y - 46 * s, 24 * s, base[1]);
      circ(g, x - 8 * s, y - 54 * s, 13 * s, base[2]);
      if (d.kind === 'plum') for (let i = 0; i < 7; i++)
        circ(g, x + Math.sin(v * 40 + i * 2.4) * 20 * s, y - (34 + (i % 3) * 10) * s, 3.6 * s, '#a34d7e');
      break;
    }
    case 'bush':
      shadow(g, x, y, 15 * s, 6 * s);
      circ(g, x - 9 * s, y - 8 * s, 11 * s, '#57a864'); circ(g, x + 9 * s, y - 8 * s, 11 * s, '#57a864');
      circ(g, x, y - 15 * s, 13 * s, '#68ba74');
      circ(g, x - 5 * s, y - 17 * s, 3 * s, '#ff9db0'); circ(g, x + 7 * s, y - 12 * s, 3 * s, '#ffd166');
      break;
    case 'reed': {
      g.strokeStyle = '#4e9a5f'; g.lineWidth = 3; g.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const sway = Math.sin(t * 1.6 + v * 9 + i) * 4;
        g.beginPath(); g.moveTo(x + i * 6 * s, y);
        g.quadraticCurveTo(x + i * 7 * s, y - 22 * s, x + i * 8 * s + sway, y - 38 * s); g.stroke();
      }
      circ(g, x, y - 40 * s, 4, '#a97c50');
      break;
    }
    case 'rock': case 'block': {
      shadow(g, x, y, 18 * s, 7 * s);
      g.fillStyle = d.kind === 'block' ? '#b8a58c' : '#9aa5a8';
      g.beginPath();
      g.moveTo(x - 18 * s, y); g.lineTo(x - 10 * s, y - 17 * s); g.lineTo(x + 6 * s, y - 22 * s);
      g.lineTo(x + 18 * s, y - 6 * s); g.lineTo(x + 14 * s, y); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath(); g.moveTo(x - 10 * s, y - 17 * s); g.lineTo(x + 6 * s, y - 22 * s);
      g.lineTo(x + 8 * s, y - 10 * s); g.lineTo(x - 4 * s, y - 8 * s); g.closePath(); g.fill();
      break;
    }
    case 'crystal': {
      shadow(g, x, y, 13 * s, 5 * s, 0.14);
      g.fillStyle = night > 0.4 ? '#cfe8ff' : '#ffffff';
      for (const [dx, h] of [[-9, 22], [0, 34], [9, 18]]) {
        g.beginPath(); g.moveTo(x + (dx - 6) * s, y); g.lineTo(x + dx * s, y - h * s);
        g.lineTo(x + (dx + 6) * s, y); g.closePath(); g.fill();
      }
      g.fillStyle = 'rgba(160,200,235,0.6)';
      g.beginPath(); g.moveTo(x, y - 34 * s); g.lineTo(x + 6 * s, y); g.lineTo(x, y); g.closePath(); g.fill();
      break;
    }
    case 'tent': {
      shadow(g, x, y, 30, 10);
      g.fillStyle = d.roof;
      g.beginPath(); g.moveTo(x - 32, y); g.lineTo(x, y - 44); g.lineTo(x + 32, y); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath(); g.moveTo(x - 11, y); g.lineTo(x, y - 44); g.lineTo(x + 11, y); g.closePath(); g.fill();
      g.fillStyle = '#5a4030';
      g.beginPath(); g.moveTo(x - 8, y); g.lineTo(x, y - 22); g.lineTo(x + 8, y); g.closePath(); g.fill();
      break;
    }
    case 'crate':
      shadow(g, x, y, 14 * s, 5 * s);
      rrect(g, x - 13 * s, y - 24 * s, 26 * s, 24 * s, 3, '#c49a68');
      g.strokeStyle = '#9a7448'; g.lineWidth = 3;
      g.strokeRect(x - 13 * s, y - 24 * s, 26 * s, 24 * s);
      g.beginPath(); g.moveTo(x - 13 * s, y - 24 * s); g.lineTo(x + 13 * s, y);
      g.moveTo(x + 13 * s, y - 24 * s); g.lineTo(x - 13 * s, y); g.stroke();
      break;
    case 'barrel':
      shadow(g, x, y, 11 * s, 5 * s);
      rrect(g, x - 10 * s, y - 26 * s, 20 * s, 26 * s, 7, '#a97c50');
      g.fillStyle = '#7a5a38'; g.fillRect(x - 10 * s, y - 19 * s, 20 * s, 4); g.fillRect(x - 10 * s, y - 8 * s, 20 * s, 4);
      break;
  }
}

export function drawHouse(g, h, night) {
  const { x, y, w, h: hh } = h;
  shadow(g, x, y, w * 0.55, 12);
  rrect(g, x - w / 2, y - hh, w, hh, 4, h.wall);
  g.fillStyle = 'rgba(120,90,60,0.18)'; g.fillRect(x - w / 2, y - 8, w, 8);
  // Roof: two slopes, sunlit west face.
  g.fillStyle = h.roof;
  g.beginPath(); g.moveTo(x - w / 2 - 8, y - hh + 4); g.lineTo(x, y - hh - w * 0.42);
  g.lineTo(x + w / 2 + 8, y - hh + 4); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.20)';
  g.beginPath(); g.moveTo(x - w / 2 - 8, y - hh + 4); g.lineTo(x, y - hh - w * 0.42);
  g.lineTo(x, y - hh + 4); g.closePath(); g.fill();
  g.fillStyle = '#8a6a4e'; g.fillRect(x + w * 0.22, y - hh - w * 0.34, 9, 16); // chimney
  // Door + windows (lamplit at night — the town glows through the flood).
  rrect(g, x - 8, y - 26, 16, 26, 6, '#7a5230');
  const win = night > 0.35 ? '#ffd98a' : '#bfe0ea';
  rrect(g, x - w / 2 + 8, y - hh + 14, 13, 15, 2, win);
  rrect(g, x + w / 2 - 21, y - hh + 14, 13, 15, 2, win);
  if (night > 0.35) { const gr = g.createRadialGradient(x, y - 18, 4, x, y - 18, 62);
    gr.addColorStop(0, `rgba(255,205,120,${0.20 * night})`); gr.addColorStop(1, 'rgba(255,205,120,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y - 18, 62, 0, TAU); g.fill(); }
}

export function drawLamp(g, l, night) {
  g.strokeStyle = '#4a3b2c'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(l.x, l.y); g.lineTo(l.x, l.y - 42); g.stroke();
  if (night > 0.15) {
    const gr = g.createRadialGradient(l.x, l.y - 46, 2, l.x, l.y - 46, 74);
    gr.addColorStop(0, `rgba(255,214,140,${0.55 * night})`); gr.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(l.x, l.y - 46, 74, 0, TAU); g.fill();
  }
  circ(g, l.x, l.y - 46, 6.5, night > 0.15 ? '#ffe3a3' : '#e8e2cc');
  g.strokeStyle = '#4a3b2c'; g.lineWidth = 2;
  g.beginPath(); g.arc(l.x, l.y - 46, 6.5, 0, TAU); g.stroke();
}

// ---- Landmark structures ----------------------------------------------------
export function drawLandmark(g, l, t, night, restored) {
  const { x, y } = l;
  shadow(g, x, y, 52, 15, 0.2);
  switch (l.id) {
    case 'lighthouse': {
      for (let i = 0; i < 5; i++) {
        g.fillStyle = i % 2 ? '#e4574d' : '#fdf6ec';
        const w = 46 - i * 4.5;
        g.fillRect(x - w / 2, y - 34 - i * 34, w, 35);
      }
      rrect(g, x - 17, y - 218, 34, 30, 4, '#3c4a56');
      circ(g, x, y - 203, 11, night > 0.2 ? '#ffe9a8' : '#cfe6ef');
      g.fillStyle = '#e4574d';
      g.beginPath(); g.moveTo(x - 22, y - 218); g.lineTo(x, y - 248); g.lineTo(x + 22, y - 218); g.closePath(); g.fill();
      rrect(g, x - 9, y - 34, 18, 34, 7, '#5a4030');
      break;
    }
    case 'windmill': {
      g.fillStyle = '#f2e4c8';
      g.beginPath(); g.moveTo(x - 30, y); g.lineTo(x - 17, y - 118); g.lineTo(x + 17, y - 118); g.lineTo(x + 30, y); g.closePath(); g.fill();
      g.fillStyle = '#c65d4e';
      g.beginPath(); g.moveTo(x - 23, y - 116); g.lineTo(x, y - 148); g.lineTo(x + 23, y - 116); g.closePath(); g.fill();
      g.save(); g.translate(x, y - 108); g.rotate(t * 0.35);
      for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2);
        g.fillStyle = '#fdf6ec'; g.beginPath();
        g.moveTo(0, 0); g.lineTo(9, -12); g.lineTo(9, -76); g.lineTo(-3, -76); g.closePath(); g.fill();
        g.strokeStyle = '#b8a888'; g.lineWidth = 2; g.stroke(); }
      g.restore(); circ(g, x, y - 108, 7, '#7a5230');
      rrect(g, x - 10, y - 36, 20, 36, 8, '#7a5230');
      break;
    }
    case 'belltower': {
      g.fillStyle = '#e8dcc2'; g.fillRect(x - 30, y - 150, 60, 150);
      g.fillStyle = 'rgba(120,90,60,0.25)'; g.fillRect(x + 12, y - 150, 18, 150);
      g.fillStyle = '#4e7fa8';
      g.beginPath(); g.moveTo(x - 42, y - 148); g.lineTo(x, y - 206); g.lineTo(x + 42, y - 148); g.closePath(); g.fill();
      const sway = Math.sin(t * 1.1) * 0.06;
      g.save(); g.translate(x, y - 146); g.rotate(sway);
      g.fillStyle = '#f2c94c';
      g.beginPath(); g.moveTo(-17, 34); g.quadraticCurveTo(-15, 2, 0, -2);
      g.quadraticCurveTo(15, 2, 17, 34); g.closePath(); g.fill();
      g.fillStyle = '#d9a83a'; g.fillRect(-19, 32, 38, 7);
      circ(g, 0, 44, 6, '#b8862e'); g.restore();
      rrect(g, x - 11, y - 42, 22, 42, 9, '#5a4030');
      break;
    }
    case 'chapel': {
      g.fillStyle = '#e9e4da'; g.fillRect(x - 44, y - 66, 88, 66);
      g.fillStyle = '#6b7f8c';
      g.beginPath(); g.moveTo(x - 52, y - 64); g.lineTo(x, y - 112); g.lineTo(x + 52, y - 64); g.closePath(); g.fill();
      g.fillRect(x + 26, y - 138, 24, 76);
      g.beginPath(); g.moveTo(x + 22, y - 136); g.lineTo(x + 38, y - 166); g.lineTo(x + 54, y - 136); g.closePath(); g.fill();
      const win = night > 0.35 ? '#ffd98a' : '#9fc4d8';
      rrect(g, x - 30, y - 52, 16, 30, 8, win); rrect(g, x + 2, y - 52, 16, 30, 8, win);
      g.fillStyle = 'rgba(90,160,190,0.5)'; g.fillRect(x - 52, y - 12, 112, 12); // tide line
      break;
    }
    case 'observatory': {
      g.fillStyle = '#dfe6ee'; g.fillRect(x - 42, y - 62, 84, 62);
      g.fillStyle = '#8fb3cc';
      g.beginPath(); g.arc(x, y - 62, 44, Math.PI, 0); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.4)';
      g.beginPath(); g.arc(x - 13, y - 78, 26, Math.PI, 0); g.fill();
      g.save(); g.translate(x + 8, y - 92); g.rotate(-0.7);
      rrect(g, -7, -58, 14, 62, 6, '#e8b34b'); g.restore();
      rrect(g, x - 10, y - 36, 20, 36, 8, '#46586a');
      break;
    }
    case 'quarry': {
      g.strokeStyle = '#8a6a4e'; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 46, y); g.lineTo(x - 46, y - 110); g.lineTo(x + 52, y - 110); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.moveTo(x + 38, y - 110); g.lineTo(x + 38, y - 62); g.stroke();
      rrect(g, x + 18, y - 62, 40, 30, 3, '#b8a58c');
      g.strokeStyle = '#9a7448'; g.lineWidth = 3; g.strokeRect(x + 18, y - 62, 40, 30);
      break;
    }
    case 'springs': {
      for (const [dx, dy, r] of [[-52, 6, 44], [38, 14, 52], [0, -26, 38]]) {
        g.fillStyle = '#b8c9c2'; g.beginPath(); g.ellipse(x + dx, y + dy, r + 9, (r + 9) * 0.55, 0, 0, TAU); g.fill();
        g.fillStyle = '#8fd8e0'; g.beginPath(); g.ellipse(x + dx, y + dy, r, r * 0.55, 0, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.5)';
        g.beginPath(); g.ellipse(x + dx - r * 0.3, y + dy - 6, r * 0.4, r * 0.16, 0, 0, TAU); g.fill();
      }
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 4; g.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const sx = x - 40 + i * 40, ph = (t * 0.35 + i * 0.33) % 1;
        g.globalAlpha = 0.7 * (1 - ph);
        g.beginPath(); g.arc(sx, y - 30 - ph * 52, 9 + ph * 13, 0, TAU); g.stroke(); }
      g.globalAlpha = 1;
      break;
    }
    case 'harbor': {
      g.fillStyle = '#a97c50'; g.fillRect(x - 190, y + 66, 380, 26);      // dock
      g.fillStyle = '#8a6238';
      for (let i = -180; i < 190; i += 30) g.fillRect(x + i, y + 66, 5, 26);
      for (const [dx, hull, sail] of [[-130, '#c65d4e', '#fdf6ec'], [30, '#4e7fa8', '#ffe9c9'], [140, '#5f9e6e', '#fdf6ec']]) {
        const bob = Math.sin(t * 1.4 + dx) * 3;
        g.fillStyle = hull;
        g.beginPath(); g.moveTo(x + dx - 42, y + 118 + bob); g.lineTo(x + dx + 42, y + 118 + bob);
        g.lineTo(x + dx + 26, y + 140 + bob); g.lineTo(x + dx - 26, y + 140 + bob); g.closePath(); g.fill();
        g.strokeStyle = '#7a5230'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(x + dx, y + 118 + bob); g.lineTo(x + dx, y + 52 + bob); g.stroke();
        g.fillStyle = sail;
        g.beginPath(); g.moveTo(x + dx + 3, y + 56 + bob); g.lineTo(x + dx + 34, y + 112 + bob);
        g.lineTo(x + dx + 3, y + 112 + bob); g.closePath(); g.fill();
      }
      // Post office with a very official flag.
      drawHouse(g, { x, y: y - 6, w: 96, h: 62, roof: '#c65d4e', wall: '#fdf3da' }, night);
      g.strokeStyle = '#7a5230'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x + 34, y - 96); g.lineTo(x + 34, y - 138); g.stroke();
      g.fillStyle = '#e4574d';
      g.beginPath(); g.moveTo(x + 34, y - 138);
      g.quadraticCurveTo(x + 56, y - 132 + Math.sin(t * 5) * 3, x + 70, y - 126);
      g.lineTo(x + 34, y - 118); g.closePath(); g.fill();
      break;
    }
    case 'festival': {
      g.strokeStyle = '#7a5230'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 120); g.stroke();
      for (let i = 0; i < 5; i++) { // kites on strings
        const ang = t * 0.22 + i * 1.26, kx = x + Math.cos(ang) * (90 + i * 16), ky = y - 150 - Math.sin(t * 0.9 + i * 2) * 22 - i * 9;
        g.strokeStyle = 'rgba(90,70,50,0.45)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(x, y - 116); g.quadraticCurveTo((x + kx) / 2, (y - 116 + ky) / 2 + 26, kx, ky); g.stroke();
        g.save(); g.translate(kx, ky); g.rotate(Math.sin(t * 2 + i) * 0.3);
        g.fillStyle = ['#e4574d', '#f2c94c', '#4e9ed8', '#7ac74f', '#b07fd4'][i];
        g.beginPath(); g.moveTo(0, -19); g.lineTo(14, 0); g.lineTo(0, 24); g.lineTo(-14, 0); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.45)';
        g.beginPath(); g.moveTo(0, -19); g.lineTo(14, 0); g.lineTo(0, 0); g.closePath(); g.fill();
        g.restore();
      }
      break;
    }
    case 'pinewatch': {
      g.strokeStyle = '#7a5230'; g.lineWidth = 8; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 34, y); g.lineTo(x - 20, y - 104);
      g.moveTo(x + 34, y); g.lineTo(x + 20, y - 104); g.stroke();
      g.lineWidth = 5; g.beginPath(); g.moveTo(x - 29, y - 44); g.lineTo(x + 29, y - 44);
      g.moveTo(x - 25, y - 76); g.lineTo(x + 25, y - 76); g.stroke();
      rrect(g, x - 40, y - 138, 80, 38, 5, '#a9744f');
      g.fillStyle = '#5da864';
      g.beginPath(); g.moveTo(x - 48, y - 136); g.lineTo(x, y - 172); g.lineTo(x + 48, y - 136); g.closePath(); g.fill();
      rrect(g, x - 26, y - 128, 52, 20, 3, night > 0.35 ? '#ffd98a' : '#bfe0ea');
      break;
    }
    case 'saltflats': {
      for (const [dx, s] of [[-70, 1], [0, 1.35], [76, 0.85]]) {
        g.fillStyle = '#ffffff';
        g.beginPath(); g.moveTo(x + dx - 46 * s, y + 8); g.lineTo(x + dx, y - 52 * s);
        g.lineTo(x + dx + 46 * s, y + 8); g.closePath(); g.fill();
        g.fillStyle = 'rgba(190,205,225,0.55)';
        g.beginPath(); g.moveTo(x + dx, y - 52 * s); g.lineTo(x + dx + 46 * s, y + 8);
        g.lineTo(x + dx, y + 8); g.closePath(); g.fill();
      }
      break;
    }
    case 'marsh': case 'ferry': {
      g.fillStyle = '#a97c50'; g.fillRect(x - 90, y + 40, 180, 20);
      g.fillStyle = '#8a6238';
      for (let i = -84; i < 90; i += 24) g.fillRect(x + i, y + 40, 5, 20);
      const bob = Math.sin(t * 1.3) * 3;
      g.fillStyle = l.id === 'ferry' ? '#4e7fa8' : '#7a9e5f';
      g.beginPath(); g.moveTo(x - 62, y + 96 + bob); g.lineTo(x + 62, y + 96 + bob);
      g.lineTo(x + 40, y + 122 + bob); g.lineTo(x - 40, y + 122 + bob); g.closePath(); g.fill();
      rrect(g, x - 26, y + 58 + bob, 52, 38, 5, '#fdf3da');
      g.fillStyle = '#c65d4e';
      g.beginPath(); g.moveTo(x - 32, y + 60 + bob); g.lineTo(x, y + 34 + bob); g.lineTo(x + 32, y + 60 + bob); g.closePath(); g.fill();
      circ(g, x, y + 76 + bob, 8, night > 0.3 ? '#ffd98a' : '#bfe0ea');
      break;
    }
    case 'orchard': {
      drawHouse(g, { x, y, w: 110, h: 66, roof: '#a34d7e', wall: '#f6ead2' }, night);
      circ(g, x, y - 108, 17, '#f2b3c6'); circ(g, x - 14, y - 96, 12, '#e89bb4'); circ(g, x + 14, y - 96, 12, '#e89bb4');
      break;
    }
    default:
      drawHouse(g, { x, y, w: 84, h: 56, roof: '#c65d4e', wall: '#fdf3da' }, night);
  }
  // A restored lesser bell glows gold above its landmark.
  if (restored) {
    const bob = Math.sin(t * 2) * 3;
    const gr = g.createRadialGradient(x + 58, y - 84 + bob, 2, x + 58, y - 84 + bob, 40);
    gr.addColorStop(0, 'rgba(255,220,130,0.65)'); gr.addColorStop(1, 'rgba(255,220,130,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x + 58, y - 84 + bob, 40, 0, TAU); g.fill();
    g.fillStyle = '#f2c94c';
    g.beginPath(); g.moveTo(x + 46, y - 66 + bob); g.quadraticCurveTo(x + 47, y - 92 + bob, x + 58, y - 94 + bob);
    g.quadraticCurveTo(x + 69, y - 92 + bob, x + 70, y - 66 + bob); g.closePath(); g.fill();
    g.fillStyle = '#d9a83a'; g.fillRect(x + 44, y - 68 + bob, 28, 6);
  }
}

// ---- The courier cat ---------------------------------------------------------
// Cream cat, teal scarf, brown satchel. Big and readable: the player must
// never lose themselves in their own open world.
export function drawCat(g, x, y, angle, anim, opts = {}) {
  const s = opts.scale || 1, flip = Math.cos(angle) < 0 ? -1 : 1;
  const run = opts.speed || 0, bob = Math.abs(Math.sin(anim * 2.2)) * (run > 0.1 ? 4 : 1.2);
  shadow(g, x, y + 4, 19 * s, 7 * s, 0.28);
  g.save(); g.translate(x, y - bob * s); g.scale(flip * s, s);
  // Tail: a question mark with ambitions.
  g.strokeStyle = '#e8a35c'; g.lineWidth = 8; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-14, -8);
  g.quadraticCurveTo(-30, -14 + Math.sin(anim * 3) * 4, -27, -32 + Math.sin(anim * 3 + 1) * 5); g.stroke();
  g.strokeStyle = '#c97e3e'; g.lineWidth = 8;
  g.beginPath(); g.moveTo(-27.5, -27 + Math.sin(anim * 3 + 1) * 5);
  g.lineTo(-27, -33 + Math.sin(anim * 3 + 1) * 5); g.stroke();
  // Legs trot in diagonal pairs.
  g.strokeStyle = '#e8a35c'; g.lineWidth = 8;
  const lp = Math.sin(anim * 2.2) * (run > 0.1 ? 9 : 0);
  for (const [lx, ph] of [[-10, 0], [11, Math.PI], [-4, Math.PI], [16, 0]]) {
    g.beginPath(); g.moveTo(lx, -8); g.lineTo(lx + Math.sin(anim * 2.2 + ph) * (run > 0.1 ? 8 : 0), 3); g.stroke();
  }
  void lp;
  // Body + belly + stripes.
  g.fillStyle = '#f4b878';
  g.beginPath(); g.ellipse(0, -16, 21, 15, 0, 0, TAU); g.fill();
  g.fillStyle = '#fdeeda';
  g.beginPath(); g.ellipse(3, -11, 13, 9, 0, 0, TAU); g.fill();
  g.strokeStyle = '#d98e4a'; g.lineWidth = 4;
  for (const sx of [-9, -2, 5]) { g.beginPath(); g.moveTo(sx, -29); g.lineTo(sx - 2, -21); g.stroke(); }
  // Satchel with a letter peeking out.
  rrect(g, -13, -24, 19, 16, 4, '#8a5a34');
  rrect(g, -13, -24, 19, 7, 3, '#a9744f');
  g.save(); g.translate(-4, -26); g.rotate(-0.18);
  rrect(g, -7, -9, 14, 10, 1.5, '#fffdf4'); g.restore();
  circ(g, -3.5, -15, 3, '#f2c94c');
  // Head, ears, face.
  circ(g, 19, -30, 15, '#f4b878');
  for (const ex of [9, 27]) {
    g.fillStyle = '#f4b878';
    g.beginPath(); g.moveTo(ex - 6, -40); g.lineTo(ex, -55); g.lineTo(ex + 7, -41); g.closePath(); g.fill();
    g.fillStyle = '#f2a0a8';
    g.beginPath(); g.moveTo(ex - 2.5, -42); g.lineTo(ex + 0.5, -50); g.lineTo(ex + 4, -42); g.closePath(); g.fill();
  }
  g.fillStyle = '#fdeeda';
  g.beginPath(); g.ellipse(24, -24, 9, 7, 0, 0, TAU); g.fill();
  circ(g, 25, -33, 3.1, '#33302e');                       // eye
  circ(g, 26.2, -34.2, 1.2, '#ffffff');
  g.fillStyle = '#e2707e';                                 // nose
  g.beginPath(); g.moveTo(31, -27); g.lineTo(35, -27); g.lineTo(33, -24); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(120,80,50,0.6)'; g.lineWidth = 1.6;
  for (const wy of [-26, -22]) { g.beginPath(); g.moveTo(30, wy); g.lineTo(42, wy - 2); g.stroke(); }
  circ(g, 15, -25, 4.4, 'rgba(242,150,150,0.55)');         // blush
  // Scarf: wraps the neck, streams behind with speed.
  const stream = 8 + run * 26;
  g.fillStyle = '#1f9e9a';
  g.beginPath(); g.moveTo(8, -22);
  g.quadraticCurveTo(-6 - stream * 0.5, -26 + Math.sin(anim * 4) * 4, -12 - stream, -18 + Math.sin(anim * 4 + 1.4) * 6);
  g.lineTo(-9 - stream, -9 + Math.sin(anim * 4 + 1.4) * 6);
  g.quadraticCurveTo(-2, -14, 10, -13); g.closePath(); g.fill();
  g.fillStyle = '#27b8b2';
  g.beginPath(); g.ellipse(13, -19, 10, 6.5, -0.4, 0, TAU); g.fill();
  g.restore();
  if (opts.swim) { // ripple ring while paddling
    g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(x, y + 6, 26 + Math.sin(anim * 3) * 4, 10, 0, 0, TAU); g.stroke();
  }
}

// ---- Vehicles (top-down-ish, cat head visible at the controls) --------------
export function drawVehicle(g, type, x, y, angle, anim, opts = {}) {
  const s = opts.scale || 1;
  g.save(); g.translate(x, y); g.rotate(angle); g.scale(s, s);
  if (type === 'bike') {
    shadow(g, 0, 6, 34, 9, 0.25);
    g.strokeStyle = '#3c4a56'; g.lineWidth = 5;
    for (const wx of [-26, 26]) { g.beginPath(); g.arc(wx, 0, 13, 0, TAU); g.stroke(); }
    g.strokeStyle = '#e4574d'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-26, 0); g.lineTo(-4, -3); g.lineTo(12, 0); g.lineTo(26, 0);
    g.moveTo(-4, -3); g.lineTo(2, 8); g.lineTo(12, 0); g.stroke();
    g.strokeStyle = '#3c4a56'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(24, -11); g.lineTo(24, 11); g.stroke();   // handlebar
    circ(g, 20, -13, 4, '#f2c94c');                                    // bell
    rrect(g, -16, -9, 15, 18, 3, '#8a5a34');                           // parcel crate
  } else if (type === 'buggy') {
    shadow(g, 0, 8, 46, 20, 0.3);
    for (const [wx, wy] of [[-30, -22], [30, -22], [-30, 22], [30, 22]]) {
      rrect(g, wx - 13, wy - 8, 26, 16, 7, '#33302e');
      circ(g, wx, wy, 5.5, '#c9c2b4');
    }
    rrect(g, -42, -24, 84, 48, 15, '#e8763a');
    rrect(g, -42, -24, 84, 20, 15, '#f28c50');
    rrect(g, 22, -17, 18, 34, 8, '#c65d2e');                           // nose
    circ(g, 38, -11, 5, '#ffe9a8'); circ(g, 38, 11, 5, '#ffe9a8');    // headlights
    rrect(g, -26, -17, 40, 34, 9, '#5a4030');                          // cockpit
    g.strokeStyle = '#3c4a56'; g.lineWidth = 5;                        // roll cage
    g.beginPath(); g.moveTo(-24, -17); g.lineTo(-24, 17); g.moveTo(12, -17); g.lineTo(12, 17); g.stroke();
    rrect(g, -44, -14, 10, 28, 4, '#8a5a34');                          // parcel rack
    g.fillStyle = '#fffdf4'; g.fillRect(-42, -9, 6, 18);
  } else if (type === 'boat') {
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(0, 4, 52 + Math.sin(anim * 2.4) * 4, 24, 0, 0, TAU); g.stroke();
    g.fillStyle = '#8a5a34';
    g.beginPath(); g.moveTo(-46, -17); g.lineTo(30, -19);
    g.quadraticCurveTo(56, 0, 30, 19); g.lineTo(-46, 17);
    g.quadraticCurveTo(-56, 0, -46, -17); g.closePath(); g.fill();
    g.fillStyle = '#a9744f';
    g.beginPath(); g.moveTo(-38, -12); g.lineTo(26, -13);
    g.quadraticCurveTo(44, 0, 26, 13); g.lineTo(-38, 12);
    g.quadraticCurveTo(-46, 0, -38, -12); g.closePath(); g.fill();
    g.strokeStyle = '#7a5230'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(2, 0); g.lineTo(2, -64); g.stroke();
    const billow = Math.sin(anim * 1.8) * 6;
    g.fillStyle = '#fdf6ec';
    g.beginPath(); g.moveTo(5, -62); g.quadraticCurveTo(38 + billow, -34, 5, -6); g.closePath(); g.fill();
    g.fillStyle = '#1f9e9a';
    g.beginPath(); g.moveTo(5, -62); g.quadraticCurveTo(24 + billow, -46, 5, -34); g.closePath(); g.fill();
    circ(g, 44, 0, 6, opts.night ? '#ffe3a3' : '#e8e2cc');             // bow lantern
    if (opts.night) { const gr = g.createRadialGradient(44, 0, 2, 44, 0, 66);
      gr.addColorStop(0, 'rgba(255,214,140,0.5)'); gr.addColorStop(1, 'rgba(255,214,140,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(44, 0, 66, 0, TAU); g.fill(); }
  } else if (type === 'glider') {
    const flap = Math.sin(anim * 5.2) * 0.34, lift = opts.alt || 0;
    shadow(g, -lift * 0.4, 26 + lift * 0.5, 52, 15, 0.2);
    for (const side of [-1, 1]) {
      g.save(); g.scale(1, side); g.rotate(flap);
      const wing = g.createLinearGradient(0, 0, 0, -96);
      wing.addColorStop(0, '#f6c98a'); wing.addColorStop(1, '#e88bb8');
      g.fillStyle = wing;
      g.beginPath(); g.moveTo(16, 0);
      g.quadraticCurveTo(30, -62, -6, -98);
      g.quadraticCurveTo(-38, -72, -30, -22);
      g.quadraticCurveTo(-14, -4, 16, 0); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(140,80,110,0.55)'; g.lineWidth = 2.5; g.stroke();
      circ(g, -8, -66, 13, 'rgba(160,90,140,0.55)');
      circ(g, -8, -66, 6.5, 'rgba(90,50,90,0.6)');
      g.restore();
    }
    g.fillStyle = '#8a6a4e';
    g.beginPath(); g.ellipse(0, 0, 30, 10, 0, 0, TAU); g.fill();
    circ(g, 28, 0, 9, '#a9744f');
    g.strokeStyle = '#8a6a4e'; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(34, -4); g.quadraticCurveTo(46, -16, 52, -12);
    g.moveTo(34, 4); g.quadraticCurveTo(46, 16, 52, 12); g.stroke();
  }
  g.restore();
  if (opts.cat) { // head + scarf at the controls, always facing travel
    const cxp = x + Math.cos(angle) * (type === 'boat' ? -16 : type === 'glider' ? 2 : -4) * s;
    const cyp = y + Math.sin(angle) * (type === 'boat' ? -16 : 0) * s - (type === 'glider' ? 8 : 14) * s;
    drawCatHead(g, cxp, cyp, angle, s);
  }
  if (opts.damage > 0.55) { // smoke when hurt: repair kits matter
    for (let i = 0; i < 3; i++) {
      const ph = (anim * 0.7 + i / 3) % 1;
      g.fillStyle = `rgba(90,90,95,${0.4 * (1 - ph)})`;
      g.beginPath(); g.arc(x + Math.sin(ph * 9 + i) * 8, y - 26 - ph * 44, 7 + ph * 12, 0, TAU); g.fill();
    }
  }
}
export function drawCatHead(g, x, y, angle, s = 1) {
  const flip = Math.cos(angle) < 0 ? -1 : 1;
  g.save(); g.translate(x, y); g.scale(flip * s, s);
  g.fillStyle = '#1f9e9a'; // scarf streaming
  g.beginPath(); g.moveTo(-6, 6);
  g.quadraticCurveTo(-26, 2 + Math.sin(x * 0.1) * 3, -36, 9);
  g.lineTo(-33, 16); g.quadraticCurveTo(-16, 13, -4, 13); g.closePath(); g.fill();
  circ(g, 0, 0, 15, '#f4b878');
  for (const ex of [-9, 9]) {
    g.fillStyle = '#f4b878';
    g.beginPath(); g.moveTo(ex - 6, -10); g.lineTo(ex, -25); g.lineTo(ex + 7, -11); g.closePath(); g.fill();
    g.fillStyle = '#f2a0a8';
    g.beginPath(); g.moveTo(ex - 2.5, -12); g.lineTo(ex + 0.5, -20); g.lineTo(ex + 4, -12); g.closePath(); g.fill();
  }
  g.fillStyle = '#fdeeda';
  g.beginPath(); g.ellipse(6, 6, 9, 7, 0, 0, TAU); g.fill();
  circ(g, 7, -3, 3.1, '#33302e'); circ(g, 8.2, -4.2, 1.2, '#ffffff');
  g.fillStyle = '#e2707e';
  g.beginPath(); g.moveTo(12, 2); g.lineTo(16, 2); g.lineTo(14, 5); g.closePath(); g.fill();
  circ(g, -4, 4, 4.4, 'rgba(242,150,150,0.55)');
  g.restore();
}

// ---- People & wildlife -------------------------------------------------------
export function drawNPC(g, x, y, color, anim, moving) {
  shadow(g, x, y + 3, 14, 6, 0.26);
  const bob = moving ? Math.abs(Math.sin(anim * 2.4)) * 3 : Math.sin(anim * 1.4) * 0.8;
  g.save(); g.translate(x, y - bob);
  rrect(g, -11, -30, 22, 30, 9, color);                       // coat
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(-11, -30, 8, 30);
  circ(g, 0, -40, 11, '#f2c9a0');                             // head
  g.fillStyle = color;                                        // hat
  g.beginPath(); g.ellipse(0, -47, 15, 5, 0, 0, TAU); g.fill();
  rrect(g, -8, -60, 16, 14, 4, color);
  circ(g, 4, -40, 1.9, '#33302e');
  g.restore();
}
export function drawSpecies(g, sp, x, y, t, found) {
  const bob = Math.sin(t * 2.4 + x * 0.01) * 3;
  if (!found) { const gr = g.createRadialGradient(x, y - 14, 2, x, y - 14, 30);
    gr.addColorStop(0, 'rgba(255,240,180,0.5)'); gr.addColorStop(1, 'rgba(255,240,180,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y - 14, 30, 0, TAU); g.fill(); }
  shadow(g, x, y + 3, 13, 5, 0.2);
  g.save(); g.translate(x, y + bob - 6);
  if (sp.kind === 'bird') {
    g.fillStyle = sp.color;
    g.beginPath(); g.ellipse(0, 0, 14, 9, -0.3, 0, TAU); g.fill();
    circ(g, 12, -7, 7, sp.color);
    g.fillStyle = '#e8a33a';
    g.beginPath(); g.moveTo(18, -8); g.lineTo(27, -5); g.lineTo(18, -3); g.closePath(); g.fill();
    const flap = Math.sin(t * 7 + x) * 0.5;
    g.save(); g.rotate(-0.4 - flap); g.fillStyle = 'rgba(0,0,0,0.16)';
    g.beginPath(); g.ellipse(-3, -8, 13, 5.5, -0.5, 0, TAU); g.fill(); g.restore();
    circ(g, 14, -8, 1.8, '#33302e');
  } else if (sp.kind === 'fish' || sp.kind === 'jellyfish') {
    g.fillStyle = sp.color;
    g.beginPath(); g.ellipse(0, 0, 16, 8, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(-14, 0); g.lineTo(-24, -8); g.lineTo(-24, 8); g.closePath(); g.fill();
    circ(g, 9, -2, 2.2, '#33302e');
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2.4;
    g.beginPath(); g.ellipse(0, 7, 22 + Math.sin(t * 3 + x) * 3, 7, 0, 0, TAU); g.stroke();
  } else if (sp.kind === 'insect') {
    const flap = Math.sin(t * 16 + x) * 0.7;
    for (const side of [-1, 1]) { g.save(); g.scale(1, side); g.rotate(flap * 0.4);
      g.fillStyle = sp.color; g.globalAlpha = 0.85;
      g.beginPath(); g.ellipse(-2, -11, 13, 6.5, -0.6, 0, TAU); g.fill(); g.restore(); }
    g.globalAlpha = 1;
    g.fillStyle = '#5a4632';
    g.beginPath(); g.ellipse(0, 0, 11, 4.6, 0, 0, TAU); g.fill();
    circ(g, 11, 0, 4, '#5a4632');
  } else { // mammals, amphibians, crustaceans: a charming blob with ears/claws
    g.fillStyle = sp.color;
    g.beginPath(); g.ellipse(0, 0, 15, 10.5, 0, 0, TAU); g.fill();
    circ(g, 13, -6, 8, sp.color);
    circ(g, 9, -13, 3.6, sp.color); circ(g, 17, -13, 3.6, sp.color);
    circ(g, 16, -7, 2, '#33302e');
    g.strokeStyle = sp.color; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-14, -2); g.quadraticCurveTo(-24, -8, -22, -16 + Math.sin(t * 3 + x) * 3); g.stroke();
  }
  g.restore();
}
