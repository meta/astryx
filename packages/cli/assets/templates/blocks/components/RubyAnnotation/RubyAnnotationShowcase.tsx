// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {RubyAnnotation} from '@astryxdesign/core/RubyAnnotation';
import {Stack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

export default function RubyAnnotationShowcase() {
  return (
    <Stack direction="vertical" gap={4} hAlign="center">
      <Text type="large">
        <RubyAnnotation
          lang="zh-Hant"
          annotationLang="zh-Latn"
          segments={[
            {text: '長', reading: 'cháng'},
            {text: '江', reading: 'jiāng'},
          ]}
        />
      </Text>
      <Text type="large">
        <RubyAnnotation
          lang="ja"
          annotationLang="ja"
          segments={[
            {text: '東京', reading: 'とうきょう'},
            {text: 'に'},
            {text: '行', reading: 'い'},
            {text: 'きます。'},
          ]}
        />
      </Text>
    </Stack>
  );
}
