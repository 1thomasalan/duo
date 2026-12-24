/* Duo — wallpaper pairs for iPhone Duo. Cover 1398x2034, inner 2670x1878. */
const INNER = { w: 2670, h: 1878 };
const COVER = { w: 1398, h: 2034 };
const MODEL = "gemini-nano-banana-3";
const API = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const THEMES = [
  { id: "slow-down", name: "Slow Down", style: "Painterly", cover: true,
    prompt: "Minimal Japanese ink artwork on warm cream paper: a red-orange sun crossed by a sweeping black brush stroke and a soft sepia ink swirl, fine ink splatter, lots of calm negative space" },
  { id: "inflection", name: "Inflection", style: "Minimal", cover: true,
    prompt: "Minimalist flat illustration: a lone dark figure on a thin platform over still dark green water, red spheres and soft cream rounded shapes behind, a small pale moon, warm amber sky, perfect mirror reflection" },
  { id: "blue-hour", name: "Blue Hour", style: "Photo",
    prompt: "Okinawa coastline at blue hour, calm sea with soft long-exposure water, a small rock islet with a lone pine, sky fading from deep indigo to soft peach" },
  { id: "aurora", name: "Aurora", style: "Abstract",
    prompt: "Translucent flowing glass ribbons in teal, violet and soft gold drifting over a deep midnight gradient, gentle light refraction" },
  { id: "sumi", name: "Sumi-e", style: "Painterly",
    prompt: "Japanese sumi-e ink painting of misty layered mountains and a single crane in flight, warm rice-paper tone with subtle gold leaf accents" },
  { id: "reef", name: "Reef", style: "Photo",
    prompt: "Underwater Okinawa coral reef in clear turquoise water, sun rays from above, a lone sea turtle gliding, soft bokeh" },
  { id: "nebula", name: "Nebula", style: "Abstract",
    prompt: "Deep space nebula in dusky rose and indigo with a small ringed planet, fine star field, elegant and calm" },
];

const STYLES = {
  Photo: "Fine-art photograph, natural light, cinematic, ultra detailed.",
  Painterly: "Refined painterly artwork, visible brush texture, gallery quality.",
  Abstract: "Elegant abstract art, smooth gradients, depth and soft light.",
  Minimal: "Minimal and serene, lots of negative space, a few soft shapes, muted palette.",
};

const COMPOSITION =
  " Landscape spread wallpaper for a book-style foldable phone. Place the main subject in the RIGHT half of the frame, lower-middle, " +
  "because the right half becomes the closed cover screen. Keep the top fifth of the whole frame calm and uncluttered for a lock screen clock. " +
  "No text, no letters, no logos, no watermark, no border, no people unless asked. Refined, understated, epic sense of scale.";

const SURPRISE = [
  "Cape Manzamo at sunrise, soft mist, film grain",
  "Kyoto bamboo grove after rain, light filtering through, quiet and green",
  "Florida Keys sandbar at golden hour, glassy water, a lone heron",
  "Lighthouse on a cliff under a sky full of stars and the Milky Way",
  "Snowy Mount Fuji reflected in a still lake at dawn",
  "Paper lanterns floating on a dark river, warm glow, long exposure",
  "Desert dunes at first light with soft long shadows",
  "Northern lights over a frozen fjord, deep teal and violet",
  "A single koi in an ink-dark pond with fallen cherry blossoms",
  "Retro-futuristic city at dusk, soft neon reflected in wet streets",
  "Storm clouds breaking over the open ocean, a shaft of sunlight",
  "Moonlit Okinawan shisa on a red-tile rooftop, quiet night sky",
  "Liquid chrome and pearl waves, iridescent, softly lit",
  "Alpine lake with turquoise water and pine forest, morning haze",
  "Tropical leaves in deep shadow with dappled sunlight, moody and lush",
];

