---
schema_version: 1
template_version: 3
kind: architecture
id: architecture:platform-web
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
applies_to: [packages/core/src/]
verified_by: [scripts/check-contracts.test.mjs]
deciding_specs: [spec:AST-082/FR3]
---

# Web platform architecture

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | `spec:AST-082` FR3: a component has a core contract and a contract per platform.                                                                                                                                            |
| System behavior         | The web platform's contract: the capabilities React on the web announces, the props it adds to a core contract, each gated on one of them and limited to the components it lists, and how it spells the vocabulary's types. |
| End-user impact         | None directly.                                                                                                                                                                                                              |
| Builder impact          | A web prop is written once, here, with the capability that allows it, instead of once per component.                                                                                                                        |
| Compatibility/readiness | Records only.                                                                                                                                                                                                               |
| Review checks           | Reject a web prop with no capability, a capability with no stated meaning, and a web prop that shadows a core prop.                                                                                                         |
| Governing rules         | `spec:AST-082/FR3`; `architecture:component-contracts`.                                                                                                                                                                     |

This table is a review projection; the body below is authoritative.

## Purpose

The web platform's contract per `spec:AST-082` FR3. It owns what React on the
web offers beyond the core contract and why; the vocabulary it is written in
is `architecture:component-contracts`.

## System model

The block below is the platform's contract. `capabilities` are what the
platform announces: host features (the DOM's forms, attributes, element
references) and system pieces (a control the platform itself provides). A
system piece lists the conformance rows it meets or misses; a piece that
misses a floor row is never chosen, and the component draws its own. The web
has no system pieces, so every component draws its own.

`props` are what the web adds to the core contract, each gated on one
capability. A prop with `components` applies only to those components; one
without applies to every component. Web-only props of one component stay in
that component's block, marked `class: web`. `types` is how the web spells each type
of the vocabulary.

