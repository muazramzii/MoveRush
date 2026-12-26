import { RATE } from './synth';
import type { Delivery, Order } from './worker';

type Take = (buffer: AudioBuffer) => void;

/**
 * Lets a worker make every sound and hands it over ready to play. The page itself never computes a sound, so the
 * pictures and the camera do not wait for the music.
 */
export class Studio {
  private readonly worker: Worker;
  private readonly waiting = new Map<number, Take>();
  private last = 0;

  constructor(makeWorker: () => Worker) {
    this.worker = makeWorker();
    this.worker.onmessage = ({ data }: MessageEvent<Delivery>) => {
      const take = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      take?.(toBuffer(data.channels));
    };
  }

  /** Orders are done one after the other. Without a worker nothing ever arrives, and the game stays silent. */
  order(order: Order): Promise<AudioBuffer> {
    const id = ++this.last;
    return new Promise(resolve => {
      this.waiting.set(id, resolve);
      this.worker.postMessage({ id, order });
    });
  }
}

function toBuffer(channels: Float32Array<ArrayBuffer>[]): AudioBuffer {
  const buffer = new AudioBuffer({ numberOfChannels: channels.length, length: channels[0]!.length, sampleRate: RATE });
  channels.forEach((channel, i) => buffer.copyToChannel(channel, i));
  return buffer;
}
