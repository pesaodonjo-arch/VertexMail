"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";

const OUTPUT_SIZE = 384;
const MAX_ZOOM = 4;

/**
 * Crop-and-zoom step shown after picking a photo.
 *  - drag to move, slider / +- buttons / pinch / mouse wheel to zoom
 *  - the circle is exactly what ends up as the profile picture
 * Hands back a square JPEG (OUTPUT_SIZE px) of whatever is inside the circle.
 */
export function AvatarCropper({
  file,
  onCancel,
  onDone,
}: {
  file: File;
  onCancel: () => void;
  onDone: (blob: Blob) => void;
}) {
  const [view, setView] = useState(280); // on-screen size of the square crop area (px)
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 }); // top-left of the image inside the crop area
  const [busy, setBusy] = useState(false);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);

  // Size the crop area to the screen.
  useEffect(() => {
    setView(Math.max(200, Math.min(320, window.innerWidth - 72)));
  }, []);

  // Load the picked file.
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => setImg(el);
    el.onerror = () => setError("That image type isn't supported. Try a JPG or PNG.");
    el.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Start centred, fully covering the circle.
  useEffect(() => {
    if (!img) return;
    const s = view / Math.min(img.naturalWidth, img.naturalHeight);
    setZoom(1);
    setPos({ x: (view - img.naturalWidth * s) / 2, y: (view - img.naturalHeight * s) / 2 });
  }, [img, view]);

  const scaleFor = (z: number) => (img ? (view / Math.min(img.naturalWidth, img.naturalHeight)) * z : 1);

  /** Keep the image covering the whole crop area (no empty edges). */
  const clamp = (x: number, y: number, z: number) => {
    if (!img) return { x, y };
    const s = scaleFor(z);
    const minX = view - img.naturalWidth * s;
    const minY = view - img.naturalHeight * s;
    return { x: Math.min(0, Math.max(minX, x)), y: Math.min(0, Math.max(minY, y)) };
  };

  /** Change zoom while keeping the centre of the crop area fixed. */
  const applyZoom = (next: number) => {
    if (!img) return;
    const z = Math.min(MAX_ZOOM, Math.max(1, next));
    const oldS = scaleFor(zoom);
    const newS = scaleFor(z);
    const cx = (view / 2 - pos.x) / oldS;
    const cy = (view / 2 - pos.y) / oldS;
    setZoom(z);
    setPos(clamp(view / 2 - cx * newS, view / 2 - cy * newS, z));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchStart.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size === 2 && pinchStart.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      applyZoom(pinchStart.current.zoom * (dist / pinchStart.current.dist));
    } else if (pointers.current.size === 1) {
      setPos((p) => clamp(p.x + (e.clientX - prev.x), p.y + (e.clientY - prev.y), zoom));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
  };

  async function save() {
    if (!img) return;
    setBusy(true);
    const s = scaleFor(zoom);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff"; // transparent PNGs get a white background (JPEG has no alpha)
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    ctx.drawImage(img, -pos.x / s, -pos.y / s, view / s, view / s, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    canvas.toBlob(
      (blob) => {
        setBusy(false);
        if (blob) onDone(blob);
        else setError("Couldn't process that image.");
      },
      "image/jpeg",
      0.88
    );
  }

  const s = scaleFor(zoom);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-ink-200 bg-white p-5 shadow-panel">
        <h2 className="font-display text-lg font-bold text-ink-900">Adjust your photo</h2>
        <p className="mt-0.5 text-sm text-ink-500">Drag to move. Pinch or use the slider to zoom.</p>

        {error ? (
          <p className="mt-6 text-sm text-accent-rose">{error}</p>
        ) : (
          <>
            <div
              className="relative mx-auto mt-4 select-none overflow-hidden rounded-xl bg-ink-100"
              style={{ width: view, height: view, touchAction: "none", cursor: "grab" }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onWheel={(e) => applyZoom(zoom * (e.deltaY < 0 ? 1.08 : 0.93))}
            >
              {img && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={img.src}
                  alt=""
                  draggable={false}
                  style={{
                    position: "absolute",
                    left: pos.x,
                    top: pos.y,
                    width: img.naturalWidth * s,
                    height: img.naturalHeight * s,
                    maxWidth: "none",
                    pointerEvents: "none",
                  }}
                />
              )}
              {/* Circle guide: everything outside it is dimmed. */}
              <div
                className="pointer-events-none absolute inset-0 rounded-full"
                style={{ boxShadow: "0 0 0 9999px rgba(0,0,0,0.5)", border: "2px solid rgba(255,255,255,0.9)" }}
              />
            </div>

            <div className="mt-4 flex items-center gap-3">
              <button type="button" aria-label="Zoom out" onClick={() => applyZoom(zoom - 0.25)} className="rounded-full p-2 text-ink-600 hover:bg-ink-100">
                <Minus size={18} />
              </button>
              <input
                type="range"
                min={1}
                max={MAX_ZOOM}
                step={0.01}
                value={zoom}
                onChange={(e) => applyZoom(parseFloat(e.target.value))}
                aria-label="Zoom"
                className="h-2 flex-1 accent-brand-600"
              />
              <button type="button" aria-label="Zoom in" onClick={() => applyZoom(zoom + 0.25)} className="rounded-full p-2 text-ink-600 hover:bg-ink-100">
                <Plus size={18} />
              </button>
            </div>
          </>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>Cancel</Button>
          {!error && (
            <Button type="button" onClick={() => void save()} disabled={!img || busy}>
              {busy ? "Working…" : "Use photo"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
