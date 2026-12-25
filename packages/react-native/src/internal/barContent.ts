// Copyright (c) Meta Platforms, Inc. and affiliates.

// The bar a button is drawn in. AppHeader hosts the content it cannot read as bar items (a component of the app's that
// renders an IconButton or a Button) inside this context; IconButton and Button then draw the bar's look (a 44 pt
// circle, or words in a capsule, on the chrome glass) instead of their own, with no prop of their own for it. The value
// draws them (AppHeader's: BarButton), so the buttons never import the bar.
import type React from 'react';
import {createContext} from 'react';
import type {ButtonProps} from '../Button/Button';
import type {IconButtonProps} from '../IconButton/IconButton';

export interface BarContent {
  iconButton(props: IconButtonProps): React.JSX.Element;
  button(props: ButtonProps): React.JSX.Element;
}

export const BarContentContext = createContext<BarContent | null>(null);
