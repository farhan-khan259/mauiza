class MauizaNoiseGate extends AudioWorkletProcessor {
  constructor() {
    super();
    this.signalFrames = 0;
    this.holdFrames = 0;
    this.gain = 0.12;
  }

  process(inputs, outputs) {
    const input = inputs[0]?.[0];
    const output = outputs[0] || [];
    if (!input || !output.length) return true;

    let energy = 0;
    for (const sample of input) energy += sample * sample;
    const sustainedSound = energy / input.length > 0.009 ** 2;
    this.signalFrames = sustainedSound ? this.signalFrames + input.length : 0;
    if (this.signalFrames >= sampleRate * 0.006) this.holdFrames = sampleRate * 0.10;
    else this.holdFrames = Math.max(0, this.holdFrames - input.length);

    // Keep isolated input clicks from opening the gate, with no lookahead or added buffer.
    const target = this.holdFrames > 0 ? 1 : 0.12;
    for (let i = 0; i < input.length; i++) {
      this.gain += (target - this.gain) * (target === 1 ? 0.045 : 0.0012);
      for (const channel of output) channel[i] = input[i] * this.gain;
    }
    return true;
  }
}
registerProcessor('mauiza-noise-gate', MauizaNoiseGate);
