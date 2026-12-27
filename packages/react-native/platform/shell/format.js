// Copyright (c) Meta Platforms, Inc. and affiliates.

// The generator's output formats, deterministic: an Info.plist (keys sorted, as Xcode writes them; `parsePlist` reads one
// back), an Android manifest
// from the shape the config plugin's `applyAndroidManifest` works on (the xml2js shape config plugins use: `{tag: [{$: attrs, child:
// [...]}]}`), and pbxproj object ids derived from a hash. Standard library only.
'use strict';

const crypto = require('crypto');

function xmlEscape(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ---- plist -----------------------------------------------------------------------------------------------------------

function plistValue(value, indent) {
  const pad = '\t'.repeat(indent);
  if (typeof value === 'boolean') return `${pad}<${value ? 'true' : 'false'}/>`;
  if (typeof value === 'number') return Number.isInteger(value) ? `${pad}<integer>${value}</integer>` : `${pad}<real>${value}</real>`;
  if (typeof value === 'string') return `${pad}<string>${xmlEscape(value)}</string>`;
  if (Array.isArray(value)) {
    if (!value.length) return `${pad}<array/>`;
    return [`${pad}<array>`, ...value.map(item => plistValue(item, indent + 1)), `${pad}</array>`].join('\n');
  }
  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    if (!keys.length) return `${pad}<dict/>`;
    return [`${pad}<dict>`, ...keys.flatMap(key => [`${pad}\t<key>${xmlEscape(key)}</key>`, plistValue(value[key], indent + 1)]), `${pad}</dict>`].join('\n');
  }
  throw new Error(`plist: cannot write a ${value === null ? 'null' : typeof value}`);
}

/** An XML property list of `dict`, keys sorted (Xcode's own order), tab-indented as the React Native template is. */
function plist(dict) {
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">', '<plist version="1.0">', plistValue(dict, 0), '</plist>', ''].join('\n');
}

const xmlUnescape = text => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/&amp;/g, '&');

/**
 * The inverse of `plist`: the root dict (or array) of an XML property list as plain data — `dict` → object, `array` →
 * array, `string` / `date` / `data` → string (the text as written, entities decoded), `integer` / `real` → number,
 * `true` / `false` → boolean. Comments and the declarations are skipped; anything else (an unknown element, a dict
 * entry without a key, an unclosed element) throws naming `where`. Enough for an app's PrivacyInfo.xcprivacy or
 * Info.plist; not a general XML parser.
 */
