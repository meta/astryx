// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file rowMeasurements.ts
 * @input Measured row heights with each row's key, index and source
 * @output Height lookups by logical index that never allocate, trimmed to the mounted rows plus a limit
 * @position Measured-row cache for the Lab Table Infinity plugin
 */

/** Measurements kept for rows that are not mounted. */
export const INACTIVE_ROW_LIMIT = 512;

/**
 * Measured row heights, keyed by row key within one source. A source names the
 * data generation and the measured column: another source starts empty.
 * Each index maps to the key last measured there, so a lookup needs no row
 * data. An index loses its key in three cases. A `set` records that key at
 * another index, the index leaves the index map, or a `set` names another
 * source. `trim` of the current source bounds the heights kept.
 */
export class RowMeasurements {
  // In the order of the last change, oldest first.
  private heights = new Map<string | number, number>();
  // In the order each index last changed key, oldest first.
  private keys = new Map<number, string | number>();
  private indexes = new Map<string | number, number>();
  private source: string | null = null;
  private readonly keyLimit: number;

  constructor(keyLimit = 4_096) {
    this.keyLimit = keyLimit;
  }

  get size(): number {
    return this.heights.size;
  }

  heightAt(source: string, index: number): number | undefined {
    if (source !== this.source) {
      return undefined;
    }
    const key = this.keys.get(index);
    return key === undefined ? undefined : this.heights.get(key);
  }

  keyAt(source: string, index: number): string | number | undefined {
    return source === this.source ? this.keys.get(index) : undefined;
  }

  /** Records the row at `index`; returns whether the height any index reads changed. */
  set(
    source: string,
    index: number,
    key: string | number,
    height: number,
  ): boolean {
    if (source !== this.source) {
      this.source = source;
      this.heights = new Map();
      this.keys = new Map();
      this.indexes = new Map();
    }
    const before = this.heightAt(source, index);
    let isOldIndexCleared = false;
    if (this.keys.get(index) !== key) {
      const previous = this.indexes.get(key);
      if (previous !== undefined && this.keys.get(previous) === key) {
        isOldIndexCleared = this.heights.has(key);
        this.keys.delete(previous);
      }
      this.unmapIndex(index);
      this.keys.set(index, key);
      this.indexes.set(key, index);
      if (this.keys.size > this.keyLimit) {
        this.unmapIndex(this.keys.keys().next().value as number);
      }
    }
    const isChanged = before !== height || isOldIndexCleared;
    // A change makes the row the most recent in the trim order.
    if (isChanged || this.heights.get(key) !== height) {
      this.heights.delete(key);
      this.heights.set(key, height);
    }
    return isChanged;
  }

  private unmapIndex(index: number): void {
    const key = this.keys.get(index);
    if (key !== undefined && this.indexes.get(key) === index) {
      this.indexes.delete(key);
    }
    this.keys.delete(index);
  }

  /** Keeps every mounted row and at most `limit` others, least recently changed out first. */
  trim(
    source: string,
    mounted: ReadonlySet<string | number>,
    limit = INACTIVE_ROW_LIMIT,
  ): void {
    if (source !== this.source) {
      return;
    }
    let inactive = this.heights.size;
    for (const key of mounted) {
      if (this.heights.has(key)) {
        inactive--;
      }
    }
    for (const key of this.heights.keys()) {
      if (inactive <= limit) {
        return;
      }
      if (!mounted.has(key)) {
        this.heights.delete(key);
        inactive--;
      }
    }
  }
}
