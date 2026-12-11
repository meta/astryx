// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import * as stylex from '@stylexjs/stylex';
import {Markdown} from '@astryxdesign/core/Markdown';
import Image from 'next/image';
import {Text} from '@astryxdesign/core/Text';
import {renderInlineMarkdown} from './inlineMarkdown';
import {layout} from '../../layout.stylex';

const styles = stylex.create({
  // marginBlock: 0 — the <p> UA margin would otherwise double up with the
  // VStack gap that already spaces blocks apart.
  prose: {maxWidth: layout.proseMaxWidth, marginBlock: 0},
});

export function ProseBlock({text, rich}: {text: string; rich?: boolean}) {
  const image = rich
    ? /^!\[([^\]]*)\]\((\/images\/chart-example-placeholder\.png)\)$/.exec(text)
    : null;
  if (image) {
    return (
      <Image
        src={image[2]}
        alt={image[1]}
        width={888}
        height={592}
        style={{maxWidth: '100%', height: 'auto'}}
      />
    );
  }
  if (rich) {
    return (
      <Text as="p" display="block" xstyle={styles.prose}>
        <Markdown display="inline">{text}</Markdown>
      </Text>
    );
  }
  return (
    <Text as="p" display="block" xstyle={styles.prose}>
      {renderInlineMarkdown(text)}
    </Text>
  );
}
