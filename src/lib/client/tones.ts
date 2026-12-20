/**
 * DTMF key tones and light haptics for the in-app keypad. Everything is
 * best-effort: browsers without WebAudio or vibration simply stay silent.
 */

/** Standard dual-tone frequencies (Hz) for each keypad symbol. */
const DTMF_FREQUENCIES: Record<string, [number, number]> = {
  "1": [697, 1209],
  "2": [697, 1336],
  "3": [697, 1477],
  "4": [770, 1209],
  "5": [770, 1336],
  "6": [770, 1477],
  "7": [852, 1209],
  "8": [852, 1336],
  "9": [852, 1477],
  "*": [941, 1209],
  "0": [941, 1336],
  "#": [941, 1477],
};

const TONE_SECONDS = 0.09;
const TONE_GAIN = 0.045;

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext;
  if (!Ctor) return null;
  if (!audioContext) {
    try {
      audioContext = new Ctor();
    } catch {
      return null;
    }
  }
  return audioContext;
}

/** Play the short dual-tone burst for a keypad key unless muted. */
export function playDtmf(key: string, muted: boolean): void {
  if (muted) return;
  const pair = DTMF_FREQUENCIES[key];
  const ctx = getAudioContext();
  if (!pair || !ctx) return;
  try {
    if (ctx.state === "suspended") void ctx.resume();
    const start = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(TONE_GAIN, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + TONE_SECONDS);
    gain.connect(ctx.destination);
    for (const frequency of pair) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(frequency, start);
      osc.connect(gain);
      osc.start(start);
      osc.stop(start + TONE_SECONDS);
    }
  } catch {
    // Audio is a progressive enhancement; ignore autoplay or device errors.
  }
}

/** Short vibration tick on keypress when the device supports it and sound is on. */
export function hapticTick(muted: boolean): void {
  if (muted) return;
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(8);
  } catch {
    // Vibration can be blocked by permissions policy; ignore.
  }
}
