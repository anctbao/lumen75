import { useEffect, useMemo, useRef } from "react";
import type { Key, Rgb } from "@/lib/api";
import { toHex } from "@/lib/api";

const VIEW = { x: 30, y: 30, w: 600, h: 232 };
const SCALE = 2;

/** A small keyboard with no labels: just the keys' colours (unlit keys dark). For previews. */
export function MiniKeyboard({ keys, colours, className }: { keys: Key[]; colours: Map<number, Rgb> | Rgb[]; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const visible = useMemo(() => keys.filter((k) => k.rect[2] > 0), [keys]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.clearRect(0, 0, VIEW.w, VIEW.h);
    const isArr = Array.isArray(colours);
    for (const k of visible) {
      const [x1, y1, x2, y2] = k.rect;
      const c = isArr ? colours[k.index] : colours.get(k.index);
      const lit = c && (c[0] > 0 || c[1] > 0 || c[2] > 0);
      ctx.fillStyle = lit ? toHex(c) : "#262626";
      ctx.beginPath();
      ctx.roundRect(x1 - VIEW.x, y1 - VIEW.y, x2 - x1, y2 - y1, 4);
      ctx.fill();
    }
  }, [visible, colours]);

  return <canvas ref={ref} width={VIEW.w * SCALE} height={VIEW.h * SCALE} className={className} aria-hidden />;
}
