// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The header's search as data: a starter (`onPress`) or a field (`value` / `onChange`); it collapses into a circle in the bar. */
export interface HeaderSearchData {
  /** The placeholder, and its name for screen readers unless `accessibilityLabel` is given ("Search files"). */
  placeholder: string;
  /** The spoken name when it differs from the placeholder ("Search" shown, "Search files" said). */
  accessibilityLabel?: string;
  onPress?: () => void;
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  /**
   * A field's focus and blur, and its Cancel control (shown while it has focus when given; SearchBar's `onCancel`).
   * Ending a field's search (Cancel, the dim, the escape gesture) clears the query through `onChange('')` first.
   */
  onFocus?: () => void;
  onBlur?: () => void;
  onCancel?: () => void;
  /** A field: the keyboard's capitalization (SearchBar's; default `none`). */
  autoCapitalize?: 'none' | 'words' | 'sentences' | 'characters';
  /** A field: Cancel's words (SearchBar's `cancelLabel`; default the translated "Cancel"). */
  cancelLabel?: string;
  /** A field: focuses it when the header mounts, not under a screen reader (SearchBar's `hasAutoFocus`). Default false. */
  hasAutoFocus?: boolean;
  /**
   * Default true: as the screen scrolls the row rises with the large title, then collapses into the bar's search circle.
   * false: it rises with the large title, then stays below the bar as a field (no circle).
   */
  hidesWhenScrolling?: boolean;
  /**
   * A field: dims the content below and blocks touches on it while the field is being edited and still empty (once
   * there is text the content — the results — takes taps, as iOS); a tap on the dim (or the screen reader's escape
   * gesture) blurs the field and calls `onCancel`. Default false.
   */
  obscuresBackground?: boolean;
}
