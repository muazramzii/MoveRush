import type { WorldId } from '../view/worlds/plan';
import { ambienceOf } from './ambience';
import type { CueName } from './cues';
import { Orchestra } from './mixdown';
import type { Fullness } from './score';
import { SONGS, type SongId } from './songs';
import { draw } from './sounds';

export type Order =
  | { readonly kind: 'cue'; readonly name: CueName }
  | { readonly kind: 'bar'; readonly song: SongId; readonly bar: number; readonly fullness: Fullness }
  | { readonly kind: 'place'; readonly world: WorldId };

export interface Delivery {
  readonly id: number;
  readonly channels: Float32Array<ArrayBuffer>[];
}

const orchestra = new Orchestra();

function make(order: Order): Float32Array<ArrayBuffer>[] {
  if (order.kind === 'cue') return [draw(order.name, null)];
  if (order.kind === 'place') return ambienceOf(order.world);
  return orchestra.bar(SONGS[order.song], order.bar, order.fullness);
}

self.onmessage = ({ data }: MessageEvent<{ id: number; order: Order }>) => {
  const delivery: Delivery = { id: data.id, channels: make(data.order) };
  self.postMessage(delivery, { transfer: delivery.channels.map(channel => channel.buffer) });
};
