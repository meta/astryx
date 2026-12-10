// Copyright (c) Meta Platforms, Inc. and affiliates.

/** A ListItem's toggle (library addition): the platform Switch at the row's end, the row one switch element. */
export interface ListItemToggle {
  /** Whether the switch is on. */
  readonly isOn: boolean;
  /** Called with the new state when the person flips it (the switch; on Android the whole row). */
  readonly onChange: (isOn: boolean) => void;
}
