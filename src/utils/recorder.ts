export function capturePngSnapshot(canvas: HTMLCanvasElement, sceneName: string): void {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const slug = sceneName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.href = url;
    a.download = `photism-${slug}-${stamp}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, 'image/png');
}

export class CanvasVideoRecorder {
  private recorder: MediaRecorder | null = null;
  private videoStream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private extension = 'webm';

  public isRecording(): boolean {
    return this.recorder !== null && this.recorder.state === 'recording';
  }

  public start(canvas: HTMLCanvasElement, audioStream: MediaStream | null): void {
    if (this.isRecording()) return;

    const videoStream = canvas.captureStream(60);
    this.videoStream = videoStream;
    const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    if (audioStream) {
      combinedTracks.push(...audioStream.getAudioTracks());
    }
    const stream = new MediaStream(combinedTracks);

    const candidates = [
      { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
      { mime: 'video/mp4', ext: 'mp4' },
      { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
      { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
      { mime: 'video/webm', ext: 'webm' },
    ];

    let chosenMime = '';
    this.extension = 'webm';
    for (const c of candidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mime)) {
        chosenMime = c.mime;
        this.extension = c.ext;
        break;
      }
    }

    this.chunks = [];
    this.recorder = chosenMime
      ? new MediaRecorder(stream, { mimeType: chosenMime, videoBitsPerSecond: 12_000_000 })
      : new MediaRecorder(stream);

    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };

    this.recorder.start(250);
  }

  public stop(sceneName: string): Promise<void> {
    return new Promise((resolve) => {
      if (!this.recorder || this.recorder.state === 'inactive') {
        resolve();
        return;
      }
      const rec = this.recorder;
      rec.onstop = () => {
        const blob = new Blob(this.chunks, { type: rec.mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const slug = sceneName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        a.href = url;
        a.download = `photism-${slug}-${stamp}.${this.extension}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 2500);
        this.cleanupTracks();
        this.chunks = [];
        this.recorder = null;
        resolve();
      };
      rec.stop();
    });
  }

  public abort(): void {
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.onstop = null;
      try {
        this.recorder.stop();
      } catch {
        // Ignore
      }
    }
    this.cleanupTracks();
    this.chunks = [];
    this.recorder = null;
  }

  private cleanupTracks(): void {
    if (this.videoStream) {
      for (const track of this.videoStream.getTracks()) {
        track.stop();
      }
      this.videoStream = null;
    }
  }
}
