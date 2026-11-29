import Link from "next/link"
import { ArrowRight, ChartPieSlice } from "@phosphor-icons/react/ssr"

import { PAGE_CATEGORY_LABELS, type PageCategory } from "@/lib/page-categories"
import { DeltaChip } from "@/components/dashboard/delta-chip"

export type CategoryDatum = {
  category: PageCategory
  count: number
  priorCount: number
}

/** Three hues and a neutral tail, in that fixed order. Three is the ceiling a
 * set of marks that can touch on any side clears for colour-blind separation,
 * so the fourth category onward folds into the neutral rather than earning a
 * colour that would collide with one above it. */
const SLOTS = [
  { fill: "fill-cat-1", dot: "bg-cat-1" },
  { fill: "fill-cat-2", dot: "bg-cat-2" },
  { fill: "fill-cat-3", dot: "bg-cat-3" },
] as const
const REST = { fill: "fill-cat-rest", dot: "bg-cat-rest" } as const

const RADIUS = 10
const HEX_WIDTH = Math.sqrt(3) * RADIUS
const ROW_STEP = 1.5 * RADIUS
/** Leaves roughly two units of surface between neighbours, which is the gap
 * that separates adjacent fills without drawing a border around each one. */
const CELL_SCALE = 0.93

const MIN_COLUMNS = 12
const MAX_COLUMNS = 24
const MIN_ROWS = 6
const MAX_ROWS = 14
/** The blob should read as a shape sitting in a field, not as a few cells
 * lost in one, so the field is sized to about three times the data. Both
 * axes scale with it, which keeps the block near 1.8:1 at any volume. */
const FIELD_RATIO = 3
const MIN_FIELD = 60
/** The most changes one cell each can carry before cells start doubling up. */
const CAPACITY = Math.floor((MAX_COLUMNS * MAX_ROWS) / FIELD_RATIO)

function clamp(value: number, low: number, high: number) {
  return Math.min(high, Math.max(low, value))
}

const HEX_POINTS = [30, 90, 150, 210, 270, 330]
  .map((degrees) => {
    const radians = (degrees * Math.PI) / 180
    const r = RADIUS * CELL_SCALE
    return `${(r * Math.cos(radians)).toFixed(2)},${(r * Math.sin(radians)).toFixed(2)}`
  })
  .join(" ")

type Segment = {
  key: string
  label: string
  count: number
  priorCount: number
  style: { fill: string; dot: string }
}

/** Keeps the top three as themselves and sums whatever is left into one row,
 * so a workspace watching all eight page kinds still reads at a glance. */
function toSegments(data: CategoryDatum[]): Segment[] {
  const ranked = data.filter((row) => row.count > 0)
  const leading = ranked.slice(0, SLOTS.length).map((row, index) => ({
    key: row.category,
    label: PAGE_CATEGORY_LABELS[row.category],
    count: row.count,
    priorCount: row.priorCount,
    style: SLOTS[index],
  }))

  const tail = ranked.slice(SLOTS.length)
  if (tail.length === 0) return leading

  return [
    ...leading,
    {
      key: "rest",
      label: `${tail.length} other ${tail.length === 1 ? "category" : "categories"}`,
      count: tail.reduce((sum, row) => sum + row.count, 0),
      priorCount: tail.reduce((sum, row) => sum + row.priorCount, 0),
      style: REST,
    },
  ]
}

/** Largest remainder, so the cells handed out always add back up to the cells
 * drawn. Rounding each share on its own loses or invents a cell, and in a
 * chart whose whole claim is "each cell is one change" that is a lie. */
function apportion(counts: number[], total: number, cells: number): number[] {
  if (total === 0) return counts.map(() => 0)

  const exact = counts.map((count) => (count / total) * cells)
  const floors = exact.map(Math.floor)
  let remaining = cells - floors.reduce((sum, value) => sum + value, 0)

  const order = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction)

  for (const { index } of order) {
    if (remaining <= 0) break
    floors[index] += 1
    remaining -= 1
  }
  return floors
}

/** Every cell of a field `rows` deep, with where it sits and how far out from
 * the middle it is — the blob grows outward from there. */
function buildField(columns: number, rows: number) {
  const centerX = (columns * HEX_WIDTH) / 2
  const centerY = ((rows - 1) * ROW_STEP + 2 * RADIUS) / 2

  return Array.from({ length: rows * columns }, (_, index) => {
    const row = Math.floor(index / columns)
    const column = index % columns
    const x = HEX_WIDTH / 2 + column * HEX_WIDTH + (row % 2 === 1 ? HEX_WIDTH / 2 : 0)
    const y = RADIUS + row * ROW_STEP
    return {
      x,
      y,
      distance: Math.hypot(x - centerX, y - centerY),
      // Measured clockwise from twelve o'clock, so the first category starts
      // at the top of the blob rather than at its right edge.
      angle: (Math.atan2(x - centerX, centerY - y) + 2 * Math.PI) % (2 * Math.PI),
    }
  })
}

