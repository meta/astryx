// Copyright (c) Meta Platforms, Inc. and affiliates.

// ToggleButtonGroup styles (rn-library.md section 4). The group is the shared GroupFrame's `spaced` layout, whose
// table lives with ButtonGroup's (src/ButtonGroup/ButtonGroup.styles.ts `spacedRoot`, `spaced`: core ToggleButtonGroup,
// separate toggles `spacing-1` apart, no surface); this file re-exports it under the component's name.
export {useButtonGroupStyles as useToggleButtonGroupStyles} from '../ButtonGroup/ButtonGroup.styles';