```astryx
platform: web
capabilities:
  html-forms: true
  dom-attributes: true
  element-refs: true
  style-escapes: true
  element-choice: true
props:
  ref:
    type: runtime(Ref<HTMLElement>)
    needs: element-refs
    components:
      - AlertDialog
      - AppShell
      - AspectRatio
      - Avatar
      - AvatarGroup
      - AvatarGroupOverflow
      - AvatarStatusDot
      - Badge
      - Banner
      - BaseTypeahead
      - Blockquote
      - BottomSheet
      - BottomSheetSwitcher
      - BreadcrumbItem
      - Breadcrumbs
      - Button
      - ButtonGroup
      - Calendar
      - Card
      - Carousel
      - Center
      - Chart
      - ChatComposer
      - ChatComposerDrawer
      - ChatComposerInput
      - ChatComposerTokenElement
      - ChatDictationButton
      - ChatLayout
      - ChatLayoutScrollButton
      - ChatMessage
      - ChatMessageBubble
      - ChatMessageList
      - ChatMessageMetadata
      - ChatSendButton
      - ChatSystemMessage
      - ChatTokenizedText
      - ChatToolCalls
      - CheckIndicator
      - CheckboxIndicator
      - CheckboxInput
      - CheckboxList
      - CheckboxListItem
      - Citation
      - ClickableCard
      - Code
      - CodeBlock
      - Collapsible
      - CollapsibleGroup
      - CommandPalette
      - CommandPaletteEmpty
      - CommandPaletteFooter
      - CommandPaletteGroup
      - CommandPaletteInput
      - CommandPaletteItem
      - CommandPaletteList
      - CommentPin
      - ComplexSelector
      - ContextMenu
      - ContextMenuItem
      - DateInput
      - DateRangeInput
      - DateTimeInput
      - Dialog
      - DialogHeader
      - Divider
      - Drawer
      - DrawerHeader
      - DropdownMenuCheckboxItem
      - DropdownMenuDivider
      - DropdownMenuGroup
      - DropdownMenuItem
      - DropdownMenuRadioGroup
      - DropdownMenuRadioItem
      - DropdownMenuSubMenu
      - EmptyState
      - Field
      - FieldLabel
      - FieldStatus
      - FileInput
      - FormLayout
      - Grid
      - GridSpan
      - Heading
      - Icon
      - IconButton
      - InfoTip
      - InputGroup
      - InputGroupText
      - Item
      - Kbd
      - Layout
      - LayoutContent
      - LayoutFooter
      - LayoutHeader
      - LayoutPanel
      - Lightbox
      - Link
      - List
      - ListItem
      - Markdown
      - MetadataList
      - MetadataListItem
      - MobileNav
      - MoreMenu
      - MultiSelector
      - NavHeadingMenu
      - NavIcon
      - NumberInput
      - Outline
      - OverflowList
      - Overlay
      - Pagination
      - PowerSearch
      - ProgressBar
      - RadioList
      - RadioListItem
      - RichTextEditorToolbar
      - ScrollableArea
      - Section
      - SegmentedControl
      - SegmentedControlItem
      - SelectableCard
      - SelectableCardGroup
      - Selector
      - SelectorOption
      - SideNav
      - SideNavCollapseButton
      - SideNavHeading
      - SideNavItem
      - SideNavSection
      - Skeleton
      - Slider
      - Spinner
      - Stack
      - StatusDot
      - Step
      - Stepper
      - Switch
      - Tab
      - TabBar
      - TabList
      - TabMenu
      - Table
      - TableBody
      - TableCell
      - TableFooter
      - TableHeader
      - TableHeaderCell
      - TableRow
      - TableSelectionToolbar
      - Text
      - TextArea
      - TextInput
      - Thumbnail
      - TimeInput
      - Timer
      - Timestamp
      - ToggleButton
      - Token
      - Tokenizer
      - Toolbar
      - TopNav
      - TopNavHeading
      - TopNavItem
      - TopNavMegaMenu
      - TopNavMegaMenuFeaturedCard
      - TopNavMegaMenuItem
      - TopNavMenu
      - TransferList
      - TransferListSelector
      - TreeList
      - Typeahead
      - TypeaheadItem
      - VisuallyHidden
    doc: The caller's reference to the element.
  className:
    type: string
    needs: style-escapes
    components:
      - AlertDialog
      - AppShell
      - AspectRatio
      - Avatar
      - AvatarGroup
      - AvatarGroupOverflow
      - AvatarStatusDot
      - Badge
      - Banner
      - BaseTypeahead
      - Blockquote
      - BottomSheet
      - BottomSheetSwitcher
      - BreadcrumbItem
      - Breadcrumbs
      - Button
      - ButtonGroup
      - Calendar
      - Card
      - Carousel
      - Center
      - ChatComposer
      - ChatComposerDrawer
      - ChatComposerInput
      - ChatComposerTokenElement
      - ChatDictationButton
      - ChatLayout
      - ChatLayoutScrollButton
      - ChatMessage
      - ChatMessageBubble
      - ChatMessageList
      - ChatMessageMetadata
      - ChatSendButton
      - ChatSystemMessage
      - ChatTokenizedText
      - ChatToolCalls
      - CheckIndicator
      - CheckboxIndicator
      - CheckboxInput
      - CheckboxList
      - CheckboxListItem
      - Citation
      - ClickableCard
      - Code
      - CodeBlock
      - Collapsible
      - CollapsibleGroup
      - CommandPalette
      - CommandPaletteEmpty
      - CommandPaletteFooter
      - CommandPaletteGroup
      - CommandPaletteInput
      - CommandPaletteItem
      - CommandPaletteList
      - CommentPin
      - ComplexSelector
      - ContextMenu
      - ContextMenuItem
      - DateInput
      - DateRangeInput
      - DateTimeInput
      - Dialog
      - DialogHeader
      - Divider
      - Drawer
      - DrawerHeader
      - DropdownMenu
      - DropdownMenuCheckboxItem
      - DropdownMenuDivider
      - DropdownMenuGroup
      - DropdownMenuItem
      - DropdownMenuRadioGroup
      - DropdownMenuRadioItem
      - DropdownMenuSubMenu
      - EmptyState
      - Field
      - FieldLabel
      - FieldStatus
      - FileInput
      - FormLayout
      - Grid
      - GridSpan
      - Heading
      - HoverCard
      - Icon
      - IconButton
      - InfoTip
      - InputGroup
      - InputGroupText
      - Item
      - Kbd
      - Layout
      - LayoutContent
      - LayoutFooter
      - LayoutHeader
      - LayoutPanel
      - Lightbox
      - Link
      - List
      - ListItem
      - Markdown
      - MetadataList
      - MetadataListItem
      - MobileNav
      - MoreMenu
      - MultiSelector
      - NavHeadingMenu
      - NavIcon
      - NumberInput
      - Outline
      - OverflowList
      - Overlay
      - Pagination
      - Popover
      - PowerSearch
      - ProgressBar
      - RadioList
      - RadioListItem
      - ScrollableArea
      - Section
      - SegmentedControl
      - SegmentedControlItem
      - SelectableCard
      - SelectableCardGroup
      - Selector
      - SelectorOption
      - SideNav
      - SideNavCollapseButton
      - SideNavHeading
      - SideNavItem
      - SideNavSection
      - Skeleton
      - Slider
      - Spinner
      - Stack
      - StatusDot
      - Step
      - Stepper
      - Switch
      - Tab
      - TabList
      - TabMenu
      - Table
      - TableBody
      - TableCell
      - TableFooter
      - TableHeader
      - TableHeaderCell
      - TableRow
      - TableSelectionToolbar
      - Text
      - TextArea
      - TextInput
      - Thumbnail
      - TimeInput
      - Timer
      - Timestamp
      - ToggleButton
      - ToggleButtonGroup
      - Token
      - Tokenizer
      - Toolbar
      - TopNav
      - TopNavHeading
      - TopNavItem
      - TopNavMegaMenu
      - TopNavMegaMenuFeaturedCard
      - TopNavMegaMenuItem
      - TopNavMenu
      - TransferList
      - TransferListSelector
      - TreeList
      - Typeahead
      - TypeaheadItem
      - VisuallyHidden
    doc: A CSS class on the root.
  xstyle:
    type: runtime(StyleXStyles)
    needs: style-escapes
    components:
      - AlertDialog
      - AppShell
      - AspectRatio
      - Avatar
      - AvatarGroup
      - AvatarGroupOverflow
      - AvatarStatusDot
      - Badge
      - Banner
      - BaseTypeahead
      - Blockquote
      - BottomSheet
      - BottomSheetSwitcher
      - BreadcrumbItem
      - Breadcrumbs
      - Button
      - ButtonGroup
      - Calendar
      - Card
      - Carousel
      - Center
      - ChatComposer
      - ChatComposerDrawer
      - ChatComposerInput
      - ChatComposerTokenElement
      - ChatDictationButton
      - ChatLayout
      - ChatLayoutScrollButton
      - ChatMessage
      - ChatMessageBubble
      - ChatMessageList
      - ChatMessageMetadata
      - ChatSendButton
      - ChatSystemMessage
      - ChatTokenizedText
      - ChatToolCalls
      - CheckIndicator
      - CheckboxIndicator
      - CheckboxInput
      - CheckboxListItem
      - Citation
      - ClickableCard
      - Code
      - CodeBlock
      - Collapsible
      - CollapsibleGroup
      - CommandPalette
      - CommandPaletteEmpty
      - CommandPaletteFooter
      - CommandPaletteGroup
      - CommandPaletteInput
      - CommandPaletteItem
      - CommandPaletteList
      - CommentPin
      - ContextMenu
      - ContextMenuItem
      - Dialog
      - DialogHeader
      - Divider
      - Drawer
      - DrawerHeader
      - DropdownMenu
      - DropdownMenuCheckboxItem
      - DropdownMenuDivider
      - DropdownMenuGroup
      - DropdownMenuItem
      - DropdownMenuRadioGroup
      - DropdownMenuRadioItem
      - DropdownMenuSubMenu
      - EmptyState
      - Field
      - FieldLabel
      - FieldStatus
      - FormLayout
      - Grid
      - GridSpan
      - Heading
      - HoverCard
      - Icon
      - IconButton
      - InfoTip
      - InputGroup
      - InputGroupText
      - Item
      - Kbd
      - Layout
      - LayoutContent
      - LayoutFooter
      - LayoutHeader
      - LayoutPanel
      - Lightbox
      - Link
      - List
      - ListItem
      - Markdown
      - MetadataList
      - MetadataListItem
      - MobileNav
      - MoreMenu
      - NavHeadingMenu
      - NavIcon
      - Outline
      - OverflowList
      - Overlay
      - Pagination
      - Popover
      - PowerSearch
      - ProgressBar
      - RadioListItem
      - ScrollableArea
      - Section
      - SegmentedControl
      - SegmentedControlItem
      - SelectableCard
      - SelectorOption
      - SideNav
      - SideNavCollapseButton
      - SideNavHeading
      - SideNavItem
      - SideNavSection
      - Skeleton
      - Spinner
      - Stack
      - StatusDot
      - Step
      - Stepper
      - Switch
      - Tab
      - TabBar
      - TabList
      - TabMenu
      - Table
      - TableBody
      - TableCell
      - TableFooter
      - TableHeader
      - TableHeaderCell
      - TableRow
      - TableSelectionToolbar
      - Text
      - Thumbnail
      - Timer
      - Timestamp
      - ToggleButton
      - ToggleButtonGroup
      - Token
      - Toolbar
      - TopNav
      - TopNavHeading
      - TopNavItem
      - TopNavMegaMenu
      - TopNavMegaMenuFeaturedCard
      - TopNavMegaMenuItem
      - TopNavMenu
      - TransferList
      - TreeList
      - TypeaheadItem
      - VisuallyHidden
    doc: StyleX styles on the root.
  style:
    type: runtime(CSSProperties)
    needs: style-escapes
    components:
      - AlertDialog
      - AppShell
      - AspectRatio
      - Avatar
      - AvatarGroup
      - AvatarGroupOverflow
      - AvatarStatusDot
      - Badge
      - Banner
      - BaseTypeahead
      - Blockquote
      - BottomSheet
      - BottomSheetSwitcher
      - BreadcrumbItem
      - Breadcrumbs
      - Button
      - ButtonGroup
      - Calendar
      - Card
      - Carousel
      - Center
      - ChatComposer
      - ChatComposerDrawer
      - ChatComposerInput
      - ChatComposerTokenElement
      - ChatDictationButton
      - ChatLayout
      - ChatLayoutScrollButton
      - ChatMessage
      - ChatMessageBubble
      - ChatMessageList
      - ChatMessageMetadata
      - ChatSendButton
      - ChatSystemMessage
      - ChatTokenizedText
      - ChatToolCalls
      - CheckIndicator
      - CheckboxIndicator
      - CheckboxInput
      - CheckboxList
      - CheckboxListItem
      - Citation
      - ClickableCard
      - Code
      - CodeBlock
      - Collapsible
      - CollapsibleGroup
      - CommandPalette
      - CommandPaletteEmpty
      - CommandPaletteFooter
      - CommandPaletteGroup
      - CommandPaletteInput
      - CommandPaletteItem
      - CommandPaletteList
      - CommentPin
      - ComplexSelector
      - ContextMenu
      - ContextMenuItem
      - DateInput
      - DateRangeInput
      - DateTimeInput
      - Dialog
      - DialogHeader
      - Divider
      - Drawer
      - DrawerHeader
      - DropdownMenu
      - DropdownMenuCheckboxItem
      - DropdownMenuDivider
      - DropdownMenuGroup
      - DropdownMenuItem
      - DropdownMenuRadioGroup
      - DropdownMenuRadioItem
      - DropdownMenuSubMenu
      - EmptyState
      - Field
      - FieldLabel
      - FieldStatus
      - FileInput
      - FormLayout
      - Grid
      - GridSpan
      - Heading
      - HoverCard
      - Icon
      - IconButton
      - InfoTip
      - InputGroup
      - InputGroupText
      - Item
      - Kbd
      - Layout
      - LayoutContent
      - LayoutFooter
      - LayoutHeader
      - LayoutPanel
      - Lightbox
      - Link
      - List
      - ListItem
      - Markdown
      - MetadataList
      - MetadataListItem
      - MobileNav
      - MoreMenu
      - MultiSelector
      - NavHeadingMenu
      - NavIcon
      - NumberInput
      - Outline
      - OverflowList
      - Overlay
      - Pagination
      - Popover
      - PowerSearch
      - ProgressBar
      - RadioList
      - RadioListItem
      - ScrollableArea
      - Section
      - SegmentedControl
      - SegmentedControlItem
      - SelectableCard
      - SelectableCardGroup
      - Selector
      - SelectorOption
      - SideNav
      - SideNavCollapseButton
      - SideNavHeading
      - SideNavItem
      - SideNavSection
      - Skeleton
      - Slider
      - Spinner
      - Stack
      - StatusDot
      - Step
      - Stepper
      - Switch
      - Tab
      - TabList
      - TabMenu
      - Table
      - TableBody
      - TableCell
      - TableFooter
      - TableHeader
      - TableHeaderCell
      - TableRow
      - TableSelectionToolbar
      - Text
      - TextArea
      - TextInput
      - Thumbnail
      - TimeInput
      - Timer
      - Timestamp
      - ToggleButton
      - ToggleButtonGroup
      - Token
      - Tokenizer
      - Toolbar
      - TopNav
      - TopNavHeading
      - TopNavItem
      - TopNavMegaMenu
      - TopNavMegaMenuFeaturedCard
      - TopNavMegaMenuItem
      - TopNavMenu
      - TransferList
      - TransferListSelector
      - TreeList
      - Typeahead
      - TypeaheadItem
      - VisuallyHidden
    doc: Inline CSS on the root.
  as:
    type: runtime(ElementType)
    needs: element-choice
    components:
      - Avatar
      - BreadcrumbItem
      - Button
      - IconButton
      - Item
      - Link
      - Pagination
      - SideNavHeading
      - SideNavItem
      - Stack
      - Tab
      - Text
      - Timestamp
      - TopNavHeading
      - TopNavItem
      - TopNavMegaMenuItem
      - VisuallyHidden
    doc: The element or component to render.
  data-testid:
    type: string
    needs: dom-attributes
    components:
      - AlertDialog
      - AppShell
      - AspectRatio
      - Avatar
      - AvatarGroup
      - AvatarGroupOverflow
      - AvatarStatusDot
      - Badge
      - Banner
      - BaseTypeahead
      - Blockquote
      - BottomSheet
      - BottomSheetSwitcher
      - BreadcrumbItem
      - Breadcrumbs
      - Button
      - ButtonGroup
      - Calendar
      - Card
      - Carousel
      - Center
      - ChatComposer
      - ChatComposerDrawer
      - ChatComposerInput
      - ChatComposerTokenElement
      - ChatDictationButton
      - ChatLayout
      - ChatLayoutScrollButton
      - ChatMessage
      - ChatMessageBubble
      - ChatMessageList
      - ChatMessageMetadata
      - ChatSendButton
      - ChatSystemMessage
      - ChatTokenizedText
      - ChatToolCalls
      - CheckIndicator
      - CheckboxIndicator
      - CheckboxInput
      - CheckboxList
      - CheckboxListItem
      - Citation
      - ClickableCard
      - Code
      - CodeBlock
      - Collapsible
      - CollapsibleGroup
      - CommandPalette
      - CommandPaletteEmpty
      - CommandPaletteFooter
      - CommandPaletteGroup
      - CommandPaletteInput
      - CommandPaletteItem
      - CommandPaletteList
      - CommentPin
      - ComplexSelector
      - ContextMenu
      - ContextMenuItem
      - DateInput
      - DateRangeInput
      - DateTimeInput
      - Dialog
      - DialogHeader
      - Divider
      - Drawer
      - DrawerHeader
      - DropdownMenu
      - DropdownMenuCheckboxItem
      - DropdownMenuDivider
      - DropdownMenuGroup
      - DropdownMenuItem
      - DropdownMenuRadioGroup
      - DropdownMenuRadioItem
      - DropdownMenuSubMenu
      - EmptyState
      - Field
      - FieldLabel
      - FieldStatus
      - FileInput
      - FormLayout
      - Grid
      - GridSpan
      - Heading
      - HoverCard
      - Icon
      - IconButton
      - InfoTip
      - InputGroup
      - InputGroupText
      - Item
      - Kbd
      - Layout
      - LayoutContent
      - LayoutFooter
      - LayoutHeader
      - LayoutPanel
      - Lightbox
      - Link
      - List
      - ListItem
      - Markdown
      - MetadataList
      - MetadataListItem
      - MobileNav
      - MoreMenu
      - MultiSelector
      - NavHeadingMenu
      - NavIcon
      - NumberInput
      - Outline
      - OverflowList
      - Overlay
      - Pagination
      - Popover
      - PowerSearch
      - ProgressBar
      - RadioList
      - RadioListItem
      - ScrollableArea
      - Section
      - SegmentedControl
      - SegmentedControlItem
      - SelectableCard
      - SelectableCardGroup
      - Selector
      - SelectorOption
      - SideNav
      - SideNavCollapseButton
      - SideNavHeading
      - SideNavItem
      - SideNavSection
      - Skeleton
      - Slider
      - Spinner
      - Stack
      - StatusDot
      - Step
      - Stepper
      - Switch
      - Tab
      - TabList
      - TabMenu
      - Table
      - TableBody
      - TableCell
      - TableFooter
      - TableHeader
      - TableHeaderCell
      - TableRow
      - TableSelectionToolbar
      - Text
      - TextArea
      - TextInput
      - Thumbnail
      - TimeInput
      - Timer
      - Timestamp
      - ToggleButton
      - ToggleButtonGroup
      - Token
      - Tokenizer
      - Toolbar
      - TopNav
      - TopNavHeading
      - TopNavItem
      - TopNavMegaMenu
      - TopNavMegaMenuFeaturedCard
      - TopNavMegaMenuItem
      - TopNavMenu
      - TransferList
      - TransferListSelector
      - TreeList
      - Typeahead
      - TypeaheadItem
      - VisuallyHidden
    doc: A test hook on the root element.
  htmlName:
    type: string
    needs: html-forms
    components:
      - RadioList
      - CheckboxInput
      - Selector
      - TextInput
      - TextArea
      - NumberInput
      - DateInput
      - MultiSelector
      - Typeahead
      - Tokenizer
      - Switch
      - SelectableCardGroup
      - Slider
    doc: The HTML form field name; radios in one group share it.
  form:
    type: string
    needs: html-forms
    components:
      - Button
      - RadioList
      - CheckboxInput
      - Selector
      - TextInput
      - NumberInput
      - Switch
      - IconButton
    doc: The form this control belongs to.
  target:
    type: string
    needs: dom-attributes
    components:
      - Link
      - Button
      - IconButton
      - Avatar
      - BreadcrumbItem
      - ListItem
      - TopNavItem
      - ClickableCard
      - ContextMenuItem
      - DropdownMenuItem
      - Item
      - Timestamp
    doc: The browsing context a link opens in.
  rel:
    type: string
    needs: dom-attributes
    components:
      - Link
      - Button
      - IconButton
      - Avatar
      - BreadcrumbItem
      - ListItem
      - TopNavItem
      - ContextMenuItem
      - DropdownMenuItem
      - Item
      - Timestamp
    doc: The link relation.
  containerClassName:
    type: string
    needs: style-escapes
    components:
      - TextArea
      - NumberInput
      - DateInput
      - DateRangeInput
      - DateTimeInput
      - TimeInput
      - Selector
      - MultiSelector
      - ComplexSelector
      - Typeahead
      - Tokenizer
      - CheckboxList
      - FileInput
      - RadioList
      - SelectableCardGroup
      - Slider
      - TextInput
      - TransferListSelector
    doc: A CSS class on the field box.
  containerStyle:
    type: runtime(CSSProperties)
    needs: style-escapes
    components:
      - TextArea
      - NumberInput
      - DateInput
      - DateRangeInput
      - DateTimeInput
      - TimeInput
      - Selector
      - MultiSelector
      - ComplexSelector
      - Typeahead
      - Tokenizer
      - CheckboxList
      - FileInput
      - RadioList
      - SelectableCardGroup
      - Slider
      - TextInput
      - TransferListSelector
    doc: Inline CSS on the field box.
  containerXstyle:
    type: runtime(StyleXStyles)
    needs: style-escapes
    components:
      - TextArea
      - NumberInput
      - DateInput
      - Selector
      - MultiSelector
      - ComplexSelector
      - Typeahead
      - Tokenizer
      - CheckboxList
      - DateRangeInput
      - DateTimeInput
      - FileInput
      - RadioList
      - SelectableCardGroup
      - Slider
      - TextInput
      - TimeInput
      - TransferListSelector
    doc: StyleX styles on the field box.
  controlClassName:
    type: string
    needs: style-escapes
    components:
      - TextArea
      - NumberInput
      - DateInput
      - DateRangeInput
      - DateTimeInput
      - TimeInput
      - Selector
      - MultiSelector
      - ComplexSelector
      - Typeahead
      - Tokenizer
      - CheckboxList
      - FileInput
      - RadioList
      - SelectableCardGroup
      - Slider
      - TextInput
      - TransferListSelector
    doc: A CSS class on the control.
  controlStyle:
    type: runtime(CSSProperties)
    needs: style-escapes
    components:
      - TextArea
      - NumberInput
      - DateInput
      - DateRangeInput
      - DateTimeInput
      - TimeInput
      - Selector
      - MultiSelector
      - ComplexSelector
      - Typeahead
      - Tokenizer
      - CheckboxList
      - FileInput
      - RadioList
      - SelectableCardGroup
      - Slider
      - TextInput
      - TransferListSelector
    doc: Inline CSS on the control.
  controlXstyle:
    type: runtime(StyleXStyles)
    needs: style-escapes
    components:
      - TextArea
      - NumberInput
      - DateInput
      - Selector
      - MultiSelector
      - ComplexSelector
      - Typeahead
      - Tokenizer
      - CheckboxList
      - DateRangeInput
      - DateTimeInput
      - FileInput
      - RadioList
      - SelectableCardGroup
      - Slider
      - TextInput
      - TimeInput
      - TransferListSelector
    doc: StyleX styles on the control.
  autoComplete:
    type: string
    needs: html-forms
    components: [NumberInput, TextArea, TextInput]
    doc: The browser's autofill hint for the control.
  handleRef:
    type: runtime(Ref<Handle>)
    needs: element-refs
    components:
      - Typeahead
      - MultiSelector
      - ComplexSelector
      - Tokenizer
      - BaseTypeahead
      - Calendar
      - Carousel
      - ChatComposerInput
      - PowerSearch
      - SideNav
      - SideNavCollapseButton
    doc: The caller's handle on the field's input and menu.
  download:
    type: runtime(string | boolean)
    needs: dom-attributes
    components: [Link, TopNavItem]
    doc: The link downloads its target, under this file name when one is given.
  referrerPolicy:
    type: runtime(HTMLAttributeReferrerPolicy)
    needs: dom-attributes
    components: [Link, TopNavItem]
    doc: The referrer the link sends.
  contentXstyle:
    type: runtime(StyleXStyles)
    needs: style-escapes
    components: [ComplexSelector]
    doc: StyleX styles for the popup content container.
  anchorRef:
    type: runtime(RefObject<HTMLElement | null>)
    needs: element-refs
    components: [BaseTypeahead, Popover, Tooltip]
    doc: External anchor ref for sibling mode.
  inputXStyle:
    type: runtime(StyleXStyles)
    needs: style-escapes
    components: [BaseTypeahead]
    doc: Additional StyleX styles for the input element.
  scrollRef:
    type: runtime(React.RefObject<HTMLElement | null>)
    needs: element-refs
    components: [ChatLayout]
    doc: External scroll container ref.
  triggerXstyle:
    type: runtime(StyleXStyles | StyleXStyles[])
    needs: style-escapes
    components: [ContextMenu]
    doc: Styles applied to the trigger wrapper.
  scrollContainerRef:
    type: runtime(React.RefObject<HTMLElement | null>)
    needs: element-refs
    components: [Outline]
    doc: Scroll container to track, instead of auto-detecting the nearest scrollable ancestor.
  interactiveRef:
    type: runtime(React.RefObject<HTMLElement | null>)
    needs: element-refs
    components: [Item]
    doc: Ref to a nested control (e.g.
  finalFocusRef:
    type: runtime(RefObject<HTMLElement | null>)
    needs: element-refs
    components: [BottomSheet]
    doc: Element that takes focus when the layer closes, if focus is stranded.
types:
  text: string
  string: string
  boolean: boolean
  number: number
  integer: number
  content: ReactNode
  icon: ReactNode
  destination: string
  length: number | string
  checked: boolean | 'indeterminate'
  host-data: unknown
```

## Boundaries and invariants

- **INV1 — Every web prop names the capability that allows it.** A web prop
  with no capability, or one naming a capability the block does not list, is
  refused (`architecture:component-contracts` INV3).
- **INV2 — A web prop shared by several components is declared once.** It is
  declared here, with `components` when it applies to some of them, and no
  component block repeats it.
- **INV3 — The web only adds.** A web prop never shadows a core prop
  (`architecture:component-contracts` INV6).

## Change coupling

A web prop added to, or removed from, a component changes this block in the
same change, and the component's record no longer declares it.

## Owning code

- `packages/core/src/` — the web implementation of every component this
  platform's contract describes.

## Deciding specs

- `spec:AST-082/FR3` — a component has a core contract and a contract per
  platform.

## Verification

| Invariant | Evidence                                     | Failure signal                                        |
| --------- | -------------------------------------------- | ----------------------------------------------------- |
| INV1      | `pnpm check:contracts`                       | A web prop needs a capability the block does not list |
| INV2      | Review against the component records' blocks | A component block repeats a web prop declared here    |
| INV3      | `pnpm check:contracts`                       | A web prop shadows a core prop                        |
