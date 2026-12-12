// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Stepper (rn-library.md section 4; authored by A §1.2: upstream has no
// components/Stepper.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Stepper',
  doc: {file: 'Stepper/Stepper', component: 'Stepper'},
  baseTarget: 'root',
  slots: {label: 'text', children: 'content'},
  callbacks: ['onStepClick'],
  sameMeaning: {children: "the component's content, as on the web"},
};
