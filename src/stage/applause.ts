import recording from './applause.mp3';

/**
 * The sound of applause: one recording of a small crowd clapping (DESIGN.md, section 4). A tap
 * plays a moment of it, another moment each time, so quick taps grow into applause; the
 * others' claps play it for longer.
 */
interface Player {
  out: AudioNode;
  crowd: AudioBuffer;
}
let audio: AudioContext | undefined;
let player: Promise<Player> | undefined;

async function open(): Promise<Player> {
  audio ??= new AudioContext();
  const answer = await fetch(recording);
  const crowd = await audio.decodeAudioData(await answer.arrayBuffer());
  // Many taps at once are held down together, so that they never crack the speaker.
  const out = new DynamicsCompressorNode(audio, { threshold: -12, ratio: 12 });
  out.connect(audio.destination);
  return { out, crowd };
}

/** Gets the recording ready, so that the first clap is heard at once. */
export function prepareApplause(): Promise<Player | undefined> {
  player ??= open();
  return player.catch(() => {
    // A browser that plays nothing, or a lost connection: the claps still count. Tried again.
    player = undefined;
    return undefined;
  });
}

const RISE = 0.04;

/** Plays so many seconds of applause, fading out over the second half. */
export async function applaud(seconds: number) {
  // At once, inside the tap: a phone starts sound for a touch, not for what comes after a wait.
  void audio?.resume().catch(() => undefined);
  const ready = await prepareApplause();
  if (!ready || !audio) return;
  const { out, crowd } = ready;
  const now = audio.currentTime;
  const source = new AudioBufferSourceNode(audio, { buffer: crowd });
  const volume = new GainNode(audio, { gain: 0 });
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(1, now + RISE);
  volume.gain.setValueAtTime(1, now + seconds / 2);
  volume.gain.linearRampToValueAtTime(0, now + seconds);
  source.connect(volume).connect(out);
  source.start(now, Math.random() * Math.max(0, crowd.duration - seconds), seconds);
}
