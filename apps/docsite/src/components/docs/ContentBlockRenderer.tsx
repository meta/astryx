// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {ProseBlock} from './ProseBlock';
import {CodeBlockRenderer} from './CodeBlock';
import {TableBlock} from './TableBlock';
import {ListBlock} from './ListBlock';
import {DocImage} from './DocImage';
import {BestPracticesBlock, guidanceRow} from './BestPracticesBlock';
import {isGuidanceList} from './docOutline';
import {Heading} from '@astryxdesign/core/Text';
import type {ContentBlock} from '../../generated/docsRegistry';

export function ContentBlockRenderer({
  block,
  richProse,
}: {
  block: ContentBlock;
  richProse?: boolean;
}) {
  switch (block.type) {
    case 'prose':
      return <ProseBlock text={block.text ?? ''} rich={richProse} />;
    case 'heading': {
      const headingBlock = block as ContentBlock & {
        level?: 3 | 4 | 5 | 6;
      };
      return (
        <Heading level={headingBlock.level ?? 3}>
          {headingBlock.text ?? ''}
        </Heading>
      );
    }
    case 'code':
      return (
        <CodeBlockRenderer
          lang={block.lang ?? 'text'}
          code={block.code ?? ''}
          label={block.label}
        />
      );
    case 'table':
      return (
        <TableBlock headers={block.headers ?? []} rows={block.rows ?? []} />
      );
    case 'list':
      // A do or dont list with a picture shows as guidance rows, as a
      // guidance section does, so the picture is never dropped.
      if (
        isGuidanceList(block) &&
        (block.items ?? []).some(item => typeof item !== 'string')
      ) {
        const guidance = block.style === 'do';
        // Doc pages read their content with swatch tags kept, so the rows
        // draw them, as every other block here does.
        return (
          <BestPracticesBlock
            items={(block.items ?? []).map(item => guidanceRow(guidance, item))}
            swatches
          />
        );
      }
      return (
        <ListBlock
          items={(block.items ?? []).map(item =>
            typeof item === 'string' ? item : item.text,
          )}
          listStyle={block.style}
          rich={richProse}
        />
      );
    case 'image':
      return block.src == null ? null : (
        <DocImage
          image={{
            src: block.src,
            darkSrc: block.darkSrc,
            alt: block.alt,
            decorative: block.decorative,
          }}
          caption={block.caption}
        />
      );
    default: {
      const type = (block as {type?: unknown}).type;
      if (
        type === 'workflow' ||
        type === 'collection' ||
        type === 'reference'
      ) {
        throw new Error(
          `Documentation block "${type}" requires the compiled graph renderer.`,
        );
      }
      return null;
    }
  }
}
