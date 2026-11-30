window.__ModuleLoader__.load({id:"@local/dsh-streaming-text",factory(require){const module={exports:{}};const exports=module.exports;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.js
var client_exports = {};
__export(client_exports, {
  CSS: () => CSS,
  answerFollowUps: () => answerFollowUps,
  answerSources: () => answerSources,
  createPlugin: () => createPlugin,
  draftFollowUp: () => draftFollowUp,
  mountMotion: () => mountMotion
});
module.exports = __toCommonJS(client_exports);

// src/thinking-ui.js
var ACTIVITY_CSS = `
[data-dsh-trace-enhanced] > [data-dsh-trace-original-header], [data-dsh-trace-enhanced] > [data-step-process-body] { display:none; }
[data-dsh-trace-enhanced][data-dsh-inspecting] > [data-step-process-body]:not([hidden]) { display:block; margin:8px 0 12px 22px; max-height:360px; }
[data-dsh-trace-enhanced][data-dsh-inspecting] .BE0jCW_content > :not([data-dsh-trace-detail]):not(:has([data-dsh-trace-detail])) { display:none; }
[data-dsh-trace-detail] [data-disclosure-header] { display:none; }
[data-dsh-trace-ui] { --ink:var(--dsw-alias-label-primary); --ink-2:var(--dsw-alias-label-secondary); --ink-3:var(--dsw-alias-label-tertiary); --line:var(--dsw-alias-border-l1); color:var(--ink); font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; }
.dsh-thinking { width:100%; max-width:380px; padding:2px 0; font-size:13px; line-height:1.5; }
.dsh-thinking button { font-family:inherit; }
.dsh-thinking-head { display:flex; width:fit-content; max-width:100%; align-items:center; gap:8px; padding:4px 6px; margin-inline-start:-6px; border:0; border-radius:6px; background:transparent; color:var(--ink-2); text-align:start; cursor:pointer; }
.dsh-thinking-head:hover,.dsh-thinking-row:is(button,a):hover { background:var(--dsw-alias-interactive-bg-hover); }
.dsh-thinking-head > svg:first-child { width:16px; height:16px; flex:none; }
.dsh-thinking-label { font-size:13px; font-weight:500; overflow-wrap:anywhere; }
.dsh-thinking-chevron { width:14px; height:14px; flex:none; color:var(--ink-3); transition:transform 300ms cubic-bezier(.23,1,.32,1); }
.dsh-thinking-head[aria-expanded=true] .dsh-thinking-chevron { transform:rotate(180deg); }
.dsh-thinking-reveal { display:grid; transition:grid-template-rows 400ms cubic-bezier(.23,1,.32,1),opacity 300ms; }
.dsh-thinking-clip { overflow:hidden; min-height:0; }
.dsh-thinking-rail { position:relative; margin:4px 0 0 5px; padding:4px 0 4px 16px; }
.dsh-thinking-rail::before { content:''; position:absolute; inset-block:0 4px; inset-inline-start:3px; width:1px; background:var(--line); }
.dsh-thinking-row { box-sizing:border-box; display:flex; align-items:flex-start; gap:8px; width:100%; min-height:28px; padding:4px 6px; margin:0; border:0; border-radius:6px; background:transparent; color:var(--ink); font-size:12.5px; line-height:20px; text-align:start; text-decoration:none; }
.dsh-thinking-row:is(button,a) { cursor:pointer; }
.dsh-thinking-row[aria-pressed=true] { background:var(--dsw-alias-interactive-bg-hover); }
.dsh-thinking-row > svg,.dsh-thinking-spinner,.dsh-thinking-dot { flex:none; width:14px; height:14px; margin-top:3px; color:var(--ink-3); }
.dsh-thinking-primary { min-width:0; overflow-wrap:anywhere; font-weight:500; }
.dsh-thinking-primary:not(.dsh-thinking-prose) { flex-shrink:0; max-width:45%; }
.dsh-thinking-prose { color:var(--ink-2); font-weight:400; line-height:1.65; }
.dsh-thinking-secondary { min-width:0; flex:1; margin-inline-start:auto; text-align:end; color:var(--ink-3); font-size:11.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.dsh-thinking-code { font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:11.5px; }
.dsh-thinking-dot { display:grid; place-items:center; border-radius:50%; background:var(--dsh-source-color,#3f786e); color:white; }
.dsh-thinking-dot svg { width:9px; height:9px; }
.dsh-thinking-spinner { box-sizing:border-box; border:1.5px solid var(--line); border-top-color:var(--ink-2); border-radius:50%; }
.dsh-thinking-row[data-state=error] { color:var(--dsw-alias-state-error-primary); }
.dsh-tool-result { align-items:center; min-height:38px; gap:10px; padding:6px 9px; border:1px solid var(--line); border-radius:9px; background:var(--dsw-alias-bg-layer-1); }
.dsh-tool-result:hover { background:var(--dsw-alias-interactive-bg-hover); }
.dsh-tool-result[aria-expanded=true] { border-color:var(--dsw-alias-border-l2); border-end-start-radius:5px; border-end-end-radius:5px; }
.dsh-tool-result[data-state=error] { color:var(--ink); }
.dsh-tool-state { display:grid; place-items:center; flex:none; width:20px; height:20px; border-radius:50%; color:var(--dsw-alias-label-secondary); background:var(--dsw-alias-bg-base); }
.dsh-tool-state svg { width:12px; height:12px; margin:0; }
.dsh-tool-state .dsh-thinking-spinner { width:11px; height:11px; margin:0; border-color:var(--line); border-top-color:var(--ink-2); }
.dsh-tool-result[data-state=ok] .dsh-tool-state { color:#72b8a2; }
.dsh-tool-result[data-state=error] .dsh-tool-state { color:var(--dsw-alias-state-error-primary); }
.dsh-tool-copy { display:flex; flex:1; min-width:0; align-items:baseline; gap:8px; }
.dsh-tool-title { flex:none; font-size:12px; font-weight:550; }
.dsh-tool-summary { min-width:0; overflow:hidden; color:var(--ink-3); font:11px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace; text-overflow:ellipsis; white-space:nowrap; }
.dsh-tool-result[data-state=error] .dsh-tool-summary { color:var(--dsw-alias-state-error-primary); }
.dsh-tool-chevron { width:13px; height:13px; flex:none; color:var(--ink-3); transition:transform 220ms; }
.dsh-tool-result[aria-expanded=true] .dsh-tool-chevron { transform:rotate(90deg); }
[data-dsh-inspecting] .EqXNNG_body { box-sizing:border-box; max-height:150px; margin:0 0 8px 28px; padding:10px 12px; border-radius:8px; font-size:11.5px; line-height:1.55; }
.dsh-thinking-empty { color:var(--ink-3); padding:8px 6px; font-size:12.5px; }
.dsh-thinking :focus-visible { outline:2px solid var(--dsw-focus-ring-color,var(--ink-2)); outline-offset:2px; }
@media(prefers-reduced-motion:no-preference) {
 .dsh-thinking-label[data-working] { background:linear-gradient(90deg,var(--ink-3) 35%,var(--ink) 50%,var(--ink-3) 65%); background-size:200% 100%; background-clip:text; color:transparent; animation:dsh-thinking-shimmer 1.4s linear infinite; }
 .dsh-thinking-spinner { animation:dsh-thinking-spin 700ms linear infinite; }
 .dsh-thinking-row { animation:dsh-thinking-enter 320ms cubic-bezier(.23,1,.32,1) both; }
}
@keyframes dsh-thinking-shimmer { to { background-position:-200% 0; } }
@keyframes dsh-thinking-spin { to { transform:rotate(360deg); } }
@keyframes dsh-thinking-enter { from { opacity:0; transform:translateY(4px); } to { opacity:1; transform:none; } }
@media(prefers-reduced-motion:reduce) { .dsh-thinking *, .dsh-thinking *::before { animation:none!important; transition:none!important; } }
`;
function createThinkingTrace(React) {
  const h = React.createElement;
  const svg = (path, props = {}) => h("svg", { viewBox: "0 0 24 24", width: 14, height: 14, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, ...props }, h("path", { d: path }));
  return function ThinkingTrace({ model, inspect, setNativeOpen }) {
    const [manual, setManual] = React.useState(null), [selected, setSelected] = React.useState(null);
    const previous = React.useRef(/* @__PURE__ */ new Map());
    const expanded = manual ?? model.running, bodyId = React.useId();
    React.useEffect(() => {
      const row = model.rows.find((item) => item.key === selected);
      if (row?.kind === "tool" && previous.current.get(selected) === "running" && row.state !== "running") {
        setSelected(null);
        inspect(null);
      }
      previous.current = new Map(model.rows.filter((item) => item.kind === "tool").map((item) => [item.key, item.state]));
    }, [model.rows, selected, inspect]);
    return h(
      "section",
      { className: "dsh-thinking" },
      h(
        "button",
        { type: "button", className: "dsh-thinking-head", "aria-expanded": expanded, "aria-controls": bodyId, onClick: () => {
          setManual(!expanded);
          if (expanded) {
            setSelected(null);
            setNativeOpen(false);
          }
        } },
        svg("M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z", { fill: "currentColor", strokeWidth: 0 }),
        h("span", { className: "dsh-thinking-label", "data-working": model.running || void 0, role: "status" }, model.label),
        svg("m6 9 6 6 6-6", { className: "dsh-thinking-chevron" })
      ),
      h("div", { id: bodyId, className: "dsh-thinking-reveal", inert: !expanded, "aria-hidden": !expanded, style: { gridTemplateRows: expanded ? "1fr" : "0fr", opacity: expanded ? 1 : 0 } }, h("div", { className: "dsh-thinking-clip" }, h(
        "div",
        { className: "dsh-thinking-rail" },
        model.rows.length ? model.rows.map((row, i) => {
          const icon = row.state === "running" ? h("span", { className: "dsh-thinking-spinner", "aria-label": "Running" }) : row.state === "error" ? svg("m6 6 12 12M18 6 6 18") : row.kind === "reasoning" ? null : row.kind === "search" ? h("span", { className: "dsh-thinking-dot", style: { "--dsh-source-color": ["#447dbe", "#b96b34", "#3e876e"][i % 3] } }, svg("M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18")) : svg("m5 12 4 4L19 6");
          const props = { key: row.key, className: "dsh-thinking-row", "data-state": row.state, style: { animationDelay: `${Math.min(i * 90, 270)}ms` } };
          if (row.kind === "tool") {
            const status = row.state === "running" ? "Running" : row.state === "error" ? "Failed" : row.state === "cancelled" ? "Cancelled" : "Completed";
            const toolIcon = row.state === "running" ? icon : row.state === "error" ? svg("M12 8v4m0 4h.01M10.3 3.9 2.7 17a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z") : svg("m5 12 4 4L19 6");
            const content = [h("span", { className: "dsh-tool-state", title: status, "aria-label": status }, toolIcon), h("span", { className: "dsh-tool-copy" }, h("span", { className: "dsh-tool-title" }, row.primary), h("span", { className: "dsh-tool-summary", title: row.secondary || status }, row.secondary || status)), row.inspectable && svg("m9 18 6-6-6-6", { className: "dsh-tool-chevron" })];
            if (row.inspectable) return h("button", { ...props, className: "dsh-thinking-row dsh-tool-result", "data-state": row.state, type: "button", "aria-expanded": selected === row.key, "aria-label": `${row.primary}, ${status}${row.secondary ? `. ${row.secondary}` : ""}`, onClick: () => {
              const next = selected !== row.key;
              setSelected(next ? row.key : null);
              inspect(next ? row.key : null);
            } }, ...content);
            return h("div", { ...props, className: "dsh-thinking-row dsh-tool-result" }, ...content);
          }
          const contents = [icon, h("span", { className: `dsh-thinking-primary${row.kind === "reasoning" ? " dsh-thinking-prose" : ""}` }, row.primary), row.secondary && h("span", { title: row.secondary, className: `dsh-thinking-secondary${row.kind === "coding" ? " dsh-thinking-code" : ""}` }, row.secondary)];
          if (row.inspectable) return h("button", { ...props, type: "button", "aria-pressed": row.actionOnly ? void 0 : selected === row.key, "aria-label": row.state === "error" ? `${row.primary}: failed. ${row.secondary ?? ""}` : void 0, onClick: () => {
            if (row.actionOnly) {
              inspect(row.key);
              return;
            }
            const next = selected !== row.key;
            setSelected(next ? row.key : null);
            inspect(next ? row.key : null);
          } }, ...contents);
          if (row.href) return h("a", { ...props, href: row.href, target: "_blank", rel: "noopener noreferrer" }, ...contents);
          return h("div", props, ...contents);
        }) : h("div", { className: "dsh-thinking-empty" }, model.running ? "Waiting for activity\u2026" : "No additional activity details.")
      )))
    );
  };
}
function mountThinkingTraces(React, createRoot, doc = document) {
  const ThinkingTrace = createThinkingTrace(React), mounted = /* @__PURE__ */ new Map(), ids = /* @__PURE__ */ new WeakMap();
  let seq = 0, frame = 0;
  const key = (node) => {
    if (!ids.has(node)) ids.set(node, `trace-${++seq}`);
    return ids.get(node);
  };
  function scan() {
    frame = 0;
    for (const [group, entry] of mounted) if (!group.isConnected) {
      entry.root.unmount();
      mounted.delete(group);
    }
    for (const group of doc.querySelectorAll(".BE0jCW_root[data-step-process]")) {
      const nativeHeader = group.querySelector(".BE0jCW_title"), content = group.querySelector(".BE0jCW_content");
      if (!nativeHeader || !content) continue;
      let entry = mounted.get(group);
      if (!entry) {
        const container = doc.createElement("div");
        container.dataset.dshTraceUi = "";
        group.insertBefore(container, group.firstChild);
        nativeHeader.parentElement.setAttribute("data-dsh-trace-original-header", "");
        entry = { container, root: createRoot(container), signature: "", rows: /* @__PURE__ */ new Map(), previews: /* @__PURE__ */ new WeakMap() };
        mounted.set(group, entry);
      }
      const rows = [];
      entry.rows.clear();
      for (const node of content.querySelectorAll("[data-variant][data-state]")) {
        if (node.parentElement.closest("[data-variant][data-state]")) continue;
        const header = node.querySelector("[data-disclosure-header]") ?? node;
        const title = header.querySelector('[class*="_title"]'), summary = header.querySelector('[class*="_summary"]');
        const trigger = header.matches("button") ? header : header.querySelector("button");
        let primary = (title?.textContent ?? header.textContent ?? "").trim();
        if (!primary) continue;
        const kind = node.dataset.variant === "think" ? "reasoning" : node.matches(".EqXNNG_root") ? "tool" : /search|fetch|web/i.test(node.dataset.variant + " " + primary) ? "search" : "coding";
        const actionLink = header.querySelector("a[href]");
        const id = key(node);
        entry.rows.set(id, { node, trigger, actionLink });
        let secondary = summary?.textContent?.trim() || void 0;
        if (kind === "reasoning") {
          const prose = secondary || entry.previews.get(node) || node.querySelector(".VJlF5q_thinkBody")?.textContent?.trim().split(/\n/)[0];
          if (prose) {
            entry.previews.set(node, prose);
            primary = prose;
            secondary = void 0;
          }
        }
        rows.push({ key: id, primary, secondary, kind, state: node.dataset.state, inspectable: !!trigger?.hasAttribute("aria-expanded") || !!actionLink, actionOnly: !trigger?.hasAttribute("aria-expanded") && !!actionLink });
      }
      for (const link of content.querySelectorAll("a[href]")) {
        if (link.closest("[data-variant]")) continue;
        try {
          const url = new URL(link.href);
          if (/^https?:$/.test(url.protocol)) rows.push({ key: key(link), primary: link.textContent.trim() || url.hostname, secondary: url.hostname, kind: "search", state: "ok", href: url.href });
        } catch {
        }
      }
      const running = content.querySelector("[data-state=running]") !== null || nativeHeader.querySelector("[data-shimmer-active=true],[data-qa-running=true]") !== null;
      const model = { label: nativeHeader.textContent.trim() || (running ? "Thinking" : "Completed"), running, rows };
      const signature = JSON.stringify(model);
      if (signature === entry.signature) continue;
      entry.signature = signature;
      const clear = () => {
        group.removeAttribute("data-dsh-inspecting");
        for (const n of group.querySelectorAll("[data-dsh-trace-detail]")) n.removeAttribute("data-dsh-trace-detail");
      };
      const setNativeOpen = (open) => {
        if (nativeHeader.getAttribute("aria-expanded") === "true" !== open) nativeHeader.click();
        if (!open) clear();
      };
      entry.root.render(React.createElement(ThinkingTrace, { model, setNativeOpen, inspect: (id) => {
        clear();
        if (!id) return;
        const row = entry.rows.get(id);
        if (!row) return;
        if (!row.trigger?.hasAttribute("aria-expanded") && row.actionLink) {
          row.actionLink.click();
          return;
        }
        setNativeOpen(true);
        row.node.setAttribute("data-dsh-trace-detail", "");
        group.setAttribute("data-dsh-inspecting", "");
        if (row.trigger?.getAttribute("aria-expanded") === "false") row.trigger.click();
      } }));
      group.setAttribute("data-dsh-trace-enhanced", "");
    }
  }
  const observer = new MutationObserver((records) => {
    if (records.every((r) => (r.target.nodeType === 1 ? r.target : r.target.parentElement)?.closest("[data-dsh-trace-ui]"))) return;
    if (!frame) frame = doc.defaultView.requestAnimationFrame(scan);
  });
  observer.observe(doc.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["data-state", "aria-expanded", "data-process-activity", "data-shimmer-active"] });
  scan();
  return () => {
    observer.disconnect();
    doc.defaultView.cancelAnimationFrame(frame);
    for (const [group, entry] of mounted) {
      entry.root.unmount();
      entry.container.remove();
      group.removeAttribute("data-dsh-trace-enhanced");
      group.removeAttribute("data-dsh-inspecting");
      group.querySelector("[data-dsh-trace-original-header]")?.removeAttribute("data-dsh-trace-original-header");
      for (const n of group.querySelectorAll("[data-dsh-trace-detail]")) n.removeAttribute("data-dsh-trace-detail");
    }
    mounted.clear();
  };
}

// src/answer-ui.js
var ANSWER_CSS = `
.xMeOpW_root { font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; font-size:13px; line-height:1.65; }
.xMeOpW_body { --dsh-assistant-block-gap:14px; }
.dsh-answer-tail[data-turn-tail] { display:flex; flex-direction:column; align-items:stretch; gap:8px; min-width:0; }
.dsh-answer-tail .dsh-answer-pass { display:contents; }
.dsh-answer-tail .dsh-stream-tools { order:2; display:flex; flex-direction:column; width:100%; min-width:0; }
.dsh-answer-tail[data-turn-tail] > ._1KfHza_actions { margin:8px 0 0 -4px; gap:2px; }
.dsh-answer-tail > ._1KfHza_actions { order:1; align-self:flex-start; }
.dsh-answer-tail ._1KfHza_action { width:20px; height:20px; padding:3px; border-radius:5px; color:var(--dsw-alias-label-tertiary); }
.dsh-answer-tail :is(._1KfHza_action,.Hyy-Wa_action) svg { width:11px; height:11px; }
.dsh-stream-tools { color:var(--dsw-alias-label-primary); font:13px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; min-width:0; }
.dsh-stream-tools button { font-family:inherit; }
.dsh-source-toggle { order:2; align-self:flex-start; display:flex; align-items:center; gap:6px; min-height:24px; padding:2px 4px; margin-top:8px; border:0; border-radius:6px; background:transparent; color:var(--dsw-alias-label-secondary); font-size:12px; cursor:pointer; }
.dsh-source-toggle:hover,.dsh-stream-follow:hover,.dsh-stream-sources a:hover { background:var(--dsw-alias-interactive-bg-hover); }
.dsh-source-stack { display:flex; padding-inline-start:3px; }
.dsh-source-avatar { display:grid; place-items:center; flex:none; width:16px; height:16px; border-radius:4px; color:white; background:var(--source-color,#488273); }
.dsh-source-avatar svg { width:10px; height:10px; }
.dsh-source-stack .dsh-source-avatar { width:14px; height:14px; margin-inline-start:-3px; border-radius:50%; box-shadow:0 0 0 1.5px var(--dsw-alias-bg-base); }
.dsh-stream-sources-reveal { order:3; display:grid; transition:grid-template-rows 300ms cubic-bezier(.23,1,.32,1),opacity 300ms; }
.dsh-stream-sources-clip { overflow:hidden; min-height:0; }
.dsh-stream-sources { display:flex; flex-direction:column; margin-top:6px; border-radius:10px; padding:4px; background:var(--dsw-alias-bg-layer-1); box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l1); }
.dsh-stream-sources a { display:flex; align-items:center; gap:8px; border-radius:6px; padding:4px 6px; color:var(--dsw-alias-label-secondary); text-decoration:none; font-size:12px; min-width:0; }
.dsh-source-name { min-width:0; overflow-wrap:anywhere; }
.dsh-stream-sources a:hover .dsh-source-name { text-decoration:underline; text-underline-offset:3px; }
.dsh-stream-domain { margin-inline-start:auto; font:10.5px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace; color:var(--dsw-alias-label-tertiary); overflow-wrap:anywhere; }
.dsh-stream-followups { order:1; display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-top:12px; padding-top:10px; border-top:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent); }
.dsh-stream-heading { width:100%; margin:0 0 2px; font-size:11px; font-weight:500; color:var(--dsw-alias-label-tertiary); }
.dsh-stream-follow { display:inline-flex; align-items:center; gap:7px; max-width:100%; min-height:32px; padding:5px 10px; border:0; border-radius:10px; background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 44%,transparent); color:var(--dsw-alias-label-secondary); text-align:start; font-size:12px; line-height:18px; cursor:pointer; backdrop-filter:blur(12px); }
.dsh-stream-follow:focus-visible { outline:2px solid var(--dsw-focus-ring-color,currentColor); outline-offset:2px; }
.dsh-stream-follow svg { width:11px; height:11px; flex:none; color:var(--dsw-alias-label-tertiary); }
.dsh-stream-tools :focus-visible { outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-label-secondary)); outline-offset:2px; }
.dsh-stream-status:empty { display:none; }
.dsh-stream-status { order:4; margin:6px 0 0; color:var(--dsw-alias-label-secondary); font-size:12px; }
.K5rwea_root .K5rwea_presented:not([data-single="true"]) { grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr)); }
.K5rwea_root .K5rwea_file, .K5rwea_root .K5rwea_fileIcon, .K5rwea_root .K5rwea_actions, .K5rwea_root .K5rwea_actions :is(button,span,div):not(:focus-visible) { border:0; box-shadow:none; }
.K5rwea_root .K5rwea_cardPreview:focus-visible, .K5rwea_root .K5rwea_actions button:focus-visible { outline:2px solid var(--dsw-focus-ring-color,currentColor); outline-offset:-2px; }
.xMeOpW_body a[data-dsh-source-chip] { display:inline-flex; align-items:center; gap:4px; vertical-align:middle; padding:0 3px; margin-inline-end:4px; min-height:18px; max-width:100%; border-radius:5px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); font:10.5px/18px ui-monospace,SFMono-Regular,Consolas,monospace; font-weight:400; box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l1); text-decoration:none; }
.xMeOpW_body a[data-dsh-source-chip] svg { display:none; }
.xMeOpW_body a[data-dsh-source-chip]::before { content:''; width:12px; height:12px; border-radius:3px; background:#488273; mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Ccircle cx='8' cy='8' r='6' fill='none' stroke='black' stroke-width='1.5'/%3E%3Cpath d='M2 8h12M8 2a12 12 0 0 0 0 12A12 12 0 0 0 8 2' fill='none' stroke='black' stroke-width='1.5'/%3E%3C/svg%3E") center/contain no-repeat; }
.xMeOpW_root[data-streaming] > .xMeOpW_body::after { content:''; display:inline-block; width:2px; height:12px; background:currentColor; border-radius:2px; }
::highlight(dsh-stream-reveal) { color:transparent; }
.dsh-stream-word { position:fixed; pointer-events:none; user-select:none; white-space:pre; margin:0; padding:0; border:0; z-index:20; }
@media(prefers-reduced-motion:no-preference) {
 .dsh-stream-follow { animation:dsh-answer-follow 350ms cubic-bezier(.23,1,.32,1) both; }
 .xMeOpW_body a[data-dsh-source-chip] { animation:dsh-answer-pop 250ms cubic-bezier(.23,1,.32,1) both; }
}
@keyframes dsh-answer-follow { from { opacity:0; transform:translateY(4px); } to { opacity:1; transform:none; } }
@keyframes dsh-answer-pop { from { opacity:0; transform:scale(.94); } to { opacity:1; transform:none; } }
@media(max-width:540px) { .dsh-stream-sources a { flex-wrap:wrap; } .dsh-stream-domain { max-width:100%; }  }
@media(prefers-reduced-motion:reduce) { .dsh-stream-tools *, .dsh-stream-tools *::before { animation:none!important; transition:none!important; } }
`;
function createAnswerFooter(React) {
  const h = React.createElement;
  const colors = ["#488273", "#447dbe", "#b96b34"];
  const avatar = (source, index) => h("span", { className: "dsh-source-avatar", style: { "--source-color": colors[index % colors.length] }, "aria-hidden": true }, h("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.4 }, h("circle", { cx: 8, cy: 8, r: 6 }), h("path", { d: "M2 8h12M8 2a12 12 0 0 0 0 12A12 12 0 0 0 8 2" })));
  return function AnswerFooter({ sources, followUps, draft }) {
    const [open, setOpen] = React.useState(false), [status, setStatus] = React.useState("");
    const ref = React.useRef(null), id = React.useId();
    React.useLayoutEffect(() => {
      const tail = ref.current?.closest("[data-turn-tail]");
      if (!tail) return;
      const wrappers = [];
      for (let node = ref.current.parentElement; node && node !== tail; node = node.parentElement) {
        if (!node.classList.contains("dsh-answer-pass")) {
          node.classList.add("dsh-answer-pass");
          wrappers.push(node);
        }
      }
      tail.classList.add("dsh-answer-tail");
      return () => {
        tail.classList.remove("dsh-answer-tail");
        for (const node of wrappers) node.classList.remove("dsh-answer-pass");
      };
    }, []);
    return h(
      "div",
      { className: "dsh-stream-tools", ref },
      sources.length > 0 && h("button", { type: "button", className: "dsh-source-toggle", "aria-expanded": open, "aria-controls": id, onClick: () => setOpen((v) => !v) }, h("span", { className: "dsh-source-stack" }, sources.slice(0, 3).map((s, i) => h(React.Fragment, { key: s.href }, avatar(s, i)))), h("span", null, `${sources.length} ${sources.length === 1 ? "source" : "sources"}`)),
      sources.length > 0 && h("div", { id, className: "dsh-stream-sources-reveal", inert: !open, "aria-hidden": !open, style: { gridTemplateRows: open ? "1fr" : "0fr", opacity: open ? 1 : 0 } }, h("div", { className: "dsh-stream-sources-clip" }, h("div", { className: "dsh-stream-sources" }, sources.map((source, i) => h("a", { key: source.href, href: source.href, target: "_blank", rel: "noopener noreferrer" }, avatar(source, i), h("span", { className: "dsh-source-name" }, source.name), h("span", { className: "dsh-stream-domain" }, source.domain)))))),
      followUps.length > 0 && h("div", { className: "dsh-stream-followups" }, h("p", { className: "dsh-stream-heading" }, "Follow-ups"), followUps.map((prompt, i) => h("button", { key: prompt, type: "button", className: "dsh-stream-follow", style: { animationDelay: `${i * 90}ms` }, onClick: () => {
        try {
          draft(prompt);
          setStatus("Added to your composer. Review and send.");
        } catch (error) {
          setStatus(error.message);
        }
      } }, h("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true }, h("path", { d: "m9 10-5 5 5 5M20 4v7a4 4 0 0 1-4 4H4" })), prompt))),
      h("p", { className: "dsh-stream-status", role: "status" }, status)
    );
  };
}

// src/word-reveal.js
function mountWordReveal(doc = document) {
  const win = doc.defaultView;
  if (!win.CSS?.highlights || !win.Highlight) return () => {
  };
  const reduced = win.matchMedia("(prefers-reduced-motion: reduce)"), highlight = new win.Highlight(), active = /* @__PURE__ */ new Set();
  win.CSS.highlights.set("dsh-stream-reveal", highlight);
  const finish = (entry) => {
    entry.animation?.cancel();
    highlight.delete(entry.range);
    entry.span.remove();
    active.delete(entry);
  };
  const clear = () => {
    for (const entry of [...active]) finish(entry);
  };
  function reveal(node, start) {
    const parent = node.parentElement, root = parent?.closest(".xMeOpW_root[data-streaming]");
    if (!root || reduced.matches || parent.closest("pre,code,a,[data-dsh-trace-ui],[data-chat-group-part=reasoning],[data-turn-process-inline],.VJlF5q_root")) return;
    for (const entry of [...active]) if (entry.node === node) finish(entry);
    let count = 0;
    for (const match of node.data.slice(start).matchAll(/\S+/g)) {
      if (++count > 40 || active.size >= 80) break;
      const range = doc.createRange();
      range.setStart(node, start + match.index);
      range.setEnd(node, start + match.index + match[0].length);
      const rect = range.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const style = win.getComputedStyle(parent), span = doc.createElement("span");
      span.className = "dsh-stream-word";
      span.setAttribute("aria-hidden", "true");
      span.textContent = match[0];
      Object.assign(span.style, { left: `${rect.left}px`, top: `${rect.top}px`, font: style.font, fontSize: style.fontSize, fontFamily: style.fontFamily, fontWeight: style.fontWeight, letterSpacing: style.letterSpacing, lineHeight: `${rect.height}px`, color: style.color });
      doc.body.append(span);
      highlight.add(range);
      const entry = { node, range, span, animation: span.animate([{ filter: "blur(3px)", opacity: 0 }, { filter: "blur(0px)", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.23,1,.32,1)" }) };
      active.add(entry);
      entry.animation.finished.then(() => finish(entry), () => {
      });
    }
  }
  const observer = new MutationObserver((records) => {
    const pending = /* @__PURE__ */ new Map();
    for (const record of records) {
      if (record.type === "characterData") {
        const old = record.oldValue ?? "", now = record.target.data;
        if (now.startsWith(old)) pending.set(record.target, Math.min(pending.get(record.target) ?? old.length, old.length));
      } else for (const added of record.addedNodes) {
        if (added.nodeType === 3) pending.set(added, 0);
        else if (added.nodeType === 1 && !added.matches(".dsh-stream-word,[data-dsh-trace-ui]")) {
          const walker = doc.createTreeWalker(added, win.NodeFilter.SHOW_TEXT);
          let node;
          while (node = walker.nextNode()) pending.set(node, 0);
        }
      }
    }
    for (const [node, start] of pending) if (node.isConnected) reveal(node, start);
  });
  observer.observe(doc.body, { subtree: true, childList: true, characterData: true, characterDataOldValue: true });
  win.addEventListener("scroll", clear, true);
  win.addEventListener("resize", clear);
  reduced.addEventListener("change", clear);
  return () => {
    observer.disconnect();
    clear();
    win.CSS.highlights.delete("dsh-stream-reveal");
    win.removeEventListener("scroll", clear, true);
    win.removeEventListener("resize", clear);
    reduced.removeEventListener("change", clear);
  };
}

// src/client.js
function draftFollowUp(ctx, sessionId, prompt) {
  const binding = ctx.sessions.binding(sessionId);
  const scope = binding?.ctx;
  const input = scope?.get("conversation")?.input;
  if (!input || input.requestDraftInitialization(binding, { prompt, whenDraftExists: "append" }) !== "applied") {
    throw new Error("The composer is busy. Try again in a moment.");
  }
  input.for(scope).focus();
}
var CSS = ACTIVITY_CSS + ANSWER_CSS;
function mountMotion(doc = document) {
  const chips = /* @__PURE__ */ new Set();
  let frame = 0;
  const scan = () => {
    frame = 0;
    for (const a of chips) if (!a.isConnected) {
      a.removeAttribute("data-dsh-source-chip");
      chips.delete(a);
    }
    for (const a of doc.querySelectorAll(".xMeOpW_body a[href]")) {
      if (a.closest('pre,code,[data-chat-group-part="reasoning"],[data-turn-process-inline]') || a.hasAttribute("data-dsh-source-chip")) continue;
      try {
        const url = new URL(a.href);
        if (/^https?:$/.test(url.protocol) && a.textContent.trim() && !a.querySelector("img,video,audio") && a.textContent.trim().length <= 120) {
          a.setAttribute("data-dsh-source-chip", "");
          chips.add(a);
        }
      } catch {
      }
    }
  };
  const observer = new MutationObserver(() => {
    if (!frame) frame = doc.defaultView.requestAnimationFrame(scan);
  });
  observer.observe(doc.body, { subtree: true, childList: true });
  scan();
  const disposeWords = mountWordReveal(doc);
  return () => {
    observer.disconnect();
    doc.defaultView.cancelAnimationFrame(frame);
    disposeWords();
    for (const a of chips) a.removeAttribute("data-dsh-source-chip");
    chips.clear();
  };
}
function answerSources(text) {
  const prose = text.replace(/^\s*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\s*\1\s*$/gm, "").replace(/`+[^`]*`+/g, "").replace(/!\[[^\]]*\]\([^\n]*?\)/g, "");
  const unique = /* @__PURE__ */ new Map();
  const labels = new Map([...prose.matchAll(/\[([^\]]+)\]\((https?:\/\/[^\s]+?)\)(?=\s|[.,;:]|$)/g)].map((match) => [match[2], match[1]]));
  for (const match of prose.matchAll(/https?:\/\/[^\s<>"\]]+/g)) {
    let href = match[0].replace(/[.,;:!?]+$/, "");
    while (href.endsWith(")") && (href.match(/\)/g)?.length ?? 0) > (href.match(/\(/g)?.length ?? 0)) href = href.slice(0, -1);
    try {
      const url = new URL(href);
      if (!url.username && !url.password && !unique.has(url.href)) unique.set(url.href, { href: url.href, name: labels.get(href) ?? (url.pathname === "/" ? url.hostname : decodeURI(url.pathname).replace(/^\//, "")), domain: url.hostname });
    } catch {
    }
  }
  return [...unique.values()];
}
function answerFollowUps(text) {
  const clean = text.replace(/```[\s\S]*?```/g, " ").replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[[^\]]*\]\([^)]*\)/g, " ").replace(/https?:\/\/\S+/g, " ").replace(/[`*_#>]/g, " ").replace(/\s+/g, " ").trim();
  const files = [...new Set([...text.matchAll(/\b(?:[A-Za-z0-9_-]+[ ]+){0,5}[A-Za-z0-9_-]+\.(?:pbip|pbix|png|jpe?g|pdf|xlsx?|csv|docx?|pptx?)\b/gi)].map((m) => m[0].trim().replace(/^(?:Saved|Created|Rendered|Exported|with|and)\s+/i, "")))].slice(0, 2);
  if (files.length > 1) return [`Compare ${files[0]} and ${files[1]}`, `What should I check in ${files[0]}?`];
  if (files.length) return [`What should I check in ${files[0]}?`, `Summarize the key findings from ${files[0]}`];
  const topic = clean.match(/(?:about|for|of|in) ([A-Za-z][A-Za-z0-9 -]{4,45})/i)?.[1]?.trim().replace(/[.,;:].*$/, "");
  if (topic) return [`Explain the key point about ${topic}`, `What should I verify about ${topic}?`];
  return [];
}
function createPlugin(require2) {
  const React = require2("react"), h = React.createElement;
  const { createRoot } = require2("react-dom/client");
  const AnswerFooter = createAnswerFooter(React);
  function Footer({ turn, useChat, draft }) {
    const closing = useChat((snapshot) => snapshot.timeline.turns.get(turn.turn)?.data.get("turn-tail")?.closing);
    const text = closing?.blocks?.filter((b) => b.kind === "text").map((b) => b.text).join("\n") ?? "";
    const sources = React.useMemo(() => answerSources(text), [text]);
    if (!closing || !text.trim() || turn.status !== "closed") return null;
    return h(AnswerFooter, { sources, followUps: answerFollowUps(text), draft });
  }
  return { inject: ["slots", "sessions"], apply(ctx) {
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.append(style);
    const disposeMotion = mountMotion(), disposeTraces = mountThinkingTraces(React, createRoot);
    ctx.slots.inject("conversation.chat.turnTail", () => ctx.slots.register({ name: "conversation.chat.turnTail", id: "streaming-text", order: 100, inject: (sessionId) => ({ draft: (prompt) => draftFollowUp(ctx, sessionId, prompt) }) }, Footer));
    ctx.effect(() => () => {
      disposeMotion();
      disposeTraces();
      style.remove();
    });
  } };
}

return module.exports.createPlugin(require);}});
