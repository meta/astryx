// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {InboxIcon} from '@astryxdesign/template-icons';
import {useToast} from '@astryxdesign/core/Toast';

export default function EmptyStateCompact() {
  const showToast = useToast();
  return (
    <EmptyState
      icon={<Icon icon={InboxIcon} size="lg" />}
      title="No notifications"
      description="You're all caught up. New notifications will appear here."
      actions={
        <>
          <Button
            onClick={() =>
              showToast({body: 'Demo: notification settings would open here'})
            }
            label="Settings"
            variant="secondary"
            size="sm"
          />
          <Button
            onClick={() =>
              showToast({
                body: 'Demo: notifications would be checked again here',
              })
            }
            label="Refresh"
            variant="primary"
            size="sm"
          />
        </>
      }
      isCompact
    />
  );
}
