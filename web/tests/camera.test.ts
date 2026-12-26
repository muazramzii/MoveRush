import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Camera } from '../src/pose/camera';

const failure = (name: string) => Object.assign(new Error(name), { name });

let answer: { resolve: (stream: unknown) => void; reject: (error: Error) => void };
let playing: { resolve: () => void; reject: (error: Error) => void };
let stopped: number;
let camera: Camera;

const stream = () => {
  const track = { stop: () => stopped++, addEventListener: () => undefined, getCapabilities: () => ({}), getSettings: () => ({}) };
  return { getTracks: () => [track], getVideoTracks: () => [track] };
};
const settle = () => new Promise(resolve => setTimeout(resolve));

beforeEach(() => {
  stopped = 0;
  const getUserMedia = () => new Promise((resolve, reject) => (answer = { resolve, reject }));
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  let source: unknown = null;
  camera = new Camera({
    get srcObject() {
      return source;
    },
    // As in a browser: taking the picture away ends a start that is still under way.
    set srcObject(value: unknown) {
      source = value;
      if (value === null) playing.reject(failure('AbortError'));
    },
    play: () => new Promise<void>((resolve, reject) => (playing = { resolve, reject })),
    requestVideoFrameCallback: () => 1,
    cancelVideoFrameCallback: () => undefined
  } as unknown as HTMLVideoElement);
  playing = { resolve: () => undefined, reject: () => undefined };
});

afterEach(() => vi.unstubAllGlobals());

it('says what is wrong with a camera', async () => {
  const opening = camera.open();
  answer.reject(failure('NotReadableError'));
  await expect(opening).rejects.toMatchObject({ problem: 'busy' });
});

it('says nothing about a camera that was refused after the player had left', async () => {
  const opening = camera.open();
  camera.close();
  answer.reject(failure('NotAllowedError'));
  await expect(opening).resolves.toBeUndefined();
  expect(camera.isOpen).toBe(false);
});

it('ends quietly when the player leaves while the picture starts', async () => {
  const opening = camera.open();
  answer.resolve(stream());
  await settle();
  camera.close();
  await expect(opening).resolves.toBeUndefined();
  expect(stopped).toBe(1);
});

it('lets go of a camera whose picture does not start', async () => {
  const opening = camera.open();
  answer.resolve(stream());
  await settle();
  playing.reject(failure('NotSupportedError'));
  await expect(opening).rejects.toMatchObject({ problem: 'failed' });
  expect(camera.isOpen).toBe(false);
  expect(stopped).toBe(1);
});
