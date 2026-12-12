// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file DocImage.tsx
 * @input A picture from the CLI's docs, read with `{images: true}`: its site
 *   paths, its text alternative or `decorative`, and an image block's caption.
 * @output An `<img>` (a `<picture>` before the mode resolves) at the size the
 *   build read from its file, lazy loaded; a captioned block is a `<figure>`.
 * @position Rendered for an image block by ContentBlockRenderer and for a
 *   do/don't item's image by BestPracticesBlock.
 */

import * as stylex from '@stylexjs/stylex';
import {Text} from '@astryxdesign/core/Text';
import {ThemedImage} from '../blog/ThemedImage';
import {renderInlineMarkdown} from './inlineMarkdown';
import {docsImageSizes} from '../../generated/docsRegistry';
import type {DocImageSource} from '../../generated/docsRegistry';

const styles = stylex.create({
  figure: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    marginBlock: 0,
    marginInline: 0,
  },
});

export function DocImage({
  image,
  caption,
}: {
  image: DocImageSource;
  caption?: string;
}) {
  const picture = (
    <ThemedImage
      lightSrc={image.src}
      darkSrc={image.darkSrc}
      alt={image.decorative ? '' : (image.alt ?? '')}
      size={docsImageSizes[image.src]}
    />
  );
  if (caption == null) {
    return picture;
  }
  return (
    <figure {...stylex.props(styles.figure)}>
      {picture}
      <figcaption>
        <Text type="supporting" display="block">
          {renderInlineMarkdown(caption)}
        </Text>
      </figcaption>
    </figure>
  );
}
