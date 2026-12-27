// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for StatusDot (rn-library.md section 4; authored by A §1.2: upstream has no
// components/StatusDot.ts). The icon inside the dot is core's free-form `icon`; upstream's AvatarStatusDot.ts
// (the same contract) keeps it web-only until an icon-name slot exists, so RN declares the slot ahead of upstream
// (DECISIONS A1). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'StatusDot',
  baseTarget: 'root',
  slots: {icon: 'icon'},
  divergesFromUpstream: {
    icon: 'icon slot declared ahead of upstream (web-only in core), DECISIONS A1',
  },
};
