// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for LinkProvider (rn-library.md section 4; authored by A §1.2 and §2.4: upstream has no
// components/LinkProvider.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'LinkProvider',
  /** A context boundary; base props land on a boundary View rendered only when `id`/`isHidden` is given. */
  baseTarget: 'root',
  slots: {
    /** The subtree whose links (Link, Item, Button, IconButton, later BreadcrumbItem …) open through `component`. */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
  /**
   * core's `component` is a web link component (`LinkComponentType`, web-only). On a native platform the same
   * role — routing every accepted `href` through the app's own navigation — is a function the app gives
   * (A §2.4, upstream-gaps G9): it receives the href instead of rendering an anchor. It may return a promise.
   */
  typeOverrides: {component: '(href: string) => void'},
};
