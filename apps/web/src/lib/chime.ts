/** صوت تنبيه الطلب الجديد (Web Audio، من غير ملفات صوت) */
let ctx: AudioContext | null = null;

export function playChime() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime;
    // نغمتين طالعين (دينج-دونج خفيف)
    [
      [880, 0],
      [1318.5, 0.16],
    ].forEach(([freq, delay]) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t + delay);
      gain.gain.linearRampToValueAtTime(0.25, t + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.6);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t + delay);
      osc.stop(t + delay + 0.65);
    });
  } catch {
    // المتصفح ممكن يمنع الصوت قبل أي ضغطة؛ مش مشكلة
  }
}
