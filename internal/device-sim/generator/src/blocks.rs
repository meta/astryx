// Copyright (c) Meta Platforms, Inc. and affiliates.

//! The contract blocks, read from the JSON the build shim writes
//! (`{blocks: [{file, kind, name, value}]}`, the shape `readBlocks` gives).

use crate::json::Json;

pub struct Blocks {
    pub list: Vec<Json>,
}

impl Blocks {
    pub fn parse(src: &str) -> Result<Blocks, String> {
        let v = Json::parse(src)?;
        let list = match &v {
            Json::Arr(a) => a.clone(),
            _ => v.get("blocks").map(|b| b.arr().to_vec()).ok_or("expected {blocks: [...]}")?,
        };
        Ok(Blocks { list })
    }
    fn of(&self, kind: &str, name: &str) -> Option<&Json> {
        self.list.iter().find(|b| b.str("kind") == Some(kind) && b.str("name") == Some(name)).and_then(|b| b.get("value"))
    }
    pub fn component(&self, name: &str) -> Option<&Json> {
        self.of("component", name)
    }
    pub fn module(&self, name: &str) -> Option<&Json> {
        self.of("module", name)
    }
    pub fn platform(&self, name: &str) -> Option<&Json> {
        self.of("platform", name)
    }
    pub fn pairing(&self) -> Option<&Json> {
        self.list.iter().find(|b| b.str("kind") == Some("pairing")).and_then(|b| b.get("value"))
    }
    pub fn axes(&self) -> Option<&Json> {
        self.list.iter().find(|b| b.str("kind") == Some("axes")).and_then(|b| b.get("value"))
    }
    pub fn components(&self) -> impl Iterator<Item = (&str, &Json)> {
        self.list.iter().filter(|b| b.str("kind") == Some("component")).filter_map(|b| Some((b.str("name")?, b.get("value")?)))
    }
    /// The record folder a component's block lives in.
    pub fn folder(&self, name: &str) -> String {
        let file = self.list.iter().find(|b| b.str("kind") == Some("component") && b.str("name") == Some(name)).and_then(|b| b.str("file")).unwrap_or("");
        let parts: Vec<&str> = file.split('/').collect();
        // docs/specs/components/<Root>/...
        parts.iter().position(|p| *p == "components").and_then(|i| parts.get(i + 1)).map(|x| x.to_string()).unwrap_or_default()
    }
    /// A component's props, with the shared sets it takes (`_use`).
    pub fn props(&self, comp: &Json) -> Vec<(String, Json)> {
        let mut out = vec![];
        for (k, v) in comp.get("props").map(|p| p.obj()).unwrap_or(&[]) {
            if k == "_use" {
                for set in std::iter::once(v).flat_map(|x| match x {
                    Json::Arr(a) => a.clone(),
                    other => vec![other.clone()],
                }) {
                    if let Some(shared) = self.of("shared", &set.text()) {
                        out.extend(shared.get("props").map(|p| p.obj().to_vec()).unwrap_or_default());
                    }
                }
                continue;
            }
            out.push((k.clone(), v.clone()));
        }
        out
    }
    /// The action a host composition uses: a button named by a visible label
    /// whose only required prop is that label. Ties go to the one offering
    /// the most slots, then by name.
    pub fn action_component(&self) -> Option<String> {
        let mut c: Vec<(usize, String)> = self
            .components()
            .filter(|(_, b)| b.path("outcome.role").and_then(|x| x.as_str()) == Some("button") && b.path("outcome.name").and_then(|x| x.as_str()) == Some("visible-label"))
            .filter(|(_, b)| {
                let req: Vec<&str> = b.get("props").map(|p| p.obj()).unwrap_or(&[]).iter().filter(|(_, v)| v.bool("required") == Some(true)).map(|(k, _)| k.as_str()).collect();
                req == ["label"]
            })
            .map(|(n, b)| (b.get("offers").map(|o| o.obj().len()).unwrap_or(0), n.to_string()))
            .collect();
        c.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.cmp(&b.1)));
        c.first().map(|x| x.1.clone())
    }
}
