// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/recycler/pool.ts
 * @input Each render's live rows (index, key, type)
 * @output The slot each live row draws in: a row keeps its slot while it stays live (even when the data moves it), a
 *   row that becomes live takes a slot of its type that another row just left (its React subtree and native views are
 *   reused with new props), else a new slot; slots no row needs are parked (kept mounted off screen and hidden from
 *   assistive technology, a few per type) or dropped
 * @position The recycling model of internal/recycler/Recycler; no React and no React Native.
 */

export interface Slot {
  /** Stable id: the slot's React key. */
  readonly id: number;
  /** Item type: a slot is reused only by rows of its type. */
  readonly type: string;
  /** The row key it draws now, or the last one it drew while parked. */
  key: string;
  /** The row index it draws now (-1 while parked). */
  index: number;
  /** Parked: kept mounted for reuse, off screen, hidden from assistive technology. */
  parked: boolean;
  /** Last data the slot was rendered with (the engine's; opaque here). */
  shown: unknown;
}

export interface LiveRow {
  readonly index: number;
  readonly key: string;
  readonly type: string;
}

export interface Assignment {
  /** Live slots in row order (the order they are drawn, so assistive technology reads rows in order). */
  readonly live: readonly Slot[];
  /** Parked slots (drawn after the live ones). */
  readonly parked: readonly Slot[];
  /** Slots created this pass (each mounts a new row subtree). */
  readonly created: number;
  /** Slots that changed rows this pass (each re-renders with a new item: a recycle). */
  readonly recycled: number;
}

export class SlotPool {
  private slots: Slot[] = [];
  private nextId = 0;

  /** Every slot, live and parked (tests and diagnostics). */
  get size(): number {
    return this.slots.length;
  }

  /**
   * Assigns slots to `rows` (sorted by index). `keepParked`: at most this many parked slots are kept per type; the
   * rest are dropped (unmounted). `recycle` false (a data change with keyed content, the row content remounts anyway):
   * rows that enter take new slots and slots whose rows left are dropped, not reused or parked, so an insert mounts a
   * view and a removal unmounts one where the row is — a layout animation the app configured for the change fades them
   * in place (as with FlatList cells) instead of moving a reused or parked slot across the list.
   */
  assign(
    rows: readonly LiveRow[],
    keepParked: number,
    recycle = true,
  ): Assignment {
    const wanted = new Map<string, LiveRow>();
    for (const row of rows) {
      wanted.set(row.key, row);
    }
    const byKey = new Map<string, Slot>();
    const free = new Map<string, Slot[]>();
    for (const slot of this.slots) {
      // A parked slot whose last row comes back takes it again (its content may not even need a new render).
      const row = wanted.get(slot.key);
      if (row !== undefined && row.type === slot.type && !byKey.has(row.key)) {
        byKey.set(row.key, slot);
      } else {
        const list = free.get(slot.type);
        if (list) {
          list.push(slot);
        } else {
          free.set(slot.type, [slot]);
        }
      }
    }
    let created = 0;
    let recycled = 0;
    const live: Slot[] = [];
    const drop = new Set<Slot>();
    if (!recycle) {
      for (const list of free.values()) {
        for (let at = list.length - 1; at >= 0; at -= 1) {
          if (!list[at]!.parked) {
            drop.add(list[at]!);
            list.splice(at, 1);
          }
        }
      }
    }
    for (const row of rows) {
      let slot = byKey.get(row.key);
      if (slot === undefined) {
        const list = recycle ? free.get(row.type) : undefined;
        slot =
          list !== undefined && list.length > 0 ? list.shift()! : undefined;
        if (slot === undefined) {
          slot = {
            id: this.nextId++,
            type: row.type,
            key: row.key,
            index: row.index,
            parked: false,
            shown: undefined,
          };
          this.slots.push(slot);
          created += 1;
        } else {
          recycled += 1;
        }
        slot.key = row.key;
      }
      slot.index = row.index;
      slot.parked = false;
      live.push(slot);
    }
    const parked: Slot[] = [];
    for (const list of free.values()) {
      list.forEach((slot, at) => {
        if (at < keepParked) {
          slot.parked = true;
          slot.index = -1;
          parked.push(slot);
        } else {
          drop.add(slot);
        }
      });
    }
    if (drop.size > 0) {
      this.slots = this.slots.filter(slot => !drop.has(slot));
    }
    parked.sort((x, y) => x.id - y.id);
    return {live, parked, created, recycled};
  }
}
