// capture.js delivers 320 samples (20 ms) of mono PCM at 16 kHz.
export type Packet = Int16Array<ArrayBuffer>;
const framesPerSecond = 50;
const limit = 15 * framesPerSecond;

// Browser echo cancellation handles the room. Also reject delayed copies of
// the actual playing clip, e.g. a loopback input. Normalization permits gain
// changes. Only search on speech candidates while output is audible.
export function matchesPlayback(packet: Packet, clip: Float32Array, time: number) {
  const position = Math.round(time * 16000);
  const first = Math.max(0, position - 7200);
  const last = Math.min(clip.length - packet.length, position + 960);
  if (first > last) return false;
  let power = 0;
  for (let i = 0; i < packet.length; i += 8) power += packet[i] ** 2;
  if (!power) return false;
  let best = 0,
    offset = first;
  for (let start = first; start <= last; start += 4) {
    let product = 0,
      energy = 0;
    for (let i = 0; i < packet.length; i += 8) {
      const v = clip[start + i];
      product += v * packet[i];
      energy += v * v;
    }
    const score = energy ? (product * product) / (energy * power) : 0;
    if (score > best) {
      best = score;
      offset = start;
    }
  }
  if (best < 0.18) return false;
  for (let start = Math.max(first, offset - 3); start <= Math.min(last, offset + 3); start++) {
    let dot = 0,
      a = 0,
      b = 0;
    for (let i = 0; i < packet.length; i++) {
      const v = clip[start + i];
      dot += packet[i] * v;
      a += packet[i] ** 2;
      b += v * v;
    }
    if (dot * dot > 0.46 * a * b) return true;
  }
  return false;
}

export class VoiceTurns {
  private packets: Packet[] = [];
  private votes: boolean[] = [];
  private recording = false;
  private quiet = 0;
  private waitForPause = false;
  private floor = 0.002;
  constructor(
    private onSpeech: () => void,
    private onQuestion: (audio: Blob) => void,
    private endPause = 26,
  ) {}

  push(packet: Packet, voice: boolean, playing: boolean, echo = false) {
    let sum = 0;
    for (const sample of packet) sum += sample * sample;
    const rms = Math.sqrt(sum / packet.length) / 32768;
    if (!voice && !this.recording && !playing) {
      this.floor = 0.95 * this.floor + 0.05 * Math.min(rms, 0.012);
    }
    const threshold = this.recording ? 0.004 : playing ? 0.009 : 0.005;
    const voiced =
      voice && !echo && rms > Math.max(threshold, this.floor * (this.recording ? 1.4 : 2.6));
    this.quiet = voiced ? 0 : this.quiet + 1;
    if (this.waitForPause) {
      if (this.quiet >= this.endPause) this.waitForPause = false;
      return;
    }
    if (echo && !this.recording) {
      this.votes = [];
      this.packets = [];
      return;
    }
    this.packets.push(packet);
    if (!this.recording) {
      // Hold only a local 280 ms lookback, including the first consonant.
      if (this.packets.length > 14) this.packets.shift();
      this.votes.push(voiced);
      if (this.votes.length > 8) this.votes.shift();
      if (!voiced || this.votes.filter(Boolean).length < (playing ? 5 : 4)) return;
      this.recording = true;
      this.onSpeech();
      return;
    }
    if (this.quiet < this.endPause && this.packets.length < limit) return;
    // Trim trailing silence. A sustained sound gets only one request until
    // a genuine pause, even if it lasts longer than the server limit.
    this.waitForPause = this.quiet < this.endPause;
    const length = Math.max(10, this.packets.length - Math.max(0, this.quiet - 7));
    const audio = new Blob(this.packets.slice(0, length), { type: "application/octet-stream" });
    this.recording = false;
    this.packets = [];
    this.votes = [];
    this.onQuestion(audio);
  }
}
