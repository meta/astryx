// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ContextMenu parts: identity re-exports of the DropdownMenu parts (core re-exports them for discoverability, A §2.1). `ContextMenuItem === DropdownMenuItem`, so a part placed under either
 * parent reads the same MenuContext. No wrapper, no examples of their own: their status follows the owner's.
 */
export {DropdownMenuItem as ContextMenuItem} from '../DropdownMenu/DropdownMenuItem';
export {DropdownMenuCheckboxItem as ContextMenuCheckboxItem} from '../DropdownMenu/DropdownMenuCheckboxItem';
export {DropdownMenuRadioGroup as ContextMenuRadioGroup} from '../DropdownMenu/DropdownMenuRadioGroup';
export {DropdownMenuRadioItem as ContextMenuRadioItem} from '../DropdownMenu/DropdownMenuRadioItem';
export {DropdownMenuGroup as ContextMenuGroup} from '../DropdownMenu/DropdownMenuGroup';
export {DropdownMenuDivider as ContextMenuDivider} from '../DropdownMenu/DropdownMenuDivider';
export {DropdownMenuSubMenu as ContextMenuSubMenu} from '../DropdownMenu/DropdownMenuSubMenu';
