// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentHistoryVersion.tsx
 * @input Uses React, Section, Timestamp, Text and CommentMarkdown
 * @output Exports CommentHistoryVersion and CommentHistoryVersionProps
 * @position One version in a comment's edit history; the history dialog
 *   renders one per version
 */

import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '@astryxdesign/core';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Section} from '@astryxdesign/core/Section';
import {Text} from '@astryxdesign/core/Text';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {useTranslator} from '@astryxdesign/core/i18n';
import {mergeProps, themeProps} from '@astryxdesign/core/utils';
import {CommentMarkdown} from './CommentMarkdown';
import {useOptionalCommentsContext} from './CommentsScope';
import type {CommentVersion} from './types';

export interface CommentHistoryVersionProps extends BaseProps<HTMLElement> {
  /** The version: its body, when it was saved, and who saved it. */
  version: CommentVersion;
  /** A body you draw yourself, in place of the version's Markdown. */
  children?: ReactNode;
}

/**
 * One version in a comment's edit history: when it was saved, who saved it,
 * whether it is the current text, and its body. The current version takes a
 * muted fill.
 *
 * @example
 * ```
 * <CommentHistoryVersion version={version} />
 * ```
 */
export function CommentHistoryVersion({
  version,
  children,
  xstyle,
  className,
  style,
  ...rest
}: CommentHistoryVersionProps) {
  const t = useTranslator();
  const scope = useOptionalCommentsContext();
  return (
    <Section
      variant={version.isCurrent === true ? 'muted' : 'transparent'}
      padding={2}
      {...rest}
      {...mergeProps(
        themeProps('comment-history-version'),
        stylex.props(xstyle),
        className,
        style,
      )}>
      <VStack gap={1.5}>
        <HStack gap={1} align="center" wrap="wrap">
          <Timestamp value={version.editedAt} format="date_time" />
          {version.author != null && (
            <Text type="supporting" color="secondary">
              {t('@astryx.comments.versionAuthor', {
                name: version.author.name,
              })}
            </Text>
          )}
          {version.isCurrent === true && (
            <Text type="supporting" weight="semibold">
              {t('@astryx.comments.currentVersion')}
            </Text>
          )}
        </HStack>
        {children ?? (
          <CommentMarkdown
            body={version.body}
            agentCommands={scope?.agentCommands ?? []}
            plugins={scope?.markdownPlugins}
            inlinePlugins={scope?.markdownInlinePlugins}
          />
        )}
      </VStack>
    </Section>
  );
}

CommentHistoryVersion.displayName = 'CommentHistoryVersion';
