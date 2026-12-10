/**
 * Hides static things that are off screen. Phaser draws every visible object each frame, even
 * outside the camera, so a map rim of hundreds of pines costs as much off screen as on it
 * (measured: ~45% of the frame in software rendering for ~1,000 sprites with ~60 on screen).
 *
 * Items are sorted once into a coarse grid by their bounds; each frame the culler shows only the
 * cells that touch the view (plus a margin) and does nothing until the view enters another cell.
 * For things that never move. Pure: works on plain interfaces, no Phaser.
 */

export interface Cullable {
  setVisible(visible: boolean): unknown;
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export class CellCuller<T extends Cullable = Cullable> {
  private readonly cells = new Map<number, T[]>();
  private readonly cols: number;
  /** The cell range shown now, or null before the first update. */
  private shown: { c0: number; c1: number; r0: number; r1: number } | null = null;

  constructor(
    worldWidth: number,
    private readonly cellSize: number,
    /** Extra room around the view (px), so things never pop in at the edge (camera shake too). */
    private readonly margin: number,
  ) {
    // Things may stick out past the world's edge (the rim), so leave room for a cell either side.
    this.cols = Math.ceil(worldWidth / cellSize) + 3;
  }

  /** Register an item by its bounds; it lands in every cell it overlaps. Starts hidden. */
  add(item: T, b: Bounds): void {
    const c0 = this.cell(b.x);
    const c1 = this.cell(b.x + b.width);
    const r0 = this.cell(b.y);
    const r1 = this.cell(b.y + b.height);
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const k = this.key(c, r);
        let list = this.cells.get(k);
        if (!list) this.cells.set(k, (list = []));
        list.push(item);
      }
    item.setVisible(false);
    // Hide what is shown now, so the next update starts from nothing and redraws everything.
    if (this.shown) this.each(this.shown, (it) => it.setVisible(false));
    this.shown = null;
  }

  /** Show what touches the view, hide the rest. Cheap when the view stays inside the same cells. */
  update(view: Bounds): void {
    const next = {
      c0: this.cell(view.x - this.margin),
      c1: this.cell(view.x + view.width + this.margin),
      r0: this.cell(view.y - this.margin),
      r1: this.cell(view.y + view.height + this.margin),
    };
    const prev = this.shown;
    if (prev && prev.c0 === next.c0 && prev.c1 === next.c1 && prev.r0 === next.r0 && prev.r1 === next.r1)
      return;
    // Hide the old range, then show the new one: an item in both (or in several cells) ends up shown.
    if (prev) this.each(prev, (item) => item.setVisible(false));
    this.each(next, (item) => item.setVisible(true));
    this.shown = next;
  }

  private each(range: { c0: number; c1: number; r0: number; r1: number }, fn: (item: T) => void): void {
    for (let r = range.r0; r <= range.r1; r++)
      for (let c = range.c0; c <= range.c1; c++) this.cells.get(this.key(c, r))?.forEach(fn);
  }

  private cell(v: number): number {
    return Math.floor(v / this.cellSize);
  }

  private key(c: number, r: number): number {
    // Shift by one so the cell left of / above the world (-1) still gets a unique key.
    return (r + 1) * this.cols + (c + 1);
  }
}
