---
'@astryxdesign/cli': patch
---

[fix] A --limit that does not read as a number, such as `abc` or `5abc`, is refused with the value given (Invalid limit "abc") instead of "NaN", for build, search, discover and experimental icon; a blank --limit is still refused as "0". (#14660)
@imdreamrunner
