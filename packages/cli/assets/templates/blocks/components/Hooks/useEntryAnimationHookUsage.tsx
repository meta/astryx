// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import * as stylex from '@stylexjs/stylex';
import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {
  useEntryAnimation,
  type EntryAnimationPreset,
} from '@astryxdesign/core/hooks';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {ToggleButton, ToggleButtonGroup} from '@astryxdesign/core/ToggleButton';
import {Heading, Text} from '@astryxdesign/core/Text';

const PRESETS: EntryAnimationPreset[] = [
  'slideDown',
  'slideUp',
  'fadeIn',
  'scaleIn',
];

const styles = stylex.create({
  notice: {
    width: '100%',
  },
});

function ValidationNotice({
  preset,
  message,
}: {
  preset: EntryAnimationPreset;
  message: string;
}) {
  const entryStyle = useEntryAnimation(preset);
  return (
    <div
      {...stylex.props(styles.notice, entryStyle)}
      data-testid="entry-notice">
      <Card padding={3}>
        <Text type="body">{message}</Text>
      </Card>
    </div>
  );
}

export default function UseEntryAnimationHookUsage() {
  const [preset, setPreset] = useState<EntryAnimationPreset>('slideDown');
  const [isVisible, setIsVisible] = useState(false);

  return (
    <Card width={380} maxWidth="100%" padding={4}>
      <VStack gap={3}>
        <Heading level={3}>Mount-only entry animation</Heading>
        <Text type="body" color="secondary">
          Dynamically mounted notices animate using the selected preset.
        </Text>

        <ToggleButtonGroup
          label="Animation preset"
          value={preset}
          onChange={next => {
            if (next != null) {
              setPreset(next as EntryAnimationPreset);
              setIsVisible(false);
            }
          }}>
          {PRESETS.map(item => (
            <ToggleButton key={item} value={item} label={item} />
          ))}
        </ToggleButtonGroup>

        <HStack gap={2}>
          <Button
            label={isVisible ? 'Dismiss notice' : 'Show notice'}
            variant="secondary"
            onClick={() => setIsVisible(visible => !visible)}
          />
        </HStack>

        {isVisible && (
          <ValidationNotice
            key={preset}
            preset={preset}
            message={`Mounted dynamically with the "${preset}" preset.`}
          />
        )}
      </VStack>
    </Card>
  );
}
