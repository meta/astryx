// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file promotedComponents.test.ts
 * @input The Lab package entry
 * @output Tests that a component promoted to Core under the same name has no
 *   Lab export
 * @position Testing; validates index.ts
 */

import {describe, expect, expectTypeOf, it} from 'vitest';
import * as lab from './index';
import type * as LabEntry from './index';

// The type checker fails these lines if the Lab entry exports the types.
// @ts-expect-error Lab exports no TransferListProps; Core owns it.
type LabTransferListProps = LabEntry.TransferListProps;
// @ts-expect-error Lab exports no TransferListSelectorProps; Core owns it.
type LabTransferListSelectorProps = LabEntry.TransferListSelectorProps;
// @ts-expect-error Lab exports no TransferListOption; Core owns it.
type LabTransferListOption = LabEntry.TransferListOption;
// @ts-expect-error Lab exports no TransferListSelectorCommitBehavior; Core owns it.
type LabTransferListSelectorCommitBehavior =
  LabEntry.TransferListSelectorCommitBehavior;

describe('Lab entry, TransferList', () => {
  it('exports no TransferList, TransferListSelector or transferListVars, which Core owns', () => {
    const names = Object.keys(lab);
    expect(names).not.toContain('TransferList');
    expect(names).not.toContain('TransferListSelector');
    expect(names).not.toContain('transferListVars');
  });

  it('exports no TransferList types', () => {
    expectTypeOf<LabTransferListProps>().toBeAny();
    expectTypeOf<LabTransferListSelectorProps>().toBeAny();
    expectTypeOf<LabTransferListOption>().toBeAny();
    expectTypeOf<LabTransferListSelectorCommitBehavior>().toBeAny();
  });
});
