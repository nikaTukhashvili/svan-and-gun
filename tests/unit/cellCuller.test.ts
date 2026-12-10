import { describe, expect, it } from 'vitest';
import { CellCuller } from '../../src/core/cellCuller';

class Item {
  visible = true;
  calls = 0;
  setVisible(v: boolean): void {
    this.visible = v;
    this.calls++;
  }
}

const at = (x: number, y: number, size = 10) => ({ x, y, width: size, height: size });
const view = (x: number, y: number) => ({ x, y, width: 100, height: 100 });

describe('CellCuller', () => {
  it('shows only items in cells touching the view (plus margin)', () => {
    const culler = new CellCuller<Item>(1000, 100, 0);
    const near = new Item();
    const far = new Item();
    culler.add(near, at(50, 50));
    culler.add(far, at(800, 800));
    expect(near.visible).toBe(false); // hidden until the first update
    culler.update(view(0, 0));
    expect(near.visible).toBe(true);
    expect(far.visible).toBe(false);
  });

  it('the margin reaches into neighbouring cells', () => {
    const culler = new CellCuller<Item>(1000, 100, 60);
    const nextDoor = new Item();
    culler.add(nextDoor, at(250, 50));
    culler.update(view(50, 0)); // view ends at 150, margin to 210: cell 2 starts at 200
    expect(nextDoor.visible).toBe(true);
  });

  it('follows the view and hides what it leaves behind', () => {
    const culler = new CellCuller<Item>(1000, 100, 0);
    const a = new Item();
    const b = new Item();
    culler.add(a, at(20, 20));
    culler.add(b, at(720, 20));
    culler.update(view(0, 0));
    culler.update(view(700, 0));
    expect(a.visible).toBe(false);
    expect(b.visible).toBe(true);
  });

  it('an item spanning several cells stays shown while any of them is in view', () => {
    const culler = new CellCuller<Item>(1000, 100, 0);
    const wide = new Item();
    culler.add(wide, { x: 50, y: 20, width: 400, height: 10 }); // cells 0..4
    culler.update(view(0, 0));
    culler.update(view(310, 0)); // cells 3..4: overlaps the old range nowhere
    expect(wide.visible).toBe(true);
  });

  it('items sticking out past the world edge are found', () => {
    const culler = new CellCuller<Item>(1000, 100, 0);
    const rim = new Item();
    culler.add(rim, at(-40, -40));
    culler.update(view(-50, -50));
    expect(rim.visible).toBe(true);
  });

  it('does nothing while the view stays inside the same cells', () => {
    const culler = new CellCuller<Item>(1000, 100, 0);
    const a = new Item();
    culler.add(a, at(20, 20));
    culler.update(view(0, 0));
    const calls = a.calls;
    culler.update(view(5, 5));
    culler.update(view(0, 0));
    expect(a.calls).toBe(calls);
  });
  it('an add after an update still lets the next update hide the old range', () => {
    const culler = new CellCuller<Item>(1000, 100, 0);
    const old = new Item();
    culler.add(old, at(50, 50));
    culler.update(view(0, 0));
    expect(old.visible).toBe(true);
    culler.add(new Item(), at(850, 850));
    culler.update(view(800, 800));
    expect(old.visible).toBe(false);
  });
});
