// Copyright (c) Meta Platforms, Inc. and affiliates.

//! Conditions and sources, in the contract vocabulary: `always`, `set`,
//! `unset`, `is`, `all`, `any` and `not` over sources such as `prop.label`,
//! `module.choice.value`, `port.open`, `device.pointer` or `const:text:x`.

use crate::json::Json;

/// Where a source's value comes from.
pub trait Scope {
    /// The value of a source, or `None` when it is unset.
    fn value(&self, source: &str) -> Option<Json>;
}

/// The source's value. `const:` sources carry their own value.
pub fn source(scope: &dyn Scope, src: &str) -> Option<Json> {
    let src = src.trim();
    if let Some(c) = src.strip_prefix("const:") {
        let v = c.strip_prefix("text:").unwrap_or(c);
        return Some(match v {
            "true" => Json::Bool(true),
            "false" => Json::Bool(false),
            _ => v.parse::<f64>().map(Json::Num).unwrap_or_else(|_| Json::Str(v.to_string())),
        });
    }
    // `prop:href` is the element-map spelling of `prop.href`.
    let norm = src.replacen(':', ".", 1);
    scope.value(&norm)
}

/// Whether a value counts as set: present, not false, not empty.
pub fn truthy(v: &Option<Json>) -> bool {
    match v {
        None | Some(Json::Null) | Some(Json::Bool(false)) => false,
        Some(Json::Str(s)) => !s.is_empty(),
        _ => true,
    }
}

/// Evaluates a condition. Unknown shapes are false, and are reported through
/// [`unknown`] so coverage can count them.
pub fn eval(scope: &dyn Scope, cond: &Json) -> bool {
    match cond {
        Json::Str(s) => eval_str(scope, s),
        Json::Bool(b) => *b,
        Json::Obj(kv) if kv.len() == 1 => {
            let (k, v) = &kv[0];
            match k.as_str() {
                "always" => true,
                "set" => truthy(&source(scope, &v.text())),
                "unset" => !truthy(&source(scope, &v.text())),
                "is" => {
                    let a = v.arr();
                    match (a.first(), a.get(1)) {
                        (Some(src), Some(want)) => source(scope, &src.text()).map(|x| x.text()) == Some(want.text()),
                        _ => false,
                    }
                }
                "min" | "below" => {
                    let a = v.arr();
                    let have = a.first().and_then(|src| source(scope, &src.text())).and_then(|x| x.as_num());
                    let n = a.get(1).and_then(|x| x.as_num()).unwrap_or(0.0);
                    match have {
                        Some(h) if k == "min" => h >= n,
                        Some(h) => h < n,
                        None => false,
                    }
                }
                "all" => v.arr().iter().all(|c| eval(scope, c)),
                "any" => v.arr().iter().any(|c| eval(scope, c)),
                "not" => !eval(scope, v),
                _ => false,
            }
        }
        _ => false,
    }
}

/// The element-map key form: `always`, `set prop:href`, `is prop:x value`.
fn eval_str(scope: &dyn Scope, s: &str) -> bool {
    let mut w = s.split_whitespace();
    match (w.next(), w.next(), w.next()) {
        (Some("always"), None, _) => true,
        (Some("set"), Some(src), None) => truthy(&source(scope, src)),
        (Some("unset"), Some(src), None) => !truthy(&source(scope, src)),
        (Some("is"), Some(src), Some(v)) => source(scope, src).map(|x| x.text()).as_deref() == Some(v),
        _ => false,
    }
}

/// The sources a condition reads (for coverage: which props a rule honors).
pub fn sources(cond: &Json, out: &mut Vec<String>) {
    match cond {
        Json::Str(s) => {
            let w: Vec<&str> = s.split_whitespace().collect();
            if w.len() >= 2 {
                out.push(w[1].replacen(':', ".", 1));
            }
        }
        Json::Obj(kv) => {
            for (k, v) in kv {
                match k.as_str() {
                    "set" | "unset" => out.push(v.text().replacen(':', ".", 1)),
                    "is" | "min" | "below" => {
                        if let Some(x) = v.arr().first() {
                            out.push(x.text().replacen(':', ".", 1));
                        }
                    }
                    "all" | "any" => v.arr().iter().for_each(|c| sources(c, out)),
                    "not" => sources(v, out),
                    _ => {}
                }
            }
        }
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::json::Json;
    struct S;
    impl Scope for S {
        fn value(&self, src: &str) -> Option<Json> {
            match src {
                "prop.href" => Some(Json::Str("/x".into())),
                "prop.status.type" => Some(Json::Str("error".into())),
                _ => None,
            }
        }
    }
    #[test]
    fn grammar() {
        assert!(eval(&S, &Json::Str("set prop:href".into())));
        assert!(!eval(&S, &Json::Str("set prop:other".into())));
        let c = Json::parse(r#"{"all":[{"is":["prop.status.type","error"]},{"not":{"set":"prop.x"}}]}"#).unwrap();
        assert!(eval(&S, &c));
        assert_eq!(source(&S, "const:text:radio-list"), Some(Json::Str("radio-list".into())));
    }
}
