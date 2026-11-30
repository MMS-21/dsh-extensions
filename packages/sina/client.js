window.__ModuleLoader__.load({ id: '@local/dsh-sina', factory(require) {
  const React = require('react'), h = React.createElement;
  const { createRoot } = require('react-dom/client');
  // BEGIN GENERATED RPC
  const descriptor = (function createSinaContract(face) {
  function parse(value) {
    if (!value || typeof value !== 'object' || !['stopped', 'starting', 'ready', 'failed'].includes(value.phase)) throw new Error('Invalid Sina runtime state.');
    const result = { phase: value.phase };
    for (const key of ['url', 'error', 'logFile']) {
      if (value[key] !== undefined) {
        if (typeof value[key] !== 'string') throw new Error(`Invalid Sina ${key}.`);
        result[key] = value[key];
      }
    }
    if (value.phase === 'ready') {
      const url = new URL(result.url);
      if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || !url.port || url.username || url.password) throw new Error('Invalid Sina service address.');
    }
    return result;
  }
  const descriptors = ['status', 'start'].map(method => ({
    id: `@local/dsh-sina#sina/${method}`, service: 'sina', namespace: 'sina', method,
    invocation: { kind: 'direct' }, parameters: [],
    result: { mode: 'strict', typeSymbol: '@local/dsh-sina#RuntimeState', create: () => ({ parse }), decode: parse, encode: parse },
  }));
  return face === 'host'
    ? { package: '@local/dsh-sina', face, schemas: [], invocations: descriptors, model: { services: [], events: [], objects: [] } }
    : { package: '@local/dsh-sina', descriptors };
})("client");
  // END GENERATED RPC
  return { inject: ['slots', 'remote', 'layout'], apply(ctx) {
    const ready = ctx.remote.$mount(descriptor);
    const listeners = new Set();
    let snapshot = { phase: 'stopped' }, starting;
    const publish = value => { snapshot = value; for (const listener of listeners) listener(); };
    const store = { getSnapshot: () => snapshot, subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); } };
    async function start() {
      if (starting) return starting;
      if (snapshot.phase === 'ready') return snapshot;
      publish({ phase: 'starting' });
      starting = (async () => {
        try {
          await ready;
          const api = ctx.get('remote.sina');
          if (!api) throw new Error('Sina service is unavailable. Check plugin configuration.');
          const result = await api.start();
          if (!result?.ok) throw new Error(`Sina RPC failed${result?.error?.code ? ` (${result.error.code})` : ''}: ${result?.error?.message || 'No error details were returned.'}`);
          const state = result.value;
          if (state.phase === 'failed') throw new Error(state.error || 'Sina runtime failed without details.');
          const url = new URL(state.url);
          if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1') throw new Error('Sina returned an invalid local address.');
          publish(state);
        } catch (error) { publish({ phase: 'failed', error: error.message }); }
        finally { starting = undefined; }
      })();
      return starting;
    }
  // BEGIN GENERATED SWITCHER
  const ExperienceSwitcher = (function createExperienceSwitcher(React) {
  const h = React.createElement;
  return function ExperienceSwitcher({ value, onChange }) {
    const trigger = React.useRef(null), menu = React.useRef(null);
    const [open, setOpen] = React.useState(false);
    const id = React.useId();
    const items = [
      { id: 'dsh', title: 'DSH', description: 'Build, debug, and ship' },
      { id: 'sina', title: 'Sina', description: 'Explore data and discover insights' },
    ];
    const position = () => {
      const button = trigger.current, panel = menu.current;
      if (!button || !panel) return;
      const rect = button.getBoundingClientRect();
      panel.style.width = `${Math.min(280, window.innerWidth - 16)}px`;
      panel.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - panel.offsetWidth - 8))}px`;
      panel.style.top = `${Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - panel.offsetHeight - 8))}px`;
    };
    React.useEffect(() => {
      const panel = menu.current;
      const toggle = event => {
        setOpen(event.newState === 'open');
        if (event.newState === 'open') { position(); panel.querySelector('[aria-checked="true"]')?.focus(); }
      };
      panel.addEventListener('toggle', toggle);
      window.addEventListener('resize', position);
      window.addEventListener('scroll', position, true);
      return () => {
        panel.removeEventListener('toggle', toggle);
        window.removeEventListener('resize', position);
        window.removeEventListener('scroll', position, true);
      };
    }, []);
    function show() {
      menu.current.showPopover(); position();
      menu.current.querySelector('[aria-checked="true"]')?.focus();
    }
    function hide() { menu.current.hidePopover(); trigger.current.focus(); }
    function navigate(event) {
      const options = [...menu.current.querySelectorAll('[role="menuitemradio"]')];
      const current = options.indexOf(document.activeElement);
      let next;
      if (event.key === 'ArrowDown') next = (current + 1) % options.length;
      else if (event.key === 'ArrowUp') next = (current + options.length - 1) % options.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = options.length - 1;
      else if (event.key === 'Escape') { event.preventDefault(); hide(); }
      else if (event.key === 'Tab') menu.current.hidePopover();
      if (next !== undefined) { event.preventDefault(); options[next].focus(); }
    }
    return h('div', { className: 'sina-experience' },
      h('button', { ref: trigger, type: 'button', className: 'sina-experience-trigger',
        'aria-label': 'Choose experience', 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-controls': id,
        popoverTarget: id, popoverTargetAction: 'toggle',
        onKeyDown: event => { if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); show(); } } },
      h('span', null, value === 'sina' ? 'Sina' : 'DSH'),
      h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', 'aria-hidden': true }, h('path', { d: 'm4 6 4 4 4-4', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }))),
      h('div', { ref: menu, id, popover: 'auto', role: 'menu', 'aria-label': 'Experience', className: 'sina-experience-menu', onKeyDown: navigate },
        ...items.map(item => h('button', { key: item.id, type: 'button', role: 'menuitemradio',
          'aria-checked': value === item.id, className: 'sina-experience-option',
          onClick: () => { hide(); if (item.id !== value) onChange(item.id); } },
        h('span', { className: 'sina-experience-copy' }, h('span', { className: 'sina-experience-title' }, item.title),
          h('span', { className: 'sina-experience-description' }, item.description)),
        value === item.id && h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true },
          h('path', { d: 'm3 8 3 3 7-7', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }))))));
  };
})(React);
  const experienceCss = "\n.sina-experience{width:100%;min-width:0}\n.sina-experience-trigger{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:10px 12px;border:0;border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary,CanvasText);font:600 14px/1.4 system-ui;cursor:pointer}\n.sina-experience-trigger:hover,.sina-experience-trigger[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover,ButtonFace)}\n.sina-experience-menu{position:fixed;inset:auto;margin:0;padding:6px;border:0;border-radius:22px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;background:var(--dsw-specific-sidebar-fill,Canvas);color:var(--dsw-alias-label-primary,CanvasText);box-shadow:0 8px 28px #0003;font-family:system-ui}\n.sina-experience-option{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:12px 10px;text-align:left;border:0;border-radius:16px;background:transparent;color:inherit;cursor:pointer}\n.sina-experience-option[aria-checked=true],.sina-experience-option:hover{background:var(--dsw-alias-interactive-bg-hover,ButtonFace)}\n.sina-experience-copy{display:flex;flex-direction:column;gap:2px;min-width:0}.sina-experience-title{font-size:16px;font-weight:600;line-height:1.35}.sina-experience-description{font-size:13px;line-height:1.4;color:var(--dsw-alias-label-secondary,GrayText)}\n.sina-experience-trigger:focus-visible,.sina-experience-option:focus-visible{outline:2px solid var(--dsw-alias-label-primary,Highlight);outline-offset:-2px}\n";
  // END GENERATED SWITCHER
    function Switcher({ children }) {
      const info = React.useSyncExternalStore(ctx.layout.panelInfo.subscribe, ctx.layout.panelInfo.getSnapshot);
      const mode = info.activePanelId === 'sina' ? 'sina' : 'dsh';
      return h('div', { className: 'sina-switcher' },
        h(ExperienceSwitcher, { value: mode, onChange: value => {
          ctx.layout.selectPanel(value === 'sina' ? 'sina' : null);
          if (value === 'sina') start();
        } }), children);
    }
    function Content() {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      if (state.phase === 'ready') return h('iframe', { className: 'sina-frame', title: 'Sina analytics', src: state.url, allow: 'clipboard-write' });
      return h('section', { className: 'sina-status', 'aria-label': 'Sina' }, h('h1', null, 'Sina'),
        h('p', { role: state.phase === 'failed' ? 'alert' : 'status' }, state.error || 'Starting your analytics workspace…'),
        state.phase === 'failed' && h('button', { type: 'button', onClick: start }, 'Retry'));
    }
    // Keep the browsing context attached when the native keyed panel unmounts.
    // Recreating or moving an iframe would discard in-progress editor state.
    const surface = document.createElement('div'); surface.className = 'sina-surface'; surface.hidden = true;
    document.body.appendChild(surface);
    const root = createRoot(surface); root.render(h(Content));
    ctx.effect(() => () => { root.unmount(); surface.remove(); });
    function Panel() {
      const anchor = React.useRef(null);
      React.useLayoutEffect(() => {
        const node = anchor.current;
        const position = () => {
          const rect = node.getBoundingClientRect();
          Object.assign(surface.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
        };
        surface.hidden = false; position();
        const observer = new ResizeObserver(position); observer.observe(node);
        window.addEventListener('resize', position); window.addEventListener('scroll', position, true);
        if (snapshot.phase === 'stopped') start();
        return () => { surface.hidden = true; observer.disconnect(); window.removeEventListener('resize', position); window.removeEventListener('scroll', position, true); };
      }, []);
      return h('div', { ref: anchor, className: 'sina-panel-anchor' });
    }
    const style = document.createElement('style');
    style.textContent = `.sina-switcher{display:flex;flex-direction:column;gap:8px;width:100%;min-width:0}.sina-switcher select{font:600 14px/1.5 system-ui;color:var(--dsw-alias-label-primary);background:var(--dsw-specific-sidebar-fill);border:0;border-radius:8px;padding:8px 12px;max-width:100%;cursor:pointer}.sina-switcher select:hover{background:var(--dsw-alias-interactive-bg-hover)}.sina-switcher select:focus-visible{outline:2px solid currentColor;outline-offset:2px}.sina-frame{display:block;width:100%;height:100%;border:0;background:Canvas}.sina-status{padding:32px;font:14px/1.6 system-ui}.sina-sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}`;
    document.head.appendChild(style); ctx.effect(() => () => style.remove());
    style.textContent += experienceCss;
    style.textContent += '.sina-surface{position:fixed;z-index:10;overflow:hidden;background:Canvas}.sina-surface[hidden]{display:none}.sina-panel-anchor{width:100%;height:100%;min-height:0}';
    ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'sina' }, Panel));
    ctx.slots.inject('sidebar.session.action', () => ctx.slots.register({ name: 'sidebar.session.action', id: 'sina-experience', order: -100 }, Switcher));
  } };
} });
