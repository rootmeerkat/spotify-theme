(async function drift() {
  while (!(window.Spicetify?.Player?.addEventListener && Spicetify.PopupModal && Spicetify.Menu && Spicetify.Topbar && Spicetify.LocalStorage && Spicetify.Platform?.History && document.body))
    await new Promise(r => setTimeout(r, 100));
  const KEY = "drift:settings";
  const DEFAULTS = { source: "album", url: "", frost: 40, size: 100, dim: 50, sat: 130, glass: 30, volume: 150, pill: 980, accent: "album", color: '#8ab4ff', round: 18, hero: "on" };
  let S = { ...DEFAULTS };
  try { S = { ...S, ...JSON.parse(Spicetify.LocalStorage.get(KEY) || "{}") }; } catch {}
  const save = () => Spicetify.LocalStorage.set(KEY, JSON.stringify(S));
  const root = document.documentElement.style;

  const db = () => new Promise((ok, no) => {
    const r = indexedDB.open("drift", 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files')
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error)
  });
  const store = async (mode, fn) => {
    const d = await db();
    try {
      return await new Promise((ok, no) => {
        const t = d.transaction("files", mode), q = fn(t.objectStore('files'));
        t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error);
      });
    } finally { d.close(); }
  };
  let fileUrl = null;
  const loadFile = async () => {
    const blob = await store('readonly', s => s.get("bg")).catch(() => null);
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    fileUrl = blob ? URL.createObjectURL(blob) : null;
  };
  document.getElementById("drift-bg")?.remove();
  const bg = document.createElement('div')
  bg.id = 'drift-bg';
  bg.innerHTML = '<canvas class="layer"></canvas><canvas class="layer"></canvas><canvas class="hero"></canvas><canvas class="hero"></canvas>';
  document.body.prepend(bg);
  let shown = null, front = 0;
  const loadImage = (src, cors) => new Promise((ok, no) => {
    const i = new Image(); if (cors) i.crossOrigin = "anonymous";
    i.onload = () => ok(i); i.onerror = no; i.src = src
  });
  const pictures = new Map();
  const bake = (canvas, img) => {
    img ? pictures.set(canvas, img) : pictures.delete(canvas);
    const isHero = canvas.classList.contains("hero"), W = innerWidth, H = Math.ceil(innerHeight * (isHero ? .78 : 1));
    const blur = 80 * (S.frost / 100) ** 1.5, k = blur > 3 ? Math.min(1, 6 / blur) : Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.ceil(W * k)); canvas.height = Math.max(1, Math.ceil(H * k));
    const x = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    if (!img) return;
    const pad = blur * k * 2, bw = w + pad * 2, bh = h + pad * 2, z = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
    const iw = img.naturalWidth * z, ih = img.naturalHeight * z
    x.imageSmoothingQuality = "high";
    x.filter = `${blur > .3 ? `blur(${(blur * k).toFixed(2)}px) ` : ''}saturate(${S.sat / 100})`;
    x.drawImage(img, -pad + (bw - iw) / 2, -pad + (bh - ih) * (isHero ? .22 : .5), iw, ih)
    x.filter = 'none'
    if (!isHero) return;
    const fill = (x1, y1, stops, op = "source-over") => {
      const g = x.createLinearGradient(0, 0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c));
      x.globalCompositeOperation = op; x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = "source-over"
    };
    fill(w, 0, [[0, 'rgb(0 0 0 / .62)'], [.55, "rgb(0 0 0 / .12)"], [1, "rgb(0 0 0 / .4)"]])
    fill(0, h, [[0, "rgb(0 0 0 / .45)"], [.22, "rgb(0 0 0 / 0)"]]);
    fill(0, h, [[0, "#000"], [.48, '#000'], [.72, "rgb(0 0 0 / .6)"], [1, 'rgb(0 0 0 / 0)']], "destination-in");
  };
  let baking = 0;
  const rebake = () => { cancelAnimationFrame(baking); baking = requestAnimationFrame(() => { for (const [c, i] of [...pictures]) bake(c, i); }); };
  const show = async src => {
    if (src === shown) return true;
    shown = src;
    let img = null
    if (src) try { img = await loadImage(src); } catch { if (shown === src) shown = null; return false; }
    if (shown !== src) return true
    const [a, b] = [bg.children[front], bg.children[1 - front]];
    bake(b, img);
    b.classList.add("on"); a.classList.remove("on"); front = 1 - front
    return true;
  };

  const cover = () => {
    const m = Spicetify.Player.data?.item?.metadata || {};
    const u = m.image_xlarge_url || m.image_large_url || m.image_url;
    return u ? u.replace('spotify:image:', "https://i.scdn.co/image/") : null;
  };
  const heroes = bg.querySelectorAll(".hero")
  let heroUrl = null, heroFront = 0
  const setHero = async url => {
    if (url === heroUrl) return
    heroUrl = url;
    let img = null;
    if (url) try { img = await loadImage(url); } catch { return; }
    if (heroUrl !== url) return;
    heroes[heroFront].classList.remove("on");
    if (!url) return;
    heroFront = 1 - heroFront;
    bake(heroes[heroFront], img);
    heroes[heroFront].classList.add("on");
  };
  const photos = new Map();
  const artistPhoto = async uri => {
    if (!uri) return null;
    if (!photos.has(uri)) photos.set(uri, (async () => {
      try {
        const G = Spicetify.GraphQL;
        const r = await G.Request(G.Definitions.queryArtistOverview, { uri, locale: "", includePrerelease: false, preReleaseV2: false });
        const a = r.data?.artistUnion, h = a?.headerImage?.data || a?.headerImage || a?.visuals?.headerImage;
        return h?.sources?.[0]?.url || null;
      } catch { return null; }
    })())
    return photos.get(uri)
  };
  const track = () => {
    const i = Spicetify.Player.data?.item, m = i?.metadata || {};
    return { title: (i?.name || m.title || "").replace(/\s+[-–(\[]\s*[^-–(\[]*remaster[^-–]*$/i, "").replace(/\s+-\s+from\s.*$/i, ""), artist: (i?.artists || []).map(a => a.name).join(", ") || m.artist_name || '',
      artistUri: i?.artists?.[0]?.uri || m.artist_uri, albumUri: i?.album?.uri || m.album_uri };
  };
  const go = uri => { const p = uri && Spicetify.URI.fromString(uri)?.toURLPath(true); if (p) Spicetify.Platform.History.push(p); };
  document.getElementById("drift-now")?.remove();
  const now = document.createElement('div');
  now.id = 'drift-now';
  now.innerHTML = '<h1></h1><p></p><div><button type="button" class="play"></button><button type="button">View album</button><button type="button">View artist</button></div>';
  const [playB, albumB, artistB] = now.querySelectorAll("button");
  playB.onclick = () => Spicetify.Player.togglePlay();
  albumB.onclick = () => go(track().albumUri)
  artistB.onclick = () => go(track().artistUri)
  const syncPage = async () => {
    const entity = !!document.querySelector(".Root__main-view .main-entityHeader-container")
    if (document.documentElement.hasAttribute("drift-entity") !== entity) document.documentElement.toggleAttribute("drift-entity", entity);
    const home = Spicetify.Platform.History.location.pathname === "/";
    const t = track()
    if (home && S.hero === "on" && t.title) {
      const page = document.querySelector('[data-testid="home-page"]'), first = page?.querySelector('.main-gridContainer-homepageContent');
      if (first && now.nextElementSibling !== first) first.before(now)
      if (now.children[0].textContent !== t.title) now.children[0].textContent = t.title
      if (now.children[1].textContent !== t.artist) now.children[1].textContent = t.artist
      const label = Spicetify.Player.isPlaying() ? "Pause" : "Play";
      if (playB.textContent !== label) playB.textContent = label;
      albumB.hidden = !t.albumUri; artistB.hidden = !t.artistUri
      const photo = S.source === "album" ? await artistPhoto(t.artistUri) : null;
      if (Spicetify.Platform.History.location.pathname === "/") setHero(photo);
    } else {
      now.remove();
      const e = home ? null : document.querySelector('.before-scroll-node [style*="background-image"]');
      setHero(e?.style.backgroundImage.match(/url\(["']?(.+?)["']?\)/)?.[1] || null);
    }
  };
  window.__driftSync = syncPage
  const html = document.documentElement;
  const lib = document.createElement("button")
  document.getElementById("drift-lib")?.remove();
  lib.id = "drift-lib"; lib.type = "button";
  lib.innerHTML = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v12M7.2 3v12M11.4 3.6l3.6 11"/></svg><span>Library</span>'
  document.getElementById("drift-gear")?.remove()
  const gear = document.createElement("button");
  gear.id = "drift-gear"; gear.type = "button"; gear.title = "Drift settings";
  gear.setAttribute("aria-label", "Drift settings");
  gear.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M1.5 4.5h7M12.5 4.5h2M1.5 11.5h2M7.5 11.5h7"/><circle cx="10.5" cy="4.5" r="1.9"/><circle cx="5.5" cy="11.5" r="1.9"/></svg>';
  gear.onclick = () => window.__drift.open();
  const queueBtn = () => document.querySelector('[data-testid="control-button-queue"]');
  const queueOpen = () => queueBtn()?.getAttribute("aria-pressed") === "true";
  const otherOpen = () => {
    const a = document.querySelector(".Root__right-sidebar aside");
    return !!a && !queueOpen() && !a.querySelector(".main-nowPlayingView-headerContainerV2") && !!a.querySelector('[class*="nowPlayingView-header"]');
  };
  let bypass = false, parkedAt = 0, other = false;
  const nativeQueue = () => { bypass = true; try { queueBtn()?.click(); } finally { bypass = false; } };
  const park = () => {
    if (queueOpen() || !queueBtn() || Date.now() - parkedAt < 1500) return;
    parkedAt = Date.now(); nativeQueue();
  };
  const tabs = () => {
    const box = document.querySelector(".main-globalNav-searchContainer"), home = box?.querySelector(":scope > button:not(#drift-lib)");
    if (home && home.nextElementSibling !== lib) home.after(lib);
    const actions = document.querySelector(".main-globalNav-contentRight .main-actionButtons");
    if (actions && gear.parentElement !== actions) actions.prepend(gear);
    const v = html.getAttribute("drift-view");
    const tab = v === "library" ? "library" : !v && Spicetify.Platform.History.location.pathname === "/" ? 'home' : '';
    if (html.getAttribute("drift-tab") !== tab) html.setAttribute('drift-tab', tab);
    const on = String(v === 'library');
    if (lib.getAttribute("aria-pressed") !== on) lib.setAttribute("aria-pressed", on);
  };
  try {
    if (!Spicetify.LocalStorage.get('drift:grid')) {
      Spicetify.Platform.LocalStorageAPI.setItem("items-view", 1);
      Spicetify.LocalStorage.set("drift:grid", "1");
    }
  } catch {}

  const pages = () => {
    const v = html.getAttribute("drift-view")
    return [['.Root__nav-bar', v === 'library'], ['.Root__right-sidebar', v === "panel"], ['.Root__main-view', !v]];
  };
  const reach = () => { for (const [q, on] of pages()) document.querySelector(q)?.setAttribute('aria-hidden', String(!on)); };
  window.__driftFocus = e => { if (pages().some(([q, on]) => !on && e.target.closest?.(q))) e.target.blur(); };
  const view = v => {
    if (v) window.__driftOpened = Date.now();
    v ? html.setAttribute("drift-view", v) : html.removeAttribute("drift-view");
    reach();
    if (v !== 'panel' && otherOpen()) {
      other = true;
      setTimeout(() => { if (html.getAttribute("drift-view") !== "panel" && otherOpen()) { parkedAt = 0; park(); } }, 60);
    }
    tabs()
  };
  const toggleLib = () => view(html.getAttribute('drift-view') === 'library' ? null : "library");
  lib.onpointerdown = e => { if (e.button === 0) { toggleLib(); lib.__pressed = true; } };
  lib.onclick = () => { if (lib.__pressed) lib.__pressed = false; else toggleLib(); };
  window.__driftView = view
  window.__driftTabs = tabs
  window.__driftQueueClick = e => {
    if (bypass) return;
    if (!queueOpen()) { parkedAt = Date.now(); other = false; return view("panel"); }
    e.preventDefault(); e.stopPropagation();
    view(html.getAttribute("drift-view") === "panel" ? null : "panel");
  };
  window.__driftPanel = () => {
    const cinema = !!document.querySelector(".Root__cinema-view > *");
    if (html.hasAttribute("drift-cinema") !== cinema) html.toggleAttribute('drift-cinema', cinema);
    const now = otherOpen();
    if (now && !other) { other = true; html.setAttribute("drift-view", 'panel'); reach(); tabs(); }
    else if (!now && other) { other = false; if (html.getAttribute('drift-view') === 'panel' && !queueOpen()) view(null); }
    if (!now && !queueOpen() && html.getAttribute("drift-view") !== "panel") park()
  };
  window.__driftScroller = () => [...document.querySelectorAll('.main-view-container__scroll-node > div, .main-view-container__scroll-node')].find(e => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY));
  view(null);

  const hsl = (r, g, b) => {
    r /= 255; g /= 255; b /= 255;
    const x = Math.max(r, g, b), n = Math.min(r, g, b), l = (x + n) / 2, d = x - n;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  };
  const pick = async src => {
    const img = await loadImage(src, true), c = document.createElement('canvas');
    c.width = c.height = 48;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, 48, 48);
    const p = x.getImageData(0, 0, 48, 48).data, bins = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
    let total = 0;
    for (let i = 0; i < p.length; i += 4) {
      const [h, s, l] = hsl(p[i], p[i + 1], p[i + 2]);
      if (s < .2 || l < .12 || l > .92) continue;
      const w = s * (1 - Math.abs(l - .55)), b = bins[Math.floor(h / 15) % 24];
      b[0] += w; b[1] += h * w; b[2] += s * w; b[3] += l * w; total += w;
    }
    if (total < 40) return 'hsl(240 6% 91%)';
    const b = bins.reduce((m, v) => (v[0] > m[0] ? v : m));
    return `hsl(${Math.round(b[1] / b[0])} ${Math.round(Math.min(.85, Math.max(.4, b[2] / b[0])) * 100)}% ${Math.round(Math.min(.8, Math.max(.7, b[3] / b[0])) * 100)}%)`;
  };
  const setAccent = v => {
    const c = document.createElement('canvas').getContext('2d');
    c.fillStyle = v; c.fillRect(0, 0, 1, 1);
    let [r, g, b] = c.getImageData(0, 0, 1, 1).data

    let [h, sat, l] = hsl(r, g, b)
    while (r * .299 + g * .587 + b * .114 < 145 && l < .95) {
      l += .02
      c.fillStyle = `hsl(${h} ${(sat < .1 ? sat : Math.max(sat, .55)) * 100}% ${l * 100}%)`; c.fillRect(0, 0, 1, 1);
      [r, g, b] = c.getImageData(0, 0, 1, 1).data;
    }
    v = `rgb(${r} ${g} ${b})`;
    const dark = r * .299 + g * .587 + b * .114 > 140;
    root.setProperty("--drift-accent", v);
    root.setProperty("--drift-on-accent", dark ? "#111" : "#fff");
    for (const k of ['button', "button-active"]) {
      root.setProperty(`--spice-${k}`, v);
      root.setProperty(`--spice-rgb-${k}`, `${r},${g},${b}`);
    }
  };
  const zoomApi = Spicetify.Platform.SettingsAPI?.viewportZoom?.zoomApi;
  let zoomed = null
  const fit = () => {
    if (outerWidth < 300) return
    const r = Math.min(outerWidth / 1628, outerHeight / 900)
    const scale = (1 + (r - 1) * (r > 1 ? .6 : .45)) * S.size / 100;

    const z = Math.max(-150, Math.min(250, Math.round(Math.log(scale) / Math.log(1.2) * 2) * 50));
    if (z === zoomed) return
    zoomed = z;
    try { zoomApi?.setZoomLevel(z); } catch {}
  };
  window.__driftResize = () => { fit(); rebake(); };
  let baked = "";
  const applyVars = () => {
    if (baked !== S.frost + "/" + S.sat) { baked = S.frost + "/" + S.sat; rebake(); }
    bg.style.setProperty("--drift-veil", (S.frost / 100 * .07).toFixed(3));
    root.setProperty("--drift-dim", S.dim / 100)
    root.setProperty('--drift-sat', S.sat / 100);
    root.setProperty("--drift-glass", S.glass / 100);
    root.setProperty("--drift-volume", S.volume + 'px');
    root.setProperty('--drift-pill-w', S.pill + "px")
    root.setProperty('--drift-r', S.round + "px")
  };
  const refresh = async () => {
    applyVars();
    fit()
    syncPage();
    const art = cover();
    const own = S.source === 'file' ? fileUrl : S.source === 'url' ? S.url : null;
    const ok = await show(own || art);
    if (!ok && own) { Spicetify.showNotification("Drift couldn't load that image. Showing album art.", true); await show(art); }
    if (S.accent === "custom") return setAccent(S.color);
    if (!art) return;
    try { const a = await pick(art); if (art === cover() && S.accent === "album") setAccent(a); } catch { setAccent("hsl(240 6% 91%)"); }
  };

  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const change = patch => { Object.assign(S, patch); save(); refresh(); };
  const choice = (label, key, opts, redraw) => el("div", { className: "row" }, el("span", { textContent: label }),
    el("div", { className: 'wide' }, ...opts.map(([v, t]) => {
      const b = el("button", { type: 'button', textContent: t, onclick: () => { change({ [key]: v }); redraw(); } });
      b.setAttribute("aria-pressed", S[key] === v)
      return b;
    })));
  const slider = (label, key, min, max, unit, done) => {
    const v = el("span", { className: "val", textContent: S[key] + unit });
    const i = el("input", { type: "range", min, max, value: S[key], oninput: () => { S[key] = +i.value; v.textContent = S[key] + unit; applyVars(); }, onchange: () => { save(); done?.(); } });
    i.setAttribute('aria-label', label);
    return el("div", { className: 'row' }, el("span", { textContent: label }), i, v);
  };
  const panel = el("div", { className: "drift-set" });
  const draw = () => setTimeout(() => {
    const back = [choice("Show", "source", [["album", 'Album art'], ["file", "My image"], ["url", "Image link"]], draw)]
    if (S.source === "file") {
      const input = el("input", { type: "file", accept: "image/*", hidden: true, onchange: async () => {
        const f = input.files[0]; if (!f) return
        try { await store("readwrite", s => s.put(f, 'bg')); await loadFile(); change({ source: "file" }); draw(); }
        catch { Spicetify.showNotification("Drift couldn't save that image.", true); }
      } });
      back.push(el("div", { className: "row" }, el('span', { textContent: "Image file" }), el("div", { className: "wide" }, input,
        el("button", { type: "button", textContent: fileUrl ? "Change image" : 'Choose image', onclick: () => input.click() }))));
      if (!fileUrl) back.push(el("p", { className: "note", textContent: 'Album art shows until you choose an image.' }));
    }
    if (S.source === "url") {
      const t = el('input', { type: 'text', value: S.url, placeholder: "https://…" });
      t.setAttribute("aria-label", "Image link");
      back.push(el("div", { className: 'row' }, el("span", { textContent: 'Link' }), el('div', { className: 'wide' }, t,
        el("button", { type: "button", textContent: "Use", onclick: () => change({ url: t.value.trim() }) }))));
    }
    back.push(slider('Glass', "frost", 0, 100, '%'), slider("Darken", "dim", 0, 90, "%"), slider('Saturation', "sat", 0, 200, '%'));
    const accent = [choice("Color", "accent", [['album', "Match album art"], ['custom', "Pick a color"]], draw)];
    if (S.accent === "custom") {
      const c = el("input", { type: 'color', value: S.color, oninput: () => { S.color = c.value; setAccent(S.color); }, onchange: save })
      c.setAttribute("aria-label", 'Accent color');
      accent.push(el('div', { className: 'row' }, el('span', { textContent: 'Accent' }), c));
    }
    panel.replaceChildren(
      el("section", {}, el("h3", { textContent: "Background" }), ...back),
      el("section", {}, el("h3", { textContent: "Accent" }), ...accent),
      el('section', {}, el("h3", { textContent: "Layout" }),
        choice('Now playing on Home', "hero", [['on', "Show"], ['off', 'Hide']], draw),
        slider("Size", 'size', 75, 130, "%", fit),
        slider('Corner roundness', "round", 6, 28, "px")),
      el("section", {}, el("h3", { textContent: "Player" }), slider("Volume slider length", 'volume', 80, 260, "px"), slider("Player width", "pill", 860, 1500, "px"), slider("Player tint", "glass", 0, 90, "%")),
      el("div", {}, el("button", { type: "button", textContent: "Reset to defaults", onclick: () => { S = { ...DEFAULTS }; save(); refresh(); draw(); } })));
  });
  const open = () => { draw(); Spicetify.PopupModal.display({ title: 'Drift settings', content: panel, isLarge: true }); };
  window.__drift = { open };

  if (!window.__driftReady) {
    window.__driftReady = true;
    new Spicetify.Menu.Item("Drift settings", false, () => window.__drift.open()).register()
    const hero = y => {
      document.getElementById("drift-bg")?.style.setProperty("--drift-hero", Math.max(0, 1 - y / 420).toFixed(2));
      document.documentElement.toggleAttribute("drift-scrolled", y > 260);
    };
    document.addEventListener("scroll", e => { if (e.target.closest?.('.Root__main-view') && e.target.scrollHeight > e.target.clientHeight) hero(e.target.scrollTop); }, { capture: true, passive: true });
    let input = 0;
    const openers = '#drift-lib, [data-testid="control-button-queue"], .main-nowPlayingBar-extraControls button, .main-actionButtons button';
    for (const n of ["click", 'keydown', "mouseup"]) document.addEventListener(n, e => { if (!e.target.closest?.(openers)) input = Date.now(); }, true);
    let lastPath = Spicetify.Platform.History.location.pathname + (Spicetify.Platform.History.location.search || "")
    Spicetify.Platform.History.listen((e, act) => {
      const l = e.location || e, path = l.pathname + (l.search || ""), same = path === lastPath;
      lastPath = path;
      if (same && ((act || e.action) === "REPLACE" || l.state?.referrer || l.state?.cinemaState)) return;

      if (document.documentElement.hasAttribute("drift-view") && input <= (window.__driftOpened || 0)) return;
      hero(0);
      window.__driftView(null)
    });

    let queued = false;
    new MutationObserver(() => {
      if (queued) return;
      queued = true
      setTimeout(() => { queued = false; window.__driftPanel(); window.__driftTabs(); window.__driftSync(); }, 16);
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label', "aria-pressed"] });
    document.addEventListener('focusin', e => window.__driftFocus(e));
    const closeCinema = () => [...document.querySelectorAll(".Root__cinema-view button")].find(x => /^minimi[sz]e/i.test(x.getAttribute("aria-label") || ""))?.click();
    let fromButton = false;
    document.addEventListener('click', e => {
      if (e.target.closest?.('[data-testid="fullscreen-mode-button"]') && !document.fullscreenElement) {
        fromButton = !document.documentElement.hasAttribute('drift-cinema');
        window.__driftView(null);
      } else if (e.target.closest?.(".main-globalNav-searchContainer > button:not(#drift-lib)") && document.documentElement.hasAttribute("drift-cinema")) closeCinema();
    }, true)
    document.addEventListener("fullscreenchange", () => {
      if (document.fullscreenElement || !fromButton) return;
      fromButton = false;
      let tries = 0;
      const t = setInterval(() => {
        if (++tries > 40 || !document.documentElement.hasAttribute("drift-cinema")) return clearInterval(t)
        closeCinema();
      }, 50);
    });
    const ms = t => parseFloat(t) * (/ms\s*$/.test(t) ? 1 : 1000)
    const quick = rules => {
      for (const r of rules) {
        if (r.style && !/lyrics/i.test(r.selectorText || '')) {
          const d = r.style.transitionDuration, y = r.style.transitionDelay;
          if (d && !d.includes("var") && d.split(',').some(x => ms(x) > 100 && ms(x) < 3000))
            r.style.setProperty('transition-duration', d.split(",").map(x => Math.min(ms(x), 90) + "ms").join(","), r.style.getPropertyPriority("transition-duration"));
          if (y && !y.includes("var") && y.split(",").some(x => ms(x) > 0))
            r.style.setProperty("transition-delay", "0s", r.style.getPropertyPriority("transition-delay"));
        }
        if (r.cssRules?.length && r.constructor.name !== "CSSKeyframesRule") quick(r.cssRules);
      }
    };
    const tuned = new WeakSet();
    const tune = () => {
      for (const sheet of document.styleSheets) {
        if (tuned.has(sheet) || /user\.css/.test(sheet.href || "")) continue
        try { quick(sheet.cssRules); tuned.add(sheet); } catch {}
      }
    };
    tune();

    new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => {
      if (n.tagName === 'LINK') n.addEventListener("load", tune, { once: true }); else if (n.tagName === "STYLE") tune();
    }))).observe(document.head, { childList: true });
    let rz = 0;
    addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => window.__driftResize(), 120); });
    Spicetify.Player.addEventListener("onplaypause", () => window.__driftSync());

    document.addEventListener('keydown', e => { if (e.key === "Escape" && document.documentElement.hasAttribute("drift-view") && !document.querySelector(".GenericModal")) window.__driftView(null); });
    document.addEventListener('click', e => {
      const t = e.target;
      if (t.closest?.('[data-testid="control-button-queue"]')) return window.__driftQueueClick(e);

      const label = t.closest?.("button[aria-label]")?.getAttribute("aria-label"), openPanel = document.querySelector(".Root__right-sidebar aside")?.getAttribute("aria-label");
      if (/^(listening|friend) activity$/i.test(label || "") && label !== openPanel && !t.closest("button").__retry) {
        const b = t.closest("button");
        setTimeout(() => {
          if (document.querySelector(".Root__right-sidebar aside")?.getAttribute("aria-label") === label) return;
          b.__retry = true; b.click(); b.__retry = false;
        }, 120);
      }
      if (label && label === openPanel && document.documentElement.getAttribute('drift-view') === 'panel') { e.preventDefault(); e.stopPropagation(); return window.__driftView(null); }
      if (t.closest?.('.Root__right-sidebar [data-testid="PanelHeader_CloseButton"]') && !bypass) { e.preventDefault(); e.stopPropagation(); return window.__driftView(null); }
      if (t.closest?.('[data-testid="cover-art-button"]')) {
        e.preventDefault(); e.stopPropagation();
        window.__driftView(null)
        Spicetify.Platform.History.push("/");
        window.__driftScroller()?.scrollTo({ top: 0 })
      } else if (t.closest?.('.main-globalNav-searchContainer > button:not(#drift-lib), [data-testid="lyrics-button"], .main-globalNav-searchInputSection')) window.__driftView(null);
    }, true)
  }
  Spicetify.Player.addEventListener('songchange', refresh);
  await loadFile();
  refresh();
  for (let i = 0; i < 120 && !cover(); i++) await new Promise(r => setTimeout(r, 250));
  refresh();
})()
