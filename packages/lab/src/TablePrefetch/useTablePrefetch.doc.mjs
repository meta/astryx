// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export default {
  type: 'function',
  name: 'useTablePrefetch',
  displayName: 'useTablePrefetch',
  importPath: '@astryxdesign/lab',
  relatedComponents: ['Table'],
  params: [
    {
      name: 'options',
      type: 'UseTablePrefetchOptions<T>',
      description:
        "Pass onPrefetch, called with {item, rowKey, columnKey, trigger} when a person shows intent to open a row. Start your own prefetch there, through your router or data cache, and return its promise: a rejected promise or a thrown error stays silent, and the next intent reports that row again. scope is 'row' (default) or 'cell'; 'cell' reports each cell with the column key that Table writes on the header cell above it. delay (default 150) is how many milliseconds a mouse or pen pointer, or keyboard focus, rests on a row before it reports. Set isEnabled to false to stop reporting and clear any pending wait. A wait for a row that leaves the table reports nothing.",
      required: true,
    },
  ],
  returns: [
    {
      name: 'plugin',
      type: 'TablePlugin<T>',
      description:
        "Pass it in Table.plugins under a name of your own, not columnSettings, sort, tree, selection or pagination, which Table runs first. It listens on the table element only, adds no handler to rows or cells, and changes no markup, focus or activation. It reports body rows of a flat dataset in data mode, not header cells or rows you compose as children. Under another row model, such as grouped rows, Table cannot tell data rows from the rows it adds, so the plugin reports no row. A plugin of your own that transforms body rows or cells sets another row model unless it declares rowModel: 'flat', as row windowing also asks. A pointer or focus handler passed to Table itself (onPointerOver, onPointerOut, onPointerDown, onPointerUp, onPointerCancel, onFocus or onBlur) can replace the plugin's handler for that event. Set such a handler in a plugin listed before this one in Table.plugins, or in one that composes with the handler already in htmlProps.",
    },
  ],
  usage: {
    description:
      'Prefetch the details of a row while a person decides to open it. A mouse or pen pointer that rests on a row, or keyboard focus that rests in it, reports after the delay; leaving the row first cancels it. A primary mouse or pen press reports at once, and a touch reports when it lifts on the row it landed on, or with scope cell, on the cell it landed on; a touch that turns into a scroll does not report. When the person asks for reduced data (Save-Data or prefers-reduced-data), only a press reports. Each data item reports once, or each of its cells once when scope is cell, until its prefetch fails; a row reports again once Table renders it with a new item object, as it does when the fields of the item change. The plugin has no network code: your callback decides what to load, and your cache decides how long to keep it.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Return the promise from your cache, such as warm(item.id, () => fetchOrder(item.id)), so a failed load is tried again on the next intent.',
      },
      {
        guidance: true,
        description:
          'Keep a link or button in the main cell as the way to open the row. The plugin only warms data; it does not open anything.',
      },
      {
        guidance: false,
        description:
          'Do not change data or open the row in onPrefetch. A report is a guess, and the person may never open the row.',
      },
    ],
  },
};
