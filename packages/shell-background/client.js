window.__ModuleLoader__.load({id:'@local/dsh-shell-background',factory(require) {
  const React = require('react');
  const {createElement: h, useEffect, useState} = React;
  const id = 'shell-background';
  const formats = {
    png:'image/png', apng:'image/apng', jpg:'image/jpeg', jpeg:'image/jpeg', gif:'image/gif',
    webp:'image/webp', avif:'image/avif', bmp:'image/bmp', ico:'image/x-icon',
    mp4:'video/mp4', m4v:'video/mp4', webm:'video/webm', ogv:'video/ogg',
  };
  const defaults = {mode:'default', color:'#252e35', fit:'cover', dim:30, blur:0, x:50, y:50, zoom:100, sidebarOpacity:24, contentOpacity:38};
  const css = `
    @media (prefers-reduced-transparency: no-preference) and (forced-colors: none) {
      html .mP3x-q_frame[data-dsh-wallpaper] { isolation:isolate; background:var(--dsw-alias-bg-base) !important }
      html .mP3x-q_frame[data-dsh-wallpaper]::before,
      html .mP3x-q_frame[data-dsh-wallpaper] .mP3x-q_centerCol,
      html .mP3x-q_frame[data-dsh-wallpaper]:not([data-sidebar-drawer]) .mP3x-q_sidebarCol {
        background:transparent !important;
      }
      .mP3x-q_frame[data-dsh-wallpaper] .mP3x-q_mainPanel[data-global-panel] {
        background:color-mix(in srgb, var(--dsw-alias-bg-base) 76%, transparent);
      }
      html .mP3x-q_frame[data-dsh-wallpaper]:not([data-sidebar-drawer]) .wtg9ga_root:not([role=dialog]) {
        background:color-mix(in srgb,var(--dsw-specific-sidebar-fill, Canvas) var(--dsh-wallpaper-sidebar),transparent) !important;
      }
      html .mP3x-q_frame[data-dsh-wallpaper] .an3WzG_root,
      html .mP3x-q_frame[data-dsh-wallpaper] .mP3x-q_mainPanel[data-global-panel] {
        background:color-mix(in srgb,var(--dsw-alias-bg-base, Canvas) var(--dsh-wallpaper-content),transparent) !important;
      }
      .dsh-wallpaper { display:block }
    }
    .dsh-wallpaper { position:absolute; inset:0; z-index:-1; overflow:hidden; pointer-events:none }
    .dsh-wallpaper::after { content:''; position:absolute; inset:0; background:rgb(0 0 0 / var(--dsh-wallpaper-dim,0%)) }
    @media (prefers-reduced-transparency: reduce), (forced-colors: active) {
      .dsh-wallpaper { display:none }
    }
    .dsh-background-panel { overflow:auto; min-height:0; padding:clamp(12px,4vw,40px); color-scheme:dark }
    .dsh-background-settings {
      --panel:#181818; --field:#222; --hover:#2c2c2c; --stroke:#ffffff1a;
      --secondary:#a3a3a3; --accent:#dfc09e;
      box-sizing:border-box; width:100%; max-width:520px; padding:clamp(16px,4vw,24px);
      border-radius:16px; background:var(--panel); color:#f2f2f2;
      display:grid; gap:20px; font-size:14px; container-type:inline-size;
    }
    .dsh-background-settings :is(h1,h2,p) { margin:0 }
    .dsh-background-settings h1 { font-size:20px; line-height:1.35; font-weight:650 }
    .dsh-background-settings h2 { font-size:13px; font-weight:650 }
    .dsh-bg-header,.dsh-bg-media,.dsh-bg-footer { display:flex; align-items:center; gap:12px; min-width:0 }
    .dsh-bg-header p,.dsh-bg-meta,.dsh-bg-live { color:var(--secondary); font-size:12px; line-height:1.45 }
    .dsh-bg-symbol,.dsh-bg-thumb { display:grid; place-items:center; flex:none; background:var(--hover); color:var(--accent); border-radius:8px }
    .dsh-bg-symbol { width:40px; height:40px }
    .dsh-bg-thumb { position:relative; width:56px; height:56px; overflow:hidden }
    .dsh-bg-thumb img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover }
    .dsh-bg-media { padding:10px; background:var(--field); border-radius:10px }
    .dsh-bg-media-text { flex:1; min-width:0; display:grid; gap:4px }
    .dsh-bg-file-name { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:13px; font-weight:600 }
    .dsh-bg-row { display:grid; grid-template-columns:minmax(108px,1fr) minmax(0,1.65fr); gap:12px; align-items:center; font-size:13px }
    .dsh-background-settings :is(button,select,input) { font:inherit; color:inherit }
    .dsh-background-settings :is(button,select,input[type=color]) {
      box-sizing:border-box; min-height:40px; border-radius:8px;
      background:var(--field); border:1px solid var(--stroke); transition:background-color 160ms;
    }
    .dsh-background-settings button { display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:0 10px; cursor:pointer }
    .dsh-background-settings button:hover:not(:disabled), .dsh-background-settings select:hover:not(:disabled) { background-color:var(--hover) }
    .dsh-background-settings :disabled { opacity:.5; cursor:default }
    .dsh-background-settings :focus-visible { outline:2px solid var(--accent); outline-offset:3px }
    .dsh-bg-select { position:relative; min-width:0 }
    .dsh-bg-select select { appearance:none; width:100%; padding:0 36px 0 12px }
    .dsh-bg-select svg { position:absolute; right:12px; top:12px; pointer-events:none; color:var(--secondary) }
    .dsh-bg-adjustments { display:grid; gap:12px; border-top:1px solid var(--stroke); padding-top:18px }
    .dsh-bg-range { display:grid; gap:4px }
    .dsh-bg-range-label { display:flex; justify-content:space-between; font-size:13px }
    .dsh-bg-range-label span:last-child { color:var(--accent); font-variant-numeric:tabular-nums }
    .dsh-bg-range input {
      appearance:none; width:100%; height:24px; margin:0; cursor:pointer; border:0;
      background:linear-gradient(to right,var(--accent) var(--fill),#393939 var(--fill)) center / 100% 4px no-repeat;
    }
    .dsh-bg-range input::-webkit-slider-thumb { appearance:none; width:14px; height:14px; border:0; border-radius:50%; background:var(--accent) }
    .dsh-bg-range input::-moz-range-thumb { width:14px; height:14px; border:0; border-radius:50%; background:var(--accent) }
    .dsh-bg-footer { justify-content:space-between; flex-wrap:wrap; border-top:1px solid var(--stroke); padding-top:14px }
    .dsh-background-settings .dsh-bg-reset { background:transparent; border-color:transparent; color:var(--secondary); font-size:13px }
    .dsh-bg-group { display:grid; gap:12px; border-top:1px solid var(--stroke); padding-top:18px }
    .dsh-bg-preset-actions { display:flex; flex-wrap:wrap; gap:8px }
    .dsh-bg-preset-actions input { flex:1; min-width:0; width:130px; border:1px solid var(--stroke);
      border-radius:8px; padding:8px 10px; background:var(--field) }
    .dsh-bg-error { color:#ffb4a9; font-size:13px }
    @container (max-width:340px) {
      .dsh-bg-row { grid-template-columns:1fr; gap:6px }
      .dsh-bg-media { gap:8px }
    }
    @media (prefers-reduced-motion:reduce) { .dsh-background-settings * { transition:none !important } .dsh-bg-thumb img[data-animated] { display:none } }
  `;

  function transaction(mode, operation) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('dsh-shell-background', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('settings');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('settings', mode);
        const request = operation(tx.objectStore('settings'));
        tx.oncomplete = () => { db.close(); resolve(request.result); };
        tx.onabort = () => { db.close(); reject(tx.error || request.error); };
      };
    });
  }

  async function isAnimated(file) {
    const type = file.type;
    if (type.startsWith('video/') || type === 'image/gif' || type === 'image/apng') return true;
    if (type === 'image/webp') {
      const header = new Uint8Array(await file.slice(0, 21).arrayBuffer());
      return header[12] === 86 && header[15] === 88 && !!(header[20] & 2);
    }
    if (type === 'image/avif') {
      return (await file.slice(0, 128).text()).includes('avis');
    }
    if (type !== 'image/png') return false;
    const header = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    for (let offset = 8; offset + 8 <= header.byteLength;) {
      const chunk = header.getUint32(offset + 4);
      if (chunk === 0x6163544c) return true; // acTL
      if (chunk === 0x49444154) return false; // IDAT
      offset += 12 + header.getUint32(offset);
    }
    return true; // The animation marker may follow large metadata chunks.
  }

  async function loadSettings() {
    const saved = await transaction('readonly', store => store.get('background'));
    if (saved) return saved;
    let old;
    try { old = JSON.parse(localStorage.getItem('sina-workspace-background')); }
    catch { return defaults; }
    if (!old || !['image','color'].includes(old.mode)) return defaults;
    const imported = {...defaults,
      color:/^#[0-9a-f]{6}$/i.test(old.color) ? old.color : defaults.color,
      dim:Number.isFinite(old.dim) ? Math.max(0,Math.min(85,old.dim)) : defaults.dim,
      blur:Number.isFinite(old.blur) ? Math.max(0,Math.min(24,old.blur)) : defaults.blur,
      fit:['contain','auto'].includes(old.fit) ? old.fit : defaults.fit};
    if (old.mode === 'color') return {...imported,mode:'color'};
    const image = /^data:(image\/(?:png|jpeg|webp));base64,([a-z0-9+/=]+)$/i.exec(old.image);
    if (!image) return defaults;
    const file = new Blob([Uint8Array.from(atob(image[2]),character=>character.charCodeAt(0))],{type:image[1]});
    return {...imported,mode:'media',file,name:'Previous Sina background',animated:await isAnimated(file)};
  }

  async function validate(file, type) {
    const video = type.startsWith('video/');
    const media = document.createElement(video ? 'video' : 'img');
    const url = URL.createObjectURL(file);
    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('The media took too long to decode.')), 8000);
        media[video ? 'onloadeddata' : 'onload'] = () => { clearTimeout(timer); resolve(); };
        media.onerror = () => { clearTimeout(timer); reject(new Error('DSH could not decode that file. Try a different format or codec.')); };
        if (video) media.preload = 'auto';
        media.src = url;
      });
    } finally {
      media.removeAttribute('src');
      if (video) media.load();
      URL.revokeObjectURL(url);
    }
  }

  function apply(ctx) {
    let settings = defaults, manualSettings = defaults;
    let frame, layer, media, mediaBlob, url;
    let disposed = false;
    const listeners = new Set();
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const hidden = matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
    let loadError = '';
    const notify = () => listeners.forEach(listener => listener(settings));
    const detach = () => {
      if (media?.tagName === 'VIDEO') media.pause();
      media?.remove();
      media = mediaBlob = undefined;
      if (url) URL.revokeObjectURL(url);
      url = undefined;
      layer?.remove();
      frame?.removeAttribute('data-dsh-wallpaper');
      frame?.style.removeProperty('--dsh-wallpaper-sidebar');
      frame?.style.removeProperty('--dsh-wallpaper-content');
      frame = layer = undefined;
    };

    function paint() {
      if (disposed) return;
      const target = document.querySelector('.mP3x-q_frame');
      if (target !== frame || settings.mode === 'default' || hidden.matches) detach();
      if (!target || settings.mode === 'default' || hidden.matches) return;
      if (!frame) {
        frame = target;
        layer = document.createElement('div');
        layer.className = 'dsh-wallpaper';
        layer.setAttribute('aria-hidden','true');
        frame.prepend(layer);
        frame.setAttribute('data-dsh-wallpaper','');
      }
      frame.style.setProperty('--dsh-wallpaper-sidebar', settings.sidebarOpacity + '%');
      frame.style.setProperty('--dsh-wallpaper-content', settings.contentOpacity + '%');
      layer.style.backgroundColor = settings.mode === 'color' ? settings.color : 'var(--dsw-alias-bg-base)';
      layer.style.setProperty('--dsh-wallpaper-dim', settings.dim + '%');
      const blob = settings.mode === 'media' && !(reducedMotion.matches && settings.animated) ? settings.file : undefined;
      if (blob !== mediaBlob) {
        media?.remove();
        if (url) URL.revokeObjectURL(url);
        media = url = undefined;
        mediaBlob = blob;
        if (blob) {
          url = URL.createObjectURL(blob);
          media = document.createElement(blob.type.startsWith('video/') ? 'video' : 'img');
          if (media.tagName === 'VIDEO') {
            media.muted = true;
            media.loop = true;
            media.playsInline = true;
          }
          media.src = url;
          layer.append(media);
        }
      }
      if (media) {
        Object.assign(media.style, {position:'absolute', inset:0, width:'100%', height:'100%',
          objectFit:settings.fit === 'auto' ? 'none' : settings.fit, filter:`blur(${settings.blur}px)`,
          objectPosition:`${settings.x}% ${settings.y}%`,
          transformOrigin:`${settings.x}% ${settings.y}%`,
          transform:`scale(${settings.zoom / 100 * (settings.blur && settings.fit === 'cover' ? 1.05 : 1)})`,
          zIndex:0});
        layer.style.backgroundColor = 'transparent';
        if (media.tagName === 'VIDEO') {
          if (document.hidden) media.pause();
          else if (media.paused) void media.play().catch(() => {});
        }
      }
    }

    let library = { presets:[], themes:{} };
    const theme = () => ctx.get?.('theme')?.getTheme()?.active?.colorScheme;
    function applyTheme(snapshot) {
      if (disposed) return;
      const scheme = snapshot?.active?.colorScheme ?? theme();
      const preset = library.presets.find(item => item.id === library.themes[scheme]);
      settings = preset ? {...defaults,...preset.settings} : manualSettings;
      paint();
      notify();
    }
    const stopTheme = ctx.on?.('theme/change', applyTheme);
    const initial = Promise.all([
      loadSettings(),
      transaction('readonly', store => store.get('presets')).catch(() => undefined),
    ]).then(([saved,presets]) => {
      if (disposed) return;
      manualSettings = {...defaults,...saved};
      if (presets) library = presets;
      applyTheme();
    }).catch(() => { loadError = 'Saved background settings could not be loaded.'; notify(); });
    const observer = new MutationObserver(() => {
      if ((frame && !frame.isConnected) || (!frame && settings.mode !== 'default' &&
          !hidden.matches && document.querySelector('.mP3x-q_frame'))) paint();
    });
    observer.observe(document.body, {childList:true,subtree:true});
    reducedMotion.addEventListener('change', paint);
    hidden.addEventListener('change', paint);
    document.addEventListener('visibilitychange', paint);
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);

    let saveTimer, pendingSave, writes = Promise.resolve();
    function flushSettings() {
      clearTimeout(saveTimer);
      if (!pendingSave) return writes;
      const { next, onError } = pendingSave;
      pendingSave = undefined;
      writes = writes.catch(() => {}).then(() => transaction('readwrite', store => store.put(next,'background')))
        .catch(() => onError('Could not save the background.'));
      return writes;
    }

    function Settings() {
      const [value, setValue] = useState(settings);
      const [error, setError] = useState(loadError);
      const [busy, setBusy] = useState(true);
      const [thumbnail, setThumbnail] = useState();
      const [presets, setPresets] = useState(library);
      const [presetId, setPresetId] = useState('');
      const [presetName, setPresetName] = useState('');
      const picker = React.useRef(null);
      const file = value.file;
      const video = file?.type.startsWith('video/');
      useEffect(() => {
        listeners.add(setValue);
        let active = true;
        void initial.then(() => {
          if (active) { setValue(settings); setPresets(library); setError(loadError); setBusy(false); }
        });
        return () => { active = false; listeners.delete(setValue); void flushSettings(); };
      }, []);
      useEffect(() => {
        if (!file || video) { setThumbnail(undefined); return; }
        const preview = URL.createObjectURL(file);
        setThumbnail({file, url:preview});
        return () => URL.revokeObjectURL(preview);
      }, [file, video]);
      function change(next, debounce = false) {
        if (disposed) return;
        setError('');
        settings = manualSettings = next;
        paint();
        notify();
        pendingSave = { next, onError:setError };
        clearTimeout(saveTimer);
        if (debounce) saveTimer = setTimeout(flushSettings, 200);
        else void flushSettings();
      }
      async function pick(event) {
        const chosen = event.target.files?.[0];
        event.target.value = '';
        if (!chosen) return;
        const extension = chosen.name.split('.').pop().toLowerCase();
        const type = Object.hasOwn(formats, extension) ? formats[extension] : '';
        if (!type || chosen.size > 80 * 1024 ** 2) {
          setError('Choose a supported image or video under 80 MB.');
          return;
        }
        setBusy(true);
        try {
          const blob = chosen.slice(0,chosen.size,type);
          await validate(blob,type);
          change({...settings,mode:'media',file:blob,name:chosen.name,animated:await isAnimated(blob)});
        } catch (cause) { setError(cause.message || 'Could not open the background.'); }
        finally { setBusy(false); }
      }
      async function savePresets(next) {
        setBusy(true);
        try {
          await transaction('readwrite', store => store.put(next,'presets'));
          library = next;
          setPresets(next);
          setError('');
          return true;
        } catch {
          setError('Could not save background presets.');
          return false;
        } finally { setBusy(false); }
      }
      async function addPreset(event) {
        event.preventDefault();
        const name = presetName.trim();
        if (!name || busy) return;
        const preset = {id:crypto.randomUUID(),name,settings:{...settings}};
        if (await savePresets({...library,presets:[...library.presets,preset]})) {
          setPresetId(preset.id);
          setPresetName('');
        }
      }
      async function deletePreset() {
        const themes = Object.fromEntries(Object.entries(library.themes).filter(([,id]) => id !== presetId));
        if (await savePresets({themes,presets:library.presets.filter(preset => preset.id !== presetId)})) {
          setPresetId('');
          if (presets.themes[theme()] === presetId) applyTheme();
        }
      }
      async function assignPreset(scheme, id) {
        if (await savePresets({...library,themes:{...library.themes,[scheme]:id}}) && scheme === theme()) applyTheme();
      }
      const glyph = path => h('svg',{width:16,height:16,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
        strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:path}));
      const select = (label,key,options) => h('label',{className:'dsh-bg-row'},label,
        h('span',{className:'dsh-bg-select'},
          h('select',{'aria-label':label,value:value[key],disabled:busy,onChange:e=>change({...settings,[key]:e.target.value})},
            options.map(([key,label,disabled])=>h('option',{key,value:key,disabled},label))),
          glyph('m6 9 6 6 6-6')));
      const range = (label,key,max,unit,min = 0) => h('label',{className:'dsh-bg-range'},
        h('span',{className:'dsh-bg-range-label'},h('span',null,label),
          h('span',{'aria-hidden':true},value[key]+unit)),
        h('input',{type:'range',min,max,step:1,value:value[key],disabled:busy,'aria-label':label,
          'aria-valuetext':value[key]+unit,style:{'--fill':(value[key]-min)/(max-min)*100+'%'},
          onChange:e=>change({...settings,[key]:Number(e.target.value)},true),onBlur:()=>void flushSettings()}));
      const size = file && (file.size < 1024 ** 2 ? Math.max(1,Math.round(file.size/1024))+' KB'
        : (file.size/1024**2).toFixed(1)+' MB');
      return h('section',{className:'dsh-background-panel','aria-label':'Background settings'},
        h('div',{className:'dsh-background-settings','aria-busy':busy},
          h('header',{className:'dsh-bg-header'},h('span',{className:'dsh-bg-symbol'},h(Icon)),
            h('div',null,h('h1',null,'Background'),h('p',null,'Customize your workspace background.'))),
          select('Background type','mode',[['default','Default'],['color','Solid color'],['media','Image or video',!file]]),
          h('div',{className:'dsh-bg-media'},
            h('span',{className:'dsh-bg-thumb','aria-hidden':true},
              video ? glyph('M9 5v14l11-7z') : h(Icon),
              thumbnail && thumbnail.file === file && h('img',{src:thumbnail.url,alt:'','data-animated':value.animated ? '' : undefined})),
            h('div',{className:'dsh-bg-media-text'},
              h('span',{className:'dsh-bg-file-name',title:value.name},value.name || (file ? 'Saved media' : 'No media selected')),
              h('span',{className:'dsh-bg-meta'},file ? [file.type.split('/')[1]?.toUpperCase(),size].filter(Boolean).join(' / ')
                : 'Image, GIF, or video')),
            h('input',{ref:picker,hidden:true,type:'file',disabled:busy,accept:Object.keys(formats).map(ext=>'.'+ext).join(','),onChange:pick}),
            h('button',{type:'button',disabled:busy,onClick:()=>picker.current?.click()},file ? 'Change' : 'Choose file')),
          value.mode === 'color' && h('label',{className:'dsh-bg-row'},'Color',h('input',{type:'color',value:value.color,
            disabled:busy,onChange:e=>change({...settings,color:e.target.value},true),onBlur:()=>void flushSettings()})),
          value.mode === 'media' && select('Fit','fit',[['cover','Fill'],['contain','Fit'],['auto','Center']]),
          value.mode !== 'default' && h('section',{className:'dsh-bg-adjustments','aria-label':'Adjustments'},
            h('h2',null,'Adjustments'),range('Dim','dim',85,'%'),value.mode === 'media' && range('Blur','blur',24,' px')),
          value.mode === 'media' && h('section',{className:'dsh-bg-group','aria-label':'Framing'},
            h('h2',null,'Framing'),range('Horizontal position','x',100,'%'),range('Vertical position','y',100,'%'),
            range('Zoom','zoom',250,'%',100)),
          value.mode !== 'default' && h('section',{className:'dsh-bg-group','aria-label':'Panel opacity'},
            h('h2',null,'Panel opacity'),range('Sidebar opacity','sidebarOpacity',100,'%'),
            range('Content opacity','contentOpacity',100,'%')),
          h('section',{className:'dsh-bg-group','aria-label':'Presets'},h('h2',null,'Presets'),
            h('form',{className:'dsh-bg-preset-actions',onSubmit:addPreset},
              h('input',{'aria-label':'Preset name',placeholder:'Preset name',maxLength:60,value:presetName,disabled:busy,
                onChange:event=>setPresetName(event.target.value)}),
              h('button',{type:'submit',disabled:busy || !presetName.trim()},'Save current')),
            presets.presets.length > 0 && h(React.Fragment,null,
              h('label',{className:'dsh-bg-row'},'Saved preset',h('span',{className:'dsh-bg-select'},
                h('select',{'aria-label':'Saved preset',value:presetId,disabled:busy,onChange:event=>setPresetId(event.target.value)},
                  h('option',{value:''},'Choose a preset'),
                  presets.presets.map(item=>h('option',{key:item.id,value:item.id},item.name))),
                glyph('m6 9 6 6 6-6'))),
              h('div',{className:'dsh-bg-preset-actions'},
                h('button',{type:'button',disabled:busy || !presetId,onClick:()=>{
                  const preset=library.presets.find(item=>item.id===presetId);
                  if (preset) change({...defaults,...preset.settings});
                }},'Apply preset'),
                h('button',{type:'button',disabled:busy || !presetId,onClick:()=>void deletePreset()},'Delete preset')),
              ...['light','dark'].map(scheme=>{
                const label = scheme === 'light' ? 'Light mode preset' : 'Dark mode preset';
                return h('label',{key:scheme,className:'dsh-bg-row'},label,h('span',{className:'dsh-bg-select'},
                  h('select',{'aria-label':label,value:presets.themes[scheme] ?? '',disabled:busy,
                    onChange:event=>void assignPreset(scheme,event.target.value)},
                    h('option',{value:''},'Use current background'),
                    presets.presets.map(item=>h('option',{key:item.id,value:item.id},item.name))),
                  glyph('m6 9 6 6 6-6')));
              }))),
          error && h('div',{role:'alert',className:'dsh-bg-error'},error),
          h('footer',{className:'dsh-bg-footer'},
            h('span',{className:'dsh-bg-live'},value.mode === 'default' ? '' : 'Live preview'),
            h('button',{className:'dsh-bg-reset',type:'button',disabled:busy,onClick:()=>change(defaults)},
              glyph('M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5'),'Reset background'))));
    }
    function Icon() {
      return h('svg',{width:16,height:16,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,'aria-hidden':true},
        h('rect',{x:3,y:4,width:18,height:16,rx:3}),
        h('circle',{cx:9,cy:9,r:1.4}),
        h('path',{d:'m3 17 5-5 4 4 3-3 6 6'}));
    }
    ctx.slots.inject('sidebar.panellist', () => ctx.slots.register(
      {name:'sidebar.panellist',id,order:22,label:()=> 'Background'}, Icon));
    ctx.slots.inject('main', () => ctx.slots.register({name:'main',key:id},Settings));
    ctx.effect(() => () => {
      void flushSettings();
      disposed = true;
      detach();
      observer.disconnect();
      stopTheme?.();
      reducedMotion.removeEventListener('change',paint);
      hidden.removeEventListener('change',paint);
      document.removeEventListener('visibilitychange',paint);
      style.remove();
    });
  }
  return {inject:['slots','theme'],apply};
}});
