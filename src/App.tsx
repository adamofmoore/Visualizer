import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { PlaybackDock } from './components/PlaybackDock';
import { SceneBrowserDialog } from './components/SceneBrowserDialog';
import { PALETTES } from './data/palettes';
import {
  FACTORY_PRESETS,
  SCENES,
  SCENE_MAP,
  getDefaultSceneParams,
  getInitialState,
} from './data/scenes';
import { AudioEngine } from './engine/audioEngine';
import type { AudioInputDevice, LoadedTrackInfo } from './engine/audioEngine';
import { WebGLRenderer } from './engine/webglRenderer';
import type {
  AspectMode,
  ControlTab,
  FxParams,
  ImageOverlayParams,
  LensStyle,
  Palette,
  PanelDock,
  Preset,
  SceneId,
  SceneParams,
  TuneParams,
  VisualizerState,
} from './types';
import { extractPaletteFromImage } from './utils/paletteExtractor';
import { CanvasVideoRecorder, capturePngSnapshot } from './utils/recorder';

const STORAGE_PRESETS_KEY = 'photism-local-presets-v1';
const ASPECTS: AspectMode[] = ['full', '16:9', '9:16', '1:1'];

function sanitizePresetList(raw: unknown): Preset[] {
  if (!Array.isArray(raw)) return [];
  const defaults = getInitialState();
  const seen = new Set<string>();
  const valid: Preset[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const st = rec.state as Partial<VisualizerState> | undefined;
    if (!st || typeof st !== 'object') continue;
    const sceneId = st.sceneId as SceneId;
    if (!(sceneId in SCENE_MAP)) continue;
    let id = typeof rec.id === 'string' && rec.id ? rec.id : `user-${Date.now()}-${valid.length}`;
    while (seen.has(id)) id = `${id}-1`;
    seen.add(id);
    const name = typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim() : SCENE_MAP[sceneId].name;
    valid.push({
      id,
      name,
      state: {
        sceneId,
        sceneParams: { ...getDefaultSceneParams(sceneId), ...(st.sceneParams ?? {}) },
        tune: { ...defaults.tune, ...(st.tune ?? {}) },
        fx: { ...defaults.fx, ...(st.fx ?? {}) },
        imageOverlay: { ...defaults.imageOverlay, ...(st.imageOverlay ?? {}) },
        aspect: ASPECTS.includes(st.aspect as AspectMode) ? (st.aspect as AspectMode) : 'full',
      },
    });
  }
  return valid;
}