function parsePlist(text, where = 'plist') {
  const src = String(text).replace(/<\?xml[\s\S]*?\?>/, '').replace(/<!DOCTYPE[^>]*>/, '').replace(/<!--[\s\S]*?-->/g, '');
  let i = 0;
  const bad = message => new Error(`${where}: ${message} (at offset ${i})`);
  const skipSpace = () => { while (i < src.length && /\s/.test(src[i])) i++; };
  const tag = () => {
    skipSpace();
    const match = /^<(\/?)([a-zA-Z]+)(?:\s[^>]*?)?(\/?)>/.exec(src.slice(i));
    if (!match) throw bad(`expected an element, found ${JSON.stringify(src.slice(i, i + 20))}`);
    i += match[0].length;
    return {close: match[1] === '/', name: match[2], selfClose: match[3] === '/'};
  };
  const textOf = name => {
    const end = src.indexOf(`</${name}>`, i);
    if (end < 0) throw bad(`<${name}> is not closed`);
    const content = src.slice(i, end);
    if (content.includes('<![CDATA[')) throw bad(`<${name}> holds a CDATA section; write the text with entities`);
    if (content.includes('<')) throw bad(`<${name}> holds an element`);
    i = end + name.length + 3;
    return xmlUnescape(content);
  };
  const closeOf = name => { const t = tag(); if (!t.close || t.name !== name) throw bad(`expected </${name}>`); };
  const value = () => {
    const t = tag();
    if (t.close) throw bad(`unexpected </${t.name}>`);
    switch (t.name) {
      case 'true': case 'false': if (!t.selfClose) closeOf(t.name); return t.name === 'true';
      case 'string': case 'date': case 'data': return t.selfClose ? '' : textOf(t.name);
      case 'integer': case 'real': { const raw = t.selfClose ? '0' : textOf(t.name).trim(); const number = Number(raw); if (!Number.isFinite(number)) throw bad(`<${t.name}>${raw}</${t.name}> is not a number`); return number; }
      case 'array': {
        const out = [];
        if (t.selfClose) return out;
        for (;;) { skipSpace(); if (src.startsWith('</array>', i)) { i += 8; return out; } out.push(value()); }
      }
      case 'dict': {
        const out = {};
        if (t.selfClose) return out;
        for (;;) {
          skipSpace();
          if (src.startsWith('</dict>', i)) { i += 7; return out; }
          const k = tag();
          if (k.close || k.name !== 'key') throw bad(`expected <key>, found <${k.close ? '/' : ''}${k.name}>`);
          const key = k.selfClose ? '' : textOf('key');
          if (Object.prototype.hasOwnProperty.call(out, key)) throw bad(`the key ${JSON.stringify(key)} appears twice in one dict`);
          out[key] = value();
        }
      }
      default: throw bad(`<${t.name}> is not a plist element`);
    }
  };
  const root = tag();
  if (root.close || root.name !== 'plist' || root.selfClose) throw bad('expected <plist version="1.0">');
  const result = value();
  closeOf('plist');
  skipSpace();
  if (i < src.length) throw bad(`text after </plist>: ${JSON.stringify(src.slice(i, i + 20))}`);
  return result;
}

/**
 * Whether a privacy manifest on disk still carries everything the generated one says. React Native 0.88's `pod install`
 * aggregates the pods' privacy manifests into the app's own file: it rewrites the file, reorders the
 * `NSPrivacyAccessedAPITypes` entries and may add a reason an RN pod needs, but never drops one of ours. So the two
 * agree when every family the generated manifest declares is on disk with at least the generated reasons, and the other
 * top-level keys (`NSPrivacyTracking`, `NSPrivacyCollectedDataTypes`, …) are equal as data. Either side failing to parse
 * is a mismatch.
 */
function privacyManifestCovers(onDisk, generated) {
  let disk, wanted;
  try {
    disk = parsePlist(onDisk, 'PrivacyInfo.xcprivacy on disk');
    wanted = parsePlist(generated, 'the generated PrivacyInfo.xcprivacy');
  } catch {
    return false;
  }
  if (!isDict(disk) || !isDict(wanted)) return false;
  const types = value => {
    const out = new Map();
    for (const entry of Array.isArray(value) ? value : []) {
      if (!isDict(entry) || typeof entry.NSPrivacyAccessedAPIType !== 'string') return null;
      const reasons = Array.isArray(entry.NSPrivacyAccessedAPITypeReasons) ? entry.NSPrivacyAccessedAPITypeReasons.filter(reason => typeof reason === 'string') : [];
      out.set(entry.NSPrivacyAccessedAPIType, new Set([...(out.get(entry.NSPrivacyAccessedAPIType) ?? []), ...reasons]));
    }
    return out;
  };
  const have = types(disk.NSPrivacyAccessedAPITypes);
  const need = types(wanted.NSPrivacyAccessedAPITypes);
  if (have === null || need === null) return false;
  for (const [category, reasons] of need) {
    const present = have.get(category);
    if (!present) return false;
    for (const reason of reasons) if (!present.has(reason)) return false;
  }
  const rest = dict => Object.fromEntries(Object.entries(dict).filter(([key]) => key !== 'NSPrivacyAccessedAPITypes'));
  return stableStringify(rest(disk)) === stableStringify(rest(wanted));
}

const isDict = value => value !== null && typeof value === 'object' && !Array.isArray(value);

// ---- Android XML (xml2js shape) ---------------------------------------------------------------------------------------

