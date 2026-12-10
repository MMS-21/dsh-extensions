window.__ModuleLoader__.load({
  id:'@local/dsh-shell-theme',
  factory(require) {
    const React=require('react'),h=React.createElement;
    const {createPortal}=require('react-dom');
    /*__ANIMATED_ICONS__*/
    const useStore=store=>React.useSyncExternalStore(React.useCallback(cb=>store.subscribe(cb),[store]),()=>store.getSnapshot());
    function PinnedRow({session,active,unpinAccess,open,unpin}) {
      const allowed=useStore(unpinAccess);
      const [pending,setPending]=React.useState(false),[error,setError]=React.useState('');
      const title=(session.displayTitle||session.title||'').trim()||'Untitled chat';
      return h('li',null,h('div',{className:'shell-pinned-row'},
        h('button',{type:'button',className:'shell-pinned-open','aria-current':active?'page':undefined,title,onClick:()=>open(session.id)},title),
        allowed&&h('button',{type:'button',className:'shell-pinned-unpin',title:'Unpin chat','aria-label':`Unpin ${title}`,disabled:pending,onClick:async()=>{setPending(true);setError('');try{await unpin(session.id);}catch{setError('Could not unpin. Try again.');}finally{setPending(false);}}},
          h('svg',{width:14,height:14,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:'m3 3 18 18M9 9l-3 3 6 6 3-3m-3-9 3-3 6 6-3 3M3 21l5-5'})))),error&&h('p',{role:'alert',className:'shell-pinned-error'},error));
    }
    function Pinned({children,wide,workspaces,sessions,access,open,unpin}) {
      const anchor=React.useRef(null);
      const [hosts,setHosts]=React.useState(null);
      const ws=useStore(workspaces),ss=useStore(sessions);
      const [expanded,setExpanded]=React.useState(()=>{try{return localStorage.getItem('dsh.shell.pinned.collapsed')!=='true';}catch{return true;}});
      const archived=new Set(ws.archivedSessionIds??[]);
      const ids=[...new Set(ws.pinnedSessionIds??[])].filter(id=>!archived.has(id));
      const rows=ids.map(id=>ss.byId?.[id]).filter(s=>s&&s.origin!=='subagent'&&!s.blank);
      React.useLayoutEffect(()=>{
        if(!wide){setHosts(null);return;}
        const nav=anchor.current?.closest('.wtg9ga_root')?.querySelector('.wtg9ga_panelList');
        if(!nav){setHosts(null);return;}
        const start=document.createElement('div'),end=document.createElement('div');
        start.className='shell-sidebar-new-chat';
        nav.prepend(start);
        nav.append(end);
        setHosts({start,end});
        return()=>{start.remove();end.remove();};
      },[wide]);
      if(!wide)return children;
      const loading=ws.phase!=='ready'||ss.phase!=='ready';
      const pinned=h('details',{className:'shell-pinned',open:expanded,onToggle:event=>{
        const next=event.currentTarget.open;setExpanded(next);try{localStorage.setItem('dsh.shell.pinned.collapsed',String(!next));}catch{}
      }},h('summary',null,h('span',null,'Pinned'),h('span',{className:'shell-pinned-chevron','aria-hidden':true},
        h('svg',{width:12,height:12,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2},h('path',{d:'m9 5 7 7-7 7'})))),
        loading?h('p',{role:'status',className:'shell-pinned-empty'},'Loading pinned chats…'):rows.length?h('ul',{'aria-label':'Pinned chats'},rows.map(session=>h(PinnedRow,{key:session.id,session,active:(session.retainedBy?.mainView??0)>0,unpinAccess:access(session.id),open,unpin}))):h('p',{className:'shell-pinned-empty'},'Pin chats from their menu.'));
      return h('div',{className:'shell-pinned-wrap',ref:anchor,'data-in-navigation':hosts?'':undefined},
        hosts?createPortal(children,hosts.start):children,
        hosts?createPortal(pinned,hosts.end):pinned);
    }
    // Original outline artwork, embedded locally: no icon font or network fetch.
    const iconPaths={
      grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
      // Calendar Clock: Avijit Dey / AnimateIcons, MIT; see THIRD-PARTY-NOTICES.md.
      calendar:'<path d="M8 2v4M16 2v4M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5M3 10h5"/><circle cx="16" cy="16" r="6"/>',
      clockHands:'<path d="M16 14v2.2l1.6 1"/>',
      artifacts:'<rect x="7" y="3" width="14" height="16" rx="3"/><path d="M16 21H6a3 3 0 0 1-3-3V8m8-1h6m-6 4h6m-6 4h3"/>',
      more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
      dream:'<path d="M20 14a8 8 0 1 1-10-10 7 7 0 0 0 10 10Zm-3-11v5m-2-2h4"/>',
      chart:'<path d="M4 3v17h17M8 15v-4m5 4V7m5 8v-6"/>',
      board:'<rect x="3" y="3" width="18" height="15" rx="3"/><path d="m8 13 2-4 5-3 2 2-3 5-4 2Zm0 9 4-4 4 4"/>',
      desktop:'<rect x="3" y="3" width="18" height="14" rx="3"/><path d="M8 21h8m-4-4v4m-5-10 3-3 3 3 4-4"/>',
      compose:'<path d="M12 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6M16 3l5 5m-2-7 4 4-12 12-5 1 1-5Z"/>'
    };
    const icon=name=>'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+iconPaths[name]+'</svg>')+'")';
    // Selectors verified against installed SidebarRoot, InputBar and attachment modules.
    // If an update renames the module, this pass becomes inert rather than
    // accidentally styling unrelated panels, editors, or rendered artifacts.
    const CSS = `
.wtg9ga_root {
  --shell-font: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --shell-motion: 120ms;
  --shell-ease: cubic-bezier(.16,1,.3,1);
  font-family: var(--shell-font);
  font-size: 14px;
  line-height: 1.45;
}
.wtg9ga_root button, .wtg9ga_root input, .wtg9ga_root select {
  font-family: var(--shell-font);
}
.wtg9ga_root:not(.wtg9ga_collapsed) .wtg9ga_brandName {
  font-weight: 600;
  letter-spacing: -.02em;
}
.wtg9ga_root:not(.wtg9ga_collapsed) .wtg9ga_panelEntry {
  border-radius: 10px;
  transition: background-color var(--shell-motion) var(--shell-ease);
}
.wtg9ga_root:not(.wtg9ga_collapsed) .wtg9ga_panelRow {
  height: 30px;
  min-height: 30px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 400;
}
.wtg9ga_root:not(.wtg9ga_collapsed) .wtg9ga_newSession {
  height: 30px;
  min-height: 30px;
  border-radius: 10px;
  border-color: transparent;
  background: transparent;
  font-size: 14px;
  font-weight: 500;
  transition: background-color var(--shell-motion) var(--shell-ease);
}
.wtg9ga_root:not(.wtg9ga_collapsed) .wtg9ga_newSession:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}
.wtg9ga_root .wtg9ga_panelTitle { line-height: 1.45; }
.wtg9ga_root .wtg9ga_iconButton {
  border-radius: 8px;
  transition: background-color var(--shell-motion) var(--shell-ease), color var(--shell-motion) var(--shell-ease);
}
.wtg9ga_root button:focus-visible, .wtg9ga_root a:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-label-primary));
  outline-offset: -2px;
}
@media (prefers-reduced-motion: reduce) {
  .wtg9ga_root { --shell-motion: 0ms; }
}
.GRgSLq_root {
  --shell-font: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --shell-motion: 120ms;
  --shell-ease: cubic-bezier(.16,1,.3,1);
}
.GRgSLq_root .GRgSLq_card {
  --dsw-font-family: var(--shell-font);
  font-family: var(--shell-font);
  border-radius: 24px;
  padding-top: 10px;
  gap: 10px;
}
.GRgSLq_root .GRgSLq_card:not(.GRgSLq_cardWorkspaceTrigger) {
  box-shadow: 0 2px 8px #00000008;
  transition: box-shadow var(--shell-motion) var(--shell-ease);
}
.GRgSLq_root .GRgSLq_card:not(.GRgSLq_cardWorkspaceTrigger):focus-within {
  box-shadow: 0 3px 12px #0000000a;
}
/* Keep the editor and its absolutely positioned placeholder aligned.
   Leave contenteditable, paragraph metrics, auto-grow and scroll cap untouched. */
.GRgSLq_root .GRgSLq_input { padding: 6px 14px 2px 18px; }
.GRgSLq_root .GRgSLq_placeholder { inset: 6px 14px auto 18px; }
.GRgSLq_root .GRgSLq_row { padding: 2px 10px 10px; gap: 8px; }
.GRgSLq_root .GRgSLq_accessory { padding: 8px 18px 0; }
.GRgSLq_root .GRgSLq_row button, .GRgSLq_root .GRgSLq_row select {
  font-family: var(--shell-font);
}
.GRgSLq_root .GRgSLq_add {
  width: 32px;
  height: 32px;
  background: transparent;
  transition: background-color var(--shell-motion) var(--shell-ease), scale 100ms ease-out;
}
.GRgSLq_root .GRgSLq_select { border-radius: 8px; }
.GRgSLq_root .GRgSLq_primary {
  background: var(--dsw-alias-label-primary);
  color: var(--dsw-alias-label-primary-inverted);
  transition: opacity var(--shell-motion) var(--shell-ease), scale 100ms ease-out;
}
@media (prefers-reduced-motion: no-preference) {
  .GRgSLq_root .GRgSLq_add:active:not(:disabled),
  .GRgSLq_root .GRgSLq_primary:active:not(:disabled) { scale: .97; }
}
.GRgSLq_root .GRgSLq_row button:focus-visible,
.GRgSLq_root .GRgSLq_row select:focus-visible,
.GRgSLq_root .yTDIAG_rail button:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-label-primary));
  outline-offset: 2px;
}
.GRgSLq_root .yTDIAG_rail { padding: 2px 18px 0; }
.GRgSLq_root .yTDIAG_thumbnail { border-radius: 14px; }
.GRgSLq_root .EEnIVa_card { border-radius: 14px; max-width: 100%; }
.GRgSLq_root .yTDIAG_remove, .GRgSLq_root .EEnIVa_remove {
  width: 22px;
  height: 22px;
  top: 4px;
  right: 4px;
  opacity: .85;
  transition: opacity var(--shell-motion) var(--shell-ease);
}
.GRgSLq_root .EEnIVa_name,
.GRgSLq_root .EEnIVa_card:hover .EEnIVa_name,
.GRgSLq_root .EEnIVa_card:focus-within .EEnIVa_name { padding-right: 24px; }
.GRgSLq_root .EEnIVa_removeFailed { opacity: 1; }
@media (hover: hover) {
  .GRgSLq_root .GRgSLq_add:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
  .GRgSLq_root .GRgSLq_primary:hover:not(:disabled) { background: var(--dsw-alias-label-primary); opacity: .85; }
  .GRgSLq_root .yTDIAG_remove:hover, .GRgSLq_root .EEnIVa_remove:hover { opacity: 1; }
}
@media (max-width: 480px) {
  .GRgSLq_root .GRgSLq_card { border-radius: 20px; }
  .GRgSLq_root .GRgSLq_input { padding-inline-start: 14px; }
  .GRgSLq_root .GRgSLq_placeholder { inset-inline-start: 14px; }
  .GRgSLq_root .yTDIAG_rail { padding-inline: 14px; }
}
@media (prefers-reduced-motion: reduce) {
  .GRgSLq_root { --shell-motion: 0ms; }
  .GRgSLq_root .GRgSLq_add, .GRgSLq_root .GRgSLq_primary { transition: none; scale: none; }
}
/* Chat: preserve the user's font-size setting, message widths, virtualization
   and code/table metrics. Only the narrative surface receives UI typography. */
.xMeOpW_root {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  line-height: 1.65;
}
.xMeOpW_body { --dsh-assistant-block-gap: 18px; }
[data-chat-group-part="reasoning"] .xMeOpW_body { --dsh-assistant-block-gap: 4px; }
.V4vHZW_flowItem[data-chat-group-part="response"] { --dsh-chat-flow-gap: 18px; }
.xMeOpW_actions { margin-top: 12px; }
._1KfHza_actions ._1KfHza_action {
  border-radius: 8px;
  transition: background-color 120ms ease-out, color 120ms ease-out;
}
/* Settings stays in its existing responsive grid; no new sizing or scrolling. */
.AnXs9G_panel {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 14px;
  line-height: 1.5;
}
.AnXs9G_panel button, .AnXs9G_panel input, .AnXs9G_panel select,
.AnXs9G_panel textarea { font-family: inherit; }
.AnXs9G_navCell {
  border-radius: 10px;
  transition: background-color 120ms ease-out;
}
.AnXs9G_navTitle { font-size: 18px; font-weight: 600; letter-spacing: -.02em; }
.AnXs9G_close { border-radius: 50%; }
.AnXs9G_panel button:focus-visible, .AnXs9G_panel input:focus-visible,
.AnXs9G_panel select:focus-visible, .AnXs9G_panel textarea:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-label-primary));
  outline-offset: -2px;
}
@media (min-width: 768px) {
  .AnXs9G_panel { border-radius: 24px; }
}
/* Known shell menus only: do not apply generic role selectors to user artifacts.
   Keep host placement, active-item highlighting and keyboard navigation. */
.pc3rQa_menu, ._5Qcc8a_signedOutMenu[role="menu"], .wtg9ga_moreMenu {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  border-radius: 16px;
  padding: 6px;
}
.pc3rQa_menu .pc3rQa_item,
._5Qcc8a_signedOutMenu [role="menuitem"], .wtg9ga_moreMenu [role="menuitem"] {
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.45;
  min-height: 36px;
  padding: 8px 10px;
}
@media (prefers-reduced-motion: reduce) {
  ._1KfHza_actions ._1KfHza_action, .AnXs9G_navCell { transition: none; }
}
/* Model and command pickers: keep native anchors, measured bounds, selection
   and scroll containers. Portal surfaces need their own typography. */
._9r0rkG_menu, .j99sVW_card {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 14px;
  line-height: 1.45;
  border-radius: 16px;
  padding: 6px;
}
._9r0rkG_root ._9r0rkG_trigger { border-radius: 8px; font-family: inherit; }
._9r0rkG_menu ._9r0rkG_option, .j99sVW_card .j99sVW_row {
  border-radius: 10px;
  min-height: 36px;
  padding: 8px 10px;
}
._9r0rkG_menu ._9r0rkG_cell {
  height: 36px;
  padding-inline: 10px;
  border-radius: 10px;
  font-size: 14px;
}
._9r0rkG_menu ._9r0rkG_modelName,
.j99sVW_card .j99sVW_labelText { font-size: 14px; line-height: 20px; }
._9r0rkG_menu ._9r0rkG_searchRow ._9r0rkG_search,
.j99sVW_card .j99sVW_search {
  border: 1px solid transparent;
  border-radius: 10px;
  background: var(--dsw-alias-interactive-bg-hover);
  padding: 8px 10px;
}
._9r0rkG_menu ._9r0rkG_searchRow ._9r0rkG_searchWithQuery { padding-right: 34px; }
._9r0rkG_menu ._9r0rkG_search input,
.j99sVW_card .j99sVW_search { font-family: inherit; font-size: 14px; }
._9r0rkG_menu ._9r0rkG_search:has(input:focus-visible),
.j99sVW_card .j99sVW_search:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-label-primary) 65%, transparent);
  outline-offset: -2px;
}
/* Scoped dialog cards: preserve host focus traps, modal layers, sizing,
   form actions, loading states and dismiss handlers. */
.cS6V_W_dialog.cS6V_W_dialog, .Fi3Lcq_guideDialog,
.TLFO4W_dialog, .J8V0KW_dialog {
  border-radius: 20px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
.cS6V_W_dialog .cS6V_W_detail {
  border-radius: 12px;
  border-color: transparent;
  background: var(--dsw-alias-interactive-bg-hover);
}
.cS6V_W_dialog .cS6V_W_detail:focus {
  border-color: transparent;
  box-shadow: none;
}
.cS6V_W_dialog .cS6V_W_detail:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-label-primary) 65%, transparent);
  outline-offset: -2px;
}
.cS6V_W_dialog .cS6V_W_chip { border-radius: 8px; }
.cS6V_W_dialog .cS6V_W_chip:not(.cS6V_W_chipActive) {
  border-color: transparent;
  background: var(--dsw-alias-interactive-bg-hover);
}
.cS6V_W_dialog .cS6V_W_submit { border-radius: 12px; }
.Fi3Lcq_guideDialog .Fi3Lcq_guideClose,
.J8V0KW_dialog .J8V0KW_close { border-radius: 50%; }
.TLFO4W_dialog .TLFO4W_title,
.Fi3Lcq_guideDialog .Fi3Lcq_guideTitle,
.J8V0KW_dialog .J8V0KW_title { font-weight: 600; letter-spacing: -.02em; }
.J8V0KW_dialog .J8V0KW_primaryButton,
.J8V0KW_dialog .J8V0KW_secondaryButton { border-radius: 10px; }
.J8V0KW_dialog .J8V0KW_secondaryButton {
  border-color: transparent;
  background: var(--dsw-alias-interactive-bg-hover);
}
/* Consistency pass: use surface contrast for normal fields; preserve native
   validation/error borders, checkboxes and radio buttons. No blanket resets. */
.AnXs9G_panel input:is([type="text"],[type="search"],[type="password"],[type="email"],[type="url"],[type="number"]):not([aria-invalid="true"]):not(:invalid) {
  border-color: transparent;
  border-radius: 10px;
  background: var(--dsw-alias-interactive-bg-hover);
}
:is(.cS6V_W_dialog,.Fi3Lcq_guideDialog,.TLFO4W_dialog,.J8V0KW_dialog) button:focus-visible,
._9r0rkG_menu button:focus-visible, .j99sVW_card [role="option"]:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-label-primary));
  outline-offset: -2px;
}
@media (pointer: coarse) {
  ._9r0rkG_menu ._9r0rkG_search input,
  .j99sVW_card .j99sVW_search { font-size: 16px; }
}
/* Shared primitives verified in the installed frontend asset, not guessed
   from role attributes. Preserve anchor calculations and compact/dense modes. */
._list_70kcw_7[role="menu"], ._submenu_70kcw_8[role="menu"] {
  --dsw-elevation-stroke-color: transparent;
  border-radius: 16px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
:is(._list_70kcw_7,._submenu_70kcw_8):not(._compactList_70kcw_218):not(._denseList_70kcw_209) {
  padding: 6px;
}
:is(._list_70kcw_7,._submenu_70kcw_8):not(._compactList_70kcw_218):not(._denseList_70kcw_209) ._item_70kcw_173 {
  min-height: 36px;
  padding: 8px 10px;
  border-radius: 10px;
  font-size: 14px;
  line-height: 20px;
}
._list_70kcw_7 ._item_70kcw_173:focus-visible,
._submenu_70kcw_8 ._item_70kcw_173:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-label-primary) 65%, transparent);
  outline-offset: -2px;
}
.GRgSLq_root ._86kJGG_trigger, .AnXs9G_panel ._1jfq5W_selector {
  border-radius: 8px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
._dialog_1ytzq_33[role="dialog"] {
  --dsw-elevation-stroke-color: transparent;
  border-radius: 20px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
._dialog_1ytzq_33 ._title_1ytzq_79 { font-weight: 600; letter-spacing: -.02em; }
._dialog_1ytzq_33 ._close_1ytzq_103 { border-radius: 50%; }
._dialog_1ytzq_33 ._button_1ulci_2 { border-radius: 10px; }
._dialog_1ytzq_33 ._outline_1ulci_56 {
  border-color: transparent;
  background: var(--dsw-alias-interactive-bg-hover);
}
._dialog_1ytzq_33 button:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-label-primary) 65%, transparent);
  outline-offset: -2px;
}
/* Native sidebar layout: component buttons stay in their original slots. */
.wtg9ga_root:not(.wtg9ga_collapsed) .wtg9ga_panelList { gap: 0; margin-bottom: 4px; }
.wtg9ga_root:not(.wtg9ga_collapsed) .wtg9ga_scrollArea { grid-template-rows: 4px max-content 0 max-content; }
.wtg9ga_root:not(.wtg9ga_collapsed) .shell-pinned-wrap { gap: 6px; }
html[data-windows-titlebar] .mP3x-q_frame:not([data-sidebar-drawer]) .mP3x-q_sidebarCol,
html[data-windows-titlebar] .mP3x-q_frame:not([data-sidebar-drawer]) .mP3x-q_centerCol {
  border-inline: 0 !important;
  box-shadow: none !important;
}
html[data-windows-titlebar] .mP3x-q_frame:not([data-sidebar-drawer]):not([data-sidebar-collapsed]) .mP3x-q_centerCol:has(.an3WzG_root) {
  margin-left: 8px;
  margin-bottom: 8px;
  border-radius: var(--dsh-windows-content-radius, 16px) 0 0 var(--dsh-windows-content-radius, 16px);
}
html[data-windows-titlebar] .mP3x-q_handle[data-side="sidebar"] {
  background: transparent;
  border: 0;
  box-shadow: none;
}
html[data-windows-titlebar] .mP3x-q_handle[data-side="sidebar"]::after {
  content: none;
  position: absolute;
  inset: 0 auto 0 3px;
  width: 2px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 38%, transparent);
  opacity: 0;
  pointer-events: none;
  transition: opacity 120ms ease-out;
}
html[data-windows-titlebar] .mP3x-q_handle[data-side="sidebar"]:is(:hover,:active,:focus-visible,[data-dragging])::after,
html[data-windows-titlebar] .mP3x-q_frame[data-shell-resize-dragging] .mP3x-q_handle[data-side="sidebar"]::after { content: ''; opacity: 1; }
html[data-windows-titlebar] .mP3x-q_frame[data-shell-sidebar-width]:not([data-sidebar-drawer]):not([data-sidebar-collapsed]) {
  grid-template-columns: var(--shell-sidebar-width) minmax(var(--shell-center-min),1fr) minmax(0px,var(--shell-right-width)) !important;
  --dsh-windows-sidebar-width: var(--shell-sidebar-width) !important;
}
html[data-windows-titlebar] .mP3x-q_frame[data-shell-sidebar-width] .wtg9ga_root:not(.wtg9ga_collapsed) { width: 100% !important; }
html[data-windows-titlebar] .mP3x-q_frame[data-shell-sidebar-width] .mP3x-q_handle[data-side="sidebar"] { left: var(--shell-sidebar-width) !important; }

/* One material across the rail and adjacent chat pane. No divider or tint. */
.wtg9ga_root .wtg9ga_panelList,
.wtg9ga_root .wtg9ga_scrollRegion,
.wtg9ga_root .wtg9ga_scrollArea,
.wtg9ga_root .wtg9ga_regionArea,
.wtg9ga_root .wtg9ga_footArea { background: transparent; }
/* Replace only icon artwork. Original buttons, labels, state and handlers stay. */
.wtg9ga_root .wtg9ga_panelRow { --shell-nav-icon: none; }
.wtg9ga_root .wtg9ga_panelRow[aria-label="Plugins"] { --shell-nav-icon: ${icon('grid')}; }
.wtg9ga_root .wtg9ga_panelRow[aria-label="Sina"] { --shell-nav-icon: none; }
.wtg9ga_root .wtg9ga_panelRow:is([aria-label="Schedules"],[aria-label="Automation tasks" i]) { --shell-nav-icon: ${icon('calendar')}; }
.wtg9ga_root .wtg9ga_panelRow[aria-label="Artifacts"] { --shell-nav-icon: ${icon('artifacts')}; }
.wtg9ga_root .wtg9ga_panelRow[aria-label="Dreamer"] { --shell-nav-icon: ${icon('dream')}; }
.wtg9ga_root .wtg9ga_panelRow[aria-label*="Power BI"],
.wtg9ga_root .wtg9ga_panelRow[aria-label*="PowerBI"] { --shell-nav-icon: ${icon('chart')}; }
.wtg9ga_root .wtg9ga_panelRow[aria-label*="Whiteboard"] { --shell-nav-icon: ${icon('board')}; }
.wtg9ga_root .wtg9ga_panelRow[aria-label*="Desktop"] { --shell-nav-icon: ${icon('desktop')}; }
.wtg9ga_root .wtg9ga_panelRow[aria-haspopup="menu"] { --shell-nav-icon: ${icon('more')}; }
.wtg9ga_root .wtg9ga_panelGlyph {
  position: relative;
  width: 20px;
  height: 20px;
}
.wtg9ga_root .wtg9ga_panelGlyph > * { visibility: visible; }
.wtg9ga_root .wtg9ga_panelRow:is([aria-label="Plugins"],:is([aria-label="Schedules"],[aria-label="Automation tasks" i]),[aria-label="Artifacts"],[aria-label="Dreamer"],[aria-label*="Power BI"],[aria-label*="PowerBI"],[aria-label*="Whiteboard"],[aria-label*="Desktop"],[aria-haspopup="menu"]) .wtg9ga_panelGlyph > * { visibility: hidden; }
.wtg9ga_root .wtg9ga_panelRow:is([aria-label="Plugins"],:is([aria-label="Schedules"],[aria-label="Automation tasks" i]),[aria-label="Artifacts"],[aria-label="Dreamer"],[aria-label*="Power BI"],[aria-label*="PowerBI"],[aria-label*="Whiteboard"],[aria-label*="Desktop"],[aria-haspopup="menu"]) .wtg9ga_panelGlyph::after { background: currentColor; }
.wtg9ga_root .wtg9ga_panelGlyph::after {
  content: '';
  position: absolute;
  inset: 0;
  background: transparent;
  mask-image: var(--shell-nav-icon);
  mask-size: contain;
  mask-position: center;
  mask-repeat: no-repeat;
  pointer-events: none;
}
.wtg9ga_root .wtg9ga_panelRow:is([aria-label="Schedules"],[aria-label="Automation tasks" i]) .wtg9ga_panelGlyph::before {
  content: ''; position: absolute; inset: 0; background: currentColor;
  mask: ${icon('clockHands')} center / contain no-repeat;
  transform-origin: 66.667% 66.667%; pointer-events: none;
}
.wtg9ga_root .wtg9ga_newSessionContent > svg { display: none; }
.wtg9ga_root .wtg9ga_newSessionContent::before {
  content: '';
  flex: none;
  width: 18px;
  height: 18px;
  background: currentColor;
  mask: ${icon('compose')} center / contain no-repeat;
  pointer-events: none;
}
@media (prefers-reduced-motion: no-preference) {
  .wtg9ga_root .wtg9ga_panelGlyph::after {
    transition: transform 140ms cubic-bezier(.16,1,.3,1);
  }
  .wtg9ga_root .wtg9ga_panelRow:hover .wtg9ga_panelGlyph::after { transform: translateY(-1px); }
  .wtg9ga_root .wtg9ga_panelRow:active .wtg9ga_panelGlyph::after { transform: scale(.94); }
  .wtg9ga_root .wtg9ga_panelRow:is([aria-label="Schedules"],[aria-label="Automation tasks" i]):hover .wtg9ga_panelGlyph::after { transform: none; }
  .wtg9ga_root .wtg9ga_panelRow:is([aria-label="Schedules"],[aria-label="Automation tasks" i]):hover .wtg9ga_panelGlyph::before {
    animation: shell-clock-hands 1.1s cubic-bezier(.34,1.4,.64,1);
  }
  @keyframes shell-clock-hands { 0%,54% { opacity: 0; transform: rotate(-40deg); } 55% { opacity: 1; } 80% { transform: rotate(12deg); } 100% { opacity: 1; transform: rotate(0); } }
}

/* Adjacent workspace pane: restyle the native live list and search controls.
   Group expansion, saved view mode, pinning and row actions remain host-owned. */
.wtg9ga_root .GAkraW_root {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
.wtg9ga_root .GAkraW_root:not(.GAkraW_rail) .GAkraW_sectionLabel {
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-secondary);
}
.wtg9ga_root .GAkraW_root:not(.GAkraW_rail) .GAkraW_iconButton,
.wtg9ga_root .GAkraW_root:not(.GAkraW_rail) .GAkraW_searchButton,
.wtg9ga_root .GAkraW_root:not(.GAkraW_rail) .GAkraW_clearButton { border-radius: 8px; }
.wtg9ga_root .GAkraW_root:not(.GAkraW_rail) .GAkraW_searchExpanded {
  border-color: transparent;
  border-radius: 10px;
  background: var(--dsw-alias-interactive-bg-hover);
}
.wtg9ga_root .GAkraW_root:not(.GAkraW_rail) .GAkraW_search:has(.GAkraW_searchInput:focus-visible) {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-label-primary) 65%, transparent);
  outline-offset: -2px;
}
.wtg9ga_root .GAkraW_searchInput { font-family: inherit; }
.shell-animated-host { position: relative; }
.shell-animated-host > :not(.shell-animated-mount) { visibility: hidden; }

.wtg9ga_root .wtg9ga_panelRow .wtg9ga_panelGlyph.shell-animated-host > .shell-animated-mount,
.shell-animated-host > .shell-animated-mount { visibility: visible; }
.wtg9ga_root .wtg9ga_panelRow .wtg9ga_panelGlyph.shell-animated-host::before,
.wtg9ga_root .wtg9ga_panelRow .wtg9ga_panelGlyph.shell-animated-host::after { display: none; }
.shell-animated-mount { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
.shell-animated-mount > div { display: inline-flex; align-items: center; justify-content: center; }
.shell-inline-icon-host { display: inline-flex; position: relative; flex: none; width: 20px; height: 20px; }
.wtg9ga_root .wtg9ga_newSessionContent.shell-inline-icon-parent::before { display: none; }
.wtg9ga_root .wtg9ga_panelRow .wtg9ga_panelGlyph.shell-animated-host .shell-animated-mount svg,
.wtg9ga_root .GAkraW_iconButton.shell-animated-host .shell-animated-mount svg,
.shell-animated-host .shell-animated-mount svg { display: block; width: 20px; height: 20px; overflow: visible; }
.wtg9ga_root .GAkraW_searchButton.shell-animated-host .shell-animated-mount svg,
.wtg9ga_root .GAkraW_headerActions .GAkraW_iconButton.shell-animated-host .shell-animated-mount svg {
  width: 16px;
  height: 16px;
}
._1KfHza_actions ._1KfHza_action.shell-animated-host .shell-animated-mount svg,
._1KfHza_actions .Hyy-Wa_action.shell-animated-host .shell-animated-mount svg {
  width: 11px;
  height: 11px;
}
._1KfHza_actions[data-clock="end"] ._1KfHza_action.shell-animated-host .shell-animated-mount svg,
._1KfHza_actions[data-clock="end"] .Hyy-Wa_action.shell-animated-host .shell-animated-mount svg {
  width: 11px;
  height: 11px;
}
.shell-pinned-wrap{display:flex;flex-direction:column;width:100%;min-width:0;gap:12px}
.wtg9ga_newSessionRow:has(.shell-pinned-wrap[data-in-navigation]){display:none}
.shell-sidebar-new-chat{display:flex;margin-inline:var(--dsh-sidebar-paint-inset,0px)}
.wtg9ga_root:not(.wtg9ga_collapsed) .shell-sidebar-new-chat .wtg9ga_newSession{
  width:100%;
  padding:5px calc(var(--dsh-sidebar-row-padding) - var(--dsh-sidebar-paint-inset));
  border:0;
  font-size:13px;
  line-height:22px;
}
.shell-sidebar-new-chat .wtg9ga_newSessionContent{
  justify-content:flex-start;
  gap:var(--dsh-sidebar-label-gap);
}
.wtg9ga_root:not(.wtg9ga_collapsed) .wtg9ga_panelGlyph,
.wtg9ga_root:not(.wtg9ga_collapsed) .shell-sidebar-new-chat .shell-inline-icon-host,
.wtg9ga_root:not(.wtg9ga_collapsed) .shell-sidebar-new-chat .wtg9ga_newSessionContent::before{width:16px;height:16px}
.wtg9ga_root:not(.wtg9ga_collapsed) .wtg9ga_panelRow .wtg9ga_panelGlyph svg,
.wtg9ga_root:not(.wtg9ga_collapsed) .shell-sidebar-new-chat .shell-animated-mount svg{width:15px;height:15px}
.shell-pinned{width:100%;min-width:0;font:14px/1.45 var(--shell-font,system-ui)}
.shell-pinned summary{display:flex;align-items:center;gap:6px;padding:5px 12px;list-style:none;cursor:pointer;color:var(--dsw-alias-label-secondary);font-size:13px;font-weight:600;border-radius:8px}
.shell-pinned summary::-webkit-details-marker{display:none}.shell-pinned[open] summary svg{transform:rotate(90deg)}
.shell-pinned-chevron{display:inline-flex;position:relative;width:12px;height:12px}
.wtg9ga_root :is(.shell-pinned-chevron,.shell-pinned-unpin,.wnFoaW_iconButton,[data-sidebar-toggle],button[aria-label="Settings" i]) .shell-animated-mount svg{width:14px;height:14px}
.shell-pinned ul{list-style:none;margin:0;padding:0;max-height:min(28vh,216px);overflow-y:auto;overscroll-behavior:contain}
.shell-pinned-row{display:flex;align-items:center;min-width:0;border-radius:10px;min-height:30px}
.shell-pinned-row:hover,.shell-pinned-row:has([aria-current=page]){background:var(--dsw-alias-interactive-bg-hover)}
.shell-pinned-open{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:start;padding:5px 12px;border:0;border-radius:10px;background:transparent;color:inherit;font:inherit;cursor:pointer}
.shell-pinned-unpin{display:grid;place-items:center;flex:none;width:28px;height:28px;margin-inline-end:4px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.shell-pinned-unpin:disabled{opacity:.5;cursor:wait}.shell-pinned-unpin:hover{background:var(--dsw-alias-interactive-bg-hover)}
.shell-pinned-empty,.shell-pinned-error{margin:4px 12px 8px;color:var(--dsw-alias-label-secondary);font-size:12px}.shell-pinned-error{color:var(--dsw-alias-state-error-primary)}
.shell-pinned button:focus-visible,.shell-pinned summary:focus-visible{outline:2px solid var(--dsw-focus-ring-color,currentColor);outline-offset:-2px}
@media(prefers-reduced-motion:no-preference){.shell-pinned summary svg{transition:transform 120ms ease-out}}
.wtg9ga_root .GAkraW_root:not(.GAkraW_rail) .wnFoaW_projectRow,
.wtg9ga_root .GAkraW_root:not(.GAkraW_rail) .wnFoaW_sessionRow {
  height: 28px;
  min-height: 28px;
  border-radius: 8px;
}
.wtg9ga_root .GAkraW_root:not(.GAkraW_rail) .wnFoaW_projectText,
.wtg9ga_root .GAkraW_root:not(.GAkraW_rail) .wnFoaW_title {
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
}
.wtg9ga_root .GAkraW_root:not(.GAkraW_rail) .GAkraW_groupSection > * + * { margin-top: 1px; }
.wtg9ga_root .GAkraW_root:not(.GAkraW_rail) .GAkraW_groupSection + .GAkraW_groupSection { margin-top: 4px; }
.wtg9ga_root .GAkraW_root:not(.GAkraW_rail) .wnFoaW_searchResultRow { border-radius: 10px; }
@media (pointer: coarse) {
  .wtg9ga_root .GAkraW_searchInput { font-size: 16px; }
}

/* Frosted shell surfaces. Never filter the sidebar itself: its native rail
   controls use fixed positioning and CSS anchors. Keep all content opaque. */
@supports (backdrop-filter: blur(1px)) and (background: color-mix(in srgb, white, transparent)) {
  @media (prefers-reduced-transparency: no-preference) and (forced-colors: none) {
    [data-plugin-bar][data-natural]::before {
      background: transparent;
    }
    [data-plugin-bar][data-natural][data-compact]::before {
      background: color-mix(in srgb, var(--dsw-alias-bg-base) var(--dsh-wallpaper-content, 38%), transparent);
      backdrop-filter: blur(20px) saturate(125%);
    }
    :is([data-windows-titlebar], [data-dsh-wallpaper]) .mP3x-q_mainPanel[data-global-panel]:has(:is([data-plugin-panel], [data-testid="task-manager-page"])) {
      background: color-mix(in srgb, var(--dsw-alias-bg-base) var(--dsh-wallpaper-content, 38%), transparent);
    }
    :is([data-windows-titlebar], [data-dsh-wallpaper]) [data-testid="task-manager-page"] {
      background: transparent;
    }
    :is([data-plugin-toolbar], [data-testid="task-manager-page"] [class*="_creationActions"]) button[class*="_primary_"] {
      background: color-mix(in srgb, var(--dsw-alias-button-primary-fill) 84%, transparent);
    }
    :is([data-plugin-toolbar], [data-testid="task-manager-page"] [class*="_creationActions"]) button[class*="_primary_"]:is(:hover, [aria-expanded="true"]):not(:disabled) {
      background: color-mix(in srgb, var(--dsw-alias-button-primary-hover) 94%, transparent);
    }
    [data-plugin-toolbar] button[class*="_outline_"] {
      background: color-mix(in srgb, var(--dsw-alias-bg-layer-3) 32%, transparent);
    }
    [data-plugin-toolbar] button[class*="_outline_"]:hover:not(:disabled) {
      background: var(--dsw-alias-interactive-bg-hover);
    }
    [data-plugin-header-part="tabs"] [role="tablist"] {
      background: color-mix(in srgb, var(--dsw-alias-bg-module-platform) 38%, transparent);
    }
    [data-plugin-header-part="tabs"] [role="tablist"] > span[aria-hidden="true"] {
      background: color-mix(in srgb, var(--dsw-alias-bg-layer-3) 52%, transparent);
    }
    .wtg9ga_root,
    html[data-windows-titlebar] .wtg9ga_root:not(.wtg9ga_collapsed):not([role="dialog"]),
    html[data-windows-titlebar] .wtg9ga_root.wtg9ga_collapsed:not([role="dialog"]) {
      background:
        linear-gradient(145deg, color-mix(in srgb, var(--dsw-alias-label-primary-inverted) 12%, transparent), transparent 65%),
        color-mix(in srgb, var(--dsw-specific-sidebar-fill) 82%, transparent);
      box-shadow: inset -1px 0 color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
    }
    .GRgSLq_root .GRgSLq_card:not(.GRgSLq_cardWorkspaceTrigger),
    .pc3rQa_menu, ._5Qcc8a_signedOutMenu[role="menu"], .wtg9ga_moreMenu,
    ._9r0rkG_menu, .j99sVW_card, ._list_70kcw_7 {
      background: color-mix(in srgb, var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1)) 86%, transparent);
      -webkit-backdrop-filter: blur(20px) saturate(125%);
      backdrop-filter: blur(20px) saturate(125%);
      box-shadow: inset 0 1px color-mix(in srgb, var(--dsw-alias-label-primary-inverted) 22%, transparent),
        0 8px 28px #00000014, 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
    }
    .GRgSLq_root .GRgSLq_card:not(.GRgSLq_cardWorkspaceTrigger):focus-within {
      box-shadow: inset 0 1px color-mix(in srgb, var(--dsw-alias-label-primary-inverted) 26%, transparent),
        0 10px 32px #0000001a, 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);
    }
  }
}

/* Windows acrylic must reach the native window through every shell layer.
   Keep global tool pages, document canvases and drawer surfaces opaque. */
@media (prefers-reduced-transparency: no-preference) and (forced-colors: none) {
  html[data-windows-titlebar], html[data-windows-titlebar] body,
  html[data-windows-titlebar] #root,
  html[data-windows-titlebar] .mP3x-q_frame,
  html[data-windows-titlebar] .mP3x-q_frame::before,
  html[data-windows-titlebar] .mP3x-q_sidebarCol {
    background: transparent;
  }
  html[data-windows-titlebar] .wtg9ga_root:not(.wtg9ga_collapsed):not([role="dialog"]),
  html[data-windows-titlebar] .wtg9ga_root.wtg9ga_collapsed:not([role="dialog"]) {
    background: color-mix(in srgb, var(--dsw-specific-sidebar-fill) 24%, transparent);
  }
  html[data-windows-titlebar] .mP3x-q_centerCol:has(.an3WzG_root) {
    background: transparent;
  }
  html[data-windows-titlebar] .an3WzG_root {
    background: color-mix(in srgb, var(--dsw-alias-bg-base) 38%, transparent);
  }
  html[data-windows-titlebar] .mP3x-q_frame[data-sidebar-drawer] .mP3x-q_sidebarCol {
    background: var(--dsw-specific-sidebar-fill);
  }
}

/* Complete the glass treatment on the composer and docked right-hand chrome. */
@media (prefers-reduced-transparency: no-preference) and (forced-colors: none) {
  html[data-windows-titlebar] .GRgSLq_root .GRgSLq_card:not(.GRgSLq_cardWorkspaceTrigger) {
    background: color-mix(in srgb, var(--dsw-specific-input-major) 32%, transparent);
  }
  html[data-windows-titlebar] .mP3x-q_rightbarCol {
    background: transparent;
  }
  html[data-windows-titlebar] .acoR2W_panel ._tabHost_123xe_164:not(._float_123xe_158),
  html[data-windows-titlebar] .acoR2W_panel ._emptyTabHost_123xe_145 {
    background: color-mix(in srgb, var(--dsw-alias-bg-base) 32%, transparent);
  }
  /* Floating and fullscreen panes can cover readable content, so keep a denser frost. */
  html[data-windows-titlebar] .acoR2W_panel ._float_123xe_158,
  html[data-windows-titlebar] .acoR2W_panel[data-sidebar-right-panel="fullscreen"] ._tabHost_123xe_164 {
    background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 82%, transparent);
    backdrop-filter: blur(20px);
  }
}

/* No opaque floor below the glass composer, or painted backing behind navigation. */
@media (prefers-reduced-transparency: no-preference) and (forced-colors: none) {
  html[data-windows-titlebar] .an3WzG_root .an3WzG_composerSeat,
  html[data-windows-titlebar] .an3WzG_embeddedBody .an3WzG_composerSeat,
  html[data-windows-titlebar] .wtg9ga_root:not(.wtg9ga_collapsed):not([role="dialog"]),
  html[data-windows-titlebar] .wtg9ga_root.wtg9ga_collapsed:not([role="dialog"]),
  html[data-windows-titlebar] .wtg9ga_root .wtg9ga_scrollFade {
    background: transparent;
  }
  html[data-windows-titlebar] .wtg9ga_root:not([role="dialog"]) {
    box-shadow: none !important;
  }
}

/* Match the quieter native outline scale throughout the shell. */
.wtg9ga_root .wtg9ga_panelRow .wtg9ga_panelGlyph.shell-animated-host .shell-animated-mount svg,
.wtg9ga_root .wtg9ga_newSession .shell-animated-mount svg { width: 17px; height: 17px; stroke-width: 1.55; }
.wtg9ga_root .wtg9ga_newSession { font-weight: 400; }
.wtg9ga_root .wtg9ga_newSessionLabel { font-weight: 400; }
.wtg9ga_root .wtg9ga_newSession .shell-inline-icon-host { width: 18px; height: 18px; }
._1KfHza_actions .shell-animated-mount svg { stroke-width: 1.5; }

._1KfHza_actions[data-clock="end"] .shell-animated-mount svg,
._1KfHza_actions[data-clock="end"] :is(._1KfHza_action,.Hyy-Wa_action) svg { width:11px; height:11px; }

/* Keep conversation navigation in the title row. Native tabs remain mounted
   for their own view switching and the native More views menu. */
.an3WzG_header:has(.shell-trajectory-button) {
  position: relative;
  min-height: 40px;
  padding-bottom: 0;
}
.an3WzG_header:has(.shell-trajectory-button) .an3WzG_tabs {
  position: absolute;
  top: var(--shell-views-top, 0px);
  left: var(--shell-views-left, 0px);
  right: auto;
  width: 320px;
  margin: 0;
  padding: 0;
  gap: 0;
  opacity: 0;
  pointer-events: none;
}
.an3WzG_header:has(.shell-trajectory-button) .an3WzG_viewTabs { visibility: hidden; pointer-events: none; }
.an3WzG_header:has(.shell-trajectory-button) .an3WzG_viewsMoreAnchor { position: absolute; top: 0; right: 0; }
.an3WzG_header:has(.shell-trajectory-button) .an3WzG_viewsMore { margin: 0; }
.shell-trajectory-button, .shell-chat-back {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.shell-chat-back[hidden] { display: none; }
.shell-chat-back svg { width: 16px; height: 16px; stroke-width: 1.7; }
.shell-trajectory-button:hover,
.shell-chat-back:hover,
.shell-trajectory-button[aria-pressed="true"] { background: var(--dsw-alias-interactive-bg-hover); }
.shell-trajectory-button[aria-pressed="true"],
.shell-trajectory-button[data-running="true"] { color: var(--dsw-alias-state-business-primary); }
.shell-trajectory-button svg { width: 18px; height: 18px; stroke-width: 1.55; }
.shell-trajectory-button:focus-visible, .shell-chat-back:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, currentColor); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .shell-trajectory-button svg { animation: none !important; } }

/* Composer status bar: Hermes-style chips for workspace, session, access
   and version, laid out beside the existing activity/cache/agent/context. */
.GRgSLq_dock { gap: 6px; padding: 0 2px; }
.GRgSLq_dock .hNGZaa_pill,
.GRgSLq_dock .asl_root,
.GRgSLq_dock .A6Bq1a_trigger { font-size: 11px; }
.GRgSLq_dock .hNGZaa_pill { gap: 6px; color: var(--dsw-alias-label-secondary); }
.GRgSLq_dock .asl_root { gap: 6px; color: var(--dsw-alias-label-secondary); }
.GRgSLq_dock .A6Bq1a_trigger { gap: 4px; }
.GRgSLq_dock .dsh-status-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 22px;
  padding: 0 6px;
  border-radius: 5px;
  font-size: 11px;
  line-height: 1;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
  user-select: none;
}
.GRgSLq_dock .dsh-status-chip + .dsh-status-chip {
  border-left: 1px solid var(--dsw-alias-border, rgba(127, 127, 128, .25));
  padding-left: 7px;
}
.GRgSLq_dock .dsh-status-chip:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.GRgSLq_dock .dsh-status-chip > svg { flex: none; width: 13px; height: 13px; }
.GRgSLq_dock .dsh-status-chip .dsh-status-label { color: inherit; }
.GRgSLq_dock .dsh-status-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.GRgSLq_dock .dsh-status-toggle:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.GRgSLq_dock .dsh-status-toggle svg { width: 13px; height: 13px; }
.GRgSLq_dock .dsh-status-compact { display: none; }
.GRgSLq_dock[data-statusbar-collapsed="true"] .dsh-status-chip:not(.dsh-status-compact),
.GRgSLq_dock[data-statusbar-collapsed="true"] .hNGZaa_pill,
.GRgSLq_dock[data-statusbar-collapsed="true"] .asl_root,
.GRgSLq_dock[data-statusbar-collapsed="true"] .A6Bq1a_root { display: none; }
.GRgSLq_dock[data-statusbar-collapsed="true"] .dsh-status-compact { display: inline-flex; }
@media (max-width: 1240px) { .GRgSLq_dock .dsh-status-chip[data-status="session"] { display: none; } }
@media (max-width: 1100px) { .GRgSLq_dock .dsh-status-chip[data-status="version"] { display: none; } }

`;
    function compactTrajectoryHeader() {
      const mounted=new Map();
      let frame=0,disposed=false;
      const findTab=(header,label)=>[...header.querySelectorAll('.an3WzG_viewTabs button')]
        .find(button=>button.textContent.trim().toLowerCase()===label);
      const remove=(header,entry)=>{
        resizeObserver.unobserve(header);
        header.style.removeProperty('--shell-views-left');header.style.removeProperty('--shell-views-top');
        const menu=header.querySelector('.an3WzG_viewsMore');
        if(menu){menu.removeAttribute('aria-hidden');menu.removeAttribute('tabindex');}
        entry.icon.dispose();entry.button.remove();entry.back.remove();mounted.delete(header);
      };
      const scan=()=>{
        frame=0;if(disposed)return;
        for(const[header,entry]of mounted)if(!header.isConnected||!entry.button.isConnected)remove(header,entry);
        for(const header of document.querySelectorAll('.an3WzG_header')){
          const more=header.querySelector('button[aria-label="More actions"]');
          const trajectory=findTab(header,'trajectory'),chat=findTab(header,'chat');
          if(!more||!trajectory||!chat)continue;
          let entry=mounted.get(header);
          if(!entry){
            const button=document.createElement('button');
            button.type='button';button.className='shell-trajectory-button';
            button.setAttribute('aria-label','Trajectory');button.title='Trajectory';
            const iconNode=document.createElement('span');iconNode.setAttribute('aria-hidden','true');button.append(iconNode);
            const back=document.createElement('button');
            back.type='button';back.className='shell-chat-back';back.hidden=true;
            back.setAttribute('aria-label','Back to Chat');back.title='Back to Chat';
            back.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 5-7 7 7 7M7 12h13"/></svg>';
            more.parentElement.insertBefore(back,more);
            more.parentElement.insertBefore(button,more);
            const icon=animatedIcons.mountCpuIcon(iconNode);
            button.addEventListener('click',()=>findTab(header,'trajectory')?.click());
            back.addEventListener('click',()=>findTab(header,'chat')?.click());
            entry={button,back,icon,running:false};mounted.set(header,entry);resizeObserver.observe(header);
          }
          if(entry.button.parentElement!==more.parentElement){
            more.parentElement.insertBefore(entry.back,more);
            more.parentElement.insertBefore(entry.button,more);
          }
          const active=trajectory.getAttribute('aria-selected')==='true'||trajectory.classList.contains('an3WzG_tabActive');
          entry.button.setAttribute('aria-pressed',String(active));
          entry.back.hidden=!active;
          const menu=header.querySelector('.an3WzG_viewsMore');
          if(menu){
            menu.tabIndex=-1;
            menu.setAttribute('aria-hidden','true');
            const box=more.getBoundingClientRect(),origin=header.getBoundingClientRect();
            header.style.setProperty('--shell-views-left',`${box.right-origin.left-320}px`);
            header.style.setProperty('--shell-views-top',`${box.top-origin.top+3}px`);
          }
          const running=!!document.querySelector('.asl_root[data-agent-state="working"], .GRgSLq_root button[aria-label^="Stop" i]');
          if(running!==entry.running){entry.running=running;entry.button.dataset.running=String(running);
            entry.icon.setRunning(running);
          }
        }
      };
      const schedule=()=>{if(!frame&&!disposed)frame=requestAnimationFrame(scan);};
      const resizeObserver=new ResizeObserver(schedule);
      const observer=new MutationObserver(records=>{
        if(records.some(record=>record.type==='childList'||record.attributeName==='aria-selected'||record.attributeName==='data-agent-state'||record.attributeName==='aria-label'))schedule();
      });
      observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-selected','data-agent-state','aria-label']});
      scan();
      return()=>{disposed=true;observer.disconnect();resizeObserver.disconnect();cancelAnimationFrame(frame);for(const[header,entry]of mounted)remove(header,entry);};
    }
    function compactSidebarResize() {
      const key='dsh.shell.sidebar.width';
            const defaultWidth=240;
                  const minWidth=205;
      const frameSelector='.mP3x-q_frame';
      const handleSelector='.mP3x-q_handle[data-side="sidebar"]';
      let frame=null, frameObserver=null, active=null, preferred=defaultWidth;
      try { const stored=Number(localStorage.getItem(key)); const saved=stored===205?NaN:stored; if(saved>=minWidth&&saved<=420)preferred=saved; } catch {}
      const setVariable=(name,value)=>{if(frame?.style.getPropertyValue(name)!==value)frame?.style.setProperty(name,value);};
      const refresh=()=>{
        if(!frame)return;
        const open=!frame.hasAttribute('data-sidebar-collapsed')&&!frame.hasAttribute('data-sidebar-drawer');
        if(!open){frame.removeAttribute('data-shell-sidebar-width');return;}
        const native=frame.style.gridTemplateColumns.match(/^([\d.]+)px minmax\(([\d.]+)px, 1fr\) minmax\(0px, ([\d.]+)px\)$/);
        if(!native)return;
        setVariable('--shell-sidebar-width',`${preferred}px`);
        setVariable('--shell-center-min',`${native[2]}px`);
        setVariable('--shell-right-width',`${native[3]}px`);
        if(!frame.hasAttribute('data-shell-sidebar-width'))frame.setAttribute('data-shell-sidebar-width','');
      };
      const attach=()=>{
        const next=document.querySelector(frameSelector);
        if(next===frame)return;
        frameObserver?.disconnect();frame=next;
        if(frame){frameObserver=new MutationObserver(refresh);frameObserver.observe(frame,{attributes:true,attributeFilter:['style','data-sidebar-collapsed','data-sidebar-drawer']});refresh();}
      };
      const end=(save=true)=>{
        if(!active)return;
        const handle=active.handle,id=active.id;active=null;
        if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
        frame?.removeAttribute('data-shell-resize-dragging');
        if(save&&preferred!==null)try{localStorage.setItem(key,String(preferred));}catch{}
      };
      const down=event=>{
        const handle=event.target.closest?.(handleSelector);
        if(!handle||event.button!==0||active||!document.documentElement.hasAttribute('data-windows-titlebar'))return;
        attach();if(!frame||frame.hasAttribute('data-sidebar-drawer')||frame.hasAttribute('data-sidebar-collapsed'))return;
        event.preventDefault();event.stopImmediatePropagation();
        const start=preferred;
        active={handle,id:event.pointerId,x:event.clientX,width:start};
        handle.setPointerCapture(event.pointerId);
        frame.setAttribute('data-shell-resize-dragging','');
      };
      const move=event=>{
        if(!active||event.pointerId!==active.id)return;
        event.stopImmediatePropagation();
        const width=Math.min(420,Math.round(active.width+event.clientX-active.x));
        if(width<=196){
          end(false);
          const toggle=frame?.querySelector('[data-sidebar-toggle]');
          toggle?.click();preferred=defaultWidth;
          try{localStorage.removeItem(key);}catch{}
          if(!toggle||frame?.hasAttribute('data-sidebar-collapsed'))refresh();
          return;
        }
        preferred=Math.max(minWidth,width);refresh();
      };
      const up=event=>{if(active&&event.pointerId===active.id){event.stopImmediatePropagation();end();}};
      document.addEventListener('pointerdown',down,true);
      document.addEventListener('pointermove',move,true);
      document.addEventListener('pointerup',up,true);
      document.addEventListener('pointercancel',up,true);
      attach();
      return {attach,dispose(){end(false);frameObserver?.disconnect();document.removeEventListener('pointerdown',down,true);document.removeEventListener('pointermove',move,true);document.removeEventListener('pointerup',up,true);document.removeEventListener('pointercancel',up,true);frame?.removeAttribute('data-shell-sidebar-width');frame?.removeAttribute('data-shell-resize-dragging');}};
    }
    function composerStatusBar() {
      const key='dsh.shell.statusbar.collapsed';
      let dock=null, bodyObserver=null, frame=0, disposed=false;
      let workspaceChip=null, sessionChip=null, accessChip=null, versionChip=null, compact=null, toggle=null;

      const svg=path=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
      const icons={
        workspace:svg('M4 4h6v2H4zm0 14h16v2H4zM20 8h2v10h-2zM2 6h2v12H2zm8 0h10v2H10z'),
        session:svg('M12 22a5 5 0 0 0 5-5c0-1.5-.5-3-1.5-4.5V9a5 5 0 1 0-10 0v3.5C6.5 17 7 18.5 7 20a5 5 0 0 0 5 5Z'),
        access:svg('M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Zm-3 8 2 2 4-4'),
        version:svg('M9 3h2v5H9zm6 0h2v5h-2zm-7 7h2v4H8zm6 0h2v4h-2zm-7 6h2v5H7zm6 0h2v5h-2zM3 8h18v2H3zm0 6h18v2H3z'),
        collapse:svg('m6 9 6 6 6-6'),
        expand:svg('m6 15 6-6 6 6')
      };

      const makeChip=(status,iconNode,title)=>{
        const el=document.createElement('span');
        el.className='dsh-status-chip';
        el.dataset.status=status;
        el.title=title;
        el.setAttribute('aria-label',title);
        el.innerHTML=`${iconNode}<span class="dsh-status-label"></span>`;
        return el;
      };

      const setLabel=(el,text)=>{
              const label=el?.querySelector('.dsh-status-label');
              if(label&&label.textContent!==text)label.textContent=text;
            };

            const versionText=()=>{
                    const match=navigator.userAgent.match(/dsh-desktop\/([0-9][^\s;]*)/);
                    return match?match[1]:'DSH';
                  };

                  let toggleBound=false;
                  const toggleStatusBar=(event)=>{
                    if(!event.target?.closest?.('.dsh-status-toggle'))return;
                    const current=event.target.closest('.dsh-status-toggle');
                    const collapsed=dock?.getAttribute('data-statusbar-collapsed')==='true';
                    dock?.setAttribute('data-statusbar-collapsed',String(!collapsed));
                    const label=collapsed?'Expand status bar':'Collapse status bar';
                    current.setAttribute('aria-label',label);
                    current.title=label;
                    current.innerHTML=collapsed?icons.expand:icons.collapse;
                    document.querySelectorAll('.GRgSLq_dock .dsh-status-toggle').forEach(el=>{
                      if(el===current)return;
                      el.setAttribute('aria-label',label);
                      el.title=label;
                      el.innerHTML=collapsed?icons.expand:icons.collapse;
                    });
                    try{localStorage.setItem(key,collapsed?'1':'0');}catch{}
                  };
                  if(!toggleBound){
                    document.addEventListener('click',toggleStatusBar,true);
                    toggleBound=true;
                  }

            const refresh=()=>{
                    if(disposed)return;
                    const children=[...dock.children];
                    const ours=[workspaceChip,sessionChip,accessChip,versionChip,compact];
                    const app=children.filter(el=>!ours.includes(el)&&el!==toggle);
                    if(children[0]!==workspaceChip||children[children.length-1]!==toggle){
                      dock.append(...ours,...app,toggle);
                    }
                    const active=document.querySelector('.wnFoaW_folderActive')?.closest('.wnFoaW_projectRow')?.querySelector('.wnFoaW_title');
                    if(active&&workspaceChip)setLabel(workspaceChip,active.textContent.trim());
                    const selected=document.querySelector('.wnFoaW_selected');
                    const age=selected?.querySelector('.wnFoaW_time')?.textContent?.trim();
                    if(age&&sessionChip)setLabel(sessionChip,age);
                    const mode=document.querySelector('[aria-label^="Access mode"]');
                    const modeText=mode?.textContent.trim()||mode?.getAttribute('aria-label')?.replace(/^Access mode, current:\s*/i,'');
                    if(modeText&&accessChip)setLabel(accessChip,modeText);
                  };

      const mount=()=>{
        if(disposed)return;
        const next=document.querySelector('.GRgSLq_dock');
        if(!next)return;
        if(next===dock&&next.querySelector('.dsh-status-chip[data-status="workspace"]'))return;
        [workspaceChip,sessionChip,accessChip,versionChip,compact,toggle].forEach(el=>el?.remove());
        dock=next;
        workspaceChip=sessionChip=accessChip=versionChip=compact=toggle=null;

        workspaceChip=makeChip('workspace',icons.workspace,'Current workspace');
        sessionChip=makeChip('session',icons.session,'Active session age');
        accessChip=makeChip('access',icons.access,'Access mode');
        versionChip=makeChip('version',icons.version,'DSH desktop version');
        compact=document.createElement('span');
        compact.className='dsh-status-chip dsh-status-compact';
        compact.setAttribute('aria-label','Status bar collapsed');
        compact.innerHTML=`${icons.session}<span class="dsh-status-label">Status</span>`;
        toggle=document.createElement('button');
        toggle.type='button';
        toggle.className='dsh-status-toggle';
        toggle.innerHTML=icons.collapse;
                toggle.title='Collapse status bar';
                toggle.setAttribute('aria-label','Collapse status bar');

        [...dock.children].forEach(el=>{
                  if(el!==workspaceChip&&el!==sessionChip&&el!==accessChip&&el!==versionChip&&el!==compact&&el!==toggle){
                    dock.appendChild(el);
                  }
                });
                dock.append(workspaceChip,sessionChip,accessChip,versionChip,compact,toggle);
                setLabel(versionChip,versionText());

        try{
          if(localStorage.getItem(key)==='1'){
                      dock.setAttribute('data-statusbar-collapsed','true');
                      toggle.innerHTML=icons.expand;
                      toggle.title='Expand status bar';
                      toggle.setAttribute('aria-label','Expand status bar');
                    }
        }catch{}
        refresh();
      };

      const schedule=()=>{if(frame||disposed)return;frame=requestAnimationFrame(()=>{frame=0;mount();refresh();});};

      bodyObserver=new MutationObserver(schedule);
      bodyObserver.observe(document.body,{subtree:true,childList:true});
      mount();

      return {dispose(){
        disposed=true;
        if(frame)cancelAnimationFrame(frame);
        bodyObserver?.disconnect();
        [workspaceChip,sessionChip,accessChip,versionChip,compact,toggle].forEach(el=>el?.remove());
        dock?.removeAttribute('data-statusbarReady');
        dock?.removeAttribute('data-statusbar-collapsed');
      }};
    }
    return {apply(ctx) {
      const id='@local/dsh-shell-theme/sidebar.css';
      document.getElementById(id)?.remove();
      const style=document.createElement('style');
      style.id=id;
      style.textContent=CSS;
      document.head.appendChild(style);
      const disposeIcons=animatedIcons.mountAnimatedIcons();
            const disposeTrajectory=compactTrajectoryHeader();
            const sidebarResize=compactSidebarResize();
            const statusBar=composerStatusBar();
      const syncRowTitles=()=>{
        for(const element of document.querySelectorAll('.wtg9ga_root .GAkraW_root .wnFoaW_title')){
          if(element.scrollWidth>element.clientWidth+1)element.setAttribute('title',element.textContent||'');
          else element.removeAttribute('title');
        }
      };
      const scheduleRowTitles=()=>requestAnimationFrame(syncRowTitles);
      const renameNewChat=()=>{
        for(const button of document.querySelectorAll('.wtg9ga_root .wtg9ga_newSession')){
          const label=button.querySelector('.wtg9ga_newSessionLabel');
          if(label&&/new session/i.test(label.textContent||''))label.textContent='New Chat';
          for(const name of ['aria-label','title'])if(/new session/i.test(button.getAttribute(name)||''))button.setAttribute(name,'New Chat');
        }
      };
      renameNewChat();
            syncRowTitles();
            window.addEventListener('resize',scheduleRowTitles);
            const labelObserver=new MutationObserver(()=>{renameNewChat();sidebarResize.attach();scheduleRowTitles();});
      labelObserver.observe(document.body,{subtree:true,childList:true});
      // The native hoc slot preserves New chat and owns disposal of our wrapper.
      ctx.inject?.(['slots','sessions','workspaces','uiWorkspace','remoteAccess'],scope=>{
        const sessions=scope.get('sessions'),workspaces=scope.get('workspaces'),navigation=scope.get('uiWorkspace');
        scope.slots.inject('sidebar.session.action',()=>scope.slots.register({name:'sidebar.session.action',id:'shell-pinned-chats',order:100,inject:()=>({
          workspaces:workspaces.list,sessions:sessions.list,
          access:id=>scope.remoteAccess.source('session',id,'workspace/unpinSession'),
          open:id=>{if(!workspaces.list.getSnapshot().archivedSessionIds.includes(id))navigation.openSession(id);},
          unpin:id=>navigation.unpinSession(id)
        })},Pinned));
      });
      ctx.inject?.(['contextMenus'],scope=>{
        const menus=scope.get('contextMenus');
        if(typeof menus?.register!=='function')return;
        ctx.effect(()=>menus.register({
          id:'shell.conversation-views',target:'sessionHeader',order:900,
          resolve:()=>document.querySelector('.an3WzG_header .an3WzG_viewsMore')?[{
            id:'conversation-views',label:'Conversation views…',separatorBefore:true,
            run:()=>requestAnimationFrame(()=>document.querySelector('.an3WzG_header .an3WzG_viewsMore')?.click())
          }]:[]
        }),'shell-theme: conversation views menu');
      });
      ctx.effect(()=>()=>{ labelObserver.disconnect();sidebarResize.dispose();disposeTrajectory();disposeIcons();statusBar.dispose();style.remove();window.removeEventListener('resize',scheduleRowTitles); });
    }};
  },
});
