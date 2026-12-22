---
'@astryxdesign/core': patch
---

[feat] BottomSheet takes an optional `renderConfirmation` prop for a standalone scrim-backed sheet, to ask before a close the sheet asks for: a swipe that would close it, Escape, a scrim tap, or a platform close request. It gets `onConfirm` and `onDismiss`. Return `null` and the close goes to `onOpenChange`; return your confirmation's content and the sheet shows it in a modal dialog above itself, named by its first heading and described by its first paragraph, with focus on its `data-autofocus` control. Meanwhile the sheet waits low at its peek instead of springing back: a sheet with a peek snap point waits there, and any other sheet keeps a quarter of its fully open height in view, with its grab handle above the screen's edge. A swipe's move there continues the swipe, unless motion is reduced (it then cross-fades or changes at once). `onConfirm` requests the close, and the sheet leaves from the peek when it closes. `onDismiss`, Escape and a press on the dialog's backdrop return the sheet to where it was, with focus where it was. Only the top sheet of a stack asks. Without the prop, a sheet closes as before. The Tokenizer and PowerSearch sheets now ask through it before they discard a changed draft.

@imdreamrunner