export function CategoryWaffle({ data }: { data: CategoryDatum[] }) {
  const segments = toSegments(data)
  const total = segments.reduce((sum, segment) => sum + segment.count, 0)

  // Past the largest field a cell has to stand for more than one change.
  // The caption says which it is.
  const perCell = Math.max(1, Math.ceil(total / CAPACITY))
  const cellTotal = perCell === 1 ? total : Math.ceil(total / perCell)
  const cellsPerSegment =
    perCell === 1
      ? segments.map((segment) => segment.count)
      : apportion(
          segments.map((segment) => segment.count),
          total,
          cellTotal
        )

  const fieldCells = Math.max(cellTotal * FIELD_RATIO, MIN_FIELD)
  const columns = clamp(
    Math.round(Math.sqrt(fieldCells * 1.7)),
    MIN_COLUMNS,
    MAX_COLUMNS
  )
  const rows = clamp(Math.ceil(fieldCells / columns), MIN_ROWS, MAX_ROWS)
  const field = buildField(columns, rows)

  // The blob is the innermost `cellTotal` cells, then re-sorted by angle so
  // each category lands as one contiguous wedge instead of a scatter. The
  // unfilled cells around it are the field, not a category of their own.
  const blob = [...field.keys()]
    .sort((a, b) => field[a].distance - field[b].distance)
    .slice(0, cellTotal)
    .sort(
      (a, b) =>
        field[a].angle - field[b].angle || field[a].distance - field[b].distance
    )

  const starts = cellsPerSegment.map((_, index) =>
    cellsPerSegment.slice(0, index).reduce((sum, count) => sum + count, 0)
  )
  const filled = segments.map((segment, index) => ({
    segment,
    cells: blob.slice(starts[index], starts[index] + cellsPerSegment[index]),
  }))
  const blobCells = new Set(blob)

  const viewWidth = columns * HEX_WIDTH + HEX_WIDTH / 2
  const viewHeight = (rows - 1) * ROW_STEP + 2 * RADIUS

  return (
    <section className="flex flex-col rounded-2xl border border-border bg-card shadow-card">
      <header className="flex items-center justify-between gap-3 p-5 pb-4">
        <h2 className="flex items-center gap-2 text-[15px] leading-5 font-semibold tracking-[-0.016em]">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <ChartPieSlice className="size-3.5" />
          </span>
          Where the movement is
        </h2>
        <Link
          href="/notifications"
          className="group inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          View log
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </header>

      <div className="flex flex-col gap-4 px-5">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-[1.75rem] leading-8 font-semibold tracking-[-0.03em] tabular-nums">
            {total}
          </span>
          <span className="text-[13px] leading-5 text-muted-foreground">
            {total === 1 ? "change" : "changes"} in the last 7 days
            {/* The scale only means something once there is something on the
                field, so an empty week is spared the explanation. */}
            {total > 0 &&
              `. Each cell is ${perCell === 1 ? "1 change" : `${perCell} changes`}`}
            .
          </span>
        </p>

        <svg
          viewBox={`0 0 ${viewWidth.toFixed(1)} ${viewHeight.toFixed(1)}`}
          role="img"
          aria-label={`${total} changes in the last 7 days, split by the kind of page that moved. The breakdown follows below.`}
          className="w-full"
        >
          <g className="fill-cat-empty">
            {field.map((cell, index) =>
              blobCells.has(index) ? null : (
                <polygon
                  key={index}
                  points={HEX_POINTS}
                  transform={`translate(${cell.x.toFixed(2)} ${cell.y.toFixed(2)})`}
                />
              )
            )}
          </g>

          {filled.map(({ segment, cells }) => (
            <g key={segment.key} className={segment.style.fill}>
              <title>
                {`${segment.label}: ${segment.count} of ${total} changes (${Math.round((segment.count / total) * 100)}%)`}
              </title>
              {cells.map((index) => (
                <polygon
                  key={index}
                  points={HEX_POINTS}
                  transform={`translate(${field[index].x.toFixed(2)} ${field[index].y.toFixed(2)})`}
                />
              ))}
            </g>
          ))}
        </svg>
      </div>

      {/* The legend is also the table view: every slice keeps its name and its
          count in text, so nothing here is readable only by its colour. */}
      <ul className="mt-5 flex flex-col divide-y divide-border border-t border-border">
        {segments.length === 0 ? (
          <li className="px-5 py-4 text-sm text-muted-foreground">
            No changes in the last 7 days.
          </li>
        ) : (
          segments.map((segment) => (
            <li
              key={segment.key}
              className="flex items-center gap-3 px-5 py-2.5 text-sm"
            >
              <span
                aria-hidden
                className={`size-2 shrink-0 rounded-full ${segment.style.dot}`}
              />
              <span className="min-w-0 flex-1 truncate">{segment.label}</span>
              <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                {Math.round((segment.count / total) * 100)}%
              </span>
              <DeltaChip
                value={segment.count - segment.priorCount}
                tone="watch"
                badge
                className="w-[70px] shrink-0 justify-end"
              />
              <span className="w-8 shrink-0 text-right font-medium tabular-nums">
                {segment.count}
              </span>
            </li>
          ))
        )}
      </ul>
    </section>
  )
}
