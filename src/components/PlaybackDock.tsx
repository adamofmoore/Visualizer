import { useRef } from 'react';
import type { AudioSourceKind } from '../engine/audioEngine';
import type { AspectMode, Palette, SceneDef } from '../types';

interface PlaybackDockProps {
  scene: SceneDef;
  palette: Palette;
  aspect: AspectMode;
  isRecording: boolean;
  isFullscreen: boolean;
  trackName: string | null;
  sourceKind: AudioSourceKind | null;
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
  onToggleFullscreen: () => void;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  onPickAudio: () => void;
  onLoadDemo: () => void;
  onStartTabAudio: () => void;
  onStartMicAudio: () => void;
  onUnloadAudio: () => void;
  onChromeHoverChange?: (hovered: boolean) => void;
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
  isFullscreen,
  trackName,
  sourceKind,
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
  onToggleFullscreen,
  onTogglePlay,
  onSeek,
  onPickAudio,
  onLoadDemo,
  onStartTabAudio,
  onStartMicAudio,
  onUnloadAudio,
  onChromeHoverChange,
}: PlaybackDockProps) {
  const scrubberRef = useRef<HTMLDivElement>(null);
  const isLiveInput = sourceKind === 'tab' || sourceKind === 'mic';

  const seekFromClientX = (clientX: number) => {
    const el = scrubberRef.current;
    if (!el || duration <= 0) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(rect.width, 1)));
    onSeek(ratio * duration);
  };

  const progressRatio = duration > 0 ? currentTime / duration : 0;

  return (
    <div
      className="bottom-cluster"
      onPointerEnter={() => onChromeHoverChange?.(true)}
      onPointerLeave={() => onChromeHoverChange?.(false)}
    >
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

        <button
          type="button"
          className={`dock-btn ${isFullscreen ? 'active' : ''}`}
          onClick={onToggleFullscreen}
          title="Toggle clean fullscreen stage (F)"
        >
          {isFullscreen ? 'Exit full' : 'Fullscreen'}
        </button>
      </div>

      <div className="playback-bar" aria-label="Audio playback">
        {trackName && isLiveInput ? (
          <div className="live-bar-row">
            <div className="live-source-info">
              <span className="live-source-hint">
                {sourceKind === 'tab' ? 'Tab / System' : 'Microphone'}
              </span>
              <span className="live-source-name" title={trackName}>
                {trackName.replace(/^Live:\s*/i, '')}
              </span>
            </div>
            <div className="source-actions">
              <button type="button" className="btn-secondary" onClick={onToggleFullscreen}>
                {isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              </button>
              <button type="button" className="btn-secondary" onClick={onUnloadAudio}>
                Stop audio
              </button>
            </div>
          </div>
        ) : trackName ? (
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
            <span className="track-empty-label">Listen to audio</span>
            <div className="source-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={onStartTabAudio}
                title="Capture audio from Spotify Web, YouTube, or Mac system audio"
              >
                Spotify / Tab audio
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={onStartMicAudio}
                title="Listen through your Mac microphone or loopback device"
              >
                Mic
              </button>
              <button type="button" className="btn-secondary" onClick={onPickAudio}>
                Song file
              </button>
              <button type="button" className="btn-secondary" onClick={onLoadDemo}>
                Demo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
