// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useCallback, useRef, useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {VStack} from '@astryxdesign/core/Stack';
import {
  Table,
  useTableTreeData,
  type TableColumn,
} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {useTableTreeDataSource} from '@astryxdesign/lab';

const meta: Meta = {
  title: 'Lab/Hooks/useTableTreeDataSource',
};

export default meta;

interface FileRow extends Record<string, unknown> {
  id: string;
  name: string;
  kind: string;
  isFolder: boolean;
}

function folder(id: string, name: string): FileRow {
  return {id, name, kind: 'Folder', isFolder: true};
}

function file(id: string, name: string): FileRow {
  return {id, name, kind: 'File', isFolder: false};
}

const roots: FileRow[] = [
  folder('documents', 'Documents'),
  folder('photos', 'Photos'),
  folder('empty', 'Empty folder'),
  folder('broken', 'Folder that fails once'),
  file('readme', 'README.txt'),
];

const children: Record<string, FileRow[]> = {
  documents: [folder('reports', 'Reports'), file('notes', 'notes.txt')],
  reports: [file('q1', 'q1.pdf'), file('q2', 'q2.pdf')],
  photos: [file('beach', 'beach.jpg'), file('forest', 'forest.jpg')],
  empty: [],
  broken: [file('recovered', 'recovered.txt')],
};

const columns: TableColumn<FileRow>[] = [
  {key: 'name', header: 'Name'},
  {key: 'kind', header: 'Kind'},
];

const isFolder = (row: FileRow) => row.isFolder;
const getFileLabel = (row: FileRow) => row.name;

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      {once: true},
    );
  });
}

/**
 * Expand a folder to load its children after 700 ms. "Empty folder" answers
 * with no children and loses its expander. "Folder that fails once" shows an
 * error row; Try again loads it. Collapse and expand a folder again to see its
 * children without a new request.
 */
export const Default: StoryObj = {
  render: function TreeDataStory() {
    const [requests, setRequests] = useState(0);
    const failedRef = useRef(false);

    const loadChildren = useCallback(
      async (row: FileRow, {signal}: {signal: AbortSignal}) => {
        setRequests(count => count + 1);
        await wait(700, signal);
        if (row.id === 'broken' && !failedRef.current) {
          failedRef.current = true;
          throw new Error('The request failed');
        }
        return children[row.id] ?? [];
      },
      [],
    );

    const files = useTableTreeDataSource<FileRow>({
      data: roots,
      idKey: 'id',
      isItemExpandable: isFolder,
      loadChildren,
      treeColumnKey: 'name',
      loadingLabel: 'Loading files',
      errorLabel: 'Files did not load',
      retryLabel: 'Try again',
    });
    const tree = useTableTreeData<FileRow>({
      ...files.treeConfig,
      getRowLabel: getFileLabel,
    });

    return (
      <VStack gap={3} width={560}>
        <Table
          data={files.visibleData}
          columns={columns}
          idKey="id"
          plugins={{tree, treeStatus: files.plugin}}
        />
        <Text type="supporting">{`Requests so far: ${requests}`}</Text>
      </VStack>
    );
  },
};
