// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file DownloadPanel.tsx
 * @input The model file of the converted icons
 * @output Exports `DownloadPanel`: saves the file, and says how to use it
 * @position TopoIcon playground; at the end of UploadPanel.tsx. The browser
 *   makes the file, so no server sees it.
 */

import {Button} from '@astryxdesign/core/Button';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {modelText} from './modelFile';

const FILE_NAME = 'topoicon-icons';

function save(name: string, content: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([content], {type}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The download starts after this task.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DownloadPanel({
  bytes,
  iconCount,
}: {
  bytes: Uint8Array<ArrayBuffer>;
  iconCount: number;
}) {
  return (
    <VStack gap={2} role="group" aria-label="Download your icons">
      <HStack gap={2} wrap="wrap">
        <Button
          label="Download TopoIcon file"
          size="sm"
          variant="primary"
          onClick={() =>
            save(
              `${FILE_NAME}.ts`,
              modelText(bytes, iconCount),
              'text/plain;charset=utf-8',
            )
          }
        />
        <Button
          label="Download as binary"
          size="sm"
          onClick={() =>
            save(`${FILE_NAME}.bin`, bytes, 'application/octet-stream')
          }
        />
      </HStack>
      <Text type="supporting" color="secondary">
        The file is source code with your icons as text. Give its topoiconModel
        to topoiconGlyphs() from @astryxdesign/lab, then draw a glyph with
        IconNext. The file has the drawings, not the settings of this page. Lab
        draws every stroke 2 units wide at weight 500, so thinner and wider
        strokes change. Lab is experimental, and the format can change.
      </Text>
    </VStack>
  );
}
