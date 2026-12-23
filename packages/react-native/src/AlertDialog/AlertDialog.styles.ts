// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AlertDialog styles. The surface is Dialog's (Dialog.styles: `color.backgroundSurface`, `radius.container`, border,
 * `shadow.high`, the 400 cap from core's width default; `width` itself is web-only here). Inside: `space.s4` padding,
 * `space.s2` between title and description, `space.s5` before the actions, `space.s2` between the actions.
 * Core: "at 640px and below, the destructive action appears above Cancel and both buttons fill the footer width";
 * above it the actions sit in a row at the inline end. The breakpoint follows the available (window) width.
 */
import {createStyles} from '../styles/createStyles';

/** Core AlertDialog.doc.mjs: the stacked-actions breakpoint, in dp (px on the web). */
export const ALERT_DIALOG_STACK_WIDTH = 640;

export const useAlertDialogStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    content: {box: {padding: space.s4, gap: space.s2}},
    actions: {
      row: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        flexWrap: 'wrap',
        gap: space.s2,
        marginTop: space.s3,
      },
      stacked: {
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: space.s2,
        marginTop: space.s3,
      },
    },
    sample: {column: {alignItems: 'flex-start'}},
  };
});
