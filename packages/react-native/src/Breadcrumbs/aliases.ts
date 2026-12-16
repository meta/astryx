// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BreadcrumbMenu parts: identity re-exports of the DropdownMenu parts (core re-exports them for a crumb's `menu`, A §2.1), as ContextMenu does. Menus on BreadcrumbItem stay
 * off in v1 (DECISIONS A3), so these exist for import parity only: `BreadcrumbMenuItem === DropdownMenuItem`.
 * No wrapper, no examples of their own: their status follows the owner's.
 */
export {DropdownMenuItem as BreadcrumbMenuItem} from '../DropdownMenu/DropdownMenuItem';
export {DropdownMenuCheckboxItem as BreadcrumbMenuCheckboxItem} from '../DropdownMenu/DropdownMenuCheckboxItem';
export {DropdownMenuRadioGroup as BreadcrumbMenuRadioGroup} from '../DropdownMenu/DropdownMenuRadioGroup';
export {DropdownMenuRadioItem as BreadcrumbMenuRadioItem} from '../DropdownMenu/DropdownMenuRadioItem';
export {DropdownMenuGroup as BreadcrumbMenuGroup} from '../DropdownMenu/DropdownMenuGroup';
export {DropdownMenuDivider as BreadcrumbMenuDivider} from '../DropdownMenu/DropdownMenuDivider';
export {DropdownMenuSubMenu as BreadcrumbMenuSubMenu} from '../DropdownMenu/DropdownMenuSubMenu';
