// Copyright (c) Meta Platforms, Inc. and affiliates.

// PowerSearchFilterEditor styles (rn-library.md section 4; proposal B §2.2). The fields are B07's TextInput and this
// batch's Selector; the actions are B03 Buttons. The editor adds its layout: core PowerSearchEditPopover's `space.s4`
// content padding, `space.s3` between rows, `space.s2` between the actions, which sit at the inline end.
import {createStyles} from '../styles/createStyles';

export const usePowerSearchFilterEditorStyles = createStyles(a => ({
  root: {gap: a.tokens.space.s3, padding: a.tokens.space.s4},
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: a.tokens.space.s2,
  },
}));