function xmlNode(tag, node, indent) {
  const pad = '    '.repeat(indent);
  const attrs = Object.entries(node.$ ?? {}).map(([name, value]) => ` ${name}="${xmlEscape(value)}"`).join('');
  const children = Object.keys(node).filter(key => key !== '$' && key !== '_');
  const text = node._ !== undefined ? xmlEscape(node._) : '';
  if (!children.length && !text) return `${pad}<${tag}${attrs} />`;
  const lines = [`${pad}<${tag}${attrs}>`];
  if (text) lines.push(`${'    '.repeat(indent + 1)}${text}`);
  for (const child of children) for (const item of node[child] ?? []) lines.push(xmlNode(child, item, indent + 1));
  lines.push(`${pad}</${tag}>`);
  return lines.join('\n');
}

/**
 * An XML document (an AndroidManifest.xml) as the xml2js shape `xml` writes: `{tag: {$: attrs, child: [{...}], _: text}}`
 * at the root, children as arrays in document order per tag. Comments, the prolog and whitespace-only text are dropped
 * (a manifest carries structure, not prose); an unknown construct (a DOCTYPE, an unclosed tag) fails naming the offset.
 * Enough for the manifests Android Studio and React Native's template write; it is the reader `apply` uses on an app's
 * own manifest.
 */
