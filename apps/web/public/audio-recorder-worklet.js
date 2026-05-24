class RecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.outBuffer = [];
    this.outRate = 16000;
    this.step = sampleRate / this.outRate;
    this.time = 0;
    // Deepgram recommends ~80ms chunks for streaming accuracy.
    this.targetSamples = Math.round(this.outRate * 0.08);
  }

  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;

    while (this.time < input.length) {
      const idx = this.time;
      const i0 = Math.floor(idx);
      const i1 = Math.min(i0 + 1, input.length - 1);
      const frac = idx - i0;
      const sample = input[i0] * (1 - frac) + input[i1] * frac;
      this.outBuffer.push(Math.max(-1, Math.min(1, sample)));
      this.time += this.step;
    }
    this.time -= input.length;

    while (this.outBuffer.length >= this.targetSamples) {
      const chunk = this.outBuffer.splice(0, this.targetSamples);
      const int16 = new Int16Array(chunk.length);
      for (let i = 0; i < chunk.length; i++) {
        int16[i] = chunk[i] < 0 ? chunk[i] * 0x8000 : chunk[i] * 0x7fff;
      }
      this.port.postMessage(int16.buffer, [int16.buffer]);
    }

    return true;
  }
}

registerProcessor("recorder-processor", RecorderProcessor);
