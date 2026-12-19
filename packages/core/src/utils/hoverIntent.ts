// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file hoverIntent.ts
 * @input Mouse and pen hover entries and exits that an owner hook reports
 * @output Exports HoverGestureRecognizer, its HoverIntent setting and the
 *   HoverOwner callbacks it drives
 * @position Shared hover timing for Core hover-shown surfaces: the entry
 *   delay, the exit guard and the hand-off within a group. It holds no touch
 *   code, so components that must not load the gesture modules can use it
 *
 * The owner hook listens for hover itself and calls `enter` and `leave`.
 * This module only times them, so it never sees a finger and registers no
 * listener of its own.
 */

import {realmValue, sharedKey} from '../utils/sharedRealm';

/** When a hover shows and hides an owner's surface. */
export interface HoverIntent {
  /** Delay from the entry to the show, against a pointer that brushes past. */
  enterMs: number;
  /** Delay from the exit to the hide, so the pointer can reach the surface. */
  exitMs: number;
  /**
   * A name shared by owners of one kind. While one owner of the group is
   * open in a document, an entry on another owner of the group shows at once
   * and hides the open one.
   */
  group?: string;
}

/** What an owner lets the recognizer read and do. */
export interface HoverOwner {
  /** False when a show must not run now, for example while disabled. */
  canShow: () => boolean;
  /** False when the owner neither opens at once nor closes for the group. */
  joinsGroup: () => boolean;
  /** Whether the owner's surface is open now. */
  isOpen: () => boolean;
  show: () => void;
  hide: () => void;
}

interface GroupMember {
  recognizer: HoverGestureRecognizer;
  owner: HoverOwner;
}

/** The open member of each group, per document. */
const openMembers = realmValue(
  sharedKey('gestures/hover-groups', 1),
  () => new WeakMap<Document, Map<string, GroupMember>>(),
  value => value instanceof WeakMap,
);

function groupsOf(document: Document): Map<string, GroupMember> {
  let groups = openMembers.get(document);
  if (groups == null) {
    groups = new Map();
    openMembers.set(document, groups);
  }
  return groups;
}

/** Times hover shows and hides for one owner. */
export class HoverGestureRecognizer {
  readonly kind = 'hover';
  private enterTimer: ReturnType<typeof setTimeout> | null = null;
  private exitTimer: ReturnType<typeof setTimeout> | null = null;
  private membership: {document: Document; group: string} | null = null;

  /**
   * A mouse or pen entered the owner's trigger. Shows after `enterMs`, or at
   * once when another open member of the group hands off to this owner.
   */
  enter(document: Document, intent: HoverIntent, owner: HoverOwner): void {
    this.cancel();
    if (!owner.canShow()) {
      return;
    }
    const {group} = intent;
    if (group != null && owner.joinsGroup()) {
      const groups = groupsOf(document);
      const open = groups.get(group);
      if (open != null && open.recognizer !== this && open.owner.isOpen()) {
        open.recognizer.handOff();
        open.owner.hide();
        this.showAsMember(document, group, owner);
        return;
      }
    }
    this.enterTimer = setTimeout(() => {
      this.enterTimer = null;
      if (!owner.canShow()) {
        return;
      }
      if (group != null && owner.joinsGroup()) {
        this.showAsMember(document, group, owner);
      } else {
        owner.show();
      }
    }, intent.enterMs);
  }

  /** The pointer left the trigger and the surface. Hides after `exitMs`. */
  leave(intent: HoverIntent, hide: () => void): void {
    this.cancel();
    this.exitTimer = setTimeout(() => {
      this.exitTimer = null;
      this.leaveGroup();
      hide();
    }, intent.exitMs);
  }

  /** Drops a pending show, for example when a pen lands on the trigger. */
  cancelEnter(): void {
    if (this.enterTimer != null) {
      clearTimeout(this.enterTimer);
      this.enterTimer = null;
    }
  }

  /** Drops a pending hide, for example when the pointer reaches the surface. */
  cancelExit(): void {
    if (this.exitTimer != null) {
      clearTimeout(this.exitTimer);
      this.exitTimer = null;
    }
  }

  /** Drops both pending timers. */
  cancel(): void {
    this.cancelEnter();
    this.cancelExit();
  }

  /**
   * The trigger went away. A pending show is dropped, because nothing can
   * point at the trigger any more. A pending hide still runs, so a surface
   * the pointer left during the exit guard does not stay open.
   */
  detach(): void {
    this.cancelEnter();
  }

  /**
   * The owner showed or hid for another reason, such as keyboard focus, a
   * press or Escape: it is no longer the open member of its group.
   */
  closed(): void {
    this.leaveGroup();
  }

  private showAsMember(
    document: Document,
    group: string,
    owner: HoverOwner,
  ): void {
    groupsOf(document).set(group, {recognizer: this, owner});
    this.membership = {document, group};
    owner.show();
  }

  private handOff(): void {
    this.cancel();
    this.leaveGroup();
  }

  private leaveGroup(): void {
    const membership = this.membership;
    if (membership == null) {
      return;
    }
    this.membership = null;
    const groups = groupsOf(membership.document);
    if (groups.get(membership.group)?.recognizer === this) {
      groups.delete(membership.group);
    }
  }
}
