// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Chat/internal/status.ts
 * @input The strings catalog and a delivery or tool-call state
 * @output The catalog word for that state (ChatMessageMetadata delivery, ChatToolCalls call state)
 * @position Chat-folder helper; the words themselves live in src/i18n/strings.ts (B19 block).
 */
import type {Strings} from '../../i18n/strings';

export type DeliveryStatus =
  'sending' | 'sent' | 'delivered' | 'read' | 'error';
export type ToolCallStatus = 'pending' | 'running' | 'complete' | 'error';

export function deliveryWord(strings: Strings, status: DeliveryStatus): string {
  switch (status) {
    case 'sending':
      return strings.chatStatusSending;
    case 'sent':
      return strings.chatStatusSent;
    case 'delivered':
      return strings.chatStatusDelivered;
    case 'read':
      return strings.chatStatusRead;
    case 'error':
      return strings.chatStatusError;
  }
}

export function toolCallWord(strings: Strings, status: ToolCallStatus): string {
  switch (status) {
    case 'pending':
      return strings.chatToolPending;
    case 'running':
      return strings.chatToolRunning;
    case 'complete':
      return strings.chatToolComplete;
    case 'error':
      return strings.chatToolError;
  }
}
