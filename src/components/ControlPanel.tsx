import { useRef, useState } from 'react';
import { SCENES, SCENE_MAP } from '../data/scenes';
import type { AudioInputDevice, AudioSourceKind } from '../engine/audioEngine';
import type {
  ControlTab,
  FxParams,
  ImageBlendMode,
  ImageOverlayParams,
  LensStyle,
  Palette,
  Preset,
  SceneId,
  SceneParams,
  TuneParams,
  VisualizerState,
} from '../types';
import { RangeSlider } from './RangeSlider';

interface ControlPanelProps {
  state: VisualizerState;
  activeTab: ControlTab;
  onTabChange: (tab: ControlTab) => void;
  palettes: Palette[];
  presets: Preset[];
  trackName: string | null;
  sourceKind: AudioSourceKind | null;
  audioInputs: AudioInputDevice[];
  selectedMicId: string;
  imageInfo: { name: string; url: string; width: number; height: number } | null;
  onSelectScene: (id: SceneId) => void;
  onOpenSceneBrowser: () => void;
  onUpdateSceneParam: <K extends keyof SceneParams>(key: K, value: SceneParams[K]) => void;
  onRandomizeScene: () => void;
  onResetScene: () => void;
  onRegrowMorphogen: () => void;
  onUpdateTune: <K extends keyof TuneParams>(key: K, value: TuneParams[K]) => void;
  onRandomizeLook: () => void;
  onUpdateFx: <K extends keyof FxParams>(key: K, value: FxParams[K]) => void;
  onClearFx: () => void;
  onUpdateOverlay: <K extends keyof ImageOverlayParams>(
    key: K,
    value: ImageOverlayParams[K],
  ) => void;
  onPickAudio: () => void;
  onLoadDemo: () => void;
  onStartTabAudio: () => void;
  onStartMicAudio: (deviceId?: string) => void;
  onSelectMicDevice: (deviceId: string) => void;
  onUnloadAudio: () => void;
  onPickImage: () => void;
  onClearImage: () => void;
  onApplyImagePalette: () => void;
  onSavePreset: (name: string) => void;
  onApplyPreset: (preset: Preset) => void;
  onDeletePreset: (id: string) => void;
  onExportPresets: () => void;
  onImportPresets: (file: File) => void;
}

const TABS: { id: ControlTab; label: string }[] = [
  { id: 'scene', label: 'Scene' },
  { id: 'tune', label: 'Tune' },
  { id: 'fx', label: 'FX' },
  { id: 'media', label: 'Media' },
  { id: 'presets', label: 'Presets' },
];

const LENS_OPTIONS: { value: LensStyle; label: string }[] = [
  { value: 'none', label: 'Off' },
  { value: 'glassRibs', label: 'Glass ribs' },
  { value: 'anamorphic', label: 'Anamorphic' },
  { value: 'melt', label: 'Liquid melt' },
  { value: 'glitch', label: 'Glitch' },
  { value: 'pixels', label: 'Pixels' },
  { value: 'flyEye', label: 'Fly eye' },
  { value: 'chromatic', label: 'Chromatic' },
];

const BLEND_OPTIONS: { value: ImageBlendMode; label: string }[] = [
  { value: 'screen', label: 'Screen' },
  { value: 'over', label: 'Normal over' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'difference', label: 'Difference' },
];

function formatSymmetry(v: number): string {
  if (v === 0) return 'Off';
  if (v === 1) return 'Mirror';
  if (v === 2) return 'Quad';
  return `${v}-fold`;
}