/* ---------- helpers ---------- */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const toast = (msg, ms = 2400) => { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms); };
const getKey = () => localStorage.getItem("duo.key") || "";
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- storage (IndexedDB) ---------- */
const db = new Promise((res, rej) => {
  const r = indexedDB.open("duo", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("pairs", { keyPath: "id" });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function store(mode) { return (await db).transaction("pairs", mode).objectStore("pairs"); }
async function putPair(p) { const s = await store("readwrite"); return new Promise((r) => (s.put(p).onsuccess = r)); }
async function delPair(id) { const s = await store("readwrite"); return new Promise((r) => (s.delete(id).onsuccess = r)); }
async function allPairs() { const s = await store("readonly"); return new Promise((r) => (s.getAll().onsuccess = (e) => r(e.target.result.sort((a, b) => b.created - a.created)))); }

/* ---------- image math ---------- */
function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
// Center-crop any image to the inner ratio, then draw at w x h.
function innerCanvas(img, w = INNER.w, h = INNER.h) {
  const r = INNER.w / INNER.h; let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
  if (sw / sh > r) { const nw = sh * r; sx = (sw - nw) / 2; sw = nw; } else { const nh = sw / r; sy = (sh - nh) / 2; sh = nh; }
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return c;
}
// Cover = full-height slice of the inner image; pos 0 = left edge, 1 = right edge.
function coverCanvas(inner, pos) {
  const cw = inner.height * (COVER.w / COVER.h); const sx = (inner.width - cw) * pos;
  const c = document.createElement("canvas"); c.width = COVER.w; c.height = COVER.h;
  const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(inner, sx, 0, cw, inner.height, 0, 0, COVER.w, COVER.h);
  return c;
}
// A separately composed cover: center-crop to the cover ratio.
function coverFromImage(img) {
  const r = COVER.w / COVER.h; let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
  if (sw / sh > r) { const nw = sh * r; sx = (sw - nw) / 2; sw = nw; } else { const nh = sw / r; sy = (sh - nh) / 2; sh = nh; }
  const c = document.createElement("canvas"); c.width = COVER.w; c.height = COVER.h;
  const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(img, sx, sy, sw, sh, 0, 0, COVER.w, COVER.h);
  return c;
}
const toBlob = (c, q = 0.92) => new Promise((r) => c.toBlob(r, "image/jpeg", q));

/* ---------- state ---------- */
let current = null;   // { id?, name, prompt, style, src(url), blob?, pos, fav, saved, theme? }
let mode = "closed";
let style = "Photo";

/* ---------- tabs ---------- */
function show(v) {
  $$(".view").forEach((s) => s.classList.toggle("active", s.id === "v-" + v));
  $$("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
  if (v === "saved") renderSaved();
  if (v === "create") renderRecent();
  window.scrollTo({ top: 0 });
}
$("#tabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) show(b.dataset.v); });

/* ---------- themes ---------- */
function themePair(t) {
  return { name: t.name, prompt: t.prompt, style: t.style, src: `themes/${t.id}-inner.jpg`, coverSrc: t.cover ? `themes/${t.id}-cover.jpg` : null, pos: 0.985, fav: false, saved: false, theme: t.id };
}
function renderThemes() {
  const day = Math.floor(Date.now() / 864e5); const pick = THEMES[day % THEMES.length];
  $("#heroImg").src = `themes/${pick.id}-thumb.jpg`; $("#heroName").textContent = pick.name;
  $("#hero").onclick = () => openPreview(themePair(pick));
  $("#tiles").innerHTML = "";
  THEMES.filter((t) => t !== pick).forEach((t) => {
    const b = document.createElement("button"); b.className = "tile";
    b.innerHTML = `<img src="themes/${t.id}-cthumb.jpg" alt="" loading="lazy"><span>${t.name}</span>`;
    b.onclick = () => openPreview(themePair(t)); $("#tiles").appendChild(b);
  });
}

/* ---------- create ---------- */
function renderChips() {
  $("#chips").innerHTML = "";
  Object.keys(STYLES).forEach((s) => {
    const b = document.createElement("button"); b.className = "chip" + (s === style ? " on" : ""); b.textContent = s;
    b.onclick = () => { style = s; renderChips(); }; $("#chips").appendChild(b);
  });
}
$("#surprise").onclick = () => { $("#prompt").value = SURPRISE[Math.floor(Math.random() * SURPRISE.length)]; };

async function renderRecent() {
  const list = (await allPairs()).slice(0, 2); $("#recent").innerHTML = "";
  $("#recentLabel").hidden = !list.length;
  list.forEach((p) => {
    const b = document.createElement("button"); const u = URL.createObjectURL(p.thumb || p.blob);
    b.innerHTML = `<img src="${u}" alt="">`; b.onclick = () => openSaved(p); $("#recent").appendChild(b);
  });
}

async function generate(promptText, styleName, name) {
  const key = getKey(); if (!key) { askKey(() => generate(promptText, styleName, name)); return; }
  const full = `${promptText}. ${STYLES[styleName] || ""}${COMPOSITION}`;
  $("#working").hidden = false; $("#workText").textContent = "Painting both screens…"; $("#workSub").textContent = "Usually about 20 seconds";
  const slow = setTimeout(() => ($("#workSub").textContent = "Almost there. Big canvases take a moment."), 30000);
  try {
    const r = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: full }] }],
        generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "3:2", imageSize: "4K" } },
      }),
    });
    const d = await r.json();
    if (!r.ok) {
      const m = d?.error?.message || `Error ${r.status}`;
      if (r.status === 400 && /key/i.test(m) || r.status === 403) { localStorage.removeItem("duo.key"); throw new Error("That Gemini key didn't work. Tap Create again to paste a new one."); }
      if (r.status === 429) throw new Error("Gemini is busy or your quota is used up. Try again in a minute.");
      throw new Error(m);
    }
    const part = (d.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData);
    if (!part) throw new Error("No image came back. Try rewording the scene.");
    const bin = atob(part.inlineData.data); const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const blob = new Blob([arr], { type: part.inlineData.mimeType || "image/jpeg" });
    // store a compact thumbnail too
    const img = await loadImg(URL.createObjectURL(blob));
    const thumb = await toBlob(innerCanvas(img, 900, 633), 0.8);
    const pair = { id: uid(), name: name || promptText.split(",")[0].slice(0, 40), prompt: promptText, style: styleName, blob, thumb, pos: 0.985, fav: false, created: Date.now() };
    await putPair(pair);
    openSaved(pair);
  } catch (e) {
    toast(e.message || "Something went wrong. Try again.", 4200);
  } finally { clearTimeout(slow); $("#working").hidden = true; }
}
$("#createBtn").onclick = () => {
  const p = $("#prompt").value.trim() || $("#prompt").placeholder;
  generate(p, style);
};

