// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {RubyAnnotation} from '@astryxdesign/core/RubyAnnotation';
import {Text} from '@astryxdesign/core/Text';

const meta: Meta<typeof RubyAnnotation> = {
  title: 'Core/RubyAnnotation',
  component: RubyAnnotation,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof RubyAnnotation>;

export const Pinyin: Story = {
  render: () => (
    <Text type="large">
      <RubyAnnotation
        lang="zh-Hant"
        annotationLang="zh-Latn"
        segments={[
          {text: '滾', reading: 'gǔn'},
          {text: '滾', reading: 'gǔn'},
          {text: '長', reading: 'cháng'},
          {text: '江', reading: 'jiāng'},
          {text: '東', reading: 'dōng'},
          {text: '逝', reading: 'shì'},
          {text: '水', reading: 'shuǐ'},
        ]}
      />
    </Text>
  ),
};

export const Furigana: Story = {
  render: () => (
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
  ),
};

export const SizingPolicy: Story = {
  render: () => (
    <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
      {[0.45, 0.55, 0.65].map(ratio => (
        <Text key={ratio} type="large">
          {ratio}:{' '}
          <RubyAnnotation
            annotationLang="zh-Latn"
            annotationRatio={ratio}
            segments={[
              {text: '長', reading: 'cháng'},
              {text: '江', reading: 'jiāng'},
            ]}
          />
        </Text>
      ))}
    </div>
  ),
};

export const Hidden: Story = {
  render: () => (
    <Text type="large">
      <RubyAnnotation
        hasReadings={false}
        segments={[
          {text: '第', reading: 'dì'},
          {text: '一', reading: 'yī'},
          {text: '回', reading: 'huí'},
        ]}
      />
    </Text>
  ),
};
