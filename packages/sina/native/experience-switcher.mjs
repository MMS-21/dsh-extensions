/** Host React is injected; this component can be shared by both Sina entry points. */
export function createExperienceSwitcher(React) {
  const h = React.createElement;
  return function ExperienceSwitcher({ value, onChange, brandTrigger = false }) {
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
    React.useEffect(() => {
      if (!brandTrigger) return;
      let restore;
      const attach = () => {
        const button = document.querySelector('button.wtg9ga_brand');
        if (!button || trigger.current === button) return;
        restore?.(); trigger.current = button;
        const attributes = ['aria-label','aria-haspopup','aria-controls','popovertarget','popovertargetaction'];
        const before = attributes.map(name => [name,button.getAttribute(name)]);
        button.setAttribute('aria-label','Choose experience'); button.setAttribute('aria-haspopup','menu');
        button.setAttribute('aria-controls',id); button.setAttribute('popovertarget',id);button.setAttribute('popovertargetaction','toggle');
        const capture = event => event.stopPropagation();
        button.addEventListener('click',capture);
        restore=()=>{button.removeEventListener('click',capture);for(const [name,value] of before){if(value===null)button.removeAttribute(name);else button.setAttribute(name,value);}button.removeAttribute('aria-expanded');};
      };
      attach(); const observer=new MutationObserver(attach);observer.observe(document.body,{childList:true,subtree:true});
      return()=>{observer.disconnect();restore?.();};
    },[brandTrigger,id]);
    React.useEffect(()=>{ if(brandTrigger && trigger.current)trigger.current.setAttribute('aria-expanded',String(open)); },[open,brandTrigger]);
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
      !brandTrigger && h('button', { ref: trigger, type: 'button', className: 'sina-experience-trigger',
        'aria-label': 'Choose experience', 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-controls': id,
        popoverTarget: id, popoverTargetAction: 'toggle',
        onKeyDown: event => { if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); show(); } } },
      h('span', null, value === 'sina' ? 'Sina' : 'DSH'),
      h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', 'aria-hidden': true }, h('path', { d: 'm4 6 4 4 4-4', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }))),
      h('div', { ref: menu, id, popover: 'auto', role: 'menu', 'aria-label': 'Experience', className: 'sina-experience-menu', onKeyDown: navigate },
        ...items.map(item => h('button', { key: item.id, type: 'button', role: 'menuitemradio',
          'aria-checked': value === item.id, className: 'sina-experience-option',
          onClick: () => { hide(); if (item.id !== value) onChange(item.id); } },
        item.id === 'sina' && h('svg',{width:30,height:30,viewBox:'0 0 32 32','aria-hidden':true,className:'sina-ibn-mark'},
          h('path',{d:'M5 14c0-6 4-10 11-10s11 4 11 10c-4-2-7-3-11-3s-7 1-11 3Zm3 0v6c0 5 4 8 8 8s8-3 8-8v-6M9 26l-4 3m18-3 4 3M12 19h1m6 0h1m-7 5c2 1 4 1 6 0',fill:'none',stroke:'currentColor',strokeWidth:1.6,strokeLinecap:'round',strokeLinejoin:'round'})),
        h('span', { className: 'sina-experience-copy' }, h('span', { className: 'sina-experience-title' }, item.title),
          h('span', { className: 'sina-experience-description' }, item.description)),
        value === item.id && h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true },
          h('path', { d: 'm3 8 3 3 7-7', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }))))));
  };
}

export const experienceSwitcherCss = `
.sina-experience{width:100%;min-width:0}
.sina-experience-trigger{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:10px 12px;border:0;border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary,CanvasText);font:600 14px/1.4 system-ui;cursor:pointer}
.sina-experience-trigger:hover,.sina-experience-trigger[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover,ButtonFace)}
.sina-experience-menu{position:fixed;inset:auto;margin:0;padding:6px;border:0;border-radius:22px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;background:var(--dsw-specific-sidebar-fill,Canvas);color:var(--dsw-alias-label-primary,CanvasText);box-shadow:0 8px 28px #0003;font-family:system-ui}
.sina-experience-option{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:12px 10px;text-align:left;border:0;border-radius:16px;background:transparent;color:inherit;cursor:pointer}
.sina-experience-option[aria-checked=true],.sina-experience-option:hover{background:var(--dsw-alias-interactive-bg-hover,ButtonFace)}
.sina-experience-copy{display:flex;flex-direction:column;gap:2px;min-width:0}.sina-experience-title{font-size:16px;font-weight:600;line-height:1.35}.sina-experience-description{font-size:13px;line-height:1.4;color:var(--dsw-alias-label-secondary,GrayText)}
.sina-experience-trigger:focus-visible,.sina-experience-option:focus-visible{outline:2px solid var(--dsw-alias-label-primary,Highlight);outline-offset:-2px}
`;
