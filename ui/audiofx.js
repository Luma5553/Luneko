(() => {
  const local = location.origin === "https://luma.localhost";
  if (
    !local &&
    (location.origin !== "https://w.soundcloud.com" ||
      !location.pathname.startsWith("/player/"))
  )
    return;
  let ctx,
    settings = {},
    visual = false,
    raf = 0,
    last = 0;
  const graphs = new Map();
  // Measure before attenuation. Silence and quiet passages never trigger a boost.
  function normalize(g) {
    if (!settings.normalize || g.el.paused || g.el.muted || !g.el.volume)
      return;
    g.meter.getFloatTimeDomainData(g.samples);
    let sum = 0;
    for (const v of g.samples) sum += v * v;
    const rms = Math.sqrt(sum / g.samples.length) / g.el.volume;
    if (rms < 0.004) return;
    const gain = Math.max(0.15, Math.min(1, 0.125 / rms));
    const param = g.trim.gain;
    param.setTargetAtTime(
      gain,
      ctx.currentTime,
      gain < param.value ? 0.09 : 1.55,
    );
  }
  function update(g) {
    if (settings.normalize && !g.timer)
      g.timer = setInterval(() => normalize(g), 120);
    if (!settings.normalize && g.timer) {
      clearInterval(g.timer);
      g.timer = 0;
      g.trim.gain.setTargetAtTime(1, ctx.currentTime, 0.25);
    }
    const v = settings,
      gain = (node, n) => node.setTargetAtTime(n, ctx.currentTime, 0.04);
    g.bands.forEach((f, i) =>
      gain(f.gain, (v.eq?.[i] || 0) + (i === 0 ? v.bass || 0 : 0)),
    );
    gain(g.wet.gain, (v.room || 0) / 120);
    gain(g.dry.gain, 1 - (v.room || 0) / 240);
    gain(g.depth.gain, (v.orbit || 0) / 100);
    gain(g.osc.frequency, (v.speed || 12) / 60);
  }
  function frame(t) {
    raf = 0;
    if (!visual) return;
    const g = [...graphs.values()].find((x) => !x.el.paused);
    if (!g) return;
    if (t - last > 48) {
      last = t;
      g.analyser.getByteFrequencyData(g.bytes);
      const values = Array.from(
        { length: 44 },
        (_, i) => g.bytes[Math.floor(Math.pow(i / 44, 1.8) * 200)],
      );
      if (local) window.drawSpectrum?.(values);
      else
        parent.postMessage(
          { kind: "luma-spectrum", values },
          "https://luma.localhost",
        );
    }
    raf = requestAnimationFrame(frame);
  }
  function connect(el) {
    const src = el.currentSrc || el.src;
    if (!src) return;
    if (
      !local &&
      !src.startsWith("blob:") &&
      new URL(src, location.href).origin !== location.origin &&
      !el.crossOrigin
    )
      return;
    if (graphs.has(el)) {
      ctx.resume().catch(() => {});
      if (visual && !raf) raf = requestAnimationFrame(frame);
      return;
    }
    if (
      !visual &&
      !settings.eq?.some(Boolean) &&
      !settings.bass &&
      !settings.orbit &&
      !settings.normalize &&
      !settings.room
    )
      return;
    try {
      ctx ??= new AudioContext();
      ctx.resume().catch(() => {});
      const g = {
        el,
        bands: [],
        dry: ctx.createGain(),
        wet: ctx.createGain(),
        depth: ctx.createGain(),
        osc: ctx.createOscillator(),
        analyser: ctx.createAnalyser(),
        meter: ctx.createAnalyser(),
        trim: ctx.createGain(),
        samples: new Float32Array(2048),
        bytes: new Uint8Array(256),
      };
      g.analyser.fftSize = 512;
      const pan = ctx.createStereoPanner(),
        reverb = ctx.createConvolver(),
        imp = ctx.createBuffer(
          2,
          Math.floor(ctx.sampleRate * 1.6),
          ctx.sampleRate,
        );
      for (let c = 0; c < 2; c++) {
        const data = imp.getChannelData(c);
        for (let i = 0; i < data.length; i++)
          data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
      }
      reverb.buffer = imp;
      for (const hz of [80, 250, 1000, 4000, 12000]) {
        const f = ctx.createBiquadFilter();
        f.type =
          hz === 80 ? "lowshelf" : hz === 12000 ? "highshelf" : "peaking";
        f.frequency.value = hz;
        if (g.bands.length) g.bands.at(-1).connect(f);
        g.bands.push(f);
      }
      g.wet.gain.value = g.depth.gain.value = 0;
      const end = g.bands.at(-1);
      end.connect(g.dry).connect(pan);
      end.connect(reverb).connect(g.wet).connect(pan);
      g.osc.connect(g.depth).connect(pan.pan);
      g.osc.start();
      pan
        .connect(g.meter)
        .connect(g.trim)
        .connect(g.analyser)
        .connect(ctx.destination);
      g.node = ctx.createMediaElementSource(el);
      g.node.connect(g.bands[0]);
      update(g);
      graphs.set(el, g);
      if (visual && !raf) raf = requestAnimationFrame(frame);
    } catch {}
  }
  const fx = (window.lumaFX = {
    connect,
    set(v, show) {
      settings = v || {};
      visual = show;
      for (const g of graphs.values()) update(g);
      if (visual && !raf) raf = requestAnimationFrame(frame);
    },
    drop(el) {
      const g = graphs.get(el);
      if (!g) return;
      clearInterval(g.timer);
      g.osc.stop();
      g.node.disconnect();
      g.analyser.disconnect();
      graphs.delete(el);
    },
  });
  if (!local) addEventListener("pagehide", () => ctx?.close());
})();
