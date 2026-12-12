import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/utils";
import type { Key } from "@/lib/api";

export interface KeyLook {
  /** Keycap fill colour (CSS). */
  fill?: string;
  /** Small second line, e.g. what a key is remapped to. */
  sub?: string;
  tone?: "changed" | "off";
}

interface Props {
  keys: Key[];
  selected: Set<number>;
  onKey?: (index: number, additive: boolean) => void;
  /**
   * Hold and drag selection: pressing a key starts a sweep that selects every key the pointer
   * passes over (with Ctrl/Shift, added to the selection; starting on a selected key with
   * Ctrl/Shift takes keys out instead). Replaces `onKey` when given.
   */
  onSelect?: (next: Set<number>) => void;
  look?: (index: number) => KeyLook;
  /** Keys that can't be selected on this page. */
  disabled?: (index: number) => boolean;
  /** Disable per-key CSS color transitions when streaming live frames. */
  live?: boolean;
}

const VIEW = { x: 22, y: 22, w: 616, h: 247 };
const KNOB = { cx: 617, cy: 43, r: 12 };
const STROKE_TEXT_STYLE = { paintOrder: "stroke", stroke: "rgba(0,0,0,.55)", strokeWidth: 2 } as const;

interface KeyCapProps {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  fill?: string;
  sub?: string;
  tone?: "changed" | "off";
  sel: boolean;
  off?: boolean;
  live?: boolean;
  interactive: boolean;
  sweepMode: boolean;
  onClickKey?: (index: number, e: React.MouseEvent) => void;
  onDownKey?: (index: number, e: React.PointerEvent) => void;
  onEnterKey?: (index: number) => void;
}

const KeyCap = memo(function KeyCap({
  index,
  x,
  y,
  w,
  h,
  label,
  fill,
  sub,
  tone,
  sel,
  off,
  live,
  interactive,
  sweepMode,
  onClickKey,
  onDownKey,
  onEnterKey,
}: KeyCapProps) {
  return (
    <g
      role="button"
      aria-pressed={sel}
      aria-label={label}
      className={cn("group", off ? "cursor-not-allowed opacity-40" : "cursor-pointer")}
      onClick={!off && interactive && !sweepMode ? (e) => onClickKey?.(index, e) : undefined}
      onPointerDown={!off && interactive && sweepMode ? (e) => onDownKey?.(index, e) : undefined}
      onPointerEnter={!off && interactive && sweepMode ? () => onEnterKey?.(index) : undefined}
    >
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={5}
        fill={fill}
        className={cn(
          "stroke-[1.2]",
          !live && "transition-colors",
          !fill && "fill-neutral-800",
          tone === "changed" && !fill && "fill-amber-900/70",
          tone === "off" && !fill && "fill-red-950",
          sel ? "stroke-white stroke-2" : "stroke-neutral-700 group-hover:stroke-neutral-400",
        )}
      />
      <text
        x={x + w / 2}
        y={y + (sub ? h / 2 - 3 : h / 2 + 1)}
        textAnchor="middle"
        dominantBaseline="middle"
        className={cn("pointer-events-none text-[8.5px]", tone === "off" ? "fill-red-300" : "fill-neutral-100")}
        style={fill ? STROKE_TEXT_STYLE : undefined}
      >
        {label}
      </text>
      {sub && (
        <text
          x={x + w / 2}
          y={y + h / 2 + 8}
          textAnchor="middle"
          dominantBaseline="middle"
          className="pointer-events-none fill-amber-200 text-[6px]"
        >
          {sub}
        </text>
      )}
    </g>
  );
});

/** The F75 drawn on a 75% grid. Click selects; Ctrl/Shift-click adds; with `onSelect`, drag to sweep. */
export function Keyboard({ keys, selected, onKey, onSelect, look, disabled, live }: Props) {
  const knob = useMemo(() => keys.find((k) => k.name === "knob"), [keys]);
  const visibleKeys = useMemo(() => keys.filter((k) => k.rect[2] > 0), [keys]);
  const sweep = useRef<{ next: Set<number>; remove: boolean } | null>(null);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const onKeyRef = useRef(onKey);
  onKeyRef.current = onKey;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    const end = () => (sweep.current = null);
    window.addEventListener("pointerup", end);
    window.addEventListener("blur", end);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("blur", end);
    };
  }, []);

  const handleClick = useCallback((index: number, e: React.MouseEvent) => {
    onKeyRef.current?.(index, e.ctrlKey || e.shiftKey || e.metaKey);
  }, []);

  const handleDown = useCallback((index: number, e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const additive = e.ctrlKey || e.shiftKey || e.metaKey;
    const cur = selectedRef.current;
    const remove = additive && cur.has(index);
    const next = new Set(additive ? cur : []);
    if (remove) next.delete(index);
    else next.add(index);
    sweep.current = { next, remove };
    onSelectRef.current?.(new Set(next));
  }, []);

  const handleEnter = useCallback((index: number) => {
    const s = sweep.current;
    if (!s || s.next.has(index) !== s.remove) return;
    if (s.remove) s.next.delete(index);
    else s.next.add(index);
    onSelectRef.current?.(new Set(s.next));
  }, []);

  const sweepMode = Boolean(onSelect);
  const interactive = Boolean(onSelect || onKey);

  return (
    <svg viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} className="w-full select-none" role="group" aria-label="Keyboard">
      <rect x={VIEW.x} y={VIEW.y} width={VIEW.w} height={VIEW.h} rx={12} className="fill-neutral-950 stroke-neutral-800" />
      {visibleKeys.map((k) => {
        const [x1, y1, x2, y2] = k.rect;
        const l = look?.(k.index) ?? {};
        return (
          <KeyCap
            key={k.index}
            index={k.index}
            x={x1}
            y={y1}
            w={x2 - x1}
            h={y2 - y1}
            label={k.label}
            fill={l.fill}
            sub={l.sub}
            tone={l.tone}
            sel={selected.has(k.index)}
            off={disabled?.(k.index)}
            live={live}
            interactive={interactive}
            sweepMode={sweepMode}
            onClickKey={handleClick}
            onDownKey={handleDown}
            onEnterKey={handleEnter}
          />
        );
      })}
      {knob && (
        <g
          role="button"
          aria-label="Knob"
          className={cn("group", disabled?.(knob.index) ? "cursor-not-allowed opacity-40" : "cursor-pointer")}
          onClick={!disabled?.(knob.index) && interactive && !sweepMode ? (e) => handleClick(knob.index, e) : undefined}
          onPointerDown={!disabled?.(knob.index) && interactive && sweepMode ? (e) => handleDown(knob.index, e) : undefined}
          onPointerEnter={!disabled?.(knob.index) && interactive && sweepMode ? () => handleEnter(knob.index) : undefined}
        >
          <circle
            {...KNOB}
            fill={look?.(knob.index).fill}
            className={cn(
              !look?.(knob.index).fill && "fill-neutral-700",
              selected.has(knob.index) ? "stroke-white stroke-2" : "stroke-neutral-500 group-hover:stroke-neutral-300",
            )}
          />
          <circle cx={KNOB.cx} cy={KNOB.cy - 7} r={1.6} className="pointer-events-none fill-neutral-300" />
        </g>
      )}
    </svg>
  );
}
