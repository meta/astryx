// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TextInput.authoring.examples.tsx
 * @input Public TextInput and Table parts with ordinary labels and headings
 * @output Editable examples shared by Storybook and tests
 * @position TextInput authoring evidence for empty fields
 */

import {useId, useState} from 'react';
import {
  MagnifyingGlassIcon,
  PencilSquareIcon,
} from '@heroicons/react/24/outline';
import {Table} from '../../Table/Table';
import {TableBody} from '../../Table/TableBody';
import {TableCell} from '../../Table/TableCell';
import {TableHeader} from '../../Table/TableHeader';
import {TableHeaderCell} from '../../Table/TableHeaderCell';
import {TableRow} from '../../Table/TableRow';
import {TextInput, type TextInputProps} from '../TextInput';

function EmptyEditor(props: Omit<TextInputProps, 'value' | 'onChange'>) {
  const [value, setValue] = useState('');
  return <TextInput {...props} value={value} onChange={setValue} />;
}

export function VisibleLabelInput() {
  return <EmptyEditor label="Full name" />;
}

export function PlaceholderInput() {
  return (
    <EmptyEditor
      type="search"
      label="Search"
      isLabelHidden
      placeholder="Search by keyword"
      startIcon={MagnifyingGlassIcon}
    />
  );
}

export function EditableNoteColumn() {
  const id = useId();
  const columnId = `${id}-note`;
  return (
    <Table aria-label="Delivery routes" dividers="rows" density="balanced">
      <TableHeader>
        <TableRow>
          <TableHeaderCell scope="col">Route</TableHeaderCell>
          <TableHeaderCell id={columnId} scope="col">
            Delivery note
          </TableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        {['North', 'South'].map(route => {
          const rowId = `${id}-${route}`;
          return (
            <TableRow key={route}>
              <TableHeaderCell id={rowId} scope="row">
                {route}
              </TableHeaderCell>
              <TableCell>
                <EmptyEditor
                  label="Edit"
                  isLabelHidden
                  aria-labelledby={`${columnId} ${rowId}`}
                  startIcon={PencilSquareIcon}
                />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
