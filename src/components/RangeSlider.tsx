import { useId } from 'react';
import type { CSSProperties } from 'react';

interface RangeSliderProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: number;
  unit?: string;
  disabled?: boolean;
  formatValue?: (v: number) => string;
  onChange: (value: number) => void;
}

export function RangeSlider({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  defaultValue,
  unit = '',
  disabled = false,
  formatValue,
  onChange,
}: RangeSliderProps) {
  const id = useId();
  const display = formatValue ? formatValue(value) : `${value}${unit}`;

  const sliderStyle = {
    '--attr-min': min,
    '--attr-max': max,
    '--control-value': value,
  } as CSSProperties;

  return (
    <div className={`slider-field ${disabled ? 'disabled' : ''}`}>
      <div className="slider-header">
        <label className="slider-label" htmlFor={id}>
          {label}
        </label>
        <span className="slider-value tabular">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        className="studio-range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={display}
        style={sliderStyle}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => {
          if (!disabled && defaultValue !== undefined) {
            onChange(defaultValue);
          }
        }}
        title={!disabled && defaultValue !== undefined ? 'Double-click to reset' : undefined}
      />
    </div>
  );
}
