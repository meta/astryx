// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentEvent.tsx
 * @input Uses React, StyleX, Item, Link, Text, Timestamp and the family's icons
 * @output Exports CommentEvent and CommentEventProps
 * @position An activity row in a comment timeline; CommentList renders one per
 *   event
 */

import type {MouseEvent, ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '@astryxdesign/core';
import {Center} from '@astryxdesign/core/Center';
import {Item} from '@astryxdesign/core/Item';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Text} from '@astryxdesign/core/Text';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {mergeProps, themeProps} from '@astryxdesign/core/utils';
import {CommentIcon} from './icons';
import {eventAnchorId, hasContent} from './utils';
import type {CommentActivityEvent} from './types';
import {AuthorName, partStyles} from './CommentParts';

export interface CommentEventProps extends BaseProps<HTMLElement> {
  /** The activity: what happened, who did it, and when. */
  event: CommentActivityEvent;
  /**
   * A row you draw yourself, in place of the default one. It keeps the
   * event's link target.
   */
  children?: ReactNode;
}

/**
 * An activity row in a comment timeline, such as a status change: its icon in
 * the avatar column, what happened, who did it, and a time that links to the
 * row.
 *
 * @example
 * ```
 * <CommentEvent event={{id: 'status', label: 'Status changed to Ready', createdAt}} />
 * ```
 */
export function CommentEvent({
  event,
  children,
  xstyle,
  className,
  style,
  ...rest
}: CommentEventProps) {
  const anchorId = eventAnchorId(event.id);
  const href = event.href ?? `#${anchorId}`;
  if (hasContent(children)) {
    return (
      <VStack
        id={anchorId}
        width="100%"
        data-comments-event-id={event.id}
        {...rest}
        {...mergeProps(
          themeProps('comment-event'),
          stylex.props(xstyle),
          className,
          style,
        )}>
        {children}
      </VStack>
    );
  }
  const {onClick, ...itemRest} = rest;
  return (
    <Item
      id={anchorId}
      data-comments-event-id={event.id}
      {...itemRest}
      onClick={onClick as ((event: MouseEvent<Element>) => void) | undefined}
      density="compact"
      align="start"
      xstyle={[partStyles.eventRow, xstyle]}
      className={className}
      style={style}
      startContent={
        <Center xstyle={partStyles.avatarSpacer} aria-hidden="true">
          <CommentIcon name="event" size="md" />
        </Center>
      }
      label={event.label}
      description={
        event.actor != null || event.description != null ? (
          <HStack gap={1} align="center" wrap="wrap">
            {event.actor != null && <AuthorName author={event.actor} />}
            {event.description != null && (
              <Text type="supporting" color="secondary">
                {event.description}
              </Text>
            )}
          </HStack>
        ) : undefined
      }
      endContent={
        <Link href={href} type="supporting" color="secondary">
          <Timestamp
            value={event.createdAt}
            format="relative_short"
            type="inherit"
            color="inherit"
            isLive
          />
        </Link>
      }
    />
  );
}

CommentEvent.displayName = 'CommentEvent';
