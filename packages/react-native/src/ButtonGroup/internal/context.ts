// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/ButtonGroup/internal/context.ts
 * @position Re-exports kept for B06's names. The connected-group runtime moved to src/internal/connectedGroup.ts at
 *   the wave-3 merge, so B03's Button/IconButton (and B07's InputGroup) can read and provide it.
 */
export {
  ConnectedGroupContext as ButtonGroupContext,
  connectedCorners,
  useConnectedGroup as useButtonGroup,
  type ConnectedCorners,
  type ConnectedGroupValue as ButtonGroupContextValue,
} from '../../internal/connectedGroup';
