export type Cue =
  "card" | "shuffle" | "deal" | "place" | "turn" | "win" | "click";

let context: AudioContext | undefined;
let muted = false;
let noise: AudioBuffer | undefined;

export function setMuted(value: boolean) {
  muted = value;
}

export function unlockSound() {
  if (muted || !window.AudioContext) return;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume().catch(() => {});
  } catch {
    /* Audio is optional. */
  }
}

function tone(
  frequency: number,
  when: number,
  duration: number,
  volume: number,
) {
  const ctx = context!;
  const wave = ctx.createOscillator(),
    envelope = ctx.createGain();
  wave.frequency.value = frequency;
  wave.type = "sine";
  envelope.gain.setValueAtTime(0.0001, when);
  envelope.gain.exponentialRampToValueAtTime(volume, when + 0.009);
  envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  wave.connect(envelope).connect(ctx.destination);
  wave.start(when);
  wave.stop(when + duration);
}

function paper(when: number, length: number, pitch: number) {
  const ctx = context!;
  if (!noise) {
    noise = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * 0.25),
      ctx.sampleRate,
    );
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    env = ctx.createGain();
  source.buffer = noise;
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(pitch, when);
  filter.frequency.exponentialRampToValueAtTime(pitch * 0.55, when + length);
  env.gain.setValueAtTime(0.0001, when);
  env.gain.linearRampToValueAtTime(0.095, when + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, when + length);
  source.connect(filter).connect(env).connect(ctx.destination);
  source.start(when);
  source.stop(when + length);
}

export function sound(cue: Cue) {
  try {
    playCue(cue);
  } catch {
    // An interrupted audio session must not abort a table update.
  }
}

function playCue(cue: Cue) {
  if (muted || !context || context.state !== "running") return;
  const now = context.currentTime;
  switch (cue) {
    case "deal":
    case "shuffle":
      for (let i = 0; i < (cue === "deal" ? 6 : 3); i++)
        paper(now + i * 0.06, 0.135, 2200 + i * 160);
      break;
    case "place":
      paper(now, 0.15, 2400);
      tone(175, now + 0.03, 0.085, 0.065);
      break;
    case "card":
      paper(now, 0.095, 3800);
      break;
    case "click":
      tone(420, now, 0.08, 0.04);
      break;
    case "turn":
      tone(523, now, 0.18, 0.035);
      tone(659, now + 0.09, 0.22, 0.03);
      break;
    case "win":
      [392, 494, 587, 784].forEach((v, i) =>
        tone(v, now + i * 0.09, 0.5, 0.065),
      );
      break;
  }
}