/* ---------- key sheet ---------- */
function askKey(then) {
  $("#sheet").hidden = false; $("#keyInput").value = getKey(); setTimeout(() => $("#keyInput").focus(), 100);
  $("#keySave").onclick = () => {
    const v = $("#keyInput").value.trim(); if (!v) return;
    localStorage.setItem("duo.key", v); $("#sheet").hidden = true; toast("Saved on this phone"); then && then();
  };
}
$("#keyCancel").onclick = () => ($("#sheet").hidden = true);
$("#keyBtn").onclick = () => askKey();

/* ---------- saved ---------- */
async function renderSaved() {
  const list = await allPairs(); $("#savedGrid").innerHTML = ""; $("#savedEmpty").hidden = !!list.length;
  list.sort((a, b) => (b.fav - a.fav) || (b.created - a.created)).forEach((p) => {
    const b = document.createElement("button"); const u = URL.createObjectURL(p.thumb || p.blob);
    b.innerHTML = `<img src="${u}" alt="" loading="lazy">${p.fav ? '<span class="star">★</span>' : ""}`;
    b.onclick = () => openSaved(p);
    let t; b.addEventListener("touchstart", () => (t = setTimeout(async () => { if (confirm("Delete this pair?")) { await delPair(p.id); renderSaved(); } }, 700)), { passive: true });
    ["touchend", "touchmove"].forEach((ev) => b.addEventListener(ev, () => clearTimeout(t), { passive: true }));
    $("#savedGrid").appendChild(b);
  });
}
function openSaved(p) { openPreview({ ...p, src: URL.createObjectURL(p.blob), coverSrc: p.coverBlob ? URL.createObjectURL(p.coverBlob) : null, saved: true }); }

/* ---------- preview ---------- */
function tick() {
  const n = new Date();
  $("#pvTime").textContent = n.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M/i, "");
  $("#pvDate").textContent = n.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
}
async function openPreview(p) {
  current = p; mode = "closed"; tick();
  $("#preview").hidden = false; document.body.style.overflow = "hidden";
  await setMode("closed"); updateFav();
}
async function setMode(m) {
  mode = m; const f = $("#frame"); f.className = "frame " + m;
  $$("#seg button").forEach((b) => b.classList.toggle("on", b.dataset.m === m));
  const fixed = m === "closed" && current.coverSrc;
  $("#dragHint").style.opacity = m === "closed" && !fixed ? 1 : 0;
  const want = fixed ? current.coverSrc : current.src;
  if ($("#pvImg").getAttribute("src") !== want) { $("#pvImg").src = want; await $("#pvImg").decode().catch(() => {}); }
  requestAnimationFrame(layoutImg); setTimeout(layoutImg, 600);
}
function layoutImg() {
  const f = $("#frame"), img = $("#pvImg"); if (!img.naturalWidth) return;
  const fw = f.clientWidth, fh = f.clientHeight;
  if (mode === "open" || current.coverSrc) { Object.assign(img.style, { width: "100%", height: "100%", left: "0", transform: "none", objectFit: "cover" }); return; }
  // closed: show the inner image at full frame height and slide it to the cover slice
  const r = INNER.w / INNER.h; const iw = fh * r;
  Object.assign(img.style, { height: fh + "px", width: iw + "px", objectFit: "cover", left: "0", transform: `translateX(${-(iw - fw) * current.pos}px)` });
}
$("#seg").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setMode(b.dataset.m); });
window.addEventListener("resize", layoutImg);

