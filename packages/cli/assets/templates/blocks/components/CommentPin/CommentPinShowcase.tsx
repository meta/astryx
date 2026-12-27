// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input Two caller-positioned comment pins over an image, each with the
 *   thread it opens
 * @output A grouped pin with a three-circle participant cap, its total and an
 *   unread dot, and a single pin; each opens its thread in a popover and is
 *   highlighted while it is open, and opening one thread closes the other
 * @position CommentPin docsite showcase and copyable CLI block
 */

import * as stylex from '@stylexjs/stylex';
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Card} from '@astryxdesign/core/Card';
import {CommentPin} from '@astryxdesign/core/CommentPin';
import {VStack} from '@astryxdesign/core/Layout';
import {usePopover} from '@astryxdesign/core/Popover';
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

export default function CommentPinShowcase() {
  const groupThread = usePopover({dialogLabel: '5 comments, 2 unread'});
  const singleThread = usePopover({dialogLabel: 'Comment from Nam Tran'});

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
            isHighlighted={groupThread.isOpen}
            ref={groupThread.triggerRef}
            onClick={groupThread.toggle}
            {...groupThread.triggerProps}
            xstyle={[styles.pin, styles.pinAt('34%', '38%')]}
          />
          {groupThread.render(
            <Text type="body">
              Ami, Drew and 2 others left 5 comments on the lighting.
            </Text>,
            {placement: 'below', alignment: 'start'},
          )}
          <CommentPin
            label="Open comment from Nam"
            participants={[NAM]}
            isHighlighted={singleThread.isOpen}
            ref={singleThread.triggerRef}
            onClick={singleThread.toggle}
            {...singleThread.triggerProps}
            xstyle={[styles.pin, styles.pinAt('68%', '70%')]}
          />
          {singleThread.render(
            <Text type="body">Nam: crop the right edge a little.</Text>,
            {placement: 'below', alignment: 'start'},
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
