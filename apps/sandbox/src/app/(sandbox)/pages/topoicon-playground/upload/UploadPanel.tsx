// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file UploadPanel.tsx
 * @input The upload of useUpload.ts
 * @output Exports `UploadPanel`: a drop area, the progress and what was left out
 * @position TopoIcon playground; below the library choice in the controls
 */

import {
  useRef,
  useState,
  type ComponentProps,
  type DragEvent,
  type RefObject,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {HStack} from '@astryxdesign/core/HStack';
import {Link} from '@astryxdesign/core/Link';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {
  borderVars,
  colorVars,
  radiusVars,
  spacingVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import type {UploadProgress} from './convertFiles';
import {DownloadPanel} from './DownloadPanel';
import {filesOfDrop, filesOfInput} from './pickFiles';
import type {Upload} from './useUpload';

const MOST_NOTES = 50;
/**
 * The build copies this file from the installed package: see vite.config.mts.
 * The router puts the base path in front.
 */
const PATHKIT_LICENSE = '/licenses/pathkit-wasm.txt';

const styles = stylex.create({
  drop: {
    padding: spacingVars['--spacing-3'],
    borderRadius: radiusVars['--radius-container'],
    borderWidth: borderVars['--border-width'],
    borderStyle: 'dashed',
    borderColor: colorVars['--color-border-emphasized'],
  },
  dropOver: {
    borderColor: colorVars['--color-accent'],
    backgroundColor: colorVars['--color-background-muted'],
  },
  note: {overflowWrap: 'anywhere'},
});

const count = (n: number, one: string, many = `${one}s`): string =>
  `${n} ${n === 1 ? one : many}`;

function summary(progress: UploadProgress): string {
  const {status, library, otherFiles, leftOut} = progress;
  const ready = count(library?.names.length ?? 0, 'icon');
  if (status === 'failed') {
    return 'The converter did not load. Check the connection and try again.';
  }
  if (!library && progress.refused.length === 1) {
    const [{path, reason}] = progress.refused;
    return `${path} is not converted: ${reason}.`;
  }
  if (progress.total === 0) {
    return 'There are no SVG files in what you chose.';
  }
  return [
    status === 'cancelled' ? `Cancelled. ${ready} ready.` : `${ready} ready.`,
    progress.refused.length &&
      `${count(progress.refused.length, 'drawing')} not converted.`,
    leftOut && `${count(leftOut, 'file')} past the limit of one upload.`,
    otherFiles && `${count(otherFiles, 'file')} not SVG.`,
  ]
    .filter(Boolean)
    .join(' ');
}

function Notes({title, lines}: {title: string; lines: readonly string[]}) {
  const hidden = lines.length - MOST_NOTES;
  return (
    lines.length > 0 && (
      <Collapsible trigger={title} defaultIsOpen={false}>
        <VStack gap={1}>
          {lines.slice(0, MOST_NOTES).map(line => (
            <Text
              key={line}
              display="block"
              type="supporting"
              color="secondary"
              xstyle={styles.note}>
              {line}
            </Text>
          ))}
          {hidden > 0 && (
            <Text type="supporting" color="secondary">
              {`and ${hidden} more`}
            </Text>
          )}
        </VStack>
      </Collapsible>
    )
  );
}

export function UploadPanel({upload}: {upload: Upload}) {
  const {progress, start, cancel} = upload;
  const files = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const model = useRef<HTMLInputElement>(null);
  const [isOver, setIsOver] = useState(false);
  const isBusy = progress?.status === 'converting';

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setIsOver(false);
    start(filesOfDrop(event.dataTransfer));
  };
  const input = (
    ref: RefObject<HTMLInputElement | null>,
    label: string,
    attributes: ComponentProps<'input'>,
  ) => (
    <input
      {...attributes}
      ref={ref}
      type="file"
      hidden
      aria-label={label}
      onChange={({currentTarget}) => {
        const chosen = filesOfInput(currentTarget.files ?? []);
        // The same choice again must be a change too.
        currentTarget.value = '';
        if (chosen.length) {
          start(chosen);
        }
      }}
    />
  );

  return (
    <VStack
      gap={3}
      xstyle={[styles.drop, isOver && styles.dropOver]}
      role="group"
      aria-label="Your own icons"
      onDragOver={event => {
        event.preventDefault();
        setIsOver(true);
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={drop}>
      <VStack gap={1}>
        <Text type="label">Your own icons</Text>
        <Text type="supporting" color="secondary">
          Drop SVG files, a folder or a TopoIcon file here. They stay in this
          browser: nothing goes to a server, and the page forgets them when you
          reload. Use only icons that you have the right to use.
        </Text>
      </VStack>
      <HStack gap={2} wrap="wrap">
        <Button
          label="Choose files"
          size="sm"
          onClick={() => files.current?.click()}
        />
        <Button
          label="Choose a folder"
          size="sm"
          onClick={() => folder.current?.click()}
        />
        <Button
          label="Open a TopoIcon file"
          size="sm"
          onClick={() => model.current?.click()}
        />
        {isBusy && (
          <Button label="Cancel" size="sm" variant="ghost" onClick={cancel} />
        )}
      </HStack>
      {input(files, 'SVG files', {
        multiple: true,
        accept: '.svg,image/svg+xml',
      })}
      {input(folder, 'Folder of SVG files', {
        multiple: true,
        webkitdirectory: '',
      })}
      {input(model, 'TopoIcon file', {accept: '.ts,.js,.mjs,.bin'})}
      {isBusy && (
        <ProgressBar
          label="Converting icons"
          value={progress.done}
          max={progress.total || 1}
          isIndeterminate={!progress.total}
          hasValueLabel
          formatValueLabel={(value, max) => `${value} of ${max}`}
        />
      )}
      <Text type="supporting" role="status">
        {progress && !isBusy ? summary(progress) : ''}
      </Text>
      {progress && (
        <Notes
          title={`${count(progress.refused.length, 'drawing')} not converted`}
          lines={progress.refused.map(({path, reason}) => `${path}: ${reason}`)}
        />
      )}
      {progress && !isBusy && (
        <Notes
          title={`${count(progress.fixedCorners.length, 'icon')} with fixed corners`}
          lines={progress.fixedCorners}
        />
      )}
      {!isBusy && progress?.library?.bytes && (
        <DownloadPanel
          bytes={progress.library.bytes}
          iconCount={progress.library.names.length}
        />
      )}
      <Text type="supporting" color="secondary">
        The converter uses PathKit.{' '}
        <Link href={PATHKIT_LICENSE} isExternalLink type="supporting">
          Licence of PathKit
        </Link>
      </Text>
    </VStack>
  );
}
