import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  workbenchTop: THREE.CanvasTexture;
  workbenchLegend: THREE.CanvasTexture;
  terracotta: THREE.CanvasTexture;
  soil: THREE.CanvasTexture;
  soilRoughness: THREE.CanvasTexture;
  leafMap: THREE.CanvasTexture;
  esp32Pcb: THREE.CanvasTexture;
  esp32Shield: THREE.CanvasTexture;
  relayTop: THREE.CanvasTexture;
  probeSilkscreen: THREE.CanvasTexture;
  waterSensorSilkscreen: THREE.CanvasTexture;
  dht11Grille: THREE.CanvasTexture;
  tankScale: THREE.CanvasTexture;
  oledCanvas: HTMLCanvasElement;
  oledCtx: CanvasRenderingContext2D;
  oledTexture: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(): ProceduralTextureSet {
  // 1. Brushed architectural laboratory plinth slate surface
  const [wbC, wb] = createCanvas(512, 512);
  wb.fillStyle = '#E4E8E5';
  wb.fillRect(0, 0, 512, 512);
  wb.strokeStyle = 'rgba(20, 42, 34, 0.048)';
  wb.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) {
    wb.beginPath();
    wb.moveTo(i, 0);
    wb.lineTo(i, 512);
    wb.stroke();
    wb.beginPath();
    wb.moveTo(0, i);
    wb.lineTo(512, i);
    wb.stroke();
  }
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const alpha = Math.random() * 0.045;
    wb.fillStyle = i % 2 === 0 ? `rgba(18,32,26,${alpha})` : `rgba(255,255,255,${alpha})`;
    wb.fillRect(x, y, 2, 2);
  }
  const workbenchTop = finalizeTexture(wbC, 2, 2);

  // 2. Printed schematic blueprint legend overlay on plinth top (5.6 x 3.6 world units)
  const [lgC, lg] = createCanvas(1120, 720);
  lg.clearRect(0, 0, 1120, 720);

  // Subtle zone outlines & corner crosshairs
  const drawZone = (x: number, y: number, w: number, h: number, stroke: string, fill: string) => {
    lg.fillStyle = fill;
    lg.strokeStyle = stroke;
    lg.lineWidth = 2;
    lg.beginPath();
    lg.roundRect(x, y, w, h, 14);
    lg.fill();
    lg.stroke();
  };

  // Pot zone (left)
  drawZone(96, 130, 326, 326, 'rgba(184, 107, 75, 0.45)', 'rgba(184, 107, 75, 0.05)');
  // Reservoir zone (right)
  drawZone(690, 128, 344, 314, 'rgba(2, 132, 199, 0.48)', 'rgba(2, 132, 199, 0.05)');
  // Electronics bay (front center)
  drawZone(300, 488, 520, 186, 'rgba(15, 118, 110, 0.5)', 'rgba(15, 118, 110, 0.045)');

  // Engraved crisp zone captions
  const drawCaption = (text: string, sub: string, x: number, y: number, color: string) => {
    lg.fillStyle = color;
    lg.font = 'bold 17px sans-serif';
    lg.textAlign = 'center';
    lg.fillText(text, x, y);
    lg.fillStyle = 'rgba(42, 58, 52, 0.72)';
    lg.font = '600 12px monospace';
    lg.fillText(sub, x, y + 18);
  };

  drawCaption('01 · GROWING ZONE', 'CAPACITIVE PROBE → GPIO 34', 259, 434, '#8E492D');
  drawCaption('02 · DHT11 AIR', 'TEMP & RH → GPIO 4', 520, 212, '#0F766E');
  drawCaption('03 · RESERVOIR & PUMP', 'LEVEL → GPIO 35 · 5V DC PUMP', 862, 422, '#0369A1');
  drawCaption('04 · ESP32 + OLED', 'CONTROL LOOP & WI-FI TELEMETRY', 442, 654, '#15201B');
  drawCaption('05 · 5V RELAY', 'GPIO 26 ISOLATED SWITCH', 694, 654, '#1565C0');

  // Subtle printed directional signal arrows along the plinth
  const drawArrow = (x1: number, y1: number, x2: number, y2: number, color: string, label?: string) => {
    lg.strokeStyle = color;
    lg.fillStyle = color;
    lg.lineWidth = 2.5;
    lg.setLineDash([6, 5]);
    lg.beginPath();
    lg.moveTo(x1, y1);
    lg.lineTo(x2, y2);
    lg.stroke();
    lg.setLineDash([]);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    lg.beginPath();
    lg.moveTo(x2, y2);
    lg.lineTo(x2 - 10 * Math.cos(ang - 0.45), y2 - 10 * Math.sin(ang - 0.45));
    lg.lineTo(x2 - 10 * Math.cos(ang + 0.45), y2 - 10 * Math.sin(ang + 0.45));
    lg.closePath();
    lg.fill();
    if (label) {
      lg.font = 'bold 11px monospace';
      lg.textAlign = 'center';
      lg.fillText(label, (x1 + x2) / 2, (y1 + y2) / 2 - 7);
    }
  };

  drawArrow(320, 462, 360, 486, 'rgba(212, 160, 23, 0.85)', 'ADC');
  drawArrow(520, 310, 482, 484, 'rgba(14, 159, 110, 0.8)', 'DATA');
  drawArrow(780, 446, 560, 486, 'rgba(217, 119, 6, 0.82)', 'LEVEL');
  drawArrow(538, 578, 608, 578, 'rgba(37, 99, 235, 0.9)', 'CTRL');
  drawArrow(775, 535, 818, 448, 'rgba(220, 38, 38, 0.85)', '5V');

  const workbenchLegend = finalizeTexture(lgC);

  // 3. Terracotta ceramic pot grain with wheel-thrown bands
  const [tcC, tc] = createCanvas(512, 256);
  tc.fillStyle = '#BA6B49';
  tc.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 2) {
    const band = Math.sin(y * 0.11) * 0.045 + Math.cos(y * 0.37) * 0.02;
    tc.fillStyle = band > 0 ? `rgba(255,222,195,${band})` : `rgba(82,36,18,${-band})`;
    tc.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 4200; i++) {
    tc.fillStyle = i % 3 === 0 ? 'rgba(255,230,210,0.09)' : 'rgba(65,26,12,0.11)';
    tc.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
  }
  const terracotta = finalizeTexture(tcC, 2, 1);

  // 4. Organic potting soil texture + matching roughness map
  const [slC, sl] = createCanvas(512, 512);
  const [srC, sr] = createCanvas(512, 512);
  sl.fillStyle = '#C7B6A2';
  sl.fillRect(0, 0, 512, 512);
  sr.fillStyle = '#D8D8D8';
  sr.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 4.2;
    const pick = Math.random();
    if (pick > 0.945) {
      sl.fillStyle = 'rgba(245, 241, 232, 0.72)'; // white perlite granule
      sr.fillStyle = 'rgba(215, 215, 215, 0.8)';
    } else if (pick > 0.85) {
      sl.fillStyle = 'rgba(138, 102, 70, 0.55)'; // bark fiber speck
      sr.fillStyle = 'rgba(245, 245, 245, 0.85)';
    } else if (pick > 0.45) {
      sl.fillStyle = 'rgba(72, 52, 34, 0.42)';
      sr.fillStyle = 'rgba(195, 195, 195, 0.65)';
    } else {
      sl.fillStyle = 'rgba(34, 22, 14, 0.42)';
      sr.fillStyle = 'rgba(145, 145, 145, 0.75)';
    }
    sl.beginPath();
    sl.arc(x, y, r, 0, Math.PI * 2);
    sl.fill();
    sr.beginPath();
    sr.arc(x, y, r, 0, Math.PI * 2);
    sr.fill();
  }
  const soil = finalizeTexture(slC, 1.5, 1.5);
  const soilRoughness = finalizeTexture(srC, 1.5, 1.5, false);

  // 5. Realistic botanical leaf venation texture
  const [lfC, lf] = createCanvas(256, 384);
  const leafGrad = lf.createLinearGradient(0, 0, 256, 384);
  leafGrad.addColorStop(0, '#44996F');
  leafGrad.addColorStop(0.5, '#2E7250');
  leafGrad.addColorStop(1, '#1E5438');
  lf.fillStyle = leafGrad;
  lf.fillRect(0, 0, 256, 384);
  // Central midrib
  lf.strokeStyle = 'rgba(148, 210, 166, 0.68)';
  lf.lineWidth = 6;
  lf.beginPath();
  lf.moveTo(128, 378);
  lf.lineTo(128, 12);
  lf.stroke();
  // Lateral secondary veins
  lf.strokeStyle = 'rgba(130, 198, 152, 0.45)';
  lf.lineWidth = 2.6;
  for (let i = 0; i < 8; i++) {
    const y0 = 330 - i * 38;
    const spread = 96 - Math.abs(i - 3) * 14;
    lf.beginPath();
    lf.moveTo(128, y0);
    lf.quadraticCurveTo(128 - spread * 0.55, y0 - 10, 128 - spread, y0 - 44);
    lf.stroke();
    lf.beginPath();
    lf.moveTo(128, y0);
    lf.quadraticCurveTo(128 + spread * 0.55, y0 - 10, 128 + spread, y0 - 44);
    lf.stroke();
  }
  const leafMap = finalizeTexture(lfC);

  // 6. ESP32 PCB top silkscreen
  const [epC, ep] = createCanvas(512, 320);
  ep.fillStyle = '#182125';
  ep.fillRect(0, 0, 512, 320);
  ep.strokeStyle = 'rgba(72, 114, 102, 0.55)';
  ep.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const x = 56 + i * 28;
    ep.beginPath();
    ep.moveTo(x, 18);
    ep.lineTo(x, 70);
    ep.lineTo(x + 8, 86);
    ep.stroke();
    ep.beginPath();
    ep.moveTo(x, 302);
    ep.lineTo(x, 250);
    ep.lineTo(x + 8, 234);
    ep.stroke();
  }
  // Gold pin pad rows
  for (let i = 0; i < 15; i++) {
    const x = 42 + i * 30;
    ep.fillStyle = '#D4AF37';
    ep.beginPath();
    ep.arc(x, 22, 6, 0, Math.PI * 2);
    ep.arc(x, 298, 6, 0, Math.PI * 2);
    ep.fill();
    ep.fillStyle = '#111618';
    ep.beginPath();
    ep.arc(x, 22, 2.8, 0, Math.PI * 2);
    ep.arc(x, 298, 2.8, 0, Math.PI * 2);
    ep.fill();
  }
  ep.strokeStyle = '#DCE4E0';
  ep.lineWidth = 2;
  ep.strokeRect(12, 12, 488, 296);
  ep.fillStyle = '#E5EBE7';
  ep.font = 'bold 18px monospace';
  ep.textAlign = 'left';
  ep.fillText('ESP32-WROOM', 68, 260);
  ep.font = '13px monospace';
  ep.fillStyle = '#9BC2B5';
  ep.fillText('G34  G35  G4  G26', 250, 260);
  const esp32Pcb = finalizeTexture(epC);

  // 7. ESP32 metallic RF shield can engraving
  const [shC, sh] = createCanvas(256, 256);
  const grad = sh.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#D4DBDF');
  grad.addColorStop(0.45, '#E7ECEF');
  grad.addColorStop(1, '#AEB8BE');
  sh.fillStyle = grad;
  sh.fillRect(0, 0, 256, 256);
  sh.strokeStyle = 'rgba(255,255,255,0.34)';
  for (let i = 0; i < 256; i += 3) {
    sh.beginPath();
    sh.moveTo(0, i);
    sh.lineTo(256, i);
    sh.stroke();
  }
  sh.strokeStyle = '#73818A';
  sh.lineWidth = 3;
  sh.strokeRect(14, 14, 228, 228);
  sh.fillStyle = '#334048';
  sh.font = 'bold 23px monospace';
  sh.textAlign = 'center';
  sh.fillText('ESP-WROOM-32', 128, 108);
  sh.font = '15px monospace';
  sh.fillText('2.4 GHz Wi-Fi · BLE', 128, 142);
  sh.fillText('3.3V · DUAL CORE', 128, 168);
  const esp32Shield = finalizeTexture(shC);

  // 8. Songle 5V Blue Relay cube printing
  const [rlC, rl] = createCanvas(256, 192);
  rl.fillStyle = '#1565C0';
  rl.fillRect(0, 0, 256, 192);
  rl.strokeStyle = 'rgba(255,255,255,0.38)';
  rl.lineWidth = 3;
  rl.strokeRect(10, 10, 236, 172);
  rl.fillStyle = '#FFFFFF';
  rl.font = 'bold 24px sans-serif';
  rl.textAlign = 'left';
  rl.fillText('SONGLE', 22, 46);
  rl.font = 'bold 14px monospace';
  rl.fillText('SRD-05VDC-SL-C', 22, 78);
  rl.font = '13px monospace';
  rl.fillText('10A 250VAC / 30VDC', 22, 106);
  rl.fillText('NO · COM · NC', 22, 134);
  rl.fillText('OPTO-ISOLATED IN', 22, 162);
  const relayTop = finalizeTexture(rlC);

  // 9. Capacitive Soil Moisture Probe PCB silkscreen
  const [prC, pr] = createCanvas(160, 420);
  pr.fillStyle = '#132026';
  pr.fillRect(0, 0, 160, 420);
  // Capacitive gold sensing fork traces
  pr.strokeStyle = '#DFBC6C';
  pr.lineWidth = 10;
  pr.strokeRect(26, 140, 108, 252);
  pr.beginPath();
  pr.moveTo(80, 140);
  pr.lineTo(80, 382);
  pr.stroke();
  pr.fillStyle = '#D9E5E0';
  pr.font = 'bold 14px monospace';
  pr.textAlign = 'center';
  pr.fillText('CAPACITIVE', 80, 56);
  pr.fillText('SOIL v1.2', 80, 76);
  pr.fillStyle = '#6EE7B7';
  pr.fillRect(16, 112, 128, 4);
  pr.fillStyle = '#F2F5F3';
  pr.font = '11px monospace';
  pr.fillText('MAX SOIL LINE', 80, 104);
  const probeSilkscreen = finalizeTexture(prC);

  // 10. Water level sensor copper trace strip
  const [wsC, ws] = createCanvas(160, 420);
  ws.fillStyle = '#8A1C23';
  ws.fillRect(0, 0, 160, 420);
  for (let i = 0; i < 11; i++) {
    const x = 20 + i * 11;
    ws.fillStyle = i % 2 === 0 ? '#E8C678' : '#C29B47';
    ws.fillRect(x, 124, 6, 272);
  }
  ws.fillStyle = '#FFF1F2';
  ws.font = 'bold 14px monospace';
  ws.textAlign = 'center';
  ws.fillText('WATER LEVEL', 80, 46);
  ws.fillText('GPIO 35 ADC', 80, 70);
  ws.font = '11px monospace';
  ws.fillText('DRY      WET', 80, 104);
  const waterSensorSilkscreen = finalizeTexture(wsC);

  // 11. DHT11 perforated blue housing grille
  const [dhC, dh] = createCanvas(192, 256);
  dh.fillStyle = '#1E92E6';
  dh.fillRect(0, 0, 192, 256);
  dh.fillStyle = '#0A3B61';
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 5; col++) {
      dh.fillRect(22 + col * 31, 30 + row * 29, 22, 18);
    }
  }
  dh.strokeStyle = '#7CCBFF';
  dh.lineWidth = 4;
  dh.strokeRect(8, 8, 176, 240);
  const dht11Grille = finalizeTexture(dhC);

  // 12. Reservoir graduated volume markings
  const [tkC, tk] = createCanvas(320, 420);
  tk.clearRect(0, 0, 320, 420);
  tk.strokeStyle = 'rgba(18, 48, 62, 0.85)';
  tk.fillStyle = 'rgba(14, 38, 52, 0.92)';
  tk.font = 'bold 20px monospace';
  tk.textAlign = 'left';
  const marks = ['2.5 L', '2.0 L', '1.5 L', '1.0 L', '0.5 L'];
  marks.forEach((m, idx) => {
    const y = 52 + idx * 72;
    tk.lineWidth = 3.5;
    tk.beginPath();
    tk.moveTo(16, y);
    tk.lineTo(64, y);
    tk.stroke();
    tk.fillText(m, 76, y + 7);
    if (idx < marks.length - 1) {
      tk.lineWidth = 2;
      tk.beginPath();
      tk.moveTo(16, y + 36);
      tk.lineTo(44, y + 36);
      tk.stroke();
    }
  });
  // Min safe dry-run cutoff line
  tk.strokeStyle = 'rgba(185, 28, 28, 0.92)';
  tk.lineWidth = 4;
  tk.setLineDash([10, 7]);
  tk.beginPath();
  tk.moveTo(12, 344);
  tk.lineTo(304, 344);
  tk.stroke();
  tk.setLineDash([]);
  tk.fillStyle = 'rgba(185, 28, 28, 0.95)';
  tk.font = 'bold 14px monospace';
  tk.fillText('DRY-RUN CUTOFF', 140, 334);
  const tankScale = finalizeTexture(tkC);

  // 13. Dynamic SSD1306 OLED mini display canvas texture
  const [oledCanvas, oledCtx] = createCanvas(256, 128);
  const oledTexture = new THREE.CanvasTexture(oledCanvas);
  oledTexture.colorSpace = THREE.SRGBColorSpace;
  oledTexture.anisotropy = 4;

  return {
    workbenchTop,
    workbenchLegend,
    terracotta,
    soil,
    soilRoughness,
    leafMap,
    esp32Pcb,
    esp32Shield,
    relayTop,
    probeSilkscreen,
    waterSensorSilkscreen,
    dht11Grille,
    tankScale,
    oledCanvas,
    oledCtx,
    oledTexture,
    dispose: () => {
      workbenchTop.dispose();
      workbenchLegend.dispose();
      terracotta.dispose();
      soil.dispose();
      soilRoughness.dispose();
      leafMap.dispose();
      esp32Pcb.dispose();
      esp32Shield.dispose();
      relayTop.dispose();
      probeSilkscreen.dispose();
      waterSensorSilkscreen.dispose();
      dht11Grille.dispose();
      tankScale.dispose();
      oledTexture.dispose();
    },
  };
}
