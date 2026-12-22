// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CommentHistoryDialog.tsx
 * @input Uses React, Dialog, Layout, Banner, EmptyState, Lab's
 *   LoadingMessage and CommentHistoryVersion
 * @output Exports HistoryDialog, a comment's edit history in a dialog, and
 *   its HistoryState
 * @position Loaded on demand by the Comments provider when a history opens,
 *   so a page that opens no history loads none of this code
 */

import {Banner} from '@astryxdesign/core/Banner';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout';
import {useTranslator} from '@astryxdesign/core/i18n';
import {LoadingMessage} from '../internal/LoadingMessage';
import {useStatusAnnouncement} from '../useStatusAnnouncement';
import {CommentHistoryVersion} from './CommentHistoryVersion';
import type {CommentVersion} from './types';
import type {AnyComment} from './utils';

/** Runs beneath Dialog so useAnnounce reaches its modal scope. */
function BusyStatus({isBusy, message}: {isBusy: boolean; message: string}) {
  useStatusAnnouncement(isBusy ? message : null, 'polite', {
    skipPageLoad: true,
  });
  return null;
}

export type HistoryState = {
  comment: AnyComment;
  versions: readonly CommentVersion[];
  isLoading: boolean;
  error?: string;
};

export function HistoryDialog({
  history,
  onClose,
}: {
  history: HistoryState | null;
  onClose: () => void;
}) {
  const t = useTranslator();
  if (history == null) {
    return null;
  }
  return (
    <Dialog isOpen onOpenChange={open => !open && onClose()} purpose="info">
      <Layout
        height="auto"
        header={
          <DialogHeader
            title={t('@astryx.comments.historyTitle')}
            subtitle={t('@astryx.comments.historySubtitle', {
              name: history.comment.author.name,
            })}
            onOpenChange={open => !open && onClose()}
            hasDivider
          />
        }
        content={
          <LayoutContent>
            {/* Keep the announcement owner beneath Dialog: the shared channel
                routes its busy start into this modal. */}
            <BusyStatus
              isBusy={history.isLoading}
              message={t('@astryx.comments.historyLoading')}
            />
            {/* The shared channel is not available while a native modal is
                open. A persistent alert slot inside the dialog delivers the
                failure. The slot mounts empty, and the Banner renders into
                it. */}
            <div role="alert">
              {!history.isLoading && history.error != null && (
                <Banner
                  status="error"
                  title={t('@astryx.comments.historyFailed')}
                  description={history.error}
                  container="section"
                />
              )}
            </div>
            {history.isLoading ? (
              <LoadingMessage
                size="lg"
                label={t('@astryx.comments.historyLoading')}
              />
            ) : history.error != null ? null : history.versions.length === 0 ? (
              <EmptyState
                title={t('@astryx.comments.historyEmptyTitle')}
                description={t('@astryx.comments.historyEmptyDescription')}
                isCompact
              />
            ) : (
              <VStack gap={3}>
                {history.versions.map(version => (
                  <CommentHistoryVersion key={version.id} version={version} />
                ))}
              </VStack>
            )}
          </LayoutContent>
        }
      />
    </Dialog>
  );
}
