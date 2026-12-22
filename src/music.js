// Soft sustained chords and glass bells. All note times use the audio clock.
export function soundtrack() {
  let ctx, out, echo, timer, time, step = 0;
  const chords = [[50,57,61,64,69], [45,52,59,61,68], [47,54,57,62,66], [43,50,57,59,66]];
  const line = [2, 4, 3, 1, 3, 2, 4, 2, 4, 3, 1, 2, 3, 4, 3, 1];
  function note(key, at, duration, amount, pad = false) {
    const gain = ctx.createGain();
    gain.connect(out);
    gain.connect(echo);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(amount, at + (pad ? 1.7 : .025));
    gain.gain.exponentialRampToValueAtTime(.00001, at + duration);
    for (const [ratio, level] of (pad ? [[1,.6],[1.003,.4]] : [[1,.8],[2.002,.13],[3.006,.04]])) {
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      vol.gain.value = level;
      osc.frequency.value = ratio * 440 * 2 ** ((key - 69) / 12);
      osc.connect(vol).connect(gain);
      osc.start(at);
      osc.stop(at + duration);
    }
  }
  function schedule() {
    while (time < ctx.currentTime + .75) {
      const chord = chords[Math.floor(step / 8) % 4];
      if (step % 8 === 0) chord.forEach((k,i) => note(k, time + i * .16, 10, .066, true));
      if (![3,6,7].includes(step % 8)) note(chord[line[step % 16]] + 12, time, 4.8, .054);
      step += 1;
      time += .83;
    }
  }
  return {
    async play() {
      if (!ctx) {
        ctx = new AudioContext();
        out = ctx.createGain();
        out.connect(ctx.destination);
        echo = ctx.createDelay();
        echo.delayTime.value = .616;
        const decay = ctx.createGain();
        decay.gain.value = .32;
        echo.connect(decay).connect(out);
        decay.connect(echo);
        time = ctx.currentTime + .03;
      }
      await ctx.resume();
      out.gain.setTargetAtTime(.82, ctx.currentTime, .08);
      schedule();
      clearInterval(timer);
      timer = setInterval(schedule, 300);
    },
    pause() {
      if (!ctx) return;
      clearInterval(timer);
      out.gain.setTargetAtTime(0, ctx.currentTime, .09);
      const old = ctx;
      ctx = undefined;
      setTimeout(() => old.close(), 500);
    },
  };
}

