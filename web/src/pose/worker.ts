import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { drawPractiseFigure } from './figure';
import type { FromWorker, Processor, ToWorker } from './protocol';

/** Places of our ten joints in the 33 points of the model. */
const POINTS = [11, 12, 23, 24, 25, 26, 27, 28, 15, 16];
const WARM_UP_LOOKS = 3;

let landmarker: PoseLandmarker | null = null;
let lastStamp = 0;

const tell = (message: FromWorker, transfer: Transferable[] = []) => self.postMessage(message, { transfer });

/** The model wants whole milliseconds that always grow. */
const stampOf = (time: number) => (lastStamp = Math.max(lastStamp + 1, Math.round(time * 1000)));

function look(picture: TexImageSource, time: number): Float32Array | null {
  const points = landmarker!.detectForVideo(picture, stampOf(time)).landmarks[0];
  if (!points) return null;
  const found = new Float32Array(POINTS.length * 3);
  POINTS.forEach((place, joint) => {
    const point = points[place]!;
    found.set([point.x, point.y, Math.min(point.visibility, 1)], joint * 3);
  });
  return found;
}

/** Graphics cards that are programs. The model runs ten times faster on the processor itself. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render/i;

async function load(path: string, processor: Processor): Promise<void> {
  const device = processor === 'GPU' ? deviceOf(new OffscreenCanvas(1, 1)) : 'CPU';
  if (SOFTWARE.test(device)) throw new Error(`no real graphics card (${device})`);
  const files = await FilesetResolver.forVisionTasks(path, true);
  landmarker = await PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${path}/pose_landmarker_lite.task`, delegate: processor },
    canvas: new OffscreenCanvas(1, 1),
    runningMode: 'VIDEO',
    numPoses: 1
  });
  // The first look compiles the shaders, which takes seconds. The second network only runs once
  // somebody is found, so a drawn figure stands in for the player.
  const figure = new OffscreenCanvas(640, 360);
  drawPractiseFigure(figure);
  let start = 0;
  for (let i = 0; i < WARM_UP_LOOKS; i++) {
    start = performance.now();
    look(figure, 0);
  }
  const modelMs = performance.now() - start;
  figure.getContext('2d')!.clearRect(0, 0, figure.width, figure.height);
  look(figure, 0);
  tell({ type: 'ready', processor, device, modelMs });
}

function deviceOf(canvas: OffscreenCanvas): string {
  const context = canvas.getContext('webgl2');
  const info = context?.getExtension('WEBGL_debug_renderer_info');
  return context && info ? String(context.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'GPU';
}

self.onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  try {
    if (data.type === 'load') {
      await load(data.path, data.processor);
      return;
    }
    const start = performance.now();
    const points = look(data.picture, data.time);
    data.picture.close();
    tell({ type: 'pose', time: data.time, points, modelMs: performance.now() - start }, points ? [points.buffer] : []);
  } catch (error) {
    tell({ type: 'failed', message: error instanceof Error ? error.message : String(error) });
  }
};
