// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentEvent.tsx
 * @input Uses React, StyleX, Item, Link, Text, Timestamp and the family's icons
 * @output Exports CommentEvent and CommentEventProps
 * @position An activity row in a comment timeline; CommentList renders one per event
 */

import type {MouseEvent, ReactNode, Ref} from 'react';
import {isRenderable} from '../utils/isRenderable';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {Center} from '../Center/Center';
import {Item} from '../Item/Item';
import {HStack} from '../HStack/HStack';
import {VStack} from '../VStack/VStack';
import {Link} from '../Link/Link';
import {Text} from '../Text/Text';
import {Timestamp} from '../Timestamp/Timestamp';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {CommentIcon} from './icons';
import {eventAnchorId} from './utils';
import type {CommentActivityEvent} from './CommentsTypes';
import {AuthorName, partStyles} from './CommentParts';

export interface CommentEventProps extends BaseProps<HTMLElement> {
  /** The root element. */
  ref?: Ref<HTMLDivElement>;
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
  ref,
  event,
  children,
  xstyle,
  className,
  style,
  ...rest
}: CommentEventProps) {
  const anchorId = eventAnchorId(event.id);
  const href = event.href ?? `#${anchorId}`;
  if (children != null) {
    return (
      <VStack
        ref={ref}
        id={anchorId}
        width="100%"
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
      ref={ref}
      id={anchorId}
      {...itemRest}
      onClick={onClick as ((event: MouseEvent<Element>) => void) | undefined}
      density="compact"
      align="start"
      xstyle={[partStyles.eventRow, xstyle]}
      className={
        className == null
          ? themeProps('comment-event').className
          : `${themeProps('comment-event').className} ${className}`
      }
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
            {isRenderable(event.description) && (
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
