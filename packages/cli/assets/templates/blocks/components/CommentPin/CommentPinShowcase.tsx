// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input Two caller-positioned comment pins over an image and one controlled
 *   selection that may be empty
 * @output A grouped pin with a three-circle participant cap, its total and an
 *   unread dot, and a single pin; selecting a pin clears the other, and
 *   activating the selected pin clears the selection
 * @position CommentPin docsite showcase and copyable CLI block
 */

import {useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Card} from '@astryxdesign/core/Card';
import {CommentPin} from '@astryxdesign/core/CommentPin';
import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

const AMI = {
  id: 'ami',
  name: 'Ami Pena',
  src: '/template-assets/DATA-Ami-Pena.png',
};
const DREW = {
  id: 'drew',
  name: 'Drew Young',
  src: '/template-assets/DATA-Drew-Young.png',
};
const NAM = {
  id: 'nam',
  name: 'Nam Tran',
  src: '/template-assets/DATA-Nam-Tran.png',
};
const JIHOO = {
  id: 'jihoo',
  name: 'Jihoo Song',
  src: '/template-assets/DATA-Jihoo-Song.png',
};

const styles = stylex.create({
  stage: {
    position: 'relative',
  },
  // The host maps each anchor point to the pin's bottom-start corner. In
  // right-to-left that corner is on the right, so the pin moves back by its
  // own width.
  pin: {
    position: 'absolute',
    transform: {
      default: 'translateY(-100%)',
      ':dir(rtl)': 'translate(-100%, -100%)',
    },
  },
  // A photo does not mirror in right-to-left, so its points are physical.
  pinAt: (x: string, y: string) => ({
    left: x,
    top: y,
  }),
});

type PinId = 'group' | 'single';

export default function CommentPinShowcase() {
  const [selected, setSelected] = useState<PinId | null>('group');
  const select = (id: PinId) => (isSelected: boolean) =>
    setSelected(isSelected ? id : null);

  return (
    <VStack gap={3} width="100%">
      <Text as="h3" type="display-3" weight="bold">
        Spring campaign photo
      </Text>
      <Card padding={0}>
        <VStack xstyle={styles.stage}>
          <AspectRatio ratio={16 / 9} fit="cover">
            <img
              src="/template-assets/light-working-horizontal-1.png"
              alt="A person writing on a tablet at a wooden table"
            />
          </AspectRatio>
          <CommentPin
            label="Open 5 comments from Ami, Drew, and 2 others, 2 unread"
            participants={[AMI, DREW, NAM, JIHOO]}
            threadCount={5}
            unreadCount={2}
            isSelected={selected === 'group'}
            onSelectedChange={select('group')}
            xstyle={[styles.pin, styles.pinAt('34%', '38%')]}
          />
          <CommentPin
            label="Open comment from Nam"
            participants={[NAM]}
            isSelected={selected === 'single'}
            onSelectedChange={select('single')}
            xstyle={[styles.pin, styles.pinAt('68%', '70%')]}
          />
        </VStack>
      </Card>
    </VStack>
  );
}
