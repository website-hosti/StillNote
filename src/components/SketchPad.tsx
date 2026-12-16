import React, { useEffect, useRef, useState } from 'react';
import { Eraser, RotateCcw, Trash2 } from 'lucide-react';

interface SketchPadProps {
  onSave: (dataUrl: string) => void;
  onCancel: () => void;
}

const INK_COLORS = [
  { label: 'Charcoal', value: '#111827' },
  { label: 'Teal', value: '#0F766E' },
  { label: 'Cobalt', value: '#2563EB' },
  { label: 'Amber', value: '#D97706' },
];

const STROKE_SIZES = [
  { label: 'Fine', width: 2 },
  { label: 'Medium', width: 4.5 },
  { label: 'Marker', width: 9 },
];

export const SketchPad: React.FC<SketchPadProps> = ({ onSave, onCancel }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [inkColor, setInkColor] = useState('#111827');
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [isErasing, setIsErasing] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasStrokes, setHasStrokes] = useState(false);
  const historyRef = useRef<ImageData[]>([]);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
  }, []);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCanvasPoint(e);
    lastPointRef.current = pt;
    setIsDrawing(true);

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (isErasing ? 16 : strokeWidth) / 2, 0, Math.PI * 2);
    ctx.fillStyle = isErasing ? '#FFFFFF' : inkColor;
    ctx.fill();
    setHasStrokes(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCanvasPoint(e);
    const prev = lastPointRef.current || pt;

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = isErasing ? '#FFFFFF' : inkColor;
    ctx.lineWidth = isErasing ? 16 : strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    lastPointRef.current = pt;
    setHasStrokes(true);
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    lastPointRef.current = null;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      if (historyRef.current.length > 25) {
        historyRef.current.shift();
      }
    }
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || historyRef.current.length <= 1) return;
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    ctx.putImageData(prev, 0, 0);
    setHasStrokes(historyRef.current.length > 1);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
    setHasStrokes(false);
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStrokes) return;
    onSave(canvas.toDataURL('image/png'));
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5" role="group" aria-label="Ink colors">
            {INK_COLORS.map((c) => {
              const active = !isErasing && inkColor === c.value;
              return (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => {
                    setInkColor(c.value);
                    setIsErasing(false);
                  }}
                  aria-label={c.label}
                  title={c.label}
                  className={`w-6 h-6 rounded-full border transition-transform ${
                    active ? 'ring-2 ring-offset-1 ring-slate-900 scale-105' : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              );
            })}
          </div>

          <span className="h-4 w-px bg-slate-200" aria-hidden="true" />

          <div className="flex items-center gap-1" role="group" aria-label="Brush size">
            {STROKE_SIZES.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  setStrokeWidth(s.width);
                  setIsErasing(false);
                }}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors ${
                  !isErasing && strokeWidth === s.width
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsErasing((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
              isErasing
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Eraser</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            title="Undo stroke"
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 text-slate-600 hover:text-slate-900 rounded-md"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={handleClear}
            title="Clear canvas"
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 text-slate-600 hover:text-red-600 rounded-md"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={680}
        height={320}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full h-auto bg-white border border-slate-200 rounded-lg cursor-crosshair touch-none block"
      />

      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-xs text-slate-500">Draw freely with mouse, trackpad, or touch</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!hasStrokes}
            className="px-3.5 py-1.5 text-xs font-medium bg-[#0F766E] text-white rounded-lg hover:bg-[#0D655E] disabled:opacity-40 transition-colors"
          >
            Attach Drawing
          </button>
        </div>
      </div>
    </div>
  );
};
