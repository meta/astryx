// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input One comment pin and its lead commenter
 * @output A document passage with a comment pin in its trailing margin;
 *   activating the pin toggles its own selection and aria-pressed state
 * @position Copyable CommentPin placement example
 */

import {Card} from '@astryxdesign/core/Card';
import {CommentPin} from '@astryxdesign/core/CommentPin';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

export default function CommentPinInMargin() {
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
          />
        </HStack>
        <Text type="supporting" color="secondary">
          Last edited by Maya Chen on November 30
        </Text>
      </VStack>
    </Card>
  );
}
