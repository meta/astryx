// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DropdownMenu/internal/options.tsx
 * @input A data-driven `items` array (DropdownMenuOption or ContextMenuOption entries)
 * @output The same menu as compound parts: an action row → DropdownMenuItem (with nested `items` →
 *   DropdownMenuSubMenu), `{type: 'divider'}` → DropdownMenuDivider, `{type: 'section'}` → DropdownMenuGroup (its
 *   `layout`; an action's `glyph` → DropdownMenuItem `glyph`, both library additions); library additions:
 *   an action with `isChecked` → DropdownMenuCheckboxItem (choosing it calls onClick, and the menu closes unless
 *   hasCloseOnSelect is false), a section with `selection: 'single'` → DropdownMenuRadioGroup of DropdownMenuRadioItems
 *   (titled sections inside a DropdownMenuGroup), so the system menu host carries the checkmarks as on/off states
 * @position DropdownMenu, MoreMenu and ContextMenu render their `items` through it, so both modes draw the same rows
 *   (core: "both modes render this component"). Not exported.
 */
import React from 'react';
import type {IconName} from '../../icons/registry';
import {DropdownMenuCheckboxItem} from '../DropdownMenuCheckboxItem';
import {DropdownMenuDivider} from '../DropdownMenuDivider';
import {DropdownMenuGroup} from '../DropdownMenuGroup';
import {DropdownMenuItem} from '../DropdownMenuItem';
import {DropdownMenuRadioGroup} from '../DropdownMenuRadioGroup';
import {DropdownMenuRadioItem} from '../DropdownMenuRadioItem';
import {DropdownMenuSubMenu} from '../DropdownMenuSubMenu';
import {pressHandler} from '../../internal/pressProps';

/** The fields DropdownMenuOption and ContextMenuOption share, plus DropdownMenu's extras (both contracts fit it). */
interface Option {
  readonly type?: 'divider' | 'section';
  readonly label?: string;
  readonly onClick?: () => void;
  readonly onPress?: () => void;
  readonly icon?: IconName;
  readonly isDisabled?: boolean;
  readonly variant?: 'default' | 'destructive';
  readonly title?: string;
  readonly layout?: 'list' | 'row';
  readonly glyph?: string;
  readonly items?: ReadonlyArray<Option>;
  readonly href?: string;
  readonly description?: string;
  readonly endContent?: React.ReactNode;
  readonly hasCloseOnSelect?: boolean;
  readonly id?: string;
  readonly isChecked?: boolean;
  readonly selection?: 'single' | 'multiple';
}

function only<T extends object>(
  value: T,
): {[K in keyof T]: Exclude<T[K], undefined>} {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined),
  ) as {[K in keyof T]: Exclude<T[K], undefined>};
}

/** `menuName` names an untitled single-selection section (its radio group's spoken name). */
export function renderOptions(
  options: ReadonlyArray<Option>,
  prefix = 'option',
  menuName?: string,
): React.ReactNode[] {
  return options.map((option, index) => {
    const key = option.id ?? `${prefix}-${index}`;
    if (option.type === 'divider') {
      return <DropdownMenuDivider key={key} />;
    }
    if (option.type === 'section' && option.selection === 'single') {
      // A radio group: one checked row, chosen by value (the row's key); choosing another row calls its onClick (the
      // checked row again only closes the menu, as a radio group does).
      const rows = (option.items ?? []).filter(row => row.type === undefined);
      const valueOf = (row: Option, rowIndex: number) =>
        row.id ?? `${key}-${rowIndex}`;
      const checked = rows.findIndex(row => row.isChecked === true);
      const group = (
        <DropdownMenuRadioGroup
          key={option.title === undefined ? key : `${key}-radio`}
          label={option.title ?? option.label ?? menuName ?? ''}
          value={checked >= 0 ? valueOf(rows[checked]!, checked) : ''}
          onChange={next => {
            const chosen = rows.find(
              (row, rowIndex) => valueOf(row, rowIndex) === next,
            );
            pressHandler(chosen?.onPress, chosen?.onClick)?.();
          }}>
          {rows.map((row, rowIndex) => (
            <DropdownMenuRadioItem
              key={valueOf(row, rowIndex)}
              value={valueOf(row, rowIndex)}
              label={row.label ?? ''}
              {...only({
                icon: row.icon,
                isDisabled: row.isDisabled,
                description: row.description,
                endContent: row.endContent,
              })}
            />
          ))}
        </DropdownMenuRadioGroup>
      );
      return option.title === undefined ? (
        group
      ) : (
        <DropdownMenuGroup key={key} title={option.title}>
          {group}
        </DropdownMenuGroup>
      );
    }
    if (option.type === 'section') {
      return (
        <DropdownMenuGroup
          key={key}
          {...only({title: option.title, layout: option.layout})}>
          {renderOptions(option.items ?? [], `${key}`, menuName)}
        </DropdownMenuGroup>
      );
    }
    const label = option.label ?? '';
    const shared = only({
      icon: option.icon,
      isDisabled: option.isDisabled,
      description: option.description,
    });
    const glyph = only({glyph: option.glyph});
    if (option.items !== undefined && option.items.length > 0) {
      return (
        <DropdownMenuSubMenu key={key} label={label} {...shared}>
          {renderOptions(option.items, `${key}`, menuName)}
        </DropdownMenuSubMenu>
      );
    }
    if (option.isChecked !== undefined) {
      // A checkable row: its state as a checkmark (and the system menu's on/off), choosing calls onClick.
      const onClick = pressHandler(option.onPress, option.onClick);
      return (
        <DropdownMenuCheckboxItem
          key={key}
          label={label}
          {...shared}
          {...glyph}
          value={option.isChecked}
          onChange={() => onClick?.()}
          hasCloseOnSelect={option.hasCloseOnSelect ?? true}
          {...only({endContent: option.endContent})}
        />
      );
    }
    return (
      <DropdownMenuItem
        key={key}
        label={label}
        {...shared}
        {...glyph}
        {...only({
          href: option.href,
          endContent: option.endContent,
          hasCloseOnSelect: option.hasCloseOnSelect,
          onClick: pressHandler(option.onPress, option.onClick),
          variant: option.variant,
        })}
      />
    );
  });
}
