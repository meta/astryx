// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentHistoryVersion.tsx
 * @input Uses React, Section, Timestamp, Text and CommentMarkdown
 * @output Exports CommentHistoryVersion and CommentHistoryVersionProps
 * @position One version in a comment's edit history; the history dialog renders one
 *   per version
 */

import type {ReactNode, Ref} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {HStack} from '../HStack/HStack';
import {VStack} from '../VStack/VStack';
import {Section} from '../Section/Section';
import {Text} from '../Text/Text';
import {Timestamp} from '../Timestamp/Timestamp';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {CommentMarkdown} from './CommentMarkdown';
import {useOptionalCommentsContext} from './CommentsScope';
import type {CommentVersion} from './CommentsTypes';
import english from '../i18n/generated-english/Comments/CommentHistoryVersion.generated';

registerEnglishFallback(english);

/** Who saved one version of a comment. */
function VersionAuthor({author}: {author: CommentVersion['author']}) {
  const t = useComponentTranslator();
  if (author === undefined) {
    return null;
  }
  return (
    <Text type="supporting" color="secondary">
      {t('@astryx.comments.versionAuthor', {name: author.name})}
    </Text>
  );
}

export interface CommentHistoryVersionProps extends BaseProps<HTMLElement> {
  /** The root element. */
  ref?: Ref<HTMLDivElement>;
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
  ref,
  version,
  children,
  xstyle,
  className,
  style,
  ...rest
}: CommentHistoryVersionProps) {
  const t = useComponentTranslator();
  const scope = useOptionalCommentsContext();
  return (
    <Section
      ref={ref}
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
          <VersionAuthor author={version.author} />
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
