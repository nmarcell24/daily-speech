import type { PointerEvent } from "react";
import styles from "./ScoreChart.module.css";

export type ChartPoint = { value: number | null; scale: string | null };

type Dot = { x: number; y: number };

const MARGIN = { top: 8, bottom: 8, right: 8 };

/** Splits the line where a value is missing or where the scores stop being comparable. */
function toLines(points: ChartPoint[], place: (index: number, value: number) => Dot): Dot[][] {
  const lines: Dot[][] = [];
  points.forEach(({ value, scale }, index) => {
    if (value === null) return;
    const before = points[index - 1];
    const connected = before && before.value !== null && before.scale === scale;
    if (!connected) lines.push([]);
    lines.at(-1)?.push(place(index, value));
  });
  return lines;
}

type Props = {
  points: ChartPoint[];
  selected: number;
  onSelect: (index: number) => void;
  width: number;
  height: number;
  /** Numbers on the axis need room, which the small charts do not have. */
  labelled?: boolean;
};

/** Decorative for screen readers: the same numbers are in the table below the charts. */
export function ScoreChart({ points, selected, onSelect, width, height, labelled }: Props) {
  const left = labelled ? 30 : 6;
  const step = (width - left - MARGIN.right) / Math.max(1, points.length - 1);
  const x = (index: number) =>
    points.length === 1 ? (left + width - MARGIN.right) / 2 : left + index * step;
  const y = (value: number) =>
    MARGIN.top + (1 - value / 100) * (height - MARGIN.top - MARGIN.bottom);

  const lines = toLines(points, (index, value) => ({ x: x(index), y: y(value) }));
  const changes = points.flatMap(({ scale }, index) =>
    index > 0 && scale !== points[index - 1]?.scale ? [x(index) - step / 2] : [],
  );
  const value = points[selected]?.value ?? null;

  function select(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - box.left) / box.width) * width;
    const index = Math.round((position - left) / step);
    onSelect(Math.min(points.length - 1, Math.max(0, index)));
  }

  return (
    <svg
      className={styles.chart}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      onPointerDown={select}
      onPointerMove={select}
    >
      {[0, 50, 100].map((mark) => (
        <g key={mark}>
          <line className={styles.grid} x1={left} x2={width} y1={y(mark)} y2={y(mark)} />
          {labelled && (
            <text className={styles.mark} x={left - 6} y={y(mark)} dy="0.35em">
              {mark}
            </text>
          )}
        </g>
      ))}
      {changes.map((at) => (
        <line key={at} className={styles.change} x1={at} x2={at} y1={0} y2={height} />
      ))}
      <line className={styles.cursor} x1={x(selected)} x2={x(selected)} y1={0} y2={height} />
      {lines.map((line) => {
        const [first] = line;
        if (!first) return null;
        return line.length === 1 ? (
          <circle key={first.x} className={styles.dot} cx={first.x} cy={first.y} r={3} />
        ) : (
          <polyline
            key={first.x}
            className={styles.line}
            points={line.map((dot) => `${dot.x.toFixed(1)},${dot.y.toFixed(1)}`).join(" ")}
          />
        );
      })}
      {value !== null && (
        <circle className={styles.selected} cx={x(selected)} cy={y(value)} r={5} />
      )}
    </svg>
  );
}