export function ControlPanel({
  state,
  activeTab,
  onTabChange,
  palettes,
  presets,
  trackName,
  sourceKind,
  audioInputs,
  selectedMicId,
  imageInfo,
  onSelectScene,
  onOpenSceneBrowser,
  onUpdateSceneParam,
  onRandomizeScene,
  onResetScene,
  onRegrowMorphogen,
  onUpdateTune,
  onRandomizeLook,
  onUpdateFx,
  onClearFx,
  onUpdateOverlay,
  onPickAudio,
  onLoadDemo,
  onStartTabAudio,
  onStartMicAudio,
  onSelectMicDevice,
  onUnloadAudio,
  onPickImage,
  onClearImage,
  onApplyImagePalette,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
  onExportPresets,
  onImportPresets,
}: ControlPanelProps) {
  const [presetName, setPresetName] = useState('');
  const importInputRef = useRef<HTMLInputElement>(null);
  const sceneDef = SCENE_MAP[state.sceneId];
  const activeModeLabel = sceneDef.modes[state.sceneParams.mode] ?? sceneDef.modes[0];

  const handleSave = () => {
    const trimmed = presetName.trim() || `${sceneDef.name} ${activeModeLabel}`;
    onSavePreset(trimmed);
    setPresetName('');
  };

  return (
    <aside className="control-panel" aria-label="Visualizer controls">
      <div className="panel-header">
        <h2 className="panel-scene-title">
          {sceneDef.name} · {activeModeLabel}
        </h2>
        <button type="button" className="btn-secondary" onClick={onOpenSceneBrowser}>
          All scenes
        </button>
      </div>

      <div className="panel-tabs" role="tablist" aria-label="Control sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            className="panel-tab"
            aria-selected={activeTab === tab.id}
            onClick={() => onTabChange(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="panel-body">
        {activeTab === 'scene' && (
          <>
            <section className="section-block">
              <div className="field-row">
                <label className="field-label" htmlFor="scene-select">
                  Scene
                </label>
              </div>
              <select
                id="scene-select"
                className="select-input"
                value={state.sceneId}
                onChange={(e) => onSelectScene(e.target.value as SceneId)}
              >
                {SCENES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <p className="section-desc">{sceneDef.summary}</p>
            </section>

            <section className="section-block">
              <div className="field-row">
                <label className="field-label" htmlFor="mode-select">
                  Style mode
                </label>
                <div className="segmented">
                  <button
                    type="button"
                    aria-label="Previous mode"
                    onClick={() =>
                      onUpdateSceneParam(
                        'mode',
                        (state.sceneParams.mode - 1 + sceneDef.modes.length) %
                          sceneDef.modes.length,
                      )
                    }
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    aria-label="Next mode"
                    onClick={() =>
                      onUpdateSceneParam('mode', (state.sceneParams.mode + 1) % sceneDef.modes.length)
                    }
                  >
                    Next
                  </button>
                </div>
              </div>
              <select
                id="mode-select"
                className="select-input"
                value={state.sceneParams.mode}
                onChange={(e) => onUpdateSceneParam('mode', Number(e.target.value))}
              >
                {sceneDef.modes.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
            </section>

            <section className="section-block">
              <h3 className="section-title">Scene parameters</h3>
              {sceneDef.params.map((p) => (
                <RangeSlider
                  key={p.key}
                  label={p.label}
                  value={state.sceneParams[p.key]}
                  min={p.min ?? 0}
                  max={p.max ?? 100}
                  defaultValue={p.defaultValue}
                  onChange={(val) => onUpdateSceneParam(p.key, val)}
                />
              ))}

              {sceneDef.reactionDiffusion && (
                <button type="button" className="btn-secondary" onClick={onRegrowMorphogen}>
                  Regrow pattern
                </button>
              )}

              <div className="btn-row">
                <button type="button" className="btn-secondary" onClick={onRandomizeScene}>
                  Randomize scene
                </button>
                <button type="button" className="btn-secondary" onClick={onResetScene}>
                  Reset defaults
                </button>
              </div>
            </section>
          </>
        )}

        {activeTab === 'tune' && (
          <>
            <section className="section-block">
              <h3 className="section-title">Audio response</h3>
              <RangeSlider
                label="React"
                value={state.tune.react}
                defaultValue={65}
                onChange={(v) => onUpdateTune('react', v)}
              />
              <RangeSlider
                label="Decay"
                value={state.tune.decay}
                defaultValue={48}
                onChange={(v) => onUpdateTune('decay', v)}
              />
              <RangeSlider
                label="Brightness"
                value={state.tune.brightness}
                defaultValue={52}
                onChange={(v) => onUpdateTune('brightness', v)}
              />
              <RangeSlider
                label="Input gain"
                value={state.tune.inputGain}
                defaultValue={55}
                onChange={(v) => onUpdateTune('inputGain', v)}
              />
              <button type="button" className="btn-secondary" onClick={onRandomizeLook}>
                Randomize look
              </button>
            </section>

            <section className="section-block">
              <h3 className="section-title">Color palette</h3>
              <div className="palette-grid">
                {palettes.map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    className="palette-option"
                    aria-pressed={state.tune.paletteId === pal.id}
                    onClick={() => onUpdateTune('paletteId', pal.id)}
                  >
                    <span className="palette-swatches">
                      {pal.colors.map((hex, i) => (
                        <span key={i} style={{ backgroundColor: hex }} />
                      ))}
                    </span>
                    <span className="palette-name">{pal.name}</span>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {activeTab === 'fx' && (
          <>
            <section className="section-block">
              <h3 className="section-title">Energy and persistence</h3>
              <RangeSlider
                label="Chaos"
                value={state.fx.chaos}
                defaultValue={12}
                onChange={(v) => onUpdateFx('chaos', v)}
              />
              <RangeSlider
                label="Trails"
                value={state.fx.trails}
                defaultValue={32}
                onChange={(v) => onUpdateFx('trails', v)}
              />
              <RangeSlider
                label="Heat"
                value={state.fx.heat}
                defaultValue={28}
                onChange={(v) => onUpdateFx('heat', v)}
              />
            </section>

            <section className="section-block">
              <h3 className="section-title">Frame shapers</h3>
              <RangeSlider
                label="Symmetry"
                value={state.fx.symmetry}
                min={0}
                max={12}
                defaultValue={0}
                formatValue={formatSymmetry}
                onChange={(v) => onUpdateFx('symmetry', v)}
              />
              <RangeSlider
                label="Tiles"
                value={state.fx.tiles}
                min={1}
                max={6}
                defaultValue={1}
                formatValue={(v) => (v === 1 ? 'Off' : `${v}x${v}`)}
                onChange={(v) => onUpdateFx('tiles', v)}
              />
              <RangeSlider
                label="Twist"
                value={state.fx.twist}
                min={-100}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateFx('twist', v)}
              />
              <RangeSlider
                label="Slice"
                value={state.fx.slice}
                defaultValue={0}
                onChange={(v) => onUpdateFx('slice', v)}
              />
            </section>

            <section className="section-block">
              <h3 className="section-title">Lens and finish</h3>
              <div className="field-row">
                <label className="field-label" htmlFor="lens-select">
                  Lens style
                </label>
              </div>
              <select
                id="lens-select"
                className="select-input"
                value={state.fx.lensStyle}
                onChange={(e) => {
                  const style = e.target.value as LensStyle;
                  onUpdateFx('lensStyle', style);
                  if (style !== 'none' && state.fx.lensAmount === 0) {
                    onUpdateFx('lensAmount', 42);
                  }
                }}
              >
                {LENS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <RangeSlider
                label="Lens amount"
                value={state.fx.lensAmount}
                defaultValue={0}
                onChange={(v) => onUpdateFx('lensAmount', v)}
              />
              <RangeSlider
                label="Spin"
                value={state.fx.spin}
                min={-100}
                max={100}
                defaultValue={0}
                onChange={(v) => onUpdateFx('spin', v)}
              />
              <RangeSlider
                label="Hue drift"
                value={state.fx.hueDrift}
                defaultValue={8}
                onChange={(v) => onUpdateFx('hueDrift', v)}
              />
              <RangeSlider
                label="Vignette"
                value={state.fx.vignette}
                defaultValue={26}
                onChange={(v) => onUpdateFx('vignette', v)}
              />
              <button type="button" className="btn-secondary" onClick={onClearFx}>
                Reset FX
              </button>
            </section>
          </>
        )}

        {activeTab === 'media' && (
          <>
            <section className="section-block">
              <h3 className="section-title">Live audio (Spotify, YouTube, Mac)</h3>
              <p className="section-desc">
                Pick a Chrome tab or screen with &quot;Also share audio&quot; for Spotify Web and
                YouTube, or listen through your Mac microphone or BlackHole loopback.
              </p>
              <div className="btn-row">
                <button type="button" className="btn-primary" onClick={onStartTabAudio}>
                  Tab / Spotify
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => onStartMicAudio(selectedMicId || undefined)}
                >
                  Microphone
                </button>
              </div>
              {audioInputs.length > 0 && (
                <>
                  <div className="field-row">
                    <label className="field-label" htmlFor="mic-device-select">
                      Microphone or loopback device
                    </label>
                  </div>
                  <select
                    id="mic-device-select"
                    className="select-input"
                    value={selectedMicId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      onSelectMicDevice(nextId);
                      if (sourceKind === 'mic') {
                        onStartMicAudio(nextId || undefined);
                      }
                    }}
                  >
                    <option value="">System default input</option>
                    {audioInputs.map((dev) => (
                      <option key={dev.deviceId} value={dev.deviceId}>
                        {dev.label}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </section>

            <section className="section-block">
              <h3 className="section-title">Audio track</h3>
              <p className="section-desc">
                Choose a song file or drop MP3, WAV, M4A, OGG, or FLAC anywhere on the window.
              </p>
              {trackName && (
                <div className="media-preview">
                  <div className="media-meta">
                    <div className="media-meta-name">{trackName}</div>
                    <div className="media-meta-sub">
                      {sourceKind === 'tab'
                        ? 'Live tab or system audio'
                        : sourceKind === 'mic'
                          ? 'Live microphone input'
                          : 'Loaded audio track'}
                    </div>
                  </div>
                  <button type="button" className="btn-secondary" onClick={onUnloadAudio}>
                    {sourceKind === 'tab' || sourceKind === 'mic' ? 'Stop' : 'Remove'}
                  </button>
                </div>
              )}
              <div className="btn-row">
                <button type="button" className="btn-secondary" onClick={onPickAudio}>
                  Choose song
                </button>
                <button type="button" className="btn-secondary" onClick={onLoadDemo}>
                  Demo beat
                </button>
              </div>
            </section>

            <section className="section-block">
              <h3 className="section-title">Attached image</h3>
              <p className="section-desc">
                Drop any photo or logo to extract a 5-color palette, drive Prism Image, or layer as
                an audio-reactive overlay.
              </p>
              {imageInfo ? (
                <>
                  <div className="media-preview">
                    <img className="media-thumb" src={imageInfo.url} alt={imageInfo.name} />
                    <div className="media-meta">
                      <div className="media-meta-name">{imageInfo.name}</div>
                      <div className="media-meta-sub tabular">
                        {imageInfo.width} x {imageInfo.height}
                      </div>
                    </div>
                    <button type="button" className="btn-secondary" onClick={onClearImage}>
                      Clear
                    </button>
                  </div>
                  <div className="btn-row">
                    <button type="button" className="btn-secondary" onClick={onApplyImagePalette}>
                      Use palette
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => onSelectScene('prismImage')}
                    >
                      Open Prism Image
                    </button>
                  </div>
                </>
              ) : (
                <button type="button" className="btn-primary" onClick={onPickImage}>
                  Attach image
                </button>
              )}

              {imageInfo && (
                <button type="button" className="btn-secondary" onClick={onPickImage}>
                  Replace image
                </button>
              )}
            </section>

            <section className="section-block">
              <h3 className="section-title">Image overlay</h3>
              <label className="checkbox-row">
                <span className="field-label">Show over active scene</span>
                <input
                  type="checkbox"
                  checked={state.imageOverlay.enabled}
                  disabled={!imageInfo}
                  onChange={(e) => onUpdateOverlay('enabled', e.target.checked)}
                />
              </label>
              <label className="checkbox-row">
                <span className="field-label">Keep clean (skip FX pass)</span>
                <input
                  type="checkbox"
                  checked={state.imageOverlay.clean}
                  disabled={!imageInfo}
                  onChange={(e) => onUpdateOverlay('clean', e.target.checked)}
                />
              </label>
              <div className="field-row">
                <label className="field-label" htmlFor="blend-select">
                  Blend mode
                </label>
              </div>
              <select
                id="blend-select"
                className="select-input"
                value={state.imageOverlay.blend}
                disabled={!imageInfo}
                onChange={(e) => onUpdateOverlay('blend', e.target.value as ImageBlendMode)}
              >
                {BLEND_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <RangeSlider
                label="Opacity"
                value={state.imageOverlay.opacity}
                defaultValue={85}
                disabled={!imageInfo}
                onChange={(v) => onUpdateOverlay('opacity', v)}
              />
              <RangeSlider
                label="Size"
                value={state.imageOverlay.size}
                min={10}
                max={150}
                defaultValue={55}
                disabled={!imageInfo}
                onChange={(v) => onUpdateOverlay('size', v)}
              />
              <RangeSlider
                label="Kick pulse"
                value={state.imageOverlay.pulse}
                defaultValue={40}
                disabled={!imageInfo}
                onChange={(v) => onUpdateOverlay('pulse', v)}
              />
              <RangeSlider
                label="Spin"
                value={state.imageOverlay.spin}
                min={-100}
                max={100}
                defaultValue={0}
                disabled={!imageInfo}
                onChange={(v) => onUpdateOverlay('spin', v)}
              />
            </section>
          </>
        )}

        {activeTab === 'presets' && (
          <>
            <section className="section-block">
              <h3 className="section-title">Save current look</h3>
              <input
                type="text"
                className="text-input"
                placeholder={`${sceneDef.name} ${activeModeLabel}`}
                aria-label="Preset name"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSave();
                }}
              />
              <button type="button" className="btn-primary" onClick={handleSave}>
                Save preset
              </button>
              <div className="btn-row">
                <button type="button" className="btn-secondary" onClick={onExportPresets}>
                  Backup JSON
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => importInputRef.current?.click()}
                >
                  Restore JSON
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportPresets(file);
                    e.target.value = '';
                  }}
                />
              </div>
            </section>

            <section className="section-block">
              <h3 className="section-title">Saved and factory presets</h3>
              <div className="preset-list">
                {presets.map((preset) => {
                  const s = SCENE_MAP[preset.state.sceneId];
                  const m = s?.modes[preset.state.sceneParams.mode] ?? '';
                  return (
                    <div key={preset.id} className="preset-item">
                      <button
                        type="button"
                        className="preset-apply"
                        onClick={() => onApplyPreset(preset)}
                      >
                        <span className="preset-title">{preset.name}</span>
                        <span className="preset-sub">
                          {s?.name ?? preset.state.sceneId}
                          {m ? ` · ${m}` : ''}
                        </span>
                      </button>
                      {!preset.factory && (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Delete preset ${preset.name}`}
                          onClick={() => onDeletePreset(preset.id)}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
