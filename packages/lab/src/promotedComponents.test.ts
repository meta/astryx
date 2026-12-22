// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file promotedComponents.test.ts
 * @input The Lab package entry
 * @output Tests that a component promoted to Core under the same name has no
 *   Lab export (InfoTip, SelectableCardGroup)
 * @position Testing; validates index.ts
 */

import {describe, expect, expectTypeOf, it} from 'vitest';
import * as lab from './index';
import type * as LabEntry from './index';

// The type checker fails these lines if the Lab entry exports any of these
// types.
// @ts-expect-error Lab exports no InfoTipProps; Core owns it.
type LabInfoTipProps = LabEntry.InfoTipProps;
// @ts-expect-error Lab exports no InfoTipSize; Core owns it.
type LabInfoTipSize = LabEntry.InfoTipSize;
// @ts-expect-error Lab exports no CommentPinProps; Core owns it.
type LabCommentPinProps = LabEntry.CommentPinProps;
// @ts-expect-error Lab exports no SelectableCardGroupProps; Core owns it.
type LabSelectableCardGroupProps = LabEntry.SelectableCardGroupProps;

describe('Lab entry', () => {
  it('exports no InfoTip, which Core owns', () => {
    expect(Object.keys(lab)).not.toContain('InfoTip');
  });

  it('exports no InfoTip types', () => {
    expectTypeOf<LabInfoTipProps>().toBeAny();
    expectTypeOf<LabInfoTipSize>().toBeAny();
  });

  it('exports no CommentPin, which Core owns', () => {
    expect(Object.keys(lab)).not.toContain('CommentPin');
  });

  it('exports no CommentPin types', () => {
    expectTypeOf<LabCommentPinProps>().toBeAny();
  });

  it('exports no SelectableCardGroup, which Core owns', () => {
    expect(Object.keys(lab)).not.toContain('SelectableCardGroup');
  });

  it('exports no SelectableCardGroup props type', () => {
    expectTypeOf<LabSelectableCardGroupProps>().toBeAny();
  });
});

// The type checker fails these lines if the Lab entry exports a TransferList type.
// @ts-expect-error Lab exports no TransferListProps; Core owns it.
type LabTransferListProps = LabEntry.TransferListProps;
// @ts-expect-error Lab exports no TransferListSelectorProps; Core owns it.
type LabTransferListSelectorProps = LabEntry.TransferListSelectorProps;
// @ts-expect-error Lab exports no TransferListOption; Core owns it.
type LabTransferListOption = LabEntry.TransferListOption;
// @ts-expect-error Lab exports no TransferListSelectorCommitBehavior.
type LabCommitBehavior = LabEntry.TransferListSelectorCommitBehavior;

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
    expectTypeOf<LabCommitBehavior>().toBeAny();
  });
});
