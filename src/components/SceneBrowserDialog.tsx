import { useEffect, useMemo, useRef, useState } from 'react';
import { SCENES } from '../data/scenes';
import type { SceneCategory, SceneId } from '../types';

interface SceneBrowserDialogProps {
  open: boolean;
  currentSceneId: SceneId;
  onSelect: (sceneId: SceneId) => void;
  onClose: () => void;
}

const CATEGORIES: { id: SceneCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'fractals', label: 'Fractals' },
  { id: 'fluid', label: 'Fluid' },
  { id: 'zooms', label: 'Zooms' },
  { id: 'geometry', label: 'Geometry' },
  { id: 'cosmos', label: 'Cosmos' },
  { id: 'image', label: 'Image' },
];

const CATEGORY_LABELS: Record<Exclude<SceneCategory, 'all'>, string> = {
  fractals: 'Fractals',
  fluid: 'Fluid and smoke',
  zooms: 'Endless zooms',
  geometry: 'Geometry',
  cosmos: 'Cosmos and light',
  image: 'Image lab',
};

export function SceneBrowserDialog({
  open,
  currentSceneId,
  onSelect,
  onClose,
}: SceneBrowserDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SceneCategory>('all');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      searchInputRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback click-outside dismissal where native `closedby` is unsupported (Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SCENES.filter((scene) => {
      if (category !== 'all' && scene.category !== category) return false;
      if (!q) return true;
      return (
        scene.name.toLowerCase().includes(q) ||
        scene.summary.toLowerCase().includes(q) ||
        scene.modes.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  return (
    <dialog
      ref={dialogRef}
      className="scene-dialog"
      aria-labelledby="scene-browser-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = '';
        }
        onClose();
      }}
    >
      <div className="dialog-head">
        <h1 id="scene-browser-title">Scenes ({SCENES.length})</h1>
        <form method="dialog">
          <button type="submit" className="btn-secondary">
            Close
          </button>
        </form>
      </div>

      <div className="dialog-filters">
        <input
          ref={searchInputRef}
          type="search"
          className="text-input dialog-search"
          placeholder="Search scenes or modes..."
          aria-label="Search scenes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="segmented" role="group" aria-label="Filter by category">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              aria-pressed={category === cat.id}
              onClick={() => setCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      <div className="scene-grid-scroll">
        <div className="scene-grid">
          {filtered.map((scene) => (
            <button
              key={scene.id}
              type="button"
              className="scene-card"
              aria-pressed={scene.id === currentSceneId}
              onClick={() => {
                onSelect(scene.id);
                onClose();
              }}
            >
              <span className="scene-card-thumb-wrap">
                <img
                  className="scene-card-thumb"
                  src={`./previews/${scene.id}.webp`}
                  alt={`${scene.name} scene example`}
                  width={480}
                  height={270}
                  decoding="async"
                />
              </span>
              <span className="scene-card-body">
                <span className="scene-card-name">{scene.name}</span>
                <span className="scene-card-cat">
                  {CATEGORY_LABELS[scene.category]} · {scene.modes.length} modes
                </span>
                <span className="scene-card-desc">{scene.summary}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}
