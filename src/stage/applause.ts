/**
 * The sound of applause, made here and not played from a file: a clap is a short burst of
 * noise through a narrow band, and people clapping are many of them, no two alike.
 */
let context: AudioContext | undefined;
let noise: AudioBuffer | undefined;

/** One pair of hands, `at` seconds from now. */
function hands(audio: AudioContext, burst: AudioBuffer, at: number, loud: number) {
  const start = audio.currentTime + at;
  const source = new AudioBufferSourceNode(audio, { buffer: burst });
  const palm = new BiquadFilterNode(audio, {
    type: 'bandpass',
    frequency: 900 + Math.random() * 1300,
    Q: 0.9 + Math.random() * 0.8,
  });
  const volume = new GainNode(audio, { gain: 0 });
  volume.gain.setValueAtTime(loud * (0.6 + Math.random() * 0.4), start);
  volume.gain.exponentialRampToValueAtTime(0.001, start + 0.07 + Math.random() * 0.05);
  source.connect(palm).connect(volume).connect(audio.destination);
  source.start(start, Math.random() * 0.5, 0.15);
}

/** So many people clapping over so many seconds. Without sound on the device, silence. */
export function applaud(people: number, seconds: number) {
  try {
    context ??= new AudioContext();
    const audio = context;
    if (!noise) {
      noise = new AudioBuffer({ length: audio.sampleRate, sampleRate: audio.sampleRate });
      const wave = noise.getChannelData(0);
      for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
    }
    void audio.resume().catch(() => undefined);
    // More hands are each softer, so that a crowd never cracks the speaker.
    const loud = 4 / Math.sqrt(people);
    for (let i = 0; i < people; i++) hands(audio, noise, i ? Math.random() * seconds : 0, loud);
  } catch {
    // A browser that plays nothing still counts the claps.
  }
}
