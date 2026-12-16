import { useRef } from 'react';
import type { AspectMode, Palette, SceneDef } from '../types';

interface PlaybackDockProps {
  scene: SceneDef;
  palette: Palette;
  aspect: AspectMode;
  isRecording: boolean;
  trackName: string | null;
  peaks: number[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onPrevScene: () => void;
  onNextScene: () => void;
  onOpenScenes: () => void;
  onCyclePalette: () => void;
  onShuffle: () => void;
  onCycleAspect: () => void;
  onSnapshot: () => void;
  onToggleRecord: () => void;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  onPickAudio: () => void;
  onLoadDemo: () => void;
  onUnloadAudio: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function PlaybackDock({
  scene,
  palette,
  aspect,
  isRecording,
  trackName,
  peaks,
  isPlaying,
  currentTime,
  duration,
  onPrevScene,
  onNextScene,
  onOpenScenes,
  onCyclePalette,
  onShuffle,
  onCycleAspect,
  onSnapshot,
  onToggleRecord,
  onTogglePlay,
  onSeek,
  onPickAudio,
  onLoadDemo,
  onUnloadAudio,
}: PlaybackDockProps) {
  const scrubberRef = useRef<HTMLDivElement>(null);

  const seekFromClientX = (clientX: number) => {
    const el = scrubberRef.current;
    if (!el || duration <= 0) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(rect.width, 1)));
    onSeek(ratio * duration);
  };

  const progressRatio = duration > 0 ? currentTime / duration : 0;

  return (
    <div className="bottom-cluster">
      <div className="dock-row" role="toolbar" aria-label="Quick scene actions">
        <div className="scene-stepper">
          <button type="button" aria-label="Previous scene" onClick={onPrevScene}>
            ‹
          </button>
          <button
            type="button"
            className="scene-current"
            onClick={onOpenScenes}
            title="Open scene browser (B)"
          >
            {scene.name}
          </button>
          <button type="button" aria-label="Next scene" onClick={onNextScene}>
            ›
          </button>
        </div>

        <button
          type="button"
          className="dock-btn"
          onClick={onCyclePalette}
          title="Next color palette (P)"
        >
          Palette: {palette.name}
        </button>

        <button type="button" className="dock-btn" onClick={onShuffle} title="Shuffle look (X)">
          Shuffle
        </button>

        <button
          type="button"
          className="dock-btn"
          onClick={onCycleAspect}
          title="Switch aspect ratio (A)"
        >
          Aspect: {aspect === 'full' ? 'Full' : aspect}
        </button>

        <button
          type="button"
          className="dock-btn"
          onClick={onSnapshot}
          title="Save PNG snapshot (S)"
        >
          Shot
        </button>

        <button
          type="button"
          className={`dock-btn ${isRecording ? 'recording' : ''}`}
          onClick={onToggleRecord}
          title="Record video with audio (R)"
        >
          {isRecording ? 'Stop rec' : 'Rec'}
        </button>
      </div>

      <div className="playback-bar" aria-label="Audio playback">
        {trackName ? (
          <>
            <button
              type="button"
              className="play-btn"
              aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
              onClick={onTogglePlay}
            >
              {isPlaying ? '❚❚' : '▶'}
            </button>

            <span className="time-code tabular">{formatTime(currentTime)}</span>

            <div
              ref={scrubberRef}
              className="waveform-scrubber"
              role="slider"
              tabIndex={0}
              aria-label="Song position"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                seekFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1) seekFromClientX(e.clientX);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  e.stopPropagation();
                  onSeek(Math.min(duration, currentTime + 5));
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  e.stopPropagation();
                  onSeek(Math.max(0, currentTime - 5));
                }
              }}
            >
              {peaks.map((p, i) => {
                const barPos = i / Math.max(peaks.length, 1);
                return (
                  <span
                    key={i}
                    className={`waveform-bar ${barPos <= progressRatio ? 'played' : ''}`}
                    style={{ height: `${Math.max(18, Math.round(p * 100))}%` }}
                  />
                );
              })}
            </div>

            <span className="time-code tabular">{formatTime(duration)}</span>
            <span className="track-name" title={trackName}>
              {trackName}
            </span>
            <button
              type="button"
              className="icon-btn"
              aria-label="Unload song"
              onClick={onUnloadAudio}
              title="Unload track"
            >
              ×
            </button>
          </>
        ) : (
          <div className="track-empty-cta">
            <span className="track-empty-label">
              Drop a song or image anywhere, or try the built-in synth groove
            </span>
            <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
              <button type="button" className="btn-primary" onClick={onPickAudio}>
                Choose song
              </button>
              <button type="button" className="btn-secondary" onClick={onLoadDemo}>
                Demo beat
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
