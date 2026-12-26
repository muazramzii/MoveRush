/** What the page and the worker with the pose model tell each other. */
export type Processor = 'GPU' | 'CPU';

export type ToWorker =
  | { readonly type: 'load'; readonly path: string; readonly processor: Processor }
  | { readonly type: 'look'; readonly picture: ImageBitmap; readonly time: number };

export type FromWorker =
  | {
      readonly type: 'ready';
      readonly processor: Processor;
      readonly device: string;
      /** What one look costs once everything is compiled. */
      readonly modelMs: number;
    }
  | {
      readonly type: 'pose';
      readonly time: number;
      /** Three numbers for each joint: x and y as shares of the picture, and the confidence. Null without a person. */
      readonly points: Float32Array | null;
      readonly modelMs: number;
    }
  | { readonly type: 'failed'; readonly message: string };
