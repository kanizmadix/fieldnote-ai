// Original procedural covers. All coordinates use a centered 800 × 432 artboard.
(() => {
  const { sin, cos, PI, hypot, floor } = Math;
  const tau = PI * 2;
  const covers = new WeakMap();

  function field(c, color, random) {
    const glow = c.createRadialGradient(0, 0, 10, 0, 0, 452);
    glow.addColorStop(0, color + "3b");
    glow.addColorStop(1, color + "00");
    c.fillStyle = "#090b10";
    c.fillRect(-400, -216, 800, 432);
    c.fillStyle = glow;
    c.fillRect(-400, -216, 800, 432);
    c.fillStyle = color;
    for (let i = 0; i < 4000; i++) {
      c.globalAlpha = random() ** 4 * 0.75;
      const size = random() * 1.8;
      c.fillRect(random() * 800 - 400, random() * 432 - 216, size, size);
    }
    c.globalAlpha = 0.2;
    c.strokeStyle = color;
    c.lineWidth = 1;
    c.beginPath();
    for (let x = -360; x <= 360; x += 120) {
      for (let y = -180; y <= 180; y += 90) {
        c.moveTo(x - 4, y);
        c.lineTo(x + 4, y);
        c.moveTo(x, y - 4);
        c.lineTo(x, y + 4);
      }
    }
    c.stroke();
    c.globalAlpha = 1;
  }

  function waves(c, phase, travel) {
    c.globalCompositeOperation = "lighter";
    for (let j = 0; j <= 94; j++) {
      const v = j / 94;
      const bright = (0.5 + 0.5 * cos(v * 18 + phase)) ** 2;
      c.strokeStyle = "rgba(255,69,28," + (0.23 + 0.47 * bright) + ")";
      c.fillStyle = "rgba(255,147,104," + (0.42 + 0.55 * bright) + ")";
      c.lineWidth = j % 6 ? 0.75 : 1.55;
      c.beginPath();
      for (let i = -92; i <= 92; i++) {
        const x = i * 4.5;
        const t = x * 0.0095 + v * 3.1 + travel * 0.6 + sin(phase) * 0.4;
        const y =
          95 * sin(t) +
          43 * cos(t * 1.65 + 3 * v) +
          (v - 0.5) * 183 -
          0.105 * x;
        c.lineTo(x, y);
        if (!(i % 2 || j % 2)) {
          const r = 1.25 + bright * 1.25;
          c.fillRect(x - r / 2, y - r / 2, r, r);
        }
      }
      c.stroke();
    }
  }

  function knot(c, phase, travel) {
    // Trace a trefoil. Each cross-section is projected onto a plane normal
    // to the local tangent. Depth ordering gives the over-under crossings.
    const angle = -0.3 + 0.17 * sin(phase) + 0.22 * travel;
    function point(t) {
      const x = sin(t) + 2 * sin(2 * t);
      const y = cos(t) - 2 * cos(2 * t);
      return [
        82 * (x * cos(angle) - y * sin(angle)),
        58 * (y * cos(angle) + x * sin(angle)) + 20,
        100 * sin(3 * t),
      ];
    }
    c.strokeStyle = "#bda4ff55";
    for (const radius of [288, 314, 357]) {
      c.beginPath();
      c.ellipse(0, 0, radius, radius * 0.4, -0.43, 0, tau);
      c.stroke();
    }
    const loops = [];
    for (let i = 0; i < 408; i++) {
      const t = (tau * i) / 408;
      const [x, y, z] = point(t);
      const [dx, dy, dz] = point(t + 0.001).map((n, k) => n - [x, y, z][k]);
      const a = Math.atan2(dy, dx);
      const r = 44 + 9 * cos(3 * t + phase + travel);
      loops.push({ x, y, z, a, r, b: (r * Math.abs(dz)) / hypot(dx, dy, dz) });
    }
    c.lineWidth = 1.5;
    for (const { x, y, z, a, r, b } of loops.sort((p, q) => p.z - q.z)) {
      c.beginPath();
      c.ellipse(x, y, b, r, a, 0, tau);
      c.fillStyle = "#140f29aa";
      c.fill();
      const light = (z + 100) / 200;
      c.strokeStyle =
        "hsl(" + (261 - 14 * light) + " 95% " + (59 + 36 * light) + "%)";
      c.stroke();
    }
  }

  function data(c, phase, travel) {
    function facet(fill, ...points) {
      c.beginPath();
      for (const [x, y] of points) c.lineTo(x, y);
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      c.stroke();
    }
    c.strokeStyle = "#50ffcd90";
    for (let level = 0; level < 3; level++) {
      const h = 117 - level * (42 - travel * 7);
      facet("#075b5280", [-316, h], [0, h - 132], [316, h], [0, h + 132]);
      c.beginPath();
      for (let i = 1; i < 24; i++) {
        const x = (i * 316) / 24;
        const y = (i * 132) / 24;
        c.moveTo(-316 + x, h - y);
        c.lineTo(x, h + 132 - y);
        c.moveTo(-316 + x, h + y);
        c.lineTo(x, h - 132 + y);
      }
      c.strokeStyle = "#67ffd64a";
      c.stroke();
      c.strokeStyle = "#8affdfbf";
    }
    for (let i = 0; i < 22; i++) {
      for (let j = 0; j < 22; j++) {
        const x = (i - j) * 13.17;
        const y = (i + j - 21) * 5.5 + 33 + 14 * travel;
        const noise = sin(i * 78 + j * 52 + phase) ** 4;
        const power =
          (1 + sin(i * 0.49 + phase + travel) * cos(j * 0.42)) * 0.5;
        const height =
          (9 + 119 * power * noise + 41 * power) * (0.98 - 0.2 * travel);
        const top = y - height;
        c.strokeStyle = "#7dffde55";
        facet("#084640", [x - 10, top], [x, top + 4], [x, y + 4], [x - 10, y]);
        facet("#062825", [x + 10, top], [x, top + 4], [x, y + 4], [x + 10, y]);
        facet(
          "hsl(164 91% " + (28 + height * 0.42) + "%)",
          [x - 10, top],
          [x, top - 4],
          [x + 10, top],
          [x, top + 4],
        );
      }
    }
  }

  window.drawArt = (canvas, index, seed) => {
    covers.get(canvas)?.();
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const backdrop = document.createElement("canvas");
    const bg = backdrop.getContext("2d");
    backdrop.width = 1200;
    backdrop.height = 648;
    bg.setTransform(1.5, 0, 0, 1.5, 600, 324);
    let state = seed | 0;
    const random = () =>
      (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
    const phase = (seed * 0.93) % tau;
    field(bg, ["#ff622f", "#ad8eff", "#20f6ba"][index], random);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const start = performance.now();
    let frame,
      last = -100;
    function paint(now) {
      if (!canvas.isConnected && now !== start) return;
      const t = motion.matches ? 1 : Math.min(1, (now - start) / 3900);
      if (t < 1) frame = requestAnimationFrame(paint);
      if (t < 1 && now - last < 31) return;
      last = now;
      ctx.globalCompositeOperation = "source-over";
      ctx.setTransform(
        canvas.width / 800,
        0,
        0,
        canvas.height / 432,
        canvas.width / 2,
        canvas.height / 2,
      );
      ctx.drawImage(backdrop, -400, -216, 800, 432);
      [waves, knot, data][index](ctx, phase, (1 - t) ** 2);
    }
    canvas.width = 1200;
    canvas.height = 648;
    paint(start);
    covers.set(canvas, () => cancelAnimationFrame(frame));
  };
})();
