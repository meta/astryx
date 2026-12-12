// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Breadcrumbs (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Breadcrumbs',
  /** The trail container. */
  baseTarget: 'root',
  slots: {children: 'content', separator: 'content'},
  sameMeaning: {
    children: 'the BreadcrumbItem steps of the trail, as on the web',
  },
};
