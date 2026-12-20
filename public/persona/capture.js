// Emit 20ms mono packets. AudioContext resamples the hardware input to 16 kHz.
class CallCapture extends AudioWorkletProcessor {
  samples = new Int16Array(320);
  offset = 0;
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (const sample of channel) {
      this.samples[this.offset++] = Math.round(Math.max(-1, Math.min(1, sample)) * 32767);
      if (this.offset === this.samples.length) {
        this.port.postMessage(this.samples);
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor("call-capture", CallCapture);