function parseXml(text, where = 'xml') {
  let pos = 0;
  const fail = message => {
    throw new Error(`${where}: ${message} at offset ${pos}`);
  };
  const stack = [];
  let root = null;
  const decode = value => value.replace(/&(lt|gt|amp|quot|apos|#x[0-9a-fA-F]+|#\d+);/g, (match, entity) => {
    if (entity === 'lt') return '<';
    if (entity === 'gt') return '>';
    if (entity === 'amp') return '&';
    if (entity === 'quot') return '"';
    if (entity === 'apos') return "'";
    return String.fromCodePoint(entity[1] === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10));
  });
  const addText = value => {
    if (!value.trim()) return;
    if (!stack.length) fail('text outside the root element');
    const node = stack[stack.length - 1].node;
    node._ = (node._ ?? '') + decode(value.trim());
  };
  while (pos < text.length) {
    const open = text.indexOf('<', pos);
    if (open < 0) {
      addText(text.slice(pos));
      break;
    }
    addText(text.slice(pos, open));
    pos = open;
    if (text.startsWith('<?', pos)) {
      const end = text.indexOf('?>', pos);
      if (end < 0) fail('unterminated processing instruction');
      pos = end + 2;
    } else if (text.startsWith('<!--', pos)) {
      const end = text.indexOf('-->', pos);
      if (end < 0) fail('unterminated comment');
      pos = end + 3;
    } else if (text.startsWith('<![CDATA[', pos)) {
      const end = text.indexOf(']]>', pos);
      if (end < 0) fail('unterminated CDATA section');
      addText(text.slice(pos + 9, end));
      pos = end + 3;
    } else if (text.startsWith('<!', pos)) {
      fail('a declaration (DOCTYPE) is not expected in a manifest');
    } else if (text.startsWith('</', pos)) {
      const end = text.indexOf('>', pos);
      if (end < 0) fail('unterminated closing tag');
      const tag = text.slice(pos + 2, end).trim();
      const top = stack.pop();
      if (!top || top.tag !== tag) fail(`closing </${tag}> does not match <${top ? top.tag : 'nothing'}>`);
      pos = end + 1;
    } else {
      const match = /^<([A-Za-z_][\w.:-]*)((?:\s+[A-Za-z_][\w.:-]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/.exec(text.slice(pos));
      if (!match) fail('malformed tag');
      const [whole, tag, attrText, selfClosing] = match;
      const node = {};
      const attrs = {};
      for (const attr of attrText.matchAll(/([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[attr[1]] = decode(attr[2] ?? attr[3] ?? '');
      if (Object.keys(attrs).length) node.$ = attrs;
      if (!stack.length) {
        if (root) fail('a second root element');
        root = {[tag]: node};
      } else {
        const parent = stack[stack.length - 1].node;
        (parent[tag] ??= []).push(node);
      }
      if (!selfClosing) stack.push({tag, node});
      pos += whole.length;
    }
  }
  if (stack.length) fail(`<${stack[stack.length - 1].tag}> is not closed`);
  if (!root) fail('no root element');
  return root;
}

/** An XML document from the xml2js-shaped `{root: {...}}` object (one root key). */
function xml(root) {
  const [tag] = Object.keys(root);
  return `<?xml version="1.0" encoding="utf-8"?>\n${xmlNode(tag, root[tag], 0)}\n`;
}

// ---- pbxproj -----------------------------------------------------------------------------------------------------------

/**
 * A 24-hex-digit Xcode object id derived from `kind` and `key` (a path or name): the same input on any machine gives the
 * same id, which keeps a regenerated project byte-identical. The template's own objects keep the template's ids.
 */
function pbxId(kind, key) {
  return crypto.createHash('sha1').update(`${kind}\n${key}`).digest('hex').slice(0, 24).toUpperCase();
}

/** A pbxproj value: bare when Xcode would leave it bare, else double-quoted with escapes. */
function pbxValue(value) {
  const text = String(value);
  return /^[A-Za-z0-9_./]+$/.test(text) && text !== '' ? text : `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;
}

// ---- pbxproj as data ---------------------------------------------------------------------------------------------------

/**
 * An OpenStep property list (what project.pbxproj is) as data: dictionaries, arrays, strings (quoted or bare), comments
 * skipped. Enough for Xcode's own output; a syntax it does not expect fails with the offset.
 */
function parsePbxproj(text) {
  let i = 0;
  const fail = message => {
    throw new Error(`pbxproj: ${message} at offset ${i}`);
  };
  const skip = () => {
    for (;;) {
      while (i < text.length && /\s/.test(text[i])) i += 1;
      if (text.startsWith('/*', i)) {
        const end = text.indexOf('*/', i + 2);
        if (end < 0) fail('unterminated comment');
        i = end + 2;
      } else if (text.startsWith('//', i)) {
        const end = text.indexOf('\n', i);
        i = end < 0 ? text.length : end;
      } else return;
    }
  };
  const string = () => {
    if (text[i] === '"') {
      let out = '';
      i += 1;
      while (i < text.length && text[i] !== '"') {
        if (text[i] === '\\') {
          const next = text[i + 1];
          out += next === 'n' ? '\n' : next === 't' ? '\t' : next;
          i += 2;
        } else out += text[i++];
      }
      if (text[i] !== '"') fail('unterminated string');
      i += 1;
      return out;
    }
    const start = i;
    while (i < text.length && /[A-Za-z0-9_$./:+-]/.test(text[i])) i += 1;
    if (start === i) fail(`unexpected ${JSON.stringify(text[i])}`);
    return text.slice(start, i);
  };
  const value = () => {
    skip();
    if (text[i] === '{') {
      i += 1;
      const dict = {};
      for (;;) {
        skip();
        if (text[i] === '}') {
          i += 1;
          return dict;
        }
        const key = string();
        skip();
        if (text[i] !== '=') fail('expected =');
        i += 1;
        dict[key] = value();
        skip();
        if (text[i] === ';') i += 1;
      }
    }
    if (text[i] === '(') {
      i += 1;
      const list = [];
      for (;;) {
        skip();
        if (text[i] === ')') {
          i += 1;
          return list;
        }
        list.push(value());
        skip();
        if (text[i] === ',') i += 1;
      }
    }
    return string();
  };
  skip();
  const root = value();
  skip();
  if (i !== text.length) fail('trailing content');
  return root;
}

/**
 * The build settings React Native's `pod install` (its post-install step) and Xcode's own tooling write into an app's
 * project: flags, search paths and tool locations. A comparison of a generated project with the one on disk leaves them
 * out; the identity settings the generator owns (bundle id, versions, deployment target, device family, icon,
 * entitlements, the Info.plist) stay compared.
 */
const TOOL_MANAGED_SETTINGS = new Set([
  'USE_HERMES', 'REACT_NATIVE_PATH', 'PODFILE_DIR', 'SWIFT_ACTIVE_COMPILATION_CONDITIONS', 'OTHER_CFLAGS', 'OTHER_CPLUSPLUSFLAGS', 'OTHER_LDFLAGS', 'OTHER_SWIFT_FLAGS',
  'HEADER_SEARCH_PATHS', 'LIBRARY_SEARCH_PATHS', 'FRAMEWORK_SEARCH_PATHS', 'LD_RUNPATH_SEARCH_PATHS', 'CLANG_CXX_LANGUAGE_STANDARD', 'GCC_PREPROCESSOR_DEFINITIONS',
  'ENABLE_USER_SCRIPT_SANDBOXING', 'CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES', 'EXCLUDED_ARCHS', 'EXCLUDED_ARCHS[sdk=iphonesimulator*]', 'DEAD_CODE_STRIPPING',
]);

/** JSON with every object's keys sorted: the same data serialised the same way whatever order a tool wrote it in. */
function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

/** The project as data with the tool-managed build settings removed: what two projects are compared by. */
function normalizePbxproj(text) {
  const root = parsePbxproj(text);
  for (const object of Object.values(root.objects ?? {})) {
    if (object.isa === 'XCBuildConfiguration' && object.buildSettings) {
      for (const key of Object.keys(object.buildSettings)) if (TOOL_MANAGED_SETTINGS.has(key)) delete object.buildSettings[key];
    }
  }
  return root;
}

/** A build setting's value as pbxproj text: a string, or an array one item per line (Xcode's layout). */
function pbxSettingValue(value, indent) {
  if (Array.isArray(value)) return `(\n${value.map(item => `${indent}\t${pbxValue(item)},\n`).join('')}${indent})`;
  return pbxValue(value);
}

/**
 * The generated project with the tool-managed build settings the project on disk carries copied in, per build
 * configuration (matched by object id — the generator's ids are stable, and pod install keeps them): a generated project
 * is written over a pod-installed one when the manifest changes (a profile switch, a new version), and without this the
 * settings React Native's post-install wrote (REACT_NATIVE_PATH, USE_HERMES, PODFILE_DIR, the flags) would be gone until
 * the next pod install — the bundle phase then fails on an empty REACT_NATIVE_PATH. A setting the generated project
 * already has is the generator's; only absent ones are carried.
 */
function carryToolManagedSettings(onDiskText, generatedText) {
  let onDisk;
  try {
    onDisk = parsePbxproj(onDiskText);
  } catch {
    return generatedText;
  }
  const generated = parsePbxproj(generatedText);
  let text = generatedText;
  for (const [id, object] of Object.entries(onDisk.objects ?? {})) {
    if (object.isa !== 'XCBuildConfiguration' || !object.buildSettings) continue;
    const target = generated.objects?.[id];
    if (!target || target.isa !== 'XCBuildConfiguration' || !target.buildSettings) continue;
    const carried = Object.keys(object.buildSettings).filter(key => TOOL_MANAGED_SETTINGS.has(key) && !(key in target.buildSettings)).sort();
    if (!carried.length) continue;
    // The configuration's buildSettings block in the generated text: `<id> /* Name */ = { … buildSettings = { … };`.
    const start = text.indexOf(`\t\t${id} `);
    if (start < 0) continue;
    const settingsAt = text.indexOf('buildSettings = {\n', start);
    if (settingsAt < 0) continue;
    const insertAt = settingsAt + 'buildSettings = {\n'.length;
    const indent = '\t\t\t\t';
    const lines = carried.map(key => `${indent}${pbxValue(key)} = ${pbxSettingValue(object.buildSettings[key], indent)};\n`).join('');
    text = text.slice(0, insertAt) + lines + text.slice(insertAt);
  }
  return text;
}

module.exports = {plist, xml, xmlEscape, pbxId, pbxValue, parsePbxproj, normalizePbxproj, carryToolManagedSettings, TOOL_MANAGED_SETTINGS, stableStringify, parsePlist, privacyManifestCovers, parseXml};
