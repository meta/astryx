// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Timestamp.doc.mjs
 * @input Timestamp public props, theming targets, and usage patterns
 * @output Consumer documentation for formatted times and hover/keyboard details
 * @position Timestamp documentation consumed by the CLI and doc site
 */

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Timestamp',
  displayName: 'Timestamp',
  category: 'Content',
  keywords: [
    'date',
    'time',
    'datetime',
    'relative',
    'ago',
    'clock',
    'format',
    'duration',
    'relativetime',
  ],
  playground: {
    // `value` is required but has no semantic default, so the properties-tab
    // preview fell back to the literal string "value" — which
    // `new Date("value")` rejects, crashing the preview with "Invalid time
    // value". Seed a valid ISO 8601 date so the interactive preview renders.
    defaults: {
      value: '2026-02-19T17:00:00Z',
    },
  },
  props: [
    {
      name: 'value',
      type: 'string | number',
      description:
        'The date/time to display. Accepts Unix time in seconds or milliseconds (a number of 1e12 or more is read as milliseconds, so Date.now() works) or an ISO 8601 string.',
      required: true,
    },
    {
      name: 'format',
      type: "'relative' | 'relative_short' | 'auto' | 'date' | 'date_long' | 'date_weekday' | 'date_time' | 'time' | 'system_date' | 'system_date_time' | 'system_time' | 'unix_seconds'",
      description:
        "Display format. 'relative' uses the locale's native long relative-time wording ('2 hours ago' in English), 'relative_short' uses its narrow pattern ('2h ago' in English) for compact surfaces, 'date' shows 'Mar 21, 2025', 'date_long' shows 'March 21, 2025', 'date_weekday' shows 'Wed, Mar 21, 2025', 'date_time' shows 'Mar 21, 2025, 2:51 PM', 'time' shows '2:51 PM', 'system_*' variants use ISO-style formatting, 'unix_seconds' shows the Unix time in whole seconds since the epoch (an absolute, zone-independent value), 'auto' switches from relative to date_time based on recency. Absolute formats never read the current time. 'relative', 'relative_short' and 'auto' read it on the client only: a server render or static prerender shows the full date and time in UTC, labelled, and the client switches to the format's normal output after hydration. Date-bearing formats ('date', 'date_long', 'date_weekday', 'date_time', and the full date in the hover card and the accessible name) use the InternationalizationProvider calendar, such as calendar=\"persian\"; 'time', the relative formats, 'system_*', and 'unix_seconds' do not change.",
      default: "'auto'",
    },
    {
      name: 'timezoneID',
      type: 'string',
      description:
        "IANA time zone the absolute formats render in, such as 'UTC' or 'America/Los_Angeles'. Omit (or pass 'local') for the viewer's own zone. An explicit zone renders identically on the server and the client, so it is the way to show an absolute time without a hydration mismatch; relative formats' visible text ignores it, while configured tooltipEntries rows still follow it. An unknown identifier warns once in development and falls back to the viewer's zone.",
    },
    {
      name: 'autoThreshold',
      type: 'number',
      description:
        "Threshold in seconds for 'auto' format to switch from relative to date_time.",
      default: '604800',
    },
    {
      name: 'hasTooltip',
      type: 'boolean',
      description:
        'Whether to show a hover card with the full date/time on hover or keyboard focus. Applies to relative timestamps and to any format once tooltipEntries is configured. The default row can be copied; configured rows can be copied only when they set isCopyable.',
      default: 'true',
    },
    {
      name: 'tooltipEntries',
      type: 'ReadonlyArray<{timezoneID?: string; format?: TimestampTooltipFormat; label?: string; isCopyable?: boolean}>',
      description:
        "Lines to show on hover, so one instant can be read (and optionally copied) in several time zones and/or formats at once. Each entry is one line, in the order given. An entry without timezoneID follows the Timestamp timezoneID when set, else the viewer's zone; 'local' always means the viewer's zone; format defaults to the full absolute style and also accepts 'full' alongside every non-relative TimestampFormat. Rows are read-only unless they set isCopyable (default false); copyable rows show a copy button in a dedicated trailing action column so buttons align, and the column is only present when some row is copyable. With no entries the card shows a single default row with the full absolute time, which is copyable. Configuring entries also attaches the surface to absolute formats, which otherwise have none.",
    },
    {
      name: 'isTimezoneShown',
      type: 'boolean',
      description:
        "Whether to append the timezone abbreviation to the visible text. Applies to the date_time and time formats; system_* formats stay machine-readable and never carry one. Use tooltipEntries to control the tooltip's time zones.",
      default: 'false',
    },
    {
      name: 'isLive',
      type: 'boolean',
      description:
        'Whether the relative time should update live (e.g. "2 min ago" \u2192 "3 min ago").',
      default: 'false',
    },
    {
      name: 'type',
      type: "'body' | 'large' | 'label' | 'supporting' | 'code' | 'display-1' | 'display-2' | 'display-3' | 'inherit'",
      description:
        'Semantic text type from Text. Determines size, weight, and line-height.',
      default: "'supporting'",
    },
    {
      name: 'size',
      type: "'4xs' | '3xs' | '2xs' | 'xsm' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl'",
      description: 'Explicit font size override. Overrides the size from type.',
    },
    {
      name: 'color',
      type: "'primary' | 'secondary' | 'disabled' | 'placeholder' | 'accent' | 'inherit'",
      description: 'Text color.',
      default: "'secondary'",
    },
    {
      name: 'weight',
      type: "'normal' | 'medium' | 'semibold' | 'bold'",
      description: 'Font weight override.',
    },
    {
      name: 'href',
      type: 'string',
      description:
        "When set, the timestamp is a link to this destination, such as a comment's permalink. The link renders through the shared link component (`as`, else the LinkProvider component, else `<a>`), keeps the timestamp's color, and underlines on hover on hover-capable pointers. The link, not the `<time>`, takes the Tab stop and, when the timestamp has a hover card, is the card's trigger: the card opens on hover and on keyboard focus, and a tap on touch follows the link. Event props, onClick included, stay on the `<time>` element, so put navigation work in the link component. A destination that the shared navigation rule rejects renders no link.",
    },
    {
      name: 'as',
      type: 'LinkComponentType',
      description:
        "Custom link component used when `href` is set (e.g. `next/link`). Overrides the provider-level LinkProvider default. Only applies with an accepted `href`. The component must render an anchor and pass `ref`, `className` and `style` to it: the hover card attaches there, and the link's look comes through them.",
    },
    {
      name: 'target',
      type: 'string',
      description:
        "Link target attribute. Only applies with `href`. A '_blank' target adds `noopener noreferrer` to rel, as Link does.",
    },
    {
      name: 'rel',
      type: 'string',
      description: 'Link rel attribute. Only applies with `href`.',
    },
  ],
  theming: {
    targets: [
      {className: 'astryx-timestamp', visualProps: ['type', 'color', 'format']},
      {className: 'astryx-timestamp-copy-button'},
    ],
    componentIcons: [
      {
        slot: 'timestamp-copy',
        description: 'The copy button icon on a hover card row.',
        fallback:
          '`copy`; `check` while copied; `close` while a failed copy shows',
        state: [
          {
            name: 'copied',
            type: 'boolean',
            description:
              'True while the copied feedback shows after a successful copy. False while a failed copy shows, so a theme-mapped slot keeps its rest glyph then.',
          },
        ],
        whenNull:
          'Hides the glyph. The button keeps its size, name, tooltip, and copy action.',
      },
    ],
  },
  usage: {
    description:
      'Timestamp formats a date or time value into human-readable text. Use it to show when something was created, updated, or is scheduled; picking relative for recency, absolute for precision, or auto to let the component decide.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use the auto format in feeds and lists so recent items show "2 hours ago" and older items show the full date automatically.',
      },
      {
        guidance: true,
        description:
          'Keep formatting consistent within the same list or table; mixing relative and absolute timestamps in the same column confuses scanning.',
      },
      {
        guidance: true,
        description:
          'Enable isTimezoneShown when the audience spans multiple time zones, like a global team calendar or audit log.',
      },
      {
        guidance: true,
        description:
          "Use tooltipEntries when readers must compare zones, such as an incident log where the reader's time and the event's origin zone both matter.",
      },
      {
        guidance: true,
        description:
          'Pass timezoneID when an absolute time must read the same for every viewer and on the server, like an incident log timestamp or anything server-rendered; without it the server markup depends on the server zone.',
      },
      {
        guidance: true,
        description:
          'Label every entry once a tooltip shows more than one zone; a bare abbreviation is not always recognizable (Tokyo renders as "GMT+9", not "JST").',
      },
      {
        guidance: true,
        description:
          'Use isLive for active dashboards or real-time feeds so the relative time stays accurate without a page refresh.',
      },
      {
        guidance: true,
        description:
          'Reach for tooltipEntries when readers need to grab an exact value: an incident log or deploy record where someone pastes the UTC time or Unix seconds elsewhere; configure tooltipEntries and set isCopyable: true on the rows readers should copy.',
      },
      {
        guidance: true,
        description:
          "Pass href when the time opens what it dates, like a comment's permalink in a feed. Don't wrap a Timestamp in your own link: its hover card then needs a second tab stop inside the link.",
      },
      {
        guidance: false,
        description:
          "Don't display raw Unix timestamps or ISO strings to users; always pass them through Timestamp to get a human-readable format.",
      },
      {
        guidance: false,
        description:
          'Avoid system_date or system_time formats in user-facing UI; they are meant for developer tools, logs, and machine-readable contexts.',
      },
      {
        guidance: false,
        description:
          'Don\'t disable the hover card on relative timestamps; users expect to hover for the full date when they see "3 hours ago".',
      },
      {
        guidance: false,
        description:
          "Don't stack many zones into one card; each row stays on one line, so many labelled zones make a wide card. Two or three entries read well.",
      },
      {
        guidance: false,
        description:
          'Don\'t pass a fixed-offset abbreviation like "EST" as timezoneID; it is a valid identifier but never observes daylight saving, so it reads an hour wrong for half the year. Use the region id, "America/New_York".',
      },
    ],
    anatomy: [
      {
        name: 'Formatted text',
        required: true,
        description:
          'The rendered date, time, or relative label like "2 hours ago" or "Mar 21, 2025".',
      },
      {
        name: 'Hover card',
        required: false,
        description:
          'A hover card showing the full absolute date and time when the display is relative, or the rows configured via tooltipEntries. Its default single row carries the full absolute time and can be copied; configured rows can be copied only when they set isCopyable.',
      },
      {
        name: 'Hover card row',
        required: false,
        description:
          'One row of the card: an optional label beside the instant rendered in one time zone and format. Rows opt into a copy button via isCopyable.',
      },
      {
        name: 'Copy button',
        required: false,
        description:
          "Per-row copy-to-clipboard button in the hover card, on rows with isCopyable (always on the default row); copies that row's formatted value.",
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsZh = {
  propDescriptions: {
    value:
      '\u8981\u663e\u793a\u7684\u65e5\u671f/\u65f6\u95f4\u3002\u63a5\u53d7\u4ee5\u79d2\u6216\u6beb\u79d2\u4e3a\u5355\u4f4d\u7684 Unix \u65f6\u95f4\uff08\u5927\u4e8e\u7b49\u4e8e 1e12 \u7684\u6570\u5b57\u6309\u6beb\u79d2\u8bfb\u53d6\uff0c\u56e0\u6b64\u53ef\u76f4\u63a5\u4f20\u5165 Date.now()\uff09\u6216 ISO 8601 \u5b57\u7b26\u4e32\u3002',
    format:
      "\u663e\u793a\u683c\u5f0f\u3002'relative' \u4f7f\u7528\u533a\u57df\u8bbe\u7f6e\u539f\u751f\u7684\u957f\u76f8\u5bf9\u65f6\u95f4\u63aa\u8f9e\uff08\u82f1\u6587\u4e3a '2 hours ago'\uff09\uff0c'relative_short' \u4f7f\u7528\u5176\u7a84\u683c\u5f0f\uff08\u82f1\u6587\u4e3a '2h ago'\uff09\uff0c\u9002\u5408\u7d27\u51d1\u754c\u9762\uff1b'date' \u663e\u793a 'Mar 21, 2025'\uff0c'date_long' \u663e\u793a 'March 21, 2025'\uff0c'date_weekday' \u663e\u793a 'Wed, Mar 21, 2025'\uff0c'date_time' \u663e\u793a 'Mar 21, 2025, 2:51 PM'\uff0c'time' \u663e\u793a '2:51 PM'\uff1b'system_*' \u53d8\u4f53\u4f7f\u7528 ISO \u98ce\u683c\u683c\u5f0f\uff1b'unix_seconds' \u663e\u793a\u81ea\u7eaa\u5143\u4ee5\u6765\u7684\u6574\u79d2 Unix \u65f6\u95f4\uff08\u4e0e\u65f6\u533a\u65e0\u5173\u7684\u7edd\u5bf9\u503c\uff09\uff1b'auto' \u6839\u636e\u65f6\u95f4\u8fdc\u8fd1\u4ece\u76f8\u5bf9\u65f6\u95f4\u5207\u6362\u4e3a date_time\u3002\u7edd\u5bf9\u683c\u5f0f\u4ece\u4e0d\u8bfb\u53d6\u5f53\u524d\u65f6\u95f4\u3002'relative'\u3001'relative_short' \u548c 'auto' \u53ea\u5728\u5ba2\u6237\u7aef\u8bfb\u53d6\u5f53\u524d\u65f6\u95f4\uff1a\u670d\u52a1\u7aef\u6e32\u67d3\u6216\u9759\u6001\u9884\u6e32\u67d3\u663e\u793a\u5e26\u6807\u6ce8\u7684 UTC \u5b8c\u6574\u65e5\u671f\u548c\u65f6\u95f4\uff0c\u6c34\u5408\u540e\u5ba2\u6237\u7aef\u5207\u6362\u4e3a\u8be5\u683c\u5f0f\u7684\u6b63\u5e38\u8f93\u51fa\u3002\u5e26\u65e5\u671f\u7684\u683c\u5f0f\uff08'date'\u3001'date_long'\u3001'date_weekday'\u3001'date_time'\uff0c\u4ee5\u53ca\u60ac\u505c\u5361\u7247\u548c\u65e0\u969c\u788d\u540d\u79f0\u4e2d\u7684\u5b8c\u6574\u65e5\u671f\uff09\u4f7f\u7528 InternationalizationProvider \u7684\u5386\u6cd5\uff08\u5982 calendar=\"persian\"\uff09\uff1b'time'\u3001\u76f8\u5bf9\u683c\u5f0f\u3001'system_*' \u548c 'unix_seconds' \u4e0d\u53d8\u3002",
    autoThreshold:
      'auto \u683c\u5f0f\u4ece\u76f8\u5bf9\u65f6\u95f4\u5207\u6362\u5230 date_time \u7684\u9608\u503c\u79d2\u6570\u3002',
    hasTooltip:
      '\u60ac\u505c\u6216\u952e\u76d8\u805a\u7126\u65f6\u662f\u5426\u663e\u793a\u5305\u542b\u5b8c\u6574\u65e5\u671f/\u65f6\u95f4\u7684\u60ac\u505c\u5361\u7247\uff08\u76f8\u5bf9\u65f6\u95f4\u6a21\u5f0f\uff0c\u6216\u914d\u7f6e tooltipEntries \u7684\u4efb\u610f\u683c\u5f0f\uff09\u3002\u9ed8\u8ba4\u884c\u53ef\u590d\u5236\uff1b\u914d\u7f6e\u7684\u884c\u4ec5\u5728\u8bbe\u7f6e isCopyable \u65f6\u53ef\u590d\u5236\u3002',
    tooltipEntries:
      "\u60ac\u505c\u65f6\u8981\u663e\u793a\u7684\u884c\uff0c\u7528\u4e8e\u540c\u65f6\u5c55\u793a\u591a\u4e2a\u65f6\u533a\u548c/\u6216\u591a\u79cd\u683c\u5f0f\u3002\u6bcf\u9879\u4e3a\u4e00\u884c\uff0c\u6309\u987a\u5e8f\u6e32\u67d3\uff1b\u7701\u7565 timezoneID \u8868\u793a\u6cbf\u7528 Timestamp \u7684 timezoneID\uff08\u672a\u8bbe\u7f6e\u65f6\u4e3a\u67e5\u770b\u8005\u672c\u5730\u65f6\u533a\uff09\uff0c\u4f20\u5165 'local' \u5219\u59cb\u7ec8\u8868\u793a\u67e5\u770b\u8005\u672c\u5730\u65f6\u533a\u3002\u6bcf\u9879\u53ef\u8bbe\u7f6e isCopyable\uff08\u9ed8\u8ba4 false\uff09\uff1a\u914d\u7f6e\u7684\u884c\u9ed8\u8ba4\u53ea\u8bfb\uff0c\u4ec5\u8bbe\u7f6e\u4e86 isCopyable \u7684\u884c\u663e\u793a\u590d\u5236\u6309\u94ae\uff1b\u672a\u914d\u7f6e\u65f6\u5361\u7247\u663e\u793a\u4e00\u884c\u9ed8\u8ba4\u7684\u5b8c\u6574\u7edd\u5bf9\u65f6\u95f4\uff0c\u8be5\u884c\u53ef\u590d\u5236\u3002\u914d\u7f6e\u540e\u7edd\u5bf9\u65f6\u95f4\u683c\u5f0f\u4e5f\u4f1a\u56e0\u6b64\u83b7\u5f97\u60ac\u505c\u9762\u677f\u3002",
    isTimezoneShown:
      '\u662f\u5426\u5728\u53ef\u89c1\u6587\u672c\u540e\u9644\u52a0\u65f6\u533a\u7f29\u5199\uff08\u4ec5 date_time \u548c time\uff1bsystem_* \u683c\u5f0f\u4e0d\u9644\u52a0\uff09\u3002',
    isLive:
      '\u76f8\u5bf9\u65f6\u95f4\u662f\u5426\u5b9e\u65f6\u66f4\u65b0\u3002',
    type: '\u6765\u81ea Text \u7684\u8bed\u4e49\u6587\u672c\u7c7b\u578b\u3002',
    size: '\u663e\u5f0f\u5b57\u4f53\u5927\u5c0f\u8986\u76d6\u3002',
    color: '\u6587\u5b57\u989c\u8272\u3002',
    weight: '\u5b57\u4f53\u7c97\u7ec6\u8986\u76d6\u3002',
    timezoneID:
      "绝对时间格式使用的 IANA 时区，如 'UTC' 或 'America/Los_Angeles'。省略（或传入 'local'）时使用查看者所在时区。显式时区在服务端和客户端渲染一致，可避免水合不匹配；相对格式的可见文本忽略它，但已配置的 tooltipEntries 行仍遵循它。未知标识符在开发环境警告一次并回退到查看者时区。",
    href: '设置后时间戳成为指向该地址的链接，如评论的永久链接。链接通过共享链接组件渲染（`as`，否则 LinkProvider 组件，否则 `<a>`），保留时间戳颜色，并在支持悬停的指针上悬停时显示下划线。Tab 焦点落在链接而非 `<time>` 上；时间戳有悬停卡片时，链接是卡片的触发器。事件属性（包括 onClick）仍在 `<time>` 元素上。共享导航规则拒绝的地址不渲染链接。',
    as: '设置 `href` 时使用的自定义链接组件（如 `next/link`），覆盖 LinkProvider 的默认值。仅在 `href` 被接受时生效。该组件必须渲染锚点，并把 `ref`、`className` 和 `style` 传给它。',
    target:
      "链接 target 属性。仅在设置 `href` 时生效。'_blank' 会像 Link 一样在 rel 中添加 `noopener noreferrer`。",
    rel: '链接 rel 属性。仅在设置 `href` 时生效。',
  },
  usage: {
    description:
      'Timestamp formats a date or time value into human-readable text. Use it to show when something was created, updated, or is scheduled; picking relative for recency, absolute for precision, or auto to let the component decide.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use the auto format in feeds and lists so recent items show "2 hours ago" and older items show the full date automatically.',
      },
      {
        guidance: true,
        description:
          'Keep formatting consistent within the same list or table; mixing relative and absolute timestamps in the same column confuses scanning.',
      },
      {
        guidance: true,
        description:
          'Enable isTimezoneShown when the audience spans multiple time zones, like a global team calendar or audit log.',
      },
      {
        guidance: true,
        description:
          "Use tooltipEntries when readers must compare zones, such as an incident log where the reader's time and the event's origin zone both matter.",
      },
      {
        guidance: true,
        description:
          'Pass timezoneID when an absolute time must read the same for every viewer and on the server, like an incident log timestamp or anything server-rendered; without it the server markup depends on the server zone.',
      },
      {
        guidance: true,
        description:
          'Label every entry once a tooltip shows more than one zone; a bare abbreviation is not always recognizable (Tokyo renders as "GMT+9", not "JST").',
      },
      {
        guidance: true,
        description:
          'Use isLive for active dashboards or real-time feeds so the relative time stays accurate without a page refresh.',
      },
      {
        guidance: true,
        description:
          'Reach for tooltipEntries when readers need to grab an exact value: an incident log or deploy record where someone pastes the UTC time or Unix seconds elsewhere; configure tooltipEntries and set isCopyable: true on the rows readers should copy.',
      },
      {
        guidance: true,
        description:
          "Pass href when the time opens what it dates, like a comment's permalink in a feed. Don't wrap a Timestamp in your own link: its hover card then needs a second tab stop inside the link.",
      },
      {
        guidance: false,
        description:
          "Don't display raw Unix timestamps or ISO strings to users; always pass them through Timestamp to get a human-readable format.",
      },
      {
        guidance: false,
        description:
          'Avoid system_date or system_time formats in user-facing UI; they are meant for developer tools, logs, and machine-readable contexts.',
      },
      {
        guidance: false,
        description:
          'Don\'t disable the hover card on relative timestamps; users expect to hover for the full date when they see "3 hours ago".',
      },
      {
        guidance: false,
        description:
          "Don't stack many zones into one card; each row stays on one line, so many labelled zones make a wide card. Two or three entries read well.",
      },
      {
        guidance: false,
        description:
          'Don\'t pass a fixed-offset abbreviation like "EST" as timezoneID; it is a valid identifier but never observes daylight saving, so it reads an hour wrong for half the year. Use the region id, "America/New_York".',
      },
    ],
    anatomy: [
      {
        name: 'Formatted text',
        required: true,
        description:
          'The rendered date, time, or relative label like "2 hours ago" or "Mar 21, 2025".',
      },
      {
        name: 'Hover card',
        required: false,
        description:
          'A hover card showing the full absolute date and time when the display is relative, or the rows configured via tooltipEntries. Its default single row carries the full absolute time and can be copied; configured rows can be copied only when they set isCopyable.',
      },
      {
        name: 'Hover card row',
        required: false,
        description:
          'One row of the card: an optional label beside the instant rendered in one time zone and format. Rows opt into a copy button via isCopyable.',
      },
      {
        name: 'Copy button',
        required: false,
        description:
          "Per-row copy-to-clipboard button in the hover card, on rows with isCopyable (always on the default row); copies that row's formatted value.",
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'formatted timestamp with relative/absolute/auto modes, live updates, timezone display, and a multi-zone hover card (default single copyable full-time row; tooltipEntries rows copyable only w/ isCopyable)',
  usage: {
    description:
      'Timestamp formats a date or time into readable text. Use for creation dates, update times, or schedules; relative for recency, absolute for precision, auto to switch automatically.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Auto format in feeds and lists; recent shows relative, older shows date_time.',
      },
      {
        guidance: true,
        description:
          'Consistent formatting within the same list or table column.',
      },
      {
        guidance: true,
        description: 'isTimezoneShown for multi-timezone audiences.',
      },
      {
        guidance: true,
        description:
          'tooltipEntries to compare zones when the reader time and event zone both matter.',
      },
      {
        guidance: true,
        description:
          'Label each entry once a tooltip shows more than one zone; a bare abbreviation is not always recognizable (Tokyo renders "GMT+9", not "JST").',
      },
      {
        guidance: true,
        description: 'isLive for dashboards so relative time stays current.',
      },
      {
        guidance: true,
        description:
          'tooltipEntries when readers must grab an exact value: an incident log or deploy record where someone pastes the UTC time or Unix seconds; set isCopyable: true on the rows to copy.',
      },
      {
        guidance: true,
        description:
          'timezoneID when an absolute time must read the same for every viewer and on the server; without it the server markup depends on the server zone.',
      },
      {
        guidance: true,
        description:
          "href when the time opens what it dates, like a comment permalink; don't wrap a Timestamp in your own link, or its hover card needs a second tab stop.",
      },
      {
        guidance: false,
        description:
          "Don't show raw Unix timestamps or ISO strings; always use Timestamp.",
      },
      {
        guidance: false,
        description:
          'Avoid system_* formats in user-facing UI; those are for dev tools and logs.',
      },
      {
        guidance: false,
        description:
          "Don't disable the hover card on relative timestamps; users expect the full date on hover.",
      },
      {
        guidance: false,
        description:
          "Don't stack many zones in one card; rows stay on one line, so many labelled zones make a wide card. Two or three read well.",
      },
      {
        guidance: false,
        description:
          'Don\'t use fixed-offset ids like "EST" for timezoneID; they skip DST. Use region ids like "America/New_York".',
      },
    ],
  },
  propDescriptions: {
    value:
      'date/time as unix seconds or ms (numbers >= 1e12 read as ms) or ISO string',
    format:
      "display mode: 'relative' (locale-native long wording), 'relative_short' (locale-native narrow wording), 'auto', 'date', 'date_long', 'date_weekday', 'date_time', 'time', 'system_date', 'system_date_time', 'system_time', 'unix_seconds'; date-bearing formats use the provider calendar, system_* and time do not",
    autoThreshold: 'seconds threshold for auto relative\u2192date_time switch',
    hasTooltip:
      'show full-time hover card on hover or keyboard focus (relative mode, or any format with tooltipEntries); default row copyable, configured rows only w/ isCopyable',
    tooltipEntries:
      "hover rows across zones/formats: [{timezoneID?, format?, label?, isCopyable?}]; an entry without timezoneID follows the Timestamp timezoneID when set, else the viewer zone ('local' always means the viewer zone), format defaults to 'full'; rows are read-only unless isCopyable (default false); with no entries the card shows a single copyable full-time row, and configuring entries enables the card on absolute formats",
    isTimezoneShown:
      'append timezone abbreviation to visible text (date_time and time only)',
    isLive: 'live-update relative time',
    type: 'Text semantic type',
    size: 'font size override',
    color: 'text color',
    weight: 'font weight override',
    href: 'makes the timestamp a link (<a>/custom); the link is the tab stop and opens the hover card. Event props stay on the <time>. Rejected destinations render no link.',
    as: 'custom link component for href (e.g. Next Link); must pass ref to its element. Only with href.',
    target: "link target; '_blank' adds noopener noreferrer. Only with href.",
    rel: 'link rel. Only with href.',
    timezoneID:
      "IANA zone for absolute formats (e.g. 'UTC'); omit/'local' = viewer's zone; explicit zone renders the same on server and client; relative text ignores it; unknown id warns once, falls back",
  },
};