function loadSavedPresets(): Preset[] {
  try {
    const raw = localStorage.getItem(STORAGE_PRESETS_KEY);
    if (!raw) return [];
    return sanitizePresetList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function App() {
  const [state, setState] = useState<VisualizerState>(() => getInitialState());
  const [dock, setDock] = useState<PanelDock>('right');
  const [activeTab, setActiveTab] = useState<ControlTab>('scene');
  const [sceneBrowserOpen, setSceneBrowserOpen] = useState(false);

  const [customPalette, setCustomPalette] = useState<Palette | null>(null);
  const [userPresets, setUserPresets] = useState<Preset[]>(() => loadSavedPresets());
  const [trackInfo, setTrackInfo] = useState<LoadedTrackInfo | null>(null);
  const [audioInputs, setAudioInputs] = useState<AudioInputDevice[]>([]);
  const [selectedMicId, setSelectedMicId] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [chromeHidden, setChromeHidden] = useState(false);

  const [imageInfo, setImageInfo] = useState<{
    name: string;
    url: string;
    width: number;
    height: number;
  } | null>(null);

  const [fps, setFps] = useState(60);
  const [isRecording, setIsRecording] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const rendererRef = useRef<WebGLRenderer | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const recorderRef = useRef<CanvasVideoRecorder | null>(null);
  const stateRef = useRef<VisualizerState>(state);
  const paletteRef = useRef<Palette>(PALETTES[0]);
  const toastTimerRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const chromeHoveredRef = useRef(false);
  const dockBeforeFullscreenRef = useRef<PanelDock>('right');
  const dockRef = useRef<PanelDock>(dock);

  const allPalettes = useMemo(
    () => (customPalette ? [customPalette, ...PALETTES] : PALETTES),
    [customPalette],
  );

  const activePalette = useMemo(
    () => allPalettes.find((p) => p.id === state.tune.paletteId) ?? PALETTES[0],
    [allPalettes, state.tune.paletteId],
  );

  const allPresets = useMemo(() => [...userPresets, ...FACTORY_PRESETS], [userPresets]);

  stateRef.current = state;
  paletteRef.current = activePalette;
  dockRef.current = dock;

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const refreshAudioInputs = useCallback(async () => {
    if (!audioRef.current) return;
    const list = await audioRef.current.listAudioInputs();
    setAudioInputs(list);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      if (typeof document.documentElement.requestFullscreen !== 'function') {
        showToast('Fullscreen is not supported in this browser.');
        return;
      }
      void document.documentElement.requestFullscreen().catch(() => {
        showToast('Fullscreen is blocked by this browser window.');
      });
    } else if (typeof document.exitFullscreen === 'function') {
      void document.exitFullscreen().catch(() => {});
    }
  }, [showToast]);

  // Persist user presets
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(userPresets));
    } catch {
      // Ignore storage quota errors
    }
  }, [userPresets]);

  // Initialize AudioEngine & Recorder once
  useEffect(() => {
    const engine = new AudioEngine();
    engine.setOnLiveEnded(() => {
      setTrackInfo(null);
      setIsPlaying(false);
      setCurrentTime(0);
      showToast('Live audio stopped');
    });
    audioRef.current = engine;
    recorderRef.current = new CanvasVideoRecorder();
    void engine.listAudioInputs().then(setAudioInputs);

    const onDeviceChange = () => {
      void engine.listAudioInputs().then(setAudioInputs);
    };
    navigator.mediaDevices?.addEventListener?.('devicechange', onDeviceChange);

    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', onDeviceChange);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      recorderRef.current?.abort();
      audioRef.current?.dispose();
    };
  }, [showToast]);

  // Track Fullscreen state & auto-hide panel + floating chrome on idle
  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (active) {
        dockBeforeFullscreenRef.current = dockRef.current;
        setDock('hidden');
        setChromeHidden(false);
        showToast('Fullscreen — move mouse for controls, Esc to exit');
      } else {
        setChromeHidden(false);
        if (idleTimerRef.current !== null) {
          window.clearTimeout(idleTimerRef.current);
          idleTimerRef.current = null;
        }
        setDock(dockBeforeFullscreenRef.current);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [showToast]);

  useEffect(() => {
    if (!isFullscreen || sceneBrowserOpen || dock !== 'hidden') {
      setChromeHidden(false);
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      return;
    }

    const wake = () => {
      setChromeHidden(false);
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
      idleTimerRef.current = window.setTimeout(() => {
        if (!chromeHoveredRef.current) {
          setChromeHidden(true);
        }
      }, 2400);
    };

    wake();
    window.addEventListener('pointermove', wake);
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);

    return () => {
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };
  }, [isFullscreen, sceneBrowserOpen, dock]);

  // Initialize WebGL2 renderer & main animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer(canvas);
      rendererRef.current = renderer;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'WebGL2 initialization failed');
      return;
    }

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      renderer.resize(parent.clientWidth, parent.clientHeight);
    };
    resize();

    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);

    let rafId = 0;
    let lastTime = performance.now();
    let frameCount = 0;
    let fpsAccumulator = 0;
    let uiTick = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const curState = stateRef.current;
      const audio = audioRef.current;
      const metrics = audio
        ? audio.analyze(dt, curState.tune.inputGain, curState.tune.decay)
        : {
            sub: 0,
            kick: 0,
            bass: 0,
            mids: 0,
            highs: 0,
            energy: 0,
            flux: 0,
            centroid: 0.5,
            beatPhase: 0,
            playing: false,
          };

      renderer.render(dt, curState, paletteRef.current, metrics);

      frameCount++;
      fpsAccumulator += dt;
      uiTick += dt;

      if (fpsAccumulator >= 0.5) {
        setFps(Math.round(frameCount / fpsAccumulator));
        frameCount = 0;
        fpsAccumulator = 0;
      }

      if (uiTick >= 0.12 && audio && audio.getIsPlaying()) {
        setCurrentTime(audio.getCurrentTime());
        uiTick = 0;
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [showToast]);

  // --- Scene & Parameter Actions ---
  const selectScene = useCallback((sceneId: SceneId) => {
    setState((prev) => ({
      ...prev,
      sceneId,
      sceneParams: getDefaultSceneParams(sceneId),
    }));
  }, []);

  const stepScene = useCallback((delta: number) => {
    setState((prev) => {
      const idx = SCENES.findIndex((s) => s.id === prev.sceneId);
      const next = SCENES[(idx + delta + SCENES.length) % SCENES.length];
      return {
        ...prev,
        sceneId: next.id,
        sceneParams: getDefaultSceneParams(next.id),
      };
    });
  }, []);

  const updateSceneParam = useCallback(
    <K extends keyof SceneParams>(key: K, value: SceneParams[K]) => {
      setState((prev) => ({
        ...prev,
        sceneParams: { ...prev.sceneParams, [key]: value },
      }));
    },
    [],
  );

  const randomizeScene = useCallback(() => {
    setState((prev) => {
      const def = SCENE_MAP[prev.sceneId];
      const nextParams: SceneParams = { ...prev.sceneParams };
      nextParams.mode = Math.floor(Math.random() * def.modes.length);
      for (const p of def.params) {
        nextParams[p.key] = Math.round(25 + Math.random() * 60);
      }
      return { ...prev, sceneParams: nextParams };
    });
  }, []);

  const resetScene = useCallback(() => {
    setState((prev) => ({
      ...prev,
      sceneParams: getDefaultSceneParams(prev.sceneId),
    }));
  }, []);

  const updateTune = useCallback(<K extends keyof TuneParams>(key: K, value: TuneParams[K]) => {
    setState((prev) => ({
      ...prev,
      tune: { ...prev.tune, [key]: value },
    }));
  }, []);

  const cyclePalette = useCallback(() => {
    setState((prev) => {
      const idx = allPalettes.findIndex((p) => p.id === prev.tune.paletteId);
      const next = allPalettes[(idx + 1) % allPalettes.length];
      return { ...prev, tune: { ...prev.tune, paletteId: next.id } };
    });
  }, [allPalettes]);

  const shuffleLook = useCallback(() => {
    const lensChoices: LensStyle[] = ['none', 'none', 'none', 'glassRibs', 'anamorphic', 'chromatic'];
    const randomScene = SCENES[Math.floor(Math.random() * (SCENES.length - 1))]; // exclude image-only unless image loaded
    const chosenScene = imageInfo && Math.random() < 0.18 ? SCENE_MAP.prismImage : randomScene;
    const randomPal = allPalettes[Math.floor(Math.random() * allPalettes.length)];
    const defParams = getDefaultSceneParams(chosenScene.id);
    defParams.mode = Math.floor(Math.random() * chosenScene.modes.length);
    for (const p of chosenScene.params) {
      defParams[p.key] = Math.round(28 + Math.random() * 54);
    }
    const lens = lensChoices[Math.floor(Math.random() * lensChoices.length)];
    const symChoices = [0, 0, 0, 1, 2, 4, 6, 8];

    setState((prev) => ({
      ...prev,
      sceneId: chosenScene.id,
      sceneParams: defParams,
      tune: {
        ...prev.tune,
        paletteId: randomPal.id,
      },
      fx: {
        ...prev.fx,
        trails: Math.round(15 + Math.random() * 45),
        heat: Math.round(12 + Math.random() * 38),
        chaos: Math.random() < 0.35 ? Math.round(10 + Math.random() * 35) : 0,
        symmetry: symChoices[Math.floor(Math.random() * symChoices.length)],
        tiles: 1,
        twist: Math.random() < 0.25 ? Math.round((Math.random() - 0.5) * 60) : 0,
        slice: 0,
        lensStyle: lens,
        lensAmount: lens === 'none' ? 0 : Math.round(20 + Math.random() * 35),
      },
    }));
    showToast(`Shuffled to ${chosenScene.name} (${randomPal.name})`);
  }, [allPalettes, imageInfo, showToast]);

  const updateFx = useCallback(<K extends keyof FxParams>(key: K, value: FxParams[K]) => {
    setState((prev) => ({
      ...prev,
      fx: { ...prev.fx, [key]: value },
    }));
  }, []);

  const clearFx = useCallback(() => {
    setState((prev) => ({
      ...prev,
      fx: getInitialState().fx,
    }));
    rendererRef.current?.clearTrails();
  }, []);

  const updateOverlay = useCallback(
    <K extends keyof ImageOverlayParams>(key: K, value: ImageOverlayParams[K]) => {
      setState((prev) => ({
        ...prev,
        imageOverlay: { ...prev.imageOverlay, [key]: value },
      }));
    },
    [],
  );

  const cycleAspect = useCallback(() => {
    setState((prev) => {
      const idx = ASPECTS.indexOf(prev.aspect);
      return { ...prev, aspect: ASPECTS[(idx + 1) % ASPECTS.length] };
    });
  }, []);

  // --- Audio & Image Loading ---
  const handleAudioFile = useCallback(
    async (file: File) => {
      const audio = audioRef.current;
      if (!audio) return;
      try {
        showToast(`Loading ${file.name}...`);
        const info = await audio.loadFile(file);
        setTrackInfo(info);
        setCurrentTime(0);
        audio.play();
        setIsPlaying(true);
        showToast(`Playing ${info.name}`);
      } catch (err) {
        if (err instanceof Error && err.message.includes('Superseded')) return;
        showToast('Could not decode that audio file.');
      }
    },
    [showToast],
  );

  const handleLoadDemo = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const info = audio.loadDemoGroove();
    setTrackInfo(info);
    setCurrentTime(0);
    audio.play();
    setIsPlaying(true);
    showToast('Playing built-in demo beat');
  }, [showToast]);

  const handleStartTabAudio = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      const info = await audio.startTabAudio();
      setTrackInfo(info);
      setCurrentTime(0);
      setIsPlaying(true);
      showToast('Connected to live tab / system audio');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        showToast('Audio sharing cancelled');
        return;
      }
      if (err instanceof Error && err.message.includes('Superseded')) return;
      showToast(err instanceof Error ? err.message : 'Could not start tab audio capture.');
    }
  }, [showToast]);

  const handleStartMicAudio = useCallback(
    async (deviceId?: string) => {
      const audio = audioRef.current;
      if (!audio) return;
      try {
        const info = await audio.startMicAudio(deviceId);
        setTrackInfo(info);
        setCurrentTime(0);
        setIsPlaying(true);
        void refreshAudioInputs();
        showToast(`Listening to ${info.name.replace(/^Live:\s*/i, '')}`);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'NotAllowedError') {
          showToast('Microphone permission denied');
          return;
        }
        if (err instanceof Error && err.message.includes('Superseded')) return;
        showToast(err instanceof Error ? err.message : 'Could not open microphone.');
      }
    },
    [refreshAudioInputs, showToast],
  );

  const handleUnloadAudio = useCallback(() => {
    audioRef.current?.unload();
    setTrackInfo(null);
    setIsPlaying(false);
    setCurrentTime(0);
  }, []);

  const handleImageFile = useCallback(
    (file: File) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        rendererRef.current?.setImage(img);
        const extracted = extractPaletteFromImage(img, 'Image Palette');
        setCustomPalette(extracted);
        setImageInfo((prev) => {
          if (prev) URL.revokeObjectURL(prev.url);
          return {
            name: file.name,
            url,
            width: img.naturalWidth,
            height: img.naturalHeight,
          };
        });
        setState((prev) => ({
          ...prev,
          tune: { ...prev.tune, paletteId: extracted.id },
          imageOverlay:
            prev.sceneId === 'prismImage'
              ? prev.imageOverlay
              : { ...prev.imageOverlay, enabled: true },
        }));
        showToast(`Attached ${file.name} and extracted palette`);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        showToast('Could not load that image file.');
      };
      img.src = url;
    },
    [showToast],
  );

  const handleClearImage = useCallback(() => {
    rendererRef.current?.setImage(null);
    setImageInfo((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
    setCustomPalette(null);
    setState((prev) => ({
      ...prev,
      tune:
        prev.tune.paletteId === 'custom-image'
          ? { ...prev.tune, paletteId: 'nocturne' }
          : prev.tune,
      imageOverlay: { ...prev.imageOverlay, enabled: false },
    }));
  }, []);

  // --- Capture & Recording ---
  const handleSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const name = SCENE_MAP[stateRef.current.sceneId].name;
    capturePngSnapshot(canvas, name);
    showToast('Saved PNG snapshot');
  }, [showToast]);

  const handleToggleRecord = useCallback(async () => {
    const canvas = canvasRef.current;
    const recorder = recorderRef.current;
    if (!canvas || !recorder) return;

    if (recorder.isRecording()) {
      const name = SCENE_MAP[stateRef.current.sceneId].name;
      await recorder.stop(name);
      setIsRecording(false);
      showToast('Saved video recording');
    } else {
      try {
        const audioStream = audioRef.current?.getMediaStream() ?? null;
        recorder.start(canvas, audioStream);
        setIsRecording(true);
        showToast('Recording live video and audio...');
      } catch {
        setIsRecording(false);
        showToast('Could not start video recording in this browser.');
      }
    }
  }, [showToast]);

  // --- Presets ---
  const handleSavePreset = useCallback(
    (name: string) => {
      const preset: Preset = {
        id: `user-${Date.now()}`,
        name,
        state: structuredClone(stateRef.current),
      };
      setUserPresets((prev) => [preset, ...prev]);
      showToast(`Saved preset "${name}"`);
    },
    [showToast],
  );

  const handleApplyPreset = useCallback(
    (preset: Preset) => {
      setState(structuredClone(preset.state));
      showToast(`Loaded "${preset.name}"`);
    },
    [showToast],
  );

  const handleDeletePreset = useCallback((id: string) => {
    setUserPresets((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleExportPresets = useCallback(() => {
    const blob = new Blob([JSON.stringify(userPresets, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'photism-local-presets.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Exported presets JSON');
  }, [userPresets, showToast]);

  const handleImportPresets = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const sanitized = sanitizePresetList(JSON.parse(text));
        if (sanitized.length === 0) throw new Error('No valid presets');
        setUserPresets((prev) => {
          const existing = new Set(prev.map((p) => p.id));
          const deduped = sanitized.map((p, idx) =>
            existing.has(p.id) ? { ...p, id: `${p.id}-${Date.now()}-${idx}` } : p,
          );
          return [...deduped, ...prev];
        });
        showToast(`Imported ${sanitized.length} presets`);
      } catch {
        showToast('Could not read presets JSON file.');
      }
    },
    [showToast],
  );

  // --- Keyboard Shortcuts ---
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || sceneBrowserOpen) return;

      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (inInput) return;

      const onInteractive =
        target &&
        (target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
          target.getAttribute('role') === 'slider');

      if (e.key === ' ') {
        if (onInteractive) return;
        e.preventDefault();
        const audio = audioRef.current;
        if (!audio) return;
        if (!trackInfo) {
          handleLoadDemo();
        } else if (trackInfo.kind === 'tab' || trackInfo.kind === 'mic') {
          showToast('Live audio active — click Stop audio to disconnect');
        } else {
          setIsPlaying(audio.togglePlay());
        }
      } else if (e.key === 'b' || e.key === 'B') {
        setSceneBrowserOpen(true);
      } else if (e.key === 'g' || e.key === 'G') {
        setDock((d) => (d === 'hidden' ? 'right' : 'hidden'));
      } else if (e.key === 'p' || e.key === 'P') {
        cyclePalette();
      } else if (e.key === 'x' || e.key === 'X') {
        shuffleLook();
      } else if (e.key === 'a' || e.key === 'A') {
        cycleAspect();
      } else if (e.key === 's' || e.key === 'S') {
        handleSnapshot();
      } else if (e.key === 'r' || e.key === 'R') {
        void handleToggleRecord();
      } else if (e.key === 'ArrowRight') {
        stepScene(1);
      } else if (e.key === 'ArrowLeft') {
        stepScene(-1);
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    cycleAspect,
    cyclePalette,
    handleLoadDemo,
    handleSnapshot,
    handleToggleRecord,
    sceneBrowserOpen,
    shuffleLook,
    showToast,
    stepScene,
    toggleFullscreen,
    trackInfo,
  ]);

  // --- Global Drag and Drop for Songs & Images ---
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    const firstAudio = files.find(
      (f) => f.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|flac|aac)$/i.test(f.name),
    );
    const firstImage = files.find(
      (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|avif|bmp)$/i.test(f.name),
    );
    if (firstAudio) void handleAudioFile(firstAudio);
    if (firstImage) handleImageFile(firstImage);
  };

  const activeSceneDef = SCENE_MAP[state.sceneId];

  return (
    <div
      className={`studio-shell ${dock === 'left' ? 'dock-left' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsDragOver(false);
        }
      }}
      onDrop={handleDrop}
    >
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleAudioFile(file);
          e.target.value = '';
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImageFile(file);
          e.target.value = '';
        }}
      />

      <main className={`stage-wrap ${chromeHidden ? 'chrome-hidden' : ''}`}>
        <canvas
          ref={canvasRef}
          className={`stage-canvas ${activeSceneDef.reactionDiffusion ? 'paintable' : ''}`}
          onDoubleClick={() => {
            if (!activeSceneDef.reactionDiffusion) {
              toggleFullscreen();
            }
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const rect = e.currentTarget.getBoundingClientRect();
            rendererRef.current?.setMouse(
              (e.clientX - rect.left) / Math.max(rect.width, 1),
              (e.clientY - rect.top) / Math.max(rect.height, 1),
              true,
            );
          }}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            rendererRef.current?.setMouse(
              (e.clientX - rect.left) / Math.max(rect.width, 1),
              (e.clientY - rect.top) / Math.max(rect.height, 1),
              e.buttons === 1,
            );
          }}
          onPointerUp={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            rendererRef.current?.setMouse(
              (e.clientX - rect.left) / Math.max(rect.width, 1),
              (e.clientY - rect.top) / Math.max(rect.height, 1),
              false,
            );
          }}
          onPointerCancel={() => {
            rendererRef.current?.setMouse(0.5, 0.5, false);
          }}
          onLostPointerCapture={() => {
            rendererRef.current?.setMouse(0.5, 0.5, false);
          }}
        />

        <header
          className="top-toolbar"
          onPointerEnter={() => {
            chromeHoveredRef.current = true;
            setChromeHidden(false);
          }}
          onPointerLeave={() => {
            chromeHoveredRef.current = false;
          }}
        >
          <span className="brand-mark">Visualizer</span>
          <span className="toolbar-divider" aria-hidden="true" />
          <div className="segmented" role="group" aria-label="Panel dock position">
            <button
              type="button"
              aria-pressed={dock === 'left'}
              onClick={() => setDock('left')}
            >
              Left
            </button>
            <button
              type="button"
              aria-pressed={dock === 'right'}
              onClick={() => setDock('right')}
            >
              Right
            </button>
            <button
              type="button"
              aria-pressed={dock === 'hidden'}
              onClick={() => setDock('hidden')}
            >
              Hide
            </button>
          </div>
          <span className="toolbar-divider toolbar-divider-fps" aria-hidden="true" />
          <span className="fps-readout tabular">{fps} fps</span>
          <button
            type="button"
            className={`dock-btn ${isFullscreen ? 'active' : ''}`}
            onClick={toggleFullscreen}
            title="Toggle fullscreen (F)"
          >
            {isFullscreen ? 'Exit full' : 'Fullscreen'}
          </button>
          {isRecording && <span className="rec-indicator">Recording</span>}
        </header>

        {toast && (
          <div className="toast-notice" role="status" aria-live="polite">
            {toast}
          </div>
        )}

        {isDragOver && (
          <div className="drop-overlay">
            <div className="drop-overlay-text">
              <h2>Drop song or image</h2>
              <p>Audio tracks play immediately; images extract a palette and attach to scenes.</p>
            </div>
          </div>
        )}

        <PlaybackDock
          scene={activeSceneDef}
          palette={activePalette}
          aspect={state.aspect}
          isRecording={isRecording}
          isFullscreen={isFullscreen}
          trackName={trackInfo?.name ?? null}
          sourceKind={trackInfo?.kind ?? null}
          peaks={trackInfo?.peaks ?? []}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={trackInfo?.duration ?? 0}
          onPrevScene={() => stepScene(-1)}
          onNextScene={() => stepScene(1)}
          onOpenScenes={() => setSceneBrowserOpen(true)}
          onCyclePalette={cyclePalette}
          onShuffle={shuffleLook}
          onCycleAspect={cycleAspect}
          onSnapshot={handleSnapshot}
          onToggleRecord={() => void handleToggleRecord()}
          onToggleFullscreen={toggleFullscreen}
          onTogglePlay={() => {
            if (!audioRef.current) return;
            setIsPlaying(audioRef.current.togglePlay());
          }}
          onSeek={(sec) => {
            audioRef.current?.seek(sec);
            setCurrentTime(sec);
          }}
          onPickAudio={() => audioInputRef.current?.click()}
          onLoadDemo={handleLoadDemo}
          onStartTabAudio={() => void handleStartTabAudio()}
          onStartMicAudio={() => void handleStartMicAudio(selectedMicId || undefined)}
          onUnloadAudio={handleUnloadAudio}
          onChromeHoverChange={(hovered) => {
            chromeHoveredRef.current = hovered;
            if (hovered) setChromeHidden(false);
          }}
        />
      </main>

      {dock !== 'hidden' && (
        <ControlPanel
          state={state}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          palettes={allPalettes}
          presets={allPresets}
          trackName={trackInfo?.name ?? null}
          sourceKind={trackInfo?.kind ?? null}
          audioInputs={audioInputs}
          selectedMicId={selectedMicId}
          imageInfo={imageInfo}
          onSelectScene={selectScene}
          onOpenSceneBrowser={() => setSceneBrowserOpen(true)}
          onUpdateSceneParam={updateSceneParam}
          onRandomizeScene={randomizeScene}
          onResetScene={resetScene}
          onRegrowMorphogen={() => rendererRef.current?.resetMorphogen()}
          onUpdateTune={updateTune}
          onRandomizeLook={shuffleLook}
          onUpdateFx={updateFx}
          onClearFx={clearFx}
          onUpdateOverlay={updateOverlay}
          onPickAudio={() => audioInputRef.current?.click()}
          onLoadDemo={handleLoadDemo}
          onStartTabAudio={() => void handleStartTabAudio()}
          onStartMicAudio={(id) => void handleStartMicAudio(id)}
          onSelectMicDevice={setSelectedMicId}
          onUnloadAudio={handleUnloadAudio}
          onPickImage={() => imageInputRef.current?.click()}
          onClearImage={handleClearImage}
          onApplyImagePalette={() => {
            if (customPalette) {
              updateTune('paletteId', customPalette.id);
              showToast('Applied extracted image palette');
            }
          }}
          onSavePreset={handleSavePreset}
          onApplyPreset={handleApplyPreset}
          onDeletePreset={handleDeletePreset}
          onExportPresets={handleExportPresets}
          onImportPresets={(file) => void handleImportPresets(file)}
        />
      )}

      <SceneBrowserDialog
        open={sceneBrowserOpen}
        currentSceneId={state.sceneId}
        onSelect={selectScene}
        onClose={() => setSceneBrowserOpen(false)}
      />
    </div>
  );
}

export default App;
