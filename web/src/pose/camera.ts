/** A camera that the player can choose. */
export interface CameraName {
  readonly id: string;
  readonly name: string;
}

export type CameraProblem = 'denied' | 'missing' | 'busy' | 'insecure' | 'failed';

export class CameraError extends Error {
  constructor(readonly problem: CameraProblem) {
    super(`camera ${problem}`);
  }
}

const PROBLEMS: Partial<Record<string, CameraProblem>> = {
  NotAllowedError: 'denied',
  SecurityError: 'denied',
  NotFoundError: 'missing',
  OverconstrainedError: 'missing',
  NotReadableError: 'busy',
  AbortError: 'busy'
};

/**
 * The webcam. Its pictures go to a video element and from there to the pose model on this computer.
 * Nothing is recorded and nothing is sent anywhere.
 */
export class Camera {
  /** Called for every new picture with the time in seconds when it was taken. */
  onPicture: (time: number) => void = () => undefined;
  /** Called when the camera stops by itself, for example because it was unplugged. */
  onEnd: () => void = () => undefined;
  private stream: MediaStream | null = null;
  private request = 0;
  private attempt = 0;

  constructor(readonly video: HTMLVideoElement) {}

  get isOpen(): boolean {
    return this.stream !== null;
  }

  get label(): string {
    return this.stream?.getVideoTracks()[0]?.label ?? '';
  }

  get deviceId(): string {
    return this.stream?.getVideoTracks()[0]?.getSettings().deviceId ?? '';
  }

  /** Names are only known once the player has allowed a camera. */
  static async list(): Promise<CameraName[]> {
    const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    // Without permission the browser names none of them.
    return devices.filter(({ kind, label }) => kind === 'videoinput' && label).map(({ deviceId, label }) => ({ id: deviceId, name: label }));
  }

  /**
   * Opens a camera, or any other one when that camera is gone.
   * An attempt that was closed in the meantime ends quietly, whatever the browser says about it.
   */
  async open(deviceId = ''): Promise<void> {
    this.close();
    const attempt = this.attempt;
    try {
      await this.start(deviceId, attempt);
    } catch (error) {
      if (attempt !== this.attempt) return;
      this.close();
      const problem = error instanceof CameraError ? error.problem : ((error instanceof Error && PROBLEMS[error.name]) || 'failed');
      if (problem !== 'missing' || !deviceId) throw new CameraError(problem);
      await this.open();
    }
  }

  private async start(deviceId: string, attempt: number): Promise<void> {
    // Browsers leave this out on pages that are neither local nor encrypted.
    if (!('mediaDevices' in navigator)) throw new CameraError('insecure');
    const stream = await ask(deviceId);
    if (attempt !== this.attempt) {
      // Closed again while the browser was still asking.
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    this.stream = stream;
    stream.getVideoTracks()[0]!.addEventListener('ended', () => {
      if (this.stream !== stream) return;
      this.close();
      this.onEnd();
    });
    this.video.srcObject = stream;
    await this.video.play();
    this.wait();
  }

  close(): void {
    this.attempt++;
    this.video.cancelVideoFrameCallback(this.request);
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.video.srcObject = null;
  }

  private wait(): void {
    this.request = this.video.requestVideoFrameCallback((now, { captureTime }) => {
      if (!this.stream) return;
      this.wait();
      const isKnown = captureTime !== undefined && captureTime <= now && now - captureTime < 1000;
      this.onPicture((isKnown ? captureTime : now) / 1000);
    });
  }
}

async function ask(deviceId: string): Promise<MediaStream> {
  const size = { width: { ideal: 1280 }, height: { ideal: 720 } };
  const video = { ...size, frameRate: { ideal: 30 }, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) };
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video });
  const track = stream.getVideoTracks()[0]!;
  // Twice as many pictures mean movements are seen sooner, but not at the price of a tiny picture.
  if ((track.getCapabilities().frameRate?.max ?? 0) >= 50) {
    await track.applyConstraints({ ...size, height: { min: 480, ideal: 720 }, frameRate: { ideal: 60 } }).catch(() => undefined);
  }
  return stream;
}
