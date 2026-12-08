// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input One comment pin, its lead commenter, and the thread it opens
 * @output A document passage with a comment pin in its trailing margin;
 *   activating the pin opens its thread in a popover, and the pin is
 *   highlighted while the thread is open
 * @position Copyable CommentPin placement example
 */

import {Card} from '@astryxdesign/core/Card';
import {CommentPin} from '@astryxdesign/core/CommentPin';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout';
import {usePopover} from '@astryxdesign/core/Popover';
import {Text} from '@astryxdesign/core/Text';

export default function CommentPinInMargin() {
  const thread = usePopover({dialogLabel: 'Comment from Maya Chen'});

  return (
    <Card padding={5} width={520}>
      <VStack gap={3}>
        <Text as="h2" type="display-3" weight="bold">
          Launch checklist
        </Text>
        <HStack gap={5} align="start">
          <StackItem size="fill">
            <Text type="body">
              Move the pricing page to the new plans before Thursday, and keep
              the old plans available to customers who are mid-renewal.
            </Text>
          </StackItem>
          <CommentPin
            label="Open comment from Maya Chen"
            participants={[{id: 'maya', name: 'Maya Chen'}]}
            isHighlighted={thread.isOpen}
            ref={thread.triggerRef}
            onClick={thread.toggle}
            {...thread.triggerProps}
          />
          {thread.render(
            <Card width={260} padding={3} variant="transparent">
              <VStack gap={1}>
                <Text type="body" weight="bold">
                  Maya Chen
                </Text>
                <Text type="body">
                  Can we keep the old plans for one more renewal cycle?
                </Text>
              </VStack>
            </Card>,
            {placement: 'below', alignment: 'end'},
          )}
        </HStack>
        <Text type="supporting" color="secondary">
          Last edited by Maya Chen on November 30
        </Text>
      </VStack>
    </Card>
  );
}
