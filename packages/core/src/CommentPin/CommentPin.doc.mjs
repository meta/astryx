// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CommentPin.doc.mjs
 * @input CommentPin API, anatomy, ownership boundaries, and examples
 * @output Consumer documentation for the comment pin
 * @position CLI and docsite metadata; the runnable showcase lives in
 *   packages/cli/assets/templates/blocks/components/CommentPin
 */

/** @type {import('@astryxdesign/cli/authoring').ComponentAnatomyElement[]} */
const anatomy = [
  {
    name: 'Marker surface',
    required: true,
    description:
      'The compact speech-bubble button surface, with a fixed 2px logical bottom-start corner, 28, 32, or 36px tall by size and padded equally on every side. It owns highlighted, disabled, hover, press, focus-visible, and grouped presentation, but no coordinates and no open state.',
  },
  {
    name: 'Representative avatars',
    required: true,
    description:
      'One Avatar for a single thread. A group shows its distinct participants as an AvatarGroup capped at three circles: up to three Avatars, or two Avatars plus the overflow indicator when more than three people participate. Avatars are decorative inside the marker; the button label owns accessibility.',
  },
  {
    name: 'Overflow indicator',
    required: false,
    description:
      'An ellipsis AvatarGroupOverflow circle that takes the third position when a group has more than three distinct participants. It shows no number, so the group count stays the pin’s only number. Decorative and non-interactive inside the pin.',
  },
  {
    name: 'Group count',
    required: false,
    description:
      'Exact total number of represented threads. Appears when threadCount is greater than one, before the unread dot when there is one; it is a quantity, not ordinal identity. Extra end padding keeps it clear of the pin’s edge.',
  },
  {
    name: 'Unread dot',
    required: false,
    description:
      'An accent StatusDot at the end of the pin that marks unread activity whenever unreadCount is above zero: after the group count, or after the participant on a single-thread pin. It adds no second number; decorative inside the pin.',
  },
];

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentPin',
  displayName: 'Comment Pin',
  // Keeps the registry route CommentPin had as a Lab component.
  registry: {aliases: ['lab/comment-pin']},
  group: 'Comments',
  category: 'Chat',
  keywords: [
    'annotation',
    'marker',
    'pin',
    'comment',
    'thread',
    'anchor',
    'avatar',
    'grouped comments',
    'image annotation',
    'margin comment',
  ],
  description:
    'Avatar-first button for opening one anchored annotation thread or a caller-defined group. A single marker shows its lead participant; a grouped marker shows up to three participant circles (two plus an ellipsis beyond three) and the total thread count. Whenever any represented thread is unread, an accent status dot appears after the count. Three sizes follow the element-size scale. Activation opens the area the pin annotates through `onClick`, and `isHighlighted` marks the pin while that area is open. With a `usePopover` thread, its `triggerProps` give the button its expanded state. The host owns anchors, coordinates, grouping, collision handling, which pins render, and the comments surface.',
  props: [
    {
      name: 'label',
      type: 'string',
      description:
        'Required accessible action name and, unless hasTooltip is false, its hover/focus tooltip. A disabled pin shows no tooltip; the label stays its accessible name. Include grouped or unread context when it changes the action meaning, for example “Open 4 grouped annotations from Ada and Lin, 2 unread”.',
      required: true,
    },
    {
      name: 'hasTooltip',
      type: 'boolean',
      description:
        'Whether label also shows as a tooltip on pointer hover and keyboard focus. Turn it off when your page shows the thread itself on hover and focus, a preview the tooltip would cover or repeat. The label still names the button for assistive technology.',
      default: 'true',
    },
    {
      name: 'participants',
      type: 'readonly [CommentUser, ...CommentUser[]]',
      description:
        'Non-empty ordered participants, lead first. A single pin renders the first. A grouped pin renders distinct IDs as an AvatarGroup of at most three circles: every participant when three or fewer are distinct, otherwise the first two plus an ellipsis overflow circle. Pass every distinct participant so the overflow appears exactly when more than three people participate. These are the same CommentUser records Comments takes; the pin reads id, name, and the optional src image.',
      required: true,
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description:
        'Pin height on the element-size scale: sm 28px, md 32px, lg 36px, with 20px, 24px, and 28px participant circles. Padding is equal on every side, so the avatars and overflow sit the same distance from each edge; the trailing count or unread dot adds a little end padding so it never crowds the edge.',
      default: "'sm'",
    },
    {
      name: 'threadCount',
      type: 'number',
      description:
        'Total represented threads. A finite positive integer above one switches to grouped presentation and displays the exact count. The host still owns the clustering policy.',
      default: '1',
    },
    {
      name: 'unreadCount',
      type: 'number',
      description:
        'Represented threads with unread activity. When above zero, an accent status dot appears at the end of the pin, after the thread total or the single participant; the number itself is not shown. Invalid values are ignored and values above threadCount are capped. Repeat the unread context in label.',
      default: '0',
    },
    {
      name: 'isHighlighted',
      type: 'boolean',
      description:
        'Draws the pin as the current annotation target: a solid 2px accent outline outside the pin, keeping its elevation; the shared offset focus outline remains farther outside for keyboard focus. Visual only. Pass the open state of the area the pin opens, such as `isHighlighted={thread.isOpen}`.',
      default: 'false',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        'Disables activation: the pin exposes aria-disabled, keeps its tab stop, and blocks every activation path. A disabled pin shows no tooltip. Useful for a pending anchor before its thread exists.',
      default: 'false',
    },
    {
      name: 'onClick',
      type: 'MouseEventHandler<HTMLButtonElement>',
      description:
        'Opens or closes the area the pin annotates: the `toggle` of `usePopover`, or a setter for an inline thread or a side panel. CommentPin owns no comments, open state, or panel.',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description:
        'StyleX layout customization for the button root. Hosts may position it over content or in a margin. In a margin, an anchor maps to the logical bottom-start corner: place the inline-start edge at the anchor and translate the pin upward by its full height. Over media such as an image, which does not mirror, use physical `left` and `top` for the anchor, and in right-to-left also translate the pin back by its own width, so its bottom-start corner stays on the same point.',
    },
  ],
  theming: {
    targets: [
      {
        className: 'astryx-comment-pin',
        visualProps: ['size'],
        states: ['grouped', 'unread', 'highlighted', 'disabled'],
      },
    ],
  },
  usage: {
    anatomy,
    description:
      'Use CommentPin as the interactive anchor for comments attached to images, documents, canvases, table regions, or content margins. Pass the distinct participants (lead first), the total number of threads the host grouped at that anchor, and how many of them are unread. The component intentionally has no coordinates, anchor IDs, thread IDs, clustering algorithm, resolved state, or popover: those stay with the product so the same marker can sit over transformed media or in normal document layout. Render a pin only for discussion that should show; to hide resolved threads, stop rendering their pins. Participant Avatars and the overflow circle suppress their own tooltips and interaction; the pin is the only button and its label is the complete action name.',
    accessibility: [
      {
        name: 'Native button activation',
        category: 'Keyboard',
        criterion: '2.1.1 Keyboard',
        description:
          'CommentPin is one native button. Tab reaches an enabled pin; Enter and Space activate it. A disabled pin stays in the tab order and is announced as disabled through aria-disabled, and every activation path is blocked.',
      },
      {
        name: 'Name and open state',
        category: 'Semantics',
        criterion: '4.1.2 Name, Role, Value',
        description:
          'The required label is the button name and, unless hasTooltip is false, its tooltip. isHighlighted is visual only. With a usePopover thread or a useCollapsible inline thread, its triggerProps tell assistive technology whether the thread is open and which element it is; pins that share one side panel each pass aria-expanded for their own thread and aria-controls with the panel’s regionProps id; participant Avatars, the overflow circle, the visible thread total, and the unread dot remain decorative, so repeat grouped and unread context in label.',
      },
      {
        name: 'Focus when a pin goes away',
        category: 'Keyboard',
        criterion: '2.4.3 Focus Order',
        description:
          'A pin never removes itself. Before your host stops rendering a pin that has focus, for example after its thread is resolved, move focus to where the reader continues: the thread’s entry in your comments list when one shows, otherwise the next pin in reading order, or the annotated content when no pin is left.',
      },
      {
        name: 'Highlight and focus',
        category: 'Color contrast',
        criterion: '1.4.11 Non-text Contrast',
        description:
          'The solid 2px accent outline hugs the pin while the shared focus-visible outline sits farther outside it, so the highlight and keyboard focus remain distinguishable; forced colors uses the platform Highlight treatment. Verify both highlighted and highlighted-plus-focused states against the host surface.',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Pass the lead commenter first. For a group, pass every distinct participant ordered by how well they help users recognize the cluster; the pin shows up to three circles and summarizes the rest with an ellipsis.',
      },
      {
        guidance: true,
        description:
          'Write a complete label that names the action and relevant context, such as “Open 4 grouped annotations from Ada and Lin”.',
      },
      {
        guidance: true,
        description:
          'Keep coordinates, zoom/rotation transforms, collision handling, group membership, and which thread is open in the host; position the pin with layout composition or xstyle.',
      },
      {
        guidance: true,
        description:
          'Map an absolute anchor coordinate to the pin’s logical bottom-start corner, not its center. In a margin, place the pin’s inline-start edge at the anchor and translate it upward by its full height. Over media, which does not mirror, place it with physical `left` and `top` and, in right-to-left, translate it back by its own width too.',
      },
      {
        guidance: true,
        description:
          'Open each pin’s area through onClick and pass its open state to isHighlighted. For a usePopover thread, also spread its triggerProps and triggerRef on the pin; a light-dismiss popover closes when another pin opens its own. For an inline thread, spread useCollapsible’s triggerProps on the pin and its regionProps on the thread. Pins that share one side panel each pass aria-expanded for their own thread and aria-controls with the panel’s regionProps id, so a screen reader hears whether that pin’s thread is open.',
      },
      {
        guidance: true,
        description:
          'Hide resolved discussion by not rendering its pins. If the pin you remove has focus, move focus first: to the thread’s entry in your comments list, the next pin, or the annotated content.',
      },
      {
        guidance: true,
        description:
          'Treat threadCount as quantity only. The Avatar identities stay primary even when the total is large.',
      },
      {
        guidance: true,
        description:
          'Pass unreadCount whenever represented threads have unread activity. Its accent dot keeps unread work visible beside the total; repeat the unread count in label.',
      },
      {
        guidance: false,
        description:
          'Use an ordinal number as the marker identity. Numbering becomes unstable and hard to scan as annotations are inserted, removed, filtered, or grouped.',
      },
      {
        guidance: false,
        description:
          'Put interactive Avatar links or buttons inside the marker. The marker root owns the one action and accessible name.',
      },
      {
        guidance: false,
        description:
          'Slice participants yourself to control the overflow. Pass every distinct participant so the ellipsis appears exactly when more than three people participate, and name the hidden people in label.',
      },
    ],
  },
  examples: [
    {
      label: 'Thread in a popover',
      code: `import {CommentPin} from '@astryxdesign/core/CommentPin';
import {usePopover} from '@astryxdesign/core/Popover';
import {Text} from '@astryxdesign/core/Text';

function ReviewNote() {
  const thread = usePopover({dialogLabel: 'Comment from Ada Lovelace'});
  return (
    <>
      <CommentPin
        label="Open comment from Ada Lovelace"
        participants={[{id: 'ada', name: 'Ada Lovelace', src: '/ada.jpg'}]}
        isHighlighted={thread.isOpen}
        ref={thread.triggerRef}
        onClick={thread.toggle}
        {...thread.triggerProps}
      />
      {thread.render(
        <Text type="body">Ship the pricing page before Thursday.</Text>,
        {placement: 'below', alignment: 'start'},
      )}
    </>
  );
}`,
    },
    {
      label: 'Thread inline, below the passage',
      code: `import {Card} from '@astryxdesign/core/Card';
import {useCollapsible} from '@astryxdesign/core/Collapsible';
import {CommentPin} from '@astryxdesign/core/CommentPin';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

function InlineNote() {
  const thread = useCollapsible({isCollapsible: {defaultIsOpen: false}});
  return (
    <VStack gap={2}>
      <HStack gap={3} align="start">
        <StackItem size="fill">
          <Text type="body">Keep the old plans for customers mid-renewal.</Text>
        </StackItem>
        <CommentPin
          label="Show comment from Lin Chen"
          participants={[{id: 'lin', name: 'Lin Chen'}]}
          isHighlighted={thread.isOpen}
          {...thread.triggerProps}
        />
      </HStack>
      <Card {...thread.regionProps} hidden={!thread.isOpen} padding={3}>
        <Text type="body">Lin: for one more renewal cycle.</Text>
      </Card>
    </VStack>
  );
}`,
    },
    {
      label: 'Threads in a side panel',
      code: `import {useState} from 'react';
import {useCollapsible} from '@astryxdesign/core/Collapsible';
import {CommentPin, type CommentUser} from '@astryxdesign/core/CommentPin';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

type Thread = {id: string; body: string; author: CommentUser};

function ReviewPanel({threads}: {threads: Thread[]}) {
  const [openId, setOpenId] = useState<string | null>(null);
  // One panel for every pin: the hook gives the panel its id and closes it.
  // Each pin says whether its own thread is the one open.
  const panel = useCollapsible({
    isCollapsible: {
      isOpen: openId != null,
      onOpenChange: isOpen => {
        if (!isOpen) setOpenId(null);
      },
    },
  });
  const open = threads.find(thread => thread.id === openId);
  return (
    <>
      {threads.map(thread => (
        <CommentPin
          key={thread.id}
          label={\`Open comment from \${thread.author.name}\`}
          participants={[thread.author]}
          isHighlighted={openId === thread.id}
          onClick={() => setOpenId(thread.id)}
          aria-haspopup="dialog"
          aria-expanded={openId === thread.id}
          aria-controls={panel.regionProps.id}
        />
      ))}
      <Drawer
        {...panel.regionProps}
        isOpen={panel.isOpen}
        onOpenChange={panel.setIsOpen}
        label="Comment thread">
        <Layout
          header={
            <DrawerHeader title="Comment thread" onOpenChange={panel.setIsOpen} />
          }
          content={
            <LayoutContent>
              <Text type="body">{open?.body}</Text>
            </LayoutContent>
          }
        />
      </Drawer>
    </>
  );
}`,
    },
    {
      label: 'Grouped threads',
      code: `const cluster = usePopover({dialogLabel: '4 comments from Ada and Lin'});

<CommentPin
  label="Open 4 grouped annotations from Ada and Lin"
  participants={[
    {id: 'ada', name: 'Ada Lovelace', src: '/ada.jpg'},
    {id: 'lin', name: 'Lin Chen', src: '/lin.jpg'},
  ]}
  threadCount={4}
  isHighlighted={cluster.isOpen}
  ref={cluster.triggerRef}
  onClick={cluster.toggle}
  {...cluster.triggerProps}
/>
{cluster.render(<Text type="body">Ada and Lin: 4 comments on the lighting.</Text>)}`,
    },
    {
      label: 'Unread threads with participant overflow',
      code: `// Five distinct people: two Avatars plus an ellipsis circle.
// Two unread threads: an accent dot after the total.
const cluster = usePopover({dialogLabel: '6 comments, 2 unread'});

<CommentPin
  label="Open 6 grouped annotations from Ada, Lin, and 3 others, 2 unread"
  participants={[ada, lin, mira, noah, sam]}
  threadCount={6}
  unreadCount={2}
  isHighlighted={cluster.isOpen}
  ref={cluster.triggerRef}
  onClick={cluster.toggle}
  {...cluster.triggerProps}
/>
{cluster.render(<Text type="body">6 comments from Ada, Lin, and 3 others.</Text>)}`,
    },
    {
      label: 'Sizes',
      code: `// Each pin opens its own thread, as in the examples above.
const small = usePopover({dialogLabel: 'Comment from Ada'});
const medium = usePopover({dialogLabel: 'Comment from Ada'});
const large = usePopover({dialogLabel: 'Comment from Ada'});

<HStack gap={3}>
  <CommentPin
    size="sm"
    label="Open comment from Ada"
    participants={[ada]}
    isHighlighted={small.isOpen}
    ref={small.triggerRef}
    onClick={small.toggle}
    {...small.triggerProps}
  />
  <CommentPin
    size="md"
    label="Open comment from Ada"
    participants={[ada]}
    isHighlighted={medium.isOpen}
    ref={medium.triggerRef}
    onClick={medium.toggle}
    {...medium.triggerProps}
  />
  <CommentPin
    size="lg"
    label="Open comment from Ada"
    participants={[ada]}
    isHighlighted={large.isOpen}
    ref={large.triggerRef}
    onClick={large.toggle}
    {...large.triggerProps}
  />
  {small.render(<Text type="body">Ada: small pin.</Text>)}
  {medium.render(<Text type="body">Ada: medium pin.</Text>)}
  {large.render(<Text type="body">Ada: large pin.</Text>)}
</HStack>`,
    },
    {
      label: 'Resolved threads leave the content',
      code: `// Before a resolve removes the focused pin, move focus where the
// reader continues ("Focus when a pin goes away" in Accessibility).
// The open thread shows in the side panel whose id is panel.regionProps.id, as in
// "Threads in a side panel".
import type {CommentUser} from '@astryxdesign/core/CommentPin';

type Thread = {id: string; isResolved?: boolean; author: CommentUser};

{threads
  .filter((thread: Thread) => !thread.isResolved)
  .map((thread: Thread) => (
    <CommentPin
      key={thread.id}
      label={\`Open comment from \${thread.author.name}\`}
      participants={[thread.author]}
      isHighlighted={openId === thread.id}
      onClick={() => setOpenId(thread.id)}
      aria-expanded={openId === thread.id}
      aria-controls={panel.regionProps.id}
    />
  ))}`,
    },
    {
      label: 'Host-owned placement',
      code: `// An image does not mirror in right-to-left, so the anchor is physical,
// and the pin moves back by its own width to keep its bottom-start corner
// on the same point.
const positions = stylex.create({
  marker: {
    position: 'absolute',
    left: '42%',
    top: '28%',
    transform: {
      default: 'translateY(-100%)',
      ':dir(rtl)': 'translate(-100%, -100%)',
    },
  },
});

const thread = usePopover({dialogLabel: 'Comment from Mira Patel'});

<div className="annotated-content">
  <img src="/diagram.png" alt="System diagram" />
  <CommentPin
    label="Open comment from Mira"
    participants={[{id: 'mira', name: 'Mira Patel'}]}
    xstyle={positions.marker}
    isHighlighted={thread.isOpen}
    ref={thread.triggerRef}
    onClick={thread.toggle}
    {...thread.triggerProps}
  />
  {thread.render(<Text type="body">Mira: label the queue.</Text>)}
</div>`,
    },
  ],
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsZh = {
  description:
    '用于打开单个锚定批注线程或调用方定义线程组的头像优先按钮。单线程显示主要参与者头像；分组标记最多显示三个圆形（超过三人时显示两个头像和省略号圆形），并显示线程总数；有未读线程时在末尾（总数或单个头像之后）显示强调色状态点。三种尺寸遵循元素尺寸刻度。激活通过 onClick 打开它批注的区域，isHighlighted 在该区域打开时标记它；与 usePopover 线程组合时，其 triggerProps 为按钮提供展开状态。',
  propDescriptions: {
    label:
      '必填的无障碍操作名称；除非 hasTooltip 为 false，也作为悬停/聚焦提示；禁用时不显示提示，仍作为无障碍名称；包含分组或未读上下文。',
    hasTooltip:
      '是否在指针悬停和键盘聚焦时把 label 显示为提示，默认 true；页面在悬停和聚焦时自行显示线程预览时设为 false；label 仍是按钮的无障碍名称。',
    participants:
      '有序参与者列表（主要参与者在前），与 Comments 相同的 CommentUser 记录（读取 id、name 和 src）；单线程显示第一个；分组最多显示三个圆形，超过三位不同参与者时显示前两个头像和省略号溢出圆形。',
    size: '标记高度：sm 28px、md 32px、lg 36px，参与者头像分别为 20px、24px、28px；四边内边距相等。',
    threadCount: '所代表的线程总数；大于 1 时使用分组样式并显示准确数量。',
    unreadCount:
      '有未读活动的线程数；大于 0 时在总数之后（单线程时在头像之后）显示强调色状态点，不显示该数字。',
    isHighlighted:
      '把标记绘制为当前批注目标：标记外的 2px 强调色外框。仅为视觉效果；传入它打开的区域的打开状态，例如 isHighlighted={thread.isOpen}。',
    isDisabled:
      '通过 aria-disabled 禁用激活：保留 Tab 焦点，拦截所有激活路径，且不显示提示。',
    onClick: '打开或关闭标记批注的区域，例如 usePopover 的 toggle。',
    xstyle: '根按钮的 StyleX 布局样式；由宿主决定内容上方或边距中的位置。',
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'avatar-first annotation anchor; 1 lead Avatar for one thread; groups show max 3 circles (2 Avatars + ellipsis beyond 3) + exact total; accent StatusDot after the total (or the avatar on a single pin) when unreadCount > 0; sm/md/lg = 28/32/36px; host owns placement/grouping',
  usage: {
    description:
      'Interactive anchor for comments over content or in margins. Pass every distinct participant, the total thread count, and the unread thread count; keep coordinates, clustering, collisions, thread state, which pins render, and opened UI in the host. Absolute coordinates map to the logical bottom-start corner. onClick opens the annotated area (popover, inline thread, side panel) and isHighlighted={area.isOpen} marks the pin; with usePopover also spread triggerProps and ref={triggerRef}; the pin keeps no state. Hide resolved threads by not rendering their pins, moving focus first if the removed pin has it.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Pass the lead commenter first and write a complete action label, including unread context.',
      },
      {
        guidance: true,
        description:
          'Use threadCount as quantity, never ordinal identity; pass unreadCount so an accent dot marks unread work.',
      },
      {
        guidance: false,
        description:
          'Nest interactive Avatars, slice participants to fake the overflow, or pass coordinates/grouping logic into the marker.',
      },
    ],
  },
  propDescriptions: {
    label:
      'required action name + hover/focus tooltip (none while disabled or with hasTooltip={false}); include grouped/unread context',
    hasTooltip:
      'false hides the label tooltip when the host previews the thread on hover/focus; label still names the button; default true',
    participants:
      'non-empty ordered tuple of CommentUser {id,name,src?}; single renders 1; groups render ≤3 circles (2 + ellipsis overflow beyond 3 distinct)',
    size: "'sm' | 'md' | 'lg' = 28/32/36px height, 20/24/28px avatars, equal padding; default 'sm'",
    threadCount:
      'positive integer total; >1 selects grouped presentation; default 1',
    unreadCount:
      'unread represented threads; >0 shows an accent dot after the total (or the avatar on a single pin); capped at threadCount; default 0',
    isHighlighted:
      'visual only: 2px accent outline outside the pin; pass the open state of the area it opens; default false',
    isDisabled:
      'disabled marker: aria-disabled, keeps its tab stop, blocks every activation path, no tooltip',
    onClick: 'opens/closes the annotated area, e.g. usePopover toggle',
    xstyle: 'root layout/positioning styles; marker owns no coordinates',
  },
};