// drag to adjust the cover slice
(() => {
  const f = $("#frame"); let sx = null, sp = 0;
  f.addEventListener("pointerdown", (e) => { if (mode !== "closed" || current.coverSrc) return; sx = e.clientX; sp = current.pos; f.setPointerCapture(e.pointerId); });
  f.addEventListener("pointermove", (e) => {
    if (sx === null) return; const fh = f.clientHeight, fw = f.clientWidth, iw = fh * INNER.w / INNER.h;
    current.pos = Math.min(1, Math.max(0, sp - (e.clientX - sx) / (iw - fw))); layoutImg();
  });
  const end = async () => { if (sx === null) return; sx = null; if (current.saved && current.id) { const all = await allPairs(); const p = all.find((x) => x.id === current.id); if (p) { p.pos = current.pos; putPair(p); } } };
  f.addEventListener("pointerup", end); f.addEventListener("pointercancel", end);
})();

$("#pvBack").onclick = () => { $("#preview").hidden = true; document.body.style.overflow = ""; renderRecent(); if ($("#v-saved").classList.contains("active")) renderSaved(); };

async function buildFiles() {
  const img = await loadImg(current.src);
  const inner = innerCanvas(img);
  const cover = current.coverSrc ? coverFromImage(await loadImg(current.coverSrc)) : coverCanvas(inner, current.pos);
  const stamp = new Date().toISOString().slice(0, 10); const slug = (current.name || "duo").replace(/[^\w]+/g, "-").toLowerCase();
  const [cb, ib] = await Promise.all([toBlob(cover), toBlob(inner)]);
  return [new File([cb], `${stamp} duo ${slug} cover.jpg`, { type: "image/jpeg" }), new File([ib], `${stamp} duo ${slug} inner.jpg`, { type: "image/jpeg" })];
}
$("#saveBtn").onclick = async () => {
  const btn = $("#saveBtn"); btn.disabled = true; btn.textContent = "Preparing…";
  try {
    const files = await buildFiles();
    if (navigator.canShare && navigator.canShare({ files })) {
      await navigator.share({ files }).catch((e) => { if (e.name !== "AbortError") throw e; });
    } else {
      $("#ssCover").src = URL.createObjectURL(files[0]); $("#ssInner").src = URL.createObjectURL(files[1]); $("#saveSheet").hidden = false;
    }
    toast("Set the cover when closed, the inner when open", 3200);
  } catch (e) { toast("Couldn't prepare the images. Try again."); }
  finally { btn.disabled = false; btn.textContent = "Save both to Photos"; }
};
$("#ssDone").onclick = () => ($("#saveSheet").hidden = true);

$("#remixBtn").onclick = () => generate(current.prompt, current.style || "Photo", current.name);

async function updateFav() { $("#favBtn").classList.toggle("faved", !!current.fav); $("#favBtn").textContent = current.fav ? "★ Favorite" : "Favorite"; }
$("#favBtn").onclick = async () => {
  current.fav = !current.fav;
  if (current.saved && current.id) {
    const p = (await allPairs()).find((x) => x.id === current.id); if (p) { p.fav = current.fav; await putPair(p); }
  } else if (current.fav) {
    // favoriting a built-in theme saves a copy to Saved
    const blob = await (await fetch(current.src)).blob(); const thumb = await (await fetch(`themes/${current.theme}-thumb.jpg`)).blob();
    const coverBlob = current.coverSrc ? await (await fetch(current.coverSrc)).blob() : null;
    const p = { id: uid(), name: current.name, prompt: current.prompt, style: current.style, blob, coverBlob, thumb, pos: current.pos, fav: true, created: Date.now() };
    await putPair(p); current = { ...current, id: p.id, saved: true };
  }
  updateFav(); toast(current.fav ? "Added to Saved" : "Removed from favorites");
};
$("#shareBtn").onclick = async () => {
  try { const files = await buildFiles(); if (navigator.canShare && navigator.canShare({ files })) await navigator.share({ files, title: current.name }); else toast("Sharing isn't available here"); }
  catch (e) { if (e.name !== "AbortError") toast("Couldn't share. Try again."); }
};

/* ---------- boot ---------- */
renderThemes(); renderChips(); renderRecent();
// Service worker: always check for a new version, and reload once when one takes over.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((r) => r.update()).catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!reloaded && navigator.serviceWorker.controller) { reloaded = true; location.reload(); } });
}
