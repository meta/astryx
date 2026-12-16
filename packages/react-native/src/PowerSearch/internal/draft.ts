// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/PowerSearch/internal/draft.ts
 * @input The field's filters at Done, and the edits a sheet session recorded on its draft
 * @output `applyEdits` (the onChange calls Done makes) and `sameFilters` (whether a draft equals the filters at open)
 * @position PowerSearch's sheet presentation (core main d34fe915). Done replays the recorded
 *   edits, in order, onto the field's latest filters: an add appends its filter; an edit replaces the first filter that
 *   matches the one it edited; a removal drops the first filter matching the one it removed; Clear all drops the filters
 *   it cleared, each matched once, and keeps the rest: read-only ones and any the parent added meanwhile, reported
 *   as one removal at the smallest index it dropped, as core does. Each applied edit is one onChange call with the list after it,
 *   the change type and the index in that list, as a popover session reports them; an edit or removal whose target the
 *   parent removed meanwhile is skipped. Two filters match by field, operator, value and read-only flag.
 */
import type {PowerSearchFilter} from '../PowerSearch.contract';

export type DraftEdit =
  | {readonly type: 'add'; readonly filter: PowerSearchFilter}
  | {
      readonly type: 'edit';
      readonly from: PowerSearchFilter;
      readonly to: PowerSearchFilter;
    }
  | {readonly type: 'remove'; readonly filter: PowerSearchFilter}
  | {
      readonly type: 'clear';
      readonly removed: ReadonlyArray<PowerSearchFilter>;
    };

export interface ChangeCall {
  readonly filters: PowerSearchFilter[];
  readonly changeType: 'add' | 'edit' | 'remove';
  readonly index: number;
}

export function sameFilter(
  a: PowerSearchFilter,
  b: PowerSearchFilter,
): boolean {
  return (
    a.field === b.field &&
    a.operator === b.operator &&
    a.value.type === b.value.type &&
    a.value.value === b.value.value &&
    (a.isReadOnly === true) === (b.isReadOnly === true)
  );
}

/** Same filters, in order, by field, operator, value and read-only flag (whatever the order of a value's keys). */
export function sameFilters(
  a: ReadonlyArray<PowerSearchFilter>,
  b: ReadonlyArray<PowerSearchFilter>,
): boolean {
  return (
    a.length === b.length &&
    a.every((filter, index) => sameFilter(filter, b[index]!))
  );
}

export function applyEdits(
  latest: ReadonlyArray<PowerSearchFilter>,
  edits: ReadonlyArray<DraftEdit>,
): ChangeCall[] {
  let list = [...latest];
  const calls: ChangeCall[] = [];
  for (const edit of edits) {
    if (edit.type === 'add') {
      list = [...list, edit.filter];
      calls.push({filters: list, changeType: 'add', index: list.length - 1});
    } else if (edit.type === 'edit') {
      const index = list.findIndex(filter => sameFilter(filter, edit.from));
      if (index < 0) {
        continue;
      }
      list = list.map((filter, at) => (at === index ? edit.to : filter));
      calls.push({filters: list, changeType: 'edit', index});
    } else if (edit.type === 'remove') {
      const index = list.findIndex(filter => sameFilter(filter, edit.filter));
      if (index < 0) {
        continue;
      }
      list = list.filter((_, at) => at !== index);
      calls.push({filters: list, changeType: 'remove', index});
    } else {
      const indexes: number[] = [];
      for (const removed of edit.removed) {
        const index = list.findIndex(
          (filter, at) => !indexes.includes(at) && sameFilter(filter, removed),
        );
        if (index >= 0) {
          indexes.push(index);
        }
      }
      if (indexes.length === 0) {
        continue;
      }
      list = list.filter((_, at) => !indexes.includes(at));
      calls.push({
        filters: list,
        changeType: 'remove',
        index: Math.min(...indexes),
      });
    }
  }
  return calls;
}
