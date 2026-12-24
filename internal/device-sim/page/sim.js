// Copyright (c) Meta Platforms, Inc. and affiliates.
/* global window, document, console, setTimeout, clearTimeout, fetch, FormData, WebAssembly, TextEncoder, TextDecoder, CSS */

// The device simulator page. It turns the generator's render trees into DOM,
// runs each module's statechart with one interpreter, routes the device's
// inputs (and blocks the ones it lacks), and shows the pairing traces and
// coverage. It names no component: everything comes from the data.
(function () {
  'use strict';
  const DATA = window.SIM_DATA;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const k of kids.flat())
      if (k != null)
        el.append(k.nodeType ? k : document.createTextNode(String(k)));
    return el;
  };
  const cls = x =>
    String(x)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-');

  if (!DATA) {
    // No generator output: show what the blocks hold, and where the
    // components would be.
    const B = (window.SIM_BLOCKS && window.SIM_BLOCKS.blocks) || [];
    const comps = B.filter(b => b.kind === 'component');
    const parts = comps.flatMap(b => Object.values(b.value.parts || {}));
    const count = k => B.filter(b => b.kind === k).length;
    $('#frame-wrap').replaceChildren(
      h('p', {
        class: 'sim-sub',
        text: 'Components need the Rust generator: run the build with cargo installed (see the README).',
      }),
    );
    $('#coverage').replaceChildren(
      h('h2', {text: 'Contract blocks'}),
      table(
        ['What', 'Count'],
        [
          ['Component blocks', comps.length],
          ['Module blocks', count('module')],
          ['Platform blocks', count('platform')],
          ['Parts', parts.length],
          [
            'Name-only parts',
            parts.filter(p => !p || !Object.keys(p).length).length,
          ],
          [
            'Components that offer device slots',
            comps.filter(b => b.value.offers).length,
          ],
          [
            'Components that use modules',
            comps.filter(b => b.value.uses).length,
          ],
        ],
      ),
    );
    return;
  }
  // Theme token defaults as custom properties.
  if (window.SIM_TOKENS && typeof window.SIM_TOKENS === 'object') {
    const css = Object.entries(window.SIM_TOKENS)
      .map(([k, v]) => `${k}: ${v};`)
      .join('\n');
    document.head.append(h('style', {text: `:root {\n${css}\n}`}));
  }

  // ---------------------------------------------------------------- conditions
  function source(scope, src) {
    src = String(src).trim();
    if (src.startsWith('const:')) {
      let v = src.slice(6);
      if (v.startsWith('text:')) v = v.slice(5);
      return v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
    }
    const norm = src.replace(':', '.');
    return scope(norm);
  }
  const truthy = v => !(v == null || v === false || v === '');
  function evalCond(scope, c) {
    if (c === 'always' || c === true) return true;
    if (typeof c === 'string') {
      const w = c.trim().split(/\s+/);
      if (w[0] === 'set') return truthy(source(scope, w[1]));
      if (w[0] === 'unset') return !truthy(source(scope, w[1]));
      if (w[0] === 'is') return String(source(scope, w[1])) === w[2];
      return false;
    }
    if (!c || typeof c !== 'object') return false;
    const [k, v] = Object.entries(c)[0] || [];
    switch (k) {
      case 'always':
        return true;
      case 'set':
        return truthy(source(scope, v));
      case 'unset':
        return !truthy(source(scope, v));
      case 'is':
        return String(source(scope, v[0])) === String(v[1]);
      case 'min':
        return +source(scope, v[0]) >= +v[1];
      case 'below':
        return +source(scope, v[0]) < +v[1];
      case 'all':
        return v.every(x => evalCond(scope, x));
      case 'any':
        return v.some(x => evalCond(scope, x));
      case 'not':
        return !evalCond(scope, v);
    }
    return false;
  }

  // ---------------------------------------------------------------- state
  let device = null; // the device JSON
  let instances = []; // live instances on the screen
  let transcript = [];
  let screen = null;
  const byId = new Map();

  function propScope(inst) {
    return src => {
      const m = /^(prop|view)\.(.+)$/.exec(src);
      if (!m) return undefined;
      const [head, ...rest] = m[2].split('.');
      let v = inst.props[head];
      for (const r of rest) v = v == null ? undefined : v[r];
      return v;
    };
  }

  // ---------------------------------------------------------------- render
  function renderInstance(tree, parent, ctx) {
    const inst = {
      tree,
      id: tree.id,
      component: tree.component,
      props: Object.assign({}, tree.props || {}),
      parent,
      el: null,
      modules: [],
      children: [],
      reflects: [],
      ctx,
    };
    byId.set(inst.id, inst);
    const isLayer =
      (tree.provides || []).includes('layer') ||
      (tree.modules || []).some(m => m.module === 'layer');
    const root = h('div', {
      class: [
        'sim-instance',
        ...(tree.pick_classes || []).map(cls),
        isLayer ? 'sim-layer' : '',
      ].join(' '),
      'data-instance': inst.id,
      'data-component': tree.component,
    });
    if (isLayer) root.hidden = true;
    inst.el = root;
    for (const p of tree.parts || []) root.append(renderNode(p, inst));
    if (parent) parent.children.push(inst);
    // Modules: one interpreter per module use.
    for (const w of tree.modules || []) inst.modules.push(makeModule(w, inst));
    instances.push(inst);
    return root;
  }

  function renderNode(n, inst) {
    if (n.instance) return renderInstance(n.instance, inst, null);
    if (n.gap)
      return h('span', {
        class: 'sim-gap',
        title: 'A part the contract names but gives no data yet',
        text: n.gap,
      });
    if (n.tag == null) return h('p', {text: n.text || ''});
    const el = document.createElement(n.tag);
    for (const [k, v] of Object.entries(n.attrs || {})) {
      if (v === true) el.setAttribute(k, '');
      else if (v != null && v !== false) el.setAttribute(k, String(v));
    }
    if (n.text != null && n.text !== '') el.textContent = n.text;
    for (const c of n.children || []) el.append(renderNode(c, inst));
    for (const r of n.reflect || []) inst.reflects.push({el, r});
    if (n.attrs && n.attrs['data-role-part']) inst.rolePart = el;
    return el;
  }

  function applyReflects() {
    for (const inst of instances) {
      const scope = propScope(inst);
      for (const {el, r} of inst.reflects) {
        if (r.role_by) {
          const src = r.role_by.source || Object.keys(r.role_by)[0];
          const v = source(scope, src);
          const roles = r.role_by.roles || {};
          const role = Array.isArray(roles)
            ? (roles.find(x => String(x[0]) === String(v)) || [])[1]
            : roles[v];
          if (role) el.setAttribute('role', String(role).replace(/-/g, ''));
          else el.removeAttribute('role');
        } else if (r.from) {
          const v = source(scope, r.from);
          if (v == null) el.removeAttribute(r.attr);
          else el.setAttribute(r.attr, String(v));
        } else {
          const on = evalCond(scope, r.when);
          if (r.attr === 'checked') el.checked = on;
          else if (on) el.setAttribute(r.attr, 'true');
          else el.removeAttribute(r.attr);
        }
      }
    }
    refreshScreen();
  }

  // A part of this instance, not of an instance nested in it.
  function ownPart(inst, name) {
    if (inst.el.getAttribute('data-part') === name) return inst.el;
    for (const el of inst.el.querySelectorAll(
      `[data-part="${CSS.escape(name)}"]`,
    )) {
      if (el.closest('.sim-instance') === inst.el) return el;
    }
    return null;
  }

  // ---------------------------------------------------------------- modules
  function makeModule(w, inst) {
    const part = () => ownPart(inst, w.part) || inst.el;
    const mod = {
      w,
      inst,
      state: (w.machine && w.machine.initial) || null,
      timers: {},
      ports: {},
      part,
      wired: w.source !== 'none',
    };
    if (!mod.wired) setTimeout(() => part().classList.add('sim-unwired'), 0);
    readPorts(mod);
    return mod;
  }
  function readPorts(mod) {
    const scope = propScope(mod.inst);
    const before = Object.assign({}, mod.ports);
    for (const b of mod.w.binds || [])
      mod.ports[b.port] = source(scope, b.source);
    return Object.keys(mod.ports).filter(k => mod.ports[k] !== before[k]);
  }
  function portScope(mod) {
    return src => {
      const m = /^(port|prop)\.(.+)$/.exec(src);
      if (m) return mod.ports[m[2]];
      return undefined;
    };
  }
  function send(mod, event, detail) {
    const m = mod.w.machine;
    if (!m || !m.states) return false;
    const cur = m.states[mod.state] || {};
    let arms = cur.on && cur.on[event];
    if (!arms) return false;
    if (!Array.isArray(arms)) arms = [arms];
    for (const arm of arms) {
      if (arm.when && !evalCond(portScope(mod), arm.when)) continue;
      const to = arm.to && arm.to !== mod.state ? arm.to : null;
      if (to) run(mod, cur.exit || [], detail);
      run(mod, arm.do || [], detail);
      if (to) {
        mod.state = to;
        run(mod, (m.states[to] || {}).entry || [], detail);
      }
      log(
        `${mod.inst.component} · ${mod.w.module}: ${event}${to ? ' → ' + to : ''}`,
      );
      return true;
    }
    return false;
  }
  function timerMs(mod, t) {
    const a = t.after;
    if (typeof a === 'number') return a;
    if (typeof a === 'string' && a.startsWith('prop.'))
      return +mod.ports[a.slice(5)] || 500;
    if (typeof a === 'string' && a.startsWith('until:')) return 1000;
    return 500; // a token: the theme's duration, here a default
  }
  function focusables(el) {
    return [
      ...el.querySelectorAll(
        '[data-role-part], button, a[href], input, [tabindex]',
      ),
    ].filter(
      x =>
        (!x.disabled && x.offsetParent !== null) ||
        x === document.activeElement,
    );
  }
  function optionsOf(mod) {
    return mod.inst.children.filter(c => c.rolePart).map(c => c);
  }
  function run(mod, actions, detail) {
    for (const a of actions) {
      const [verb, arg] = a.split(/:(.*)/s);
      const inst = mod.inst;
      switch (verb) {
        case 'show':
          inst.el.hidden = false;
          break;
        case 'hide':
          inst.el.hidden = true;
          break;
        case 'focus':
          if (arg === 'first') {
            setTimeout(
              () => (focusables(mod.part())[0] || mod.part()).focus(),
              0,
            );
          } else if (arg === 'opener') {
            const o = mod.opener;
            mod.opener = null;
            if (o) setTimeout(() => o.focus(), 0);
          } else if (arg === 'next' || arg === 'prev')
            moveAmong(mod, arg === 'next' ? 1 : -1);
          break;
        case 'select': {
          const opts = optionsOf(mod);
          let target = null;
          if (arg === 'focused')
            target = opts.find(
              o =>
                o.rolePart === document.activeElement ||
                o.el.contains(document.activeElement),
            );
          if (arg === 'target')
            target = opts.find(o => detail && o.el.contains(detail.target));
          if (target && target.props.isDisabled !== true)
            callPort(mod, 'onChange', target.props.value);
          break;
        }
        case 'rove':
          rove(mod);
          break;
        case 'call': {
          const m = /^(\w+)\((.*)\)$/.exec(arg || '');
          if (m)
            callPort(
              mod,
              m[1],
              m[2] === 'true' ? true : m[2] === 'false' ? false : m[2],
            );
          break;
        }
        case 'start': {
          const t = (mod.w.timers || {})[arg];
          if (t) {
            clearTimeout(mod.timers[arg]);
            mod.timers[arg] = setTimeout(
              () => send(mod, t.fires),
              timerMs(mod, t),
            );
          }
          break;
        }
        case 'stop':
          clearTimeout(mod.timers[arg]);
          break;
        case 'trap-focus':
          mod.trap = true;
          break;
        case 'release-focus':
          mod.trap = false;
          break;
        case 'announce':
          say(String(source(portScope(mod), arg) || ''));
          break;
        case 'busy':
          mod.part().setAttribute('aria-busy', arg === 'on' ? 'true' : 'false');
          break;
        case 'show-tip':
          showTip(mod, String(mod.ports[arg] || ''));
          break;
        case 'hide-tip':
          hideTip(mod);
          break;
      }
    }
  }
  function moveAmong(mod, dir) {
    const opts = optionsOf(mod);
    const list = opts.length
      ? opts.map(o => o.rolePart)
      : focusables(mod.part());
    if (!list.length) return;
    const i = list.findIndex(
      x => x === document.activeElement || x.contains(document.activeElement),
    );
    const next = list[(i + dir + list.length) % list.length];
    next.focus();
  }
  function rove(mod) {
    const opts = optionsOf(mod);
    if (!opts.length) return;
    const sel = opts.find(o => o.props.is_selected) || opts[0];
    for (const o of opts) o.rolePart.tabIndex = o === sel ? 0 : -1;
  }
  function showTip(mod, text) {
    if (!text) return;
    hideTip(mod);
    const r = mod.part().getBoundingClientRect(),
      s = screen.getBoundingClientRect();
    mod.tip = h('div', {class: 'sim-tip', role: 'tooltip', text});
    mod.tip.style.left = r.left - s.left + 'px';
    mod.tip.style.top = r.bottom - s.top + 4 + 'px';
    screen.append(mod.tip);
    say(text);
  }
  function hideTip(mod) {
    if (mod.tip) {
      mod.tip.remove();
      mod.tip = null;
    }
  }

  // A callback port: the host answers. A choice's onChange sets the group's
  // value; a layer's onOpenChange sets its open prop; others are logged.
  function callPort(mod, port, value) {
    const b = (mod.w.binds || []).find(x => x.port === port);
    const inst = mod.inst;
    log(
      `${inst.component} calls ${port}(${value === undefined ? '' : JSON.stringify(value)})`,
    );
    const valueBind = (mod.w.binds || []).find(x => x.port === 'value');
    const openBind = (mod.w.binds || []).find(x => x.port === 'open');
    if (
      port === 'onChange' &&
      valueBind &&
      valueBind.source.startsWith('prop.')
    )
      setProp(inst, valueBind.source.slice(5), value);
    else if (
      port === 'onOpenChange' &&
      openBind &&
      openBind.source.startsWith('prop.')
    )
      setProp(inst, openBind.source.slice(5), value);
    else if (b && b.source.startsWith('prop.') && port.startsWith('on')) {
      /* the host logs it */
    }
  }
  function setProp(inst, name, value) {
    inst.props[name] = value;
    afterChange(inst);
  }
  function afterChange(inst) {
    // Context a choice group gives its options.
    for (const mod of inst.modules) {
      if (mod.w.module === 'choice' || mod.w.module === 'listbox') {
        const value = mod.ports.value;
        for (const o of optionsOf(mod)) {
          o.props.is_selected =
            String(o.props.value) === String(inst.props.value);
        }
        void value;
      }
    }
    for (const mod of inst.modules) {
      const changed = readPorts(mod);
      for (const p of changed) send(mod, 'port:' + p);
    }
    applyReflects();
  }

  // ---------------------------------------------------------------- host events
  function modulesAt(el) {
    const out = [];
    for (const inst of instances)
      for (const mod of inst.modules) {
        const p = mod.part();
        if (p && (p === el || p.contains(el))) out.push(mod);
      }
    return out;
  }
  function eventPart(mod, ev) {
    const ep = mod.w.event_parts;
    if (ep && typeof ep === 'object' && ep[ev])
      return ownPart(mod.inst, ep[ev]);
    return null;
  }
  function hostEvent(ev, target, detail) {
    let handled = false;
    // Innermost modules first.
    const mods = modulesAt(target).sort((a, b) =>
      b.part().contains(a.part()) ? -1 : 1,
    );
    for (const mod of mods) {
      const ep = eventPart(mod, ev);
      if (ep && !ep.contains(target)) continue;
      if (send(mod, ev, Object.assign({target}, detail))) {
        handled = true;
        if (
          ev !== 'focus-in' &&
          ev !== 'focus-out' &&
          ev !== 'hover-in' &&
          ev !== 'hover-out'
        )
          break;
      }
    }
    return handled;
  }
  function picked(inst, slot, cand) {
    return (inst.tree.picks || []).some(
      p => p.slot === slot && (p.picks || []).includes(cand),
    );
  }
  function topLayer() {
    const open = instances.filter(
      i => i.el.classList.contains('sim-layer') && !i.el.hidden,
    );
    return open[open.length - 1];
  }

  // ---------------------------------------------------------------- devices
  const has = kind => device.inputs.some(i => i.kind === kind);
  function legend() {
    const parts = [];
    for (const i of device.inputs) {
      if (i.kind === 'pointer') parts.push(`${i.id}: click`);
      if (i.kind === 'touch')
        parts.push(`${i.id}: tap (the pointer stands in for a finger)`);
      if (i.kind === 'stepped') parts.push(`${i.id}: arrow keys`);
      if (i.kind === 'rotary') parts.push(`${i.id}: scroll wheel or [ ]`);
      if (i.kind === 'press')
        parts.push(
          `${i.id} (${i.role}): ${(i.keys || []).map(k => (k === ' ' ? 'Space' : k)).join(' or ')}`,
        );
      if (i.kind === 'voice') parts.push(`${i.id}: type what you say below`);
      if (i.kind === 'scanning') parts.push(`${i.id}: Space`);
    }
    if (!device.inputs.length) parts.push('no inputs: a display only');
    return parts;
  }
  function toast(msg) {
    const t = h('div', {class: 'sim-toast', text: msg});
    $('#frame-wrap').append(t);
    setTimeout(() => t.remove(), 1400);
  }
  function refreshScreen() {
    if (!screen || !device.display || device.display.refresh !== 'slow') return;
    screen.classList.add('refreshing');
    clearTimeout(screen._r);
    screen._r = setTimeout(() => screen.classList.remove('refreshing'), 260);
  }

  function keyFor(e) {
    for (const i of device.inputs) {
      const keys = i.keys || [];
      if (keys.includes(e.key)) return i;
    }
    return null;
  }
  function onKey(e) {
    if (
      !screen ||
      !document.activeElement ||
      (!$('#frame-wrap').contains(document.activeElement) &&
        e.target !== document.body)
    )
      return;
    if (e.target.closest && e.target.closest('.sim-transcript')) return;
    const desktopKeys = device.inputs.some(i =>
      (i.keys || []).includes('type'),
    );
    if (desktopKeys && e.key === 'Tab') return; // a real keyboard tabs
    const input = keyFor(e);
    if (!input) {
      if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) {
        e.preventDefault();
        toast('This device has no such key');
      }
      return;
    }
    e.preventDefault();
    const target = document.activeElement;
    if (input.kind === 'stepped' || input.kind === 'rotary') {
      const fwd = ['ArrowDown', 'ArrowRight', ']'].includes(e.key);
      step(target, fwd);
    } else if (input.kind === 'press' && input.role === 'select') {
      activate(target);
    } else if (input.kind === 'press' && input.role === 'back') {
      back();
    } else if (input.kind === 'scanning') {
      activate(target);
    }
  }
  function step(target, fwd) {
    if (hostEvent(fwd ? 'arrow-next' : 'arrow-prev', target)) {
      afterAll();
      return;
    }
    const scope = topLayer() ? topLayer().el : screen;
    const list = focusables(scope).filter(x => x.tabIndex >= 0 || x === target);
    if (!list.length) return;
    const i = list.indexOf(target);
    list[(i + (fwd ? 1 : -1) + list.length) % list.length].focus();
  }
  function activate(target) {
    if (!target || target === document.body) return;
    target.classList.add('sim-pressed');
    setTimeout(() => target.classList.remove('sim-pressed'), 120);
    target.click();
  }
  function back() {
    const layer = topLayer();
    if (layer && picked(layer, 'dismissal', 'back-input')) {
      for (const mod of layer.modules) send(mod, 'dismiss-key');
      afterAll();
    } else toast('Nothing to go back from');
  }
  function afterAll() {
    applyReflects();
  }

  function onClick(e) {
    const t = e.target;
    // The opener of a layer.
    const op = t.closest('[data-opens]');
    if (op) {
      const layer = byId.get(op.getAttribute('data-opens'));
      if (layer) {
        for (const mod of layer.modules)
          mod.opener = op.closest('[data-role-part]') || op;
        setProp(layer, 'isOpen', true);
      }
      return;
    }
    // A part a pick presents (a close control): its press goes to the
    // modules around it as `press:<candidate>`.
    const presented = t.closest('[data-presents]');
    if (presented) {
      const ev = 'press:' + presented.getAttribute('data-presents');
      const layer = topLayer();
      const mods = modulesAt(presented).concat(layer ? layer.modules : []);
      for (const mod of mods) if (send(mod, ev)) break;
      afterAll();
      return;
    }
    if (t.closest('[data-closes]')) {
      const layer = topLayer();
      if (layer) {
        for (const mod of layer.modules) callPort(mod, 'onOpenChange', false);
      }
      return;
    }
    if (hostEvent('activate', t)) afterAll();
  }
  function onPointerDown(e) {
    const layer = topLayer();
    if (!layer) return;
    const dialog = layer.rolePart;
    if (
      dialog &&
      !dialog.contains(e.target) &&
      picked(layer, 'dismissal', 'outside-press')
    ) {
      for (const mod of layer.modules) send(mod, 'outside-press');
      afterAll();
    }
  }

  // Screenless: a transcript of what the device says, and typed speech.
  function say(text) {
    if (!text) return;
    transcript.push({who: 'device', text});
    drawTranscript();
  }
  function log(text) {
    if (window.console) console.log('[sim] ' + text);
  }
  function nameOf(el) {
    const by = el.getAttribute('aria-labelledby');
    if (by)
      return by
        .split(/\s+/)
        .map(id => (document.getElementById(id) || {}).textContent || '')
        .join(' ')
        .trim();
    return el.getAttribute('aria-label') || el.textContent.trim();
  }
  function speakable() {
    const scope = topLayer() ? topLayer().el : screen;
    return [
      ...scope.querySelectorAll('[data-role-part], [role], button, input'),
    ].filter(
      el =>
        !el.closest('[hidden]') &&
        (el.getAttribute('role') ||
          el.tagName === 'BUTTON' ||
          el.tagName === 'INPUT'),
    );
  }
  function describe(el) {
    const role =
      el.getAttribute('role') ||
      (el.tagName === 'BUTTON'
        ? 'button'
        : el.type === 'radio'
          ? 'radio'
          : el.tagName.toLowerCase());
    const states = [];
    if (el.checked || el.getAttribute('aria-checked') === 'true')
      states.push('selected');
    if (el.getAttribute('aria-disabled') === 'true') states.push('disabled');
    return `${nameOf(el) || 'unnamed'}, ${role}${states.length ? ', ' + states.join(', ') : ''}`;
  }
  function readScreen() {
    const items = speakable();
    say(items.length ? items.map(describe).join('. ') + '.' : 'Nothing here.');
  }
  function hear(text) {
    transcript.push({who: 'you', text});
    const t = text.trim().toLowerCase();
    const items = speakable();
    if (t === 'read' || t === 'what can i do') return readScreen();
    if (t === 'back' || t === 'cancel' || t === 'close') {
      back();
      return say(topLayer() ? 'Still open.' : 'Closed.');
    }
    const hit =
      items.find(el => nameOf(el).toLowerCase() === t) ||
      items.find(el => nameOf(el).toLowerCase().includes(t));
    if (!hit)
      return say(`I didn't find "${text}". Say "read" to hear what is here.`);
    const before = topLayer();
    hit.focus();
    activate(hit);
    setTimeout(
      () => (topLayer() !== before ? readScreen() : say(describe(hit))),
      0,
    );
  }
  function drawTranscript() {
    const ol = $('#transcript-list');
    if (!ol) return;
    ol.replaceChildren(
      ...transcript
        .slice(-40)
        .map(x =>
          h('li', {
            class: x.who,
            text: (x.who === 'you' ? 'You: ' : 'Device: ') + x.text,
          }),
        ),
    );
    ol.scrollTop = ol.scrollHeight;
  }

  // ---------------------------------------------------------------- the frame
  function show(dev) {
    device = dev;
    instances = [];
    transcript = [];
    byId.clear();
    for (const b of document.querySelectorAll('#devices button'))
      b.setAttribute('aria-pressed', String(b.dataset.id === dev.id));
    $('#controls').replaceChildren(
      h('strong', {text: dev.name + ': '}),
      legend().join(' · '),
    );
    const wrap = $('#frame-wrap');
    wrap.replaceChildren();
    const content = h('div', {class: 'sim-content'});
    const demos = DATA.demos.filter(d => d.device === dev.id).map(d => d.demo);
    const layerHost = [];
    for (const d of demos) {
      const box = h(
        'div',
        {class: 'sim-block'},
        h('div', {class: 'sim-block-title', text: d.component}),
      );
      if (d.opener) {
        const op = renderInstance(d.opener, null, null);
        const layerEl = renderInstance(d.tree, null, null);
        const layerInst = byId.get(d.tree.id);
        op.querySelector('[data-role-part]')?.setAttribute(
          'data-opens',
          layerInst.id,
        );
        box.append(op);
        layerHost.push(layerEl);
        // An action inside the layer closes it.
        layerEl
          .querySelectorAll(
            '.sim-instance:not(.sim-layer) button[data-role-part]',
          )
          .forEach(b => b.setAttribute('data-closes', ''));
      } else box.append(renderInstance(d.tree, null, null));
      content.append(box);
    }
    if (!dev.display) {
      screen = h('div', {class: 'sim-offscreen'}, content, ...layerHost);
      const speaker = h('div', {class: 'sim-speaker', text: 'speaker'});
      const tr = h(
        'div',
        {class: 'sim-transcript'},
        h('ol', {id: 'transcript-list'}),
        h('input', {
          placeholder: 'Say something: a control\u2019s name, "read", "back"',
          'aria-label': 'What you say',
          onkeydown: e => {
            if (e.key === 'Enter' && e.target.value.trim()) {
              hear(e.target.value);
              e.target.value = '';
              drawTranscript();
            }
          },
        }),
      );
      wrap.append(speaker, tr, screen);
      for (const inst of instances)
        for (const mod of inst.modules) {
          readPorts(mod);
          run(
            mod,
            ((mod.w.machine || {}).states || {})[mod.state]?.entry || [],
          );
        }
      applyReflects();
      say('Ready. ' + speakable().map(describe).join('. ') + '.');
    } else {
      const d = dev.display;
      const maxW = Math.min(760, wrap.parentElement.clientWidth - 40);
      const scale = Math.min(1, maxW / d.width, 640 / d.height);
      screen = h(
        'div',
        {
          class: [
            'sim-screen',
            d.color === 'gray' ? 'gray' : '',
            d.color === 'one-bit' ? 'one-bit' : '',
            d.refresh === 'slow' ? 'slow' : '',
            has('stepped') || has('rotary') ? 'sim-keys' : '',
          ].join(' '),
          tabindex: '-1',
        },
        content,
        ...layerHost,
      );
      screen.style.width = d.width + 'px';
      screen.style.height = d.height + 'px';
      screen.style.transform = `scale(${scale})`;
      const scaler = h('div', {class: 'sim-screen-scale'}, screen);
      scaler.style.width = d.width * scale + 'px';
      scaler.style.height = d.height * scale + 'px';
      const bezel = h(
        'div',
        {class: 'sim-bezel' + (d.shape === 'round' ? ' round' : '')},
        scaler,
      );
      wrap.append(bezel);
      if (!has('pointer') && !has('touch')) {
        const blocker = h('div', {
          class: 'sim-blocker',
          title: 'This device has no pointer',
          onpointerdown: e => {
            e.preventDefault();
            toast(
              device.inputs.length
                ? 'No pointer on this device: use its keys'
                : 'No input on this device',
            );
            screen.focus();
          },
        });
        bezel.append(blocker);
      }
      for (const inst of instances)
        for (const mod of inst.modules) {
          readPorts(mod);
          run(
            mod,
            ((mod.w.machine || {}).states || {})[mod.state]?.entry || [],
          );
        }
      applyReflects();
      setTimeout(() => (focusables(screen)[0] || screen).focus(), 0);
    }
    wrap.onclick = onClick;
    wrap.onpointerdown = onPointerDown;
    wrap.onfocusin = e => hostEvent('focus-in', e.target);
    wrap.onfocusout = e => hostEvent('focus-out', e.target);
    wrap.onpointerover = e => {
      if (e.target !== wrap._hover) {
        wrap._hover = e.target;
        hostEvent('hover-in', e.target);
      }
    };
    wrap.onpointerout = e => hostEvent('hover-out', e.target);
    wrap.onwheel = e => {
      if (has('rotary')) {
        e.preventDefault();
        step(document.activeElement, e.deltaY > 0);
      }
    };
    applyGaps();
    drawWhy();
  }
  function applyGaps() {
    document.body.classList.toggle('sim-hide-gaps', !$('#show-gaps').checked);
  }

  // ---------------------------------------------------------------- panels
  function drawWhy() {
    const el = $('#why');
    el.replaceChildren();
    const cov = DATA.coverage;
    const st = (cov.devices || {})[device.id] || {};
    for (const d of DATA.demos.filter(x => x.device === device.id)) {
      const t = d.demo.tree;
      const s = st[t.component] || {};
      el.append(
        h(
          'h2',
          {},
          t.component,
          ' ',
          h('span', {
            class: 'sim-pill ' + (s.status || ''),
            text: s.status || '',
          }),
        ),
      );
      el.append(
        h(
          'div',
          {},
          h('strong', {text: 'Floor: '}),
          h('span', {class: t.floor.met ? 'ok' : 'bad', text: t.floor.reach}),
        ),
      );
      if ((s.why || []).length)
        el.append(
          h(
            'ul',
            {},
            s.why.map(w => h('li', {class: 'bad', text: w})),
          ),
        );
      for (const p of t.picks || []) {
        el.append(
          h(
            'div',
            {},
            h('strong', {text: p.slot + ': '}),
            (p.picks || []).length
              ? p.picks.join(', ')
              : h('span', {class: 'bad', text: 'nothing fits'}),
          ),
        );
        el.append(
          h(
            'ul',
            {},
            (p.trace || []).map(x => h('li', {text: x})),
          ),
        );
      }
      for (const m of t.modules || [])
        el.append(
          h(
            'div',
            {},
            h('strong', {text: 'module ' + m.module + ': '}),
            m.source === 'none'
              ? h('span', {class: 'bad', text: 'no behavior (gap)'})
              : `statechart ${m.source}` +
                  (Object.keys(m.timers || {}).length
                    ? `, timers ${Object.entries(m.timers)
                        .map(
                          ([k, v]) =>
                            `${k} ${v.after}${typeof v.after === 'number' ? 'ms' : ''}`,
                        )
                        .join(', ')}`
                    : ''),
          ),
        );
      const c = (cov.components || {})[t.component];
      if (c)
        el.append(
          h('div', {
            class: 'sim-cov-line',
            text: `parts drawn ${c.parts.drawn}/${c.parts.total} (name-only ${c.parts.name_only}), props honored ${c.props.honored}/${c.props.total}, modules wired ${c.modules.wired}/${c.modules.total}`,
          }),
        );
    }
    el.append(invent());
  }

  function table(head, rows) {
    return h(
      'table',
      {},
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          head.map(x => h('th', {text: x})),
        ),
      ),
      h(
        'tbody',
        {},
        rows.map(r =>
          h(
            'tr',
            {},
            r.map(x => h('td', {class: typeof x === 'number' ? 'num' : ''}, x)),
          ),
        ),
      ),
    );
  }
  function drawCoverage() {
    const c = DATA.coverage,
      t = c.totals || {};
    const el = $('#coverage');
    el.replaceChildren(
      h('h2', {text: `Coverage over all ${c.blocks} component blocks`}),
      table(
        ['Contract element', 'Generated', 'Of', 'Not generated'],
        [
          [
            'Parts drawn',
            t.parts_drawn,
            t.parts,
            `${t.parts_name_only} name-only (gap), ${t.parts_absent} absent (filler unset), ${t.parts_by_options} realized by options`,
          ],
          [
            'Props honored',
            t.props_honored,
            t.props,
            'see top unhonored types below',
          ],
          [
            'Modules wired (statechart + timers)',
            t.modules_wired,
            t.modules,
            `${t.statecharts_from_blocks} statecharts from blocks; ${t.timers} timers`,
          ],
          [
            'Outcomes (role and name) applied',
            t.outcomes_applied,
            c.blocks,
            '',
          ],
          [
            'Theme targets styled from tokens',
            t.theme_targets,
            t.theme_targets,
            'no composition rows in blocks (by design)',
          ],
          ['Constraints checked', 0, 0, 'no block states a constraint'],
        ],
      ),
      h('h2', {text: 'Per device'}),
      table(
        [
          'Device',
          'Resolves',
          'Partial',
          'Floor-unsupported',
          'Absent (not generated)',
          'Working share',
        ],
        (c.rollup || []).map(r => [
          r.name,
          r.resolves,
          r.partial,
          r.floor_unsupported,
          r.absent || 0,
          r.working_share + '%',
        ]),
      ),
      h('h2', {text: 'Top missing vocabulary'}),
      table(
        ['What', 'Top items'],
        [
          [
            'Modules with no behavior',
            (c.missing.unwired_modules || [])
              .map(x => `${x.name} (${x.count})`)
              .join(', '),
          ],
          [
            'Candidates without requirements',
            (c.missing.candidates_without_requirements || [])
              .map(x => `${x.name} (${x.count})`)
              .join(', ') || 'none',
          ],
          [
            'Prop types not honored',
            (c.missing.prop_types_not_honored || [])
              .map(x => `${x.name} (${x.count})`)
              .join(', '),
          ],
          [
            'Slots with no fit',
            (c.missing.slots_with_no_fit || [])
              .map(x => `${x.name} (${x.count})`)
              .join(', ') || 'none',
          ],
          ['Vocabulary', (c.missing.vocabulary || []).join('; ')],
        ],
      ),
      h('h2', {text: 'Module behavior'}),
      table(
        ['Module', 'Statechart', 'Own traces passing', 'Record rows covered'],
        (c.modules || []).map(m => [
          m.module,
          m.source,
          `${m.passed}/${m.total}`,
          m.rows ? `${m.rows.covered}/${m.rows.total}` : 'n/a',
        ]),
      ),
      h(
        'details',
        {},
        h('summary', {text: 'Every component on every device'}),
        componentMatrix(),
      ),
    );
  }
  function componentMatrix() {
    const c = DATA.coverage;
    const devs = DATA.devices;
    const names = Object.keys(c.components || {}).sort();
    return table(
      ['Component', 'Parts', 'Props', 'Modules', ...devs.map(d => d.name)],
      names.map(n => {
        const k = c.components[n];
        return [
          n,
          `${k.parts.drawn}/${k.parts.total}`,
          `${k.props.honored}/${k.props.total}`,
          `${k.modules.wired}/${k.modules.total}`,
          ...devs.map(d => {
            const s = ((c.devices || {})[d.id] || {})[n] || {};
            return h('span', {
              class: 'sim-pill ' + s.status,
              title: (s.why || []).join('\n'),
              text: s.status,
            });
          }),
        ];
      }),
    );
  }

  // Invent a device: facets in, the wasm generator out (when it was built).
  function invent() {
    const box = h(
      'div',
      {class: 'sim-invent'},
      h('h2', {text: 'Invent a device'}),
    );
    const facet = (name, opts) =>
      h(
        'label',
        {},
        name + ' ',
        h(
          'select',
          {name},
          opts.map(o => h('option', {value: o, text: o})),
        ),
      );
    const form = h(
      'form',
      {},
      facet('pointer', ['none', 'fine', 'coarse']),
      facet('keys', ['none', '2d']),
      facet('buttons', ['none', 'select', 'select+back']),
      facet('rotary', ['0', '1']),
      facet('voice', ['0', '1']),
      facet('scanning', ['0', '1']),
      facet('screen', [
        'phone',
        'none',
        'small-round',
        'small-square',
        'large-far',
        'see-through',
      ]),
      h('button', {type: 'submit', text: 'Generate'}),
    );
    const note = h('p', {class: 'sim-sub'});
    form.onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form).entries());
      for (const k of ['rotary', 'voice', 'scanning']) f[k] = +f[k];
      try {
        const site = await generateLive({
          id: 'invented',
          name: 'Invented device',
          facets: f,
        });
        DATA.devices = DATA.devices
          .filter(d => d.id !== 'invented')
          .concat(site.devices);
        DATA.demos = DATA.demos
          .filter(d => d.device !== 'invented')
          .concat(site.demos);
        DATA.coverage.devices.invented = site.coverage.devices.invented;
        drawDevices();
        show(site.devices[0]);
      } catch (err) {
        note.textContent = String(err.message || err);
      }
    };
    return h('div', {}, box, form, note);
  }
  let wasm = null;
  async function generateLive(dev) {
    if (!window.SIM_BLOCKS)
      throw new Error(
        'Live generation needs the wasm build and the blocks inlined (build with Rust and --inline-blocks).',
      );
    if (!wasm) {
      const res = await fetch('device_sim.wasm');
      if (!res.ok)
        throw new Error(
          'device_sim.wasm is not next to this page: build the wasm target to invent devices.',
        );
      const {instance} = await WebAssembly.instantiate(
        await res.arrayBuffer(),
        {},
      );
      wasm = instance.exports;
      call('load_blocks', JSON.stringify(window.SIM_BLOCKS));
    }
    const out = call(
      'generate',
      JSON.stringify({
        device: dev,
        components: [...new Set(DATA.demos.map(d => d.demo.component))],
      }),
    );
    if (out.error) throw new Error(out.error);
    return out;
  }
  function call(fn, text) {
    const bytes = new TextEncoder().encode(text);
    const ptr = wasm.alloc(bytes.length);
    new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
    const out = wasm[fn](ptr, bytes.length);
    const len = new DataView(wasm.memory.buffer).getUint32(out, true);
    return JSON.parse(
      new TextDecoder().decode(
        new Uint8Array(wasm.memory.buffer, out + 4, len),
      ),
    );
  }

  function drawDevices() {
    $('#devices').replaceChildren(
      ...DATA.devices.map(d =>
        h('button', {
          type: 'button',
          'data-id': d.id,
          'aria-pressed': 'false',
          onclick: () => show(d),
          text: d.name,
        }),
      ),
    );
  }
  document.addEventListener('keydown', onKey, true);
  $('#show-gaps').addEventListener('change', applyGaps);
  drawDevices();
  drawCoverage();
  show(DATA.devices[0]);
})();
