// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/pageScrollCleared.tsx
 * @input children: the content of a modal surface (a drawn or native sheet, a ModalWindow's dialog, drawer or lightbox)
 * @output `PageScrollCleared`: the children with no reveal scroller, no chrome scroll source and no sheet-top report of
 *   the page under it
 * @position A modal surface covers the page, so nothing inside it scrolls the page: a Popover's sheet does not reveal
 *   its trigger there, and a scroll view inside does not feed the page's source. Every modal host wraps its content in
 *   it (internal/modalWindow, BottomSheet's drawn window and native sheet).
 */
import React from 'react';
import {RevealScrollerProvider} from '../platform/keyboardReveal';
import {ChromeScrollContext} from './chromeScrollReveal';
import {SheetTopReportContext} from './sheetTopReport';

export function PageScrollCleared({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <RevealScrollerProvider value={null}>
      <ChromeScrollContext.Provider value={null}>
        <SheetTopReportContext.Provider value={null}>
          {children}
        </SheetTopReportContext.Provider>
      </ChromeScrollContext.Provider>
    </RevealScrollerProvider>
  );
}
