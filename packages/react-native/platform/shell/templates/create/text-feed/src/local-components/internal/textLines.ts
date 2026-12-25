// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Where a paragraph's lines were drawn, for a host that keeps a floating control off the pressable spans inside it.
 *
 * A pressable span nested in a Text (an @mention, a #tag, a link, an inline "more") has no native view of its own, so
 * nothing can measure it; only the paragraph has a frame. The paragraphs that draw pressable spans (RichText,
 * ExpandableText) record the lines React Native laid them out in (`onTextLayout`: each line's frame inside the
 * paragraph and its text), so a reader that knows the paragraph's frame and the span's characters can place the span on
 * its lines (`recordedTextLines`).
 *
 * Off unless a host asks (`TextLinesContext`, false by default): outside one the paragraphs take no `onTextLayout` they
 * did not have, so React Native measures no lines for them. Under a host the handler is one function per paragraph for
 * its whole life (the key the lines are kept under), and the paragraph's own handler, when it has one, still runs.
 * Nothing re-renders when lines arrive, and no timer runs.
 */
import React from 'react';
import {Platform} from 'react-native';
import type {TextLayoutEvent} from 'react-native';

/**
 * One drawn line: its frame inside the paragraph (points), its text, and how many of its characters the frame's width
 * spans where that is not the text less its trailing whitespace (`widthChars`, `lineWidthChars`: Android's lines).
 */
export interface TextLine {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly text: string;
  readonly widthChars?: number;
}

/**
 * How many of a drawn line's characters its reported width spans. Android reports a line's width with its trailing
 * whitespace (React Native's `FontMetricsUtil`: `Layout.getLineWidth`), except on a line that ends in a newline
 * (`getLineMax`, without it); iOS reports the width the glyphs use, without it. A reader dividing the width among the
 * characters must count the same ones, or every span on an Android line is placed too far toward the line's end.
 */
export function lineWidthChars(text: string, os: string = Platform.OS): number {
  const visible = text.replace(/\s+$/, '').length;
  return os === 'android' && !text.endsWith('\n') ? text.length : visible;
}

type TextLayoutHandler = (event: TextLayoutEvent) => void;

/** A reported line as kept: its frame and text, and `widthChars` where the width spans more than the visible text. */
function keptLine({x, y, width, height, text}: TextLine): TextLine {
  const chars = lineWidthChars(text);
  return {
    x,
    y,
    width,
    height,
    text,
    ...(chars !== text.replace(/\s+$/, '').length ? {widthChars: chars} : null),
  };
}

/** Whether a host reads the lines (provided true by a host that keeps a control off inline spans). */
export const TextLinesContext = React.createContext(false);

const recorded = new WeakMap<object, readonly TextLine[]>();

/**
 * The paragraph's `onTextLayout`: under a host, a handler that keeps the drawn lines and then calls `yours`; else
 * `yours` as it is (undefined when there is none).
 */
export function useRecordedTextLayout(
  yours?: TextLayoutHandler,
): TextLayoutHandler | undefined {
  const record = React.useContext(TextLinesContext);
  const latest = React.useRef(yours);
  React.useLayoutEffect(() => {
    latest.current = yours;
  });
  const [handler] = React.useState(() => {
    const onTextLayout: TextLayoutHandler = event => {
      const lines = event.nativeEvent?.lines;
      if (Array.isArray(lines)) {
        recorded.set(onTextLayout, lines.map(keptLine));
      }
      latest.current?.(event);
    };
    return onTextLayout;
  });
  return record ? handler : yours;
}

/** The lines last drawn for the paragraph whose `onTextLayout` is `handler`, or undefined (not recorded yet, or none). */
export function recordedTextLines(
  handler: unknown,
): readonly TextLine[] | undefined {
  return typeof handler === 'function' ? recorded.get(handler) : undefined;
}
