/* JUNIGAMI — site estático que lê os jogos e as configurações do Apps Script (planilha Google). */
(function () {
  'use strict';

  /* ================= configuração ================= */
  const BASE = window.SITE_CONFIG || {};
  const DEF = {
    API_URL: BASE.API_URL || '',
    SITE_NAME: BASE.SITE_NAME || 'JUNIGAMI',
    TAGLINE: typeof BASE.TAGLINE === 'string' ? BASE.TAGLINE : 'Diário de um jogador',
    ICONE: BASE.ICONE || '🎮',
    DESCRICAO: BASE.DESCRICAO || 'Resenhas sinceras de um jogador apaixonado: notas, opiniões e listas dos jogos que passaram pelo controle.',
    RODAPE: typeof BASE.RODAPE === 'string' ? BASE.RODAPE : 'Resenhas sinceras de um jogador apaixonado por histórias, desafios e conquistas.',
    COPY: typeof BASE.COPY === 'string' ? BASE.COPY : 'Todas as opiniões são minhas.',
    AUTHOR: Object.assign({ nome: 'Juni', foto: '', bio: 'Gamer desde sempre, apaixonado por boas histórias, trilhas marcantes e jogos que ficam na cabeça muito depois dos créditos.' }, BASE.AUTHOR || {}),
    ABOUT: BASE.ABOUT || ['Este é o meu diário de jogos: um lugar para registrar o que joguei, o que quero jogar e, principalmente, o que eu realmente achei de cada um.', 'Aqui você encontra resenhas sinceras, notas por categoria e listas pessoais. Sem patrocínio e sem pressa: a opinião é só minha.'],
    SOCIAL: BASE.SOCIAL || {},
    PER_PAGE: BASE.PER_PAGE || 10,
    HOME: Object.assign({ finalizados: true, ultimas: true, top10: true, posts: true, generos: true }, BASE.HOME || {}),
    HERO: { qtd: 5, seg: 7 },
    LIVE: { canal: '', secao: true },
    FUNDO: { url: '', modo: 'cobrir', escurecer: 60, tamanho: 0 }
  };
  const CFG = JSON.parse(JSON.stringify(DEF));

  /* ---------- Twitch: faixa "live" abaixo do banner da página inicial ---------- */
  function twLogin(v) { const t = String(v || '').trim(), m = /twitch\.tv\/([A-Za-z0-9_]{3,25})/i.exec(t) || /^@?([A-Za-z0-9_]{3,25})$/.exec(t); return m ? m[1].toLowerCase() : ''; }
  const LIVE = { on: false, canal: '', embed: null, host: null, modal: null, timer: null, info: {} };
  const liveOk = () => CFG.LIVE.canal && CFG.LIVE.secao;
  const liveUrl = (x) => 'https://www.twitch.tv/' + (x || '') + CFG.LIVE.canal;
  function liveStripHtml() { return liveOk() ? '<section class="wrap livebar-w"><div class="livebar" id="livestrip"></div></section>' : ''; }
  function twEmbed(el, muted) {
    if (!window.Twitch || !window.Twitch.Embed) return null;
    try { return new window.Twitch.Embed(el.id, { width: '100%', height: '100%', channel: CFG.LIVE.canal, parent: [location.hostname], muted: muted, autoplay: true, layout: 'video' }); } catch (e) { console.warn('[live] erro ao criar o player', e); return null; }
  }
  function twLoad(cb) {
    if (window.Twitch && window.Twitch.Embed) return cb();
    if (LIVE.loading) { LIVE.loading.push(cb); return; }
    LIVE.loading = [cb];
    const sc = document.createElement('script'); sc.src = 'https://embed.twitch.tv/embed/v1.js'; sc.async = true;
    sc.onload = () => { const l = LIVE.loading; LIVE.loading = null; l.forEach(f => f()); };
    sc.onerror = () => { LIVE.loading = null; console.warn('[live] não foi possível carregar o player da Twitch'); };
    document.head.appendChild(sc);
  }
  /* desenha a faixa conforme o estado (offline: linha pequena; ao vivo: player à esquerda + informações) */
  function livePaint() {
    const el = $('#livestrip'); if (!el) { LIVE.host = null; LIVE.embed = null; return; }
    if (!liveOk()) { el.parentNode.remove(); return; }
    const c = CFG.LIVE, on = LIVE.on, I = LIVE.info, tw = `<i class="fa-brands fa-twitch"></i>`;
    const av = I.avatar ? `<img class="lb-av" id="liveAv" src="${esc(I.avatar)}" alt="" referrerpolicy="no-referrer">` : `<span class="lb-av ph" id="liveAv">${tw}</span>`;
    if (on) {
      if (LIVE.host && document.body.contains(LIVE.host) && !LIVE.modal) return; /* já está desenhado */
      el.className = 'livebar on';
      el.innerHTML = `<button type="button" class="lb-v" id="liveV" aria-label="Assistir à live"><img src="https://static-cdn.jtvnw.net/previews-ttv/live_user_${c.canal}-640x360.jpg?t=${Math.floor(Date.now() / 300000)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()"><span class="lb-play">${ic('play')}</span></button>
        <div class="lb-info"><div class="lb-top"><span class="live-tag on"><i></i><span>Ao vivo</span></span><span class="lb-views" id="liveViews">${I.viewers ? esc(I.viewers) + ' assistindo' : ''}</span></div>
          <h3 id="liveTitle">${esc(I.title || c.canal + ' está ao vivo agora!')}</h3>
          <p class="lb-game" id="liveGame">${I.game ? 'Jogando <b>' + esc(I.game) + '</b>' : ''}</p>
          <div class="lb-who">${av}<b>${esc(c.canal)}</b></div>
          <div class="lb-btns"><button type="button" class="btn primary" id="liveBig">${ic('play')}<span>Abrir player</span></button><a class="btn" href="${liveUrl()}" target="_blank" rel="noopener">${tw}<span>Ir para o canal</span></a><a class="btn" href="${liveUrl('subs/')}" target="_blank" rel="noopener"><span>Inscrever-se</span></a></div></div>`;
      $('#liveBig').onclick = liveOpenBig;
      LIVE.host = $('#liveV'); LIVE.embed = null;
      /* o vídeo só carrega quando a pessoa clica (assim a página não abre com anúncio) */
      LIVE.host.onclick = () => { if (LIVE.embed || LIVE.modal) return; LIVE.host.classList.add('go'); LIVE.host.innerHTML = ''; LIVE.host.onclick = null; twLoad(() => { if (document.body.contains(LIVE.host)) LIVE.embed = twEmbed(LIVE.host, false); }); };
    } else {
      LIVE.host = null; LIVE.embed = null;
      el.className = 'livebar off';
      el.innerHTML = `${av}<div class="lb-txt"><b>${esc(c.canal)}</b><span class="live-tag off"><i></i><span>Offline</span></span></div>
        <div class="lb-btns"><a class="btn sm primary" href="${liveUrl()}" target="_blank" rel="noopener">${tw}<span>Seguir canal</span></a><a class="btn sm" href="${liveUrl('subs/')}" target="_blank" rel="noopener"><span>Inscrever-se</span></a></div>`;
    }
  }
  function liveInfoPaint() {
    if (!LIVE.on) { if ($('#livestrip') && !LIVE.on) livePaint(); return; }
    const I = LIVE.info, set = (id, t) => { const e = $('#' + id); if (e) e.textContent = t; };
    if (I.title) set('liveTitle', I.title);
    set('liveGame', ''); const g = $('#liveGame'); if (g && I.game) g.innerHTML = 'Jogando <b>' + esc(I.game) + '</b>';
    set('liveViews', I.viewers ? I.viewers + ' assistindo' : '');
    const a = $('#liveAv'); if (a && I.avatar && a.tagName !== 'IMG') a.outerHTML = `<img class="lb-av" id="liveAv" src="${esc(I.avatar)}" alt="" referrerpolicy="no-referrer">`;
  }
  function liveOpenBig() {
    if (LIVE.modal) return;
    const m = document.createElement('div'); m.className = 'livemodal'; m.innerHTML = `<button type="button" class="lm-x" aria-label="Fechar">×</button><div class="lm-v" id="liveBigV"></div>`;
    document.body.appendChild(m); LIVE.modal = m;
    const el = $('#livestrip'); if (el) el.querySelector('#liveV') && (el.querySelector('#liveV').innerHTML = '');
    LIVE.embed = null;
    twLoad(() => { if (LIVE.modal) LIVE.modalEmbed = twEmbed($('#liveBigV'), false); });
    const fechar = () => { document.removeEventListener('keydown', esc_); m.remove(); LIVE.modal = null; LIVE.modalEmbed = null; LIVE.host = null; livePaint(); };
    const esc_ = e => { if (e.key === 'Escape') fechar(); };
    document.addEventListener('keydown', esc_);
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('.lm-x')) fechar(); });
  }
  function liveSetState(v) { if (LIVE.on === !!v && LIVE.painted) return; LIVE.on = !!v; LIVE.painted = true; livePaint(); }
  /* detecção: pergunta a um serviço público se o canal está no ar */
  async function dec(path) {
    try { const r = await fetch('https://decapi.me/twitch/' + path + '/' + encodeURIComponent(LIVE.canal), { cache: 'no-store' }); const t = (await r.text()).trim(); return r.ok && !/could not be found|error|not found/i.test(t) ? t : ''; } catch (e) { return ''; }
  }
  async function liveInfo() {
    const canal = LIVE.canal, I = LIVE.info;
    if (!I.avatar) { const a = await dec('avatar'); if (canal === LIVE.canal && /^https:\/\//.test(a)) I.avatar = a; }
    if (LIVE.on) {
      const [t, g, v] = await Promise.all([dec('title'), dec('game'), dec('viewercount')]);
      if (canal !== LIVE.canal) return;
      if (t) I.title = t; if (g) I.game = g; I.viewers = /^\d+$/.test(v) ? v : '';
    }
    liveInfoPaint();
  }
  async function liveCheck() {
    const canal = LIVE.canal; if (!canal || document.hidden) return;
    try {
      const r = await fetch('https://decapi.me/twitch/uptime/' + encodeURIComponent(canal), { cache: 'no-store' });
      const t = (await r.text()).trim();
      if (canal !== LIVE.canal) return;
      if (!r.ok || !t) throw new Error('sem resposta');
      liveSetState(!/offline|could not be found|not found|error|invalid/i.test(t));
      liveInfo();
    } catch (e) { console.warn('[live] não foi possível verificar se o canal está ao vivo', e); }
  }
  function liveSetup() {
    const c = CFG.LIVE;
    if (c.canal === LIVE.canal) { livePaint(); return; }
    clearInterval(LIVE.timer);
    LIVE.canal = c.canal; LIVE.on = false; LIVE.painted = false; LIVE.embed = null; LIVE.host = null; LIVE.info = {};
    livePaint();
    if (!c.canal || !/^https?:$/.test(location.protocol)) return; /* a Twitch só funciona em site publicado */
    liveCheck(); LIVE.timer = setInterval(liveCheck, 90 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) liveCheck(); });
  }

  /* aplica as configurações vindas da planilha (aba "Site" do formulário) */
  function applySite(s) {
    if (!s || typeof s !== 'object') return;
    const txt = (v, d) => typeof v === 'string' ? v.trim() : d;
    CFG.SITE_NAME = txt(s.nome, '') || DEF.SITE_NAME;
    CFG.TAGLINE = txt(s.tagline, DEF.TAGLINE);
    CFG.ICONE = txt(s.icone, '') || DEF.ICONE;
    CFG.DESCRICAO = txt(s.descricao, DEF.DESCRICAO);
    CFG.RODAPE = txt(s.rodape, DEF.RODAPE);
    CFG.COPY = txt(s.copyright, DEF.COPY);
    const a = s.autor && typeof s.autor === 'object' ? s.autor : {};
    CFG.AUTHOR = { nome: txt(a.nome, '') || DEF.AUTHOR.nome, foto: txt(a.foto, ''), bio: txt(a.bio, DEF.AUTHOR.bio) };
    CFG.ABOUT = typeof s.sobre === 'string' ? s.sobre.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean) : DEF.ABOUT;
    CFG.SOCIAL = s.social && typeof s.social === 'object' ? s.social : DEF.SOCIAL;
    CFG.LINKS = Array.isArray(s.links) ? s.links.slice(0, 3) : [];
    const pp = Number(s.porPagina);
    CFG.PER_PAGE = pp >= 3 && pp <= 50 ? Math.round(pp) : DEF.PER_PAGE;
    CFG.HOME = Object.assign({}, DEF.HOME, s.home && typeof s.home === 'object' ? s.home : {});
    const he = s.hero && typeof s.hero === 'object' ? s.hero : {}, lim = (v, mn, mx, d) => { v = Number(v); return v >= mn && v <= mx ? Math.round(v) : d; };
    CFG.HERO = { qtd: lim(he.qtd, 1, 8, DEF.HERO.qtd), seg: lim(he.seg, 3, 30, DEF.HERO.seg) };
    const lv = s.live && typeof s.live === 'object' ? s.live : {};
    CFG.LIVE = { canal: twLogin(lv.canal) || twLogin(CFG.SOCIAL && CFG.SOCIAL.twitch), secao: lv.secao !== false };
    const fu = s.fundo && typeof s.fundo === 'object' ? s.fundo : {};
    CFG.FUNDO = { url: typeof fu.url === 'string' ? fu.url.trim() : '', modo: fu.modo === 'repetir' ? 'repetir' : 'cobrir', escurecer: lim(fu.escurecer, 0, 90, DEF.FUNDO.escurecer), tamanho: lim(fu.tamanho, 0, 800, 0) };
    applyFundo();
    setFavicon(CFG.ICONE);
    liveSetup();
  }
  /* imagem de fundo do site (única ou repetida) */
  function applyFundo() {
    const f = CFG.FUNDO, b = document.body, st = document.documentElement.style, u = /^https?:\/\//i.test(f.url) ? f.url : '';
    if (!u) { b.classList.remove('has-bg', 'bg-repeat'); return; }
    st.setProperty('--bgimg', 'url("' + u.replace(/"/g, '%22') + '")');
    st.setProperty('--bgdim', String(f.escurecer / 100));
    st.setProperty('--bgsize', f.modo === 'repetir' ? (f.tamanho > 0 ? f.tamanho + 'px' : 'auto') : 'cover');
    b.classList.add('has-bg'); b.classList.toggle('bg-repeat', f.modo === 'repetir');
  }

  const app = document.getElementById('app');
  const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  let DATA = { jogos: [], tema: null, posts: [] };
  let DEMO = false, lastSig = '', loaded = false;

  /* ================= utilidades ================= */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const enc = encodeURIComponent;
  const safeUrl = u => { u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u : ''; };
  const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const initials = t => String(t).trim().split(/\s+/).slice(0, 3).map(w => w[0] || '').join('').toUpperCase();
  const nota = n => n == null ? '—' : (Math.round(n * 10) / 10 >= 10 ? '10' : n.toFixed(1));
  const cnt = n => n == null ? '' : `<span data-count="${n}">${nota(n)}</span>`;
  const fnum = n => String(Math.round(n * 10) / 10).replace('.', ',');
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  function fdata(iso) {
    if (!iso) return '';
    const d = new Date(iso); if (isNaN(d)) return '';
    return d.getDate() + ' de ' + MESES[d.getMonth()] + ', ' + d.getFullYear();
  }
  function fdataC(iso) { /* dd/mm/aa */
    if (!iso) return '';
    const d = new Date(iso); if (isNaN(d)) return '';
    const z = n => String(n).padStart(2, '0');
    return z(d.getDate()) + '/' + z(d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2);
  }
  function flanc(s) {
    const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/.exec(String(s || '')); if (!m) return '';
    if (!m[2]) return m[1];
    return (m[3] ? (+m[3]) + ' de ' : '') + MESES[+m[2] - 1] + (m[3] ? ', ' : ' de ') + m[1];
  }
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2800); }
  function setMeta(title, desc) {
    document.title = (title ? title + ' · ' + CFG.SITE_NAME : CFG.SITE_NAME + (CFG.TAGLINE ? ' · ' + CFG.TAGLINE : ''));
    const m = document.querySelector('meta[name=description]'); if (m) m.setAttribute('content', String(desc || CFG.DESCRICAO).slice(0, 160));
  }
  let favEmoji = '🎮';
  function setFavicon(emoji) {
    if (emoji) favEmoji = emoji;
    const f = document.getElementById('fav'); if (!f) return;
    if (favEmoji === '🎮') { /* ícone neutro da marca: funciona com qualquer cor de destaque */
      f.type = 'image/svg+xml'; f.href = 'favicon.svg';
    } else {
      f.type = 'image/svg+xml';
      f.href = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>${favEmoji}</text></svg>`);
    }
  }

  /* ================= ícones ================= */
  const P = {
    gamepad: '<line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258A4 4 0 0 0 17.32 5z"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    arr: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    chl: '<path d="m15 18-6-6 6-6"/>', chr: '<path d="m9 18 6-6-6-6"/>', chu: '<path d="m18 15-6-6-6 6"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    cal: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
    check: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    tick: '<path d="M20 6 9 17l-5-5"/>',
    xc: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    crown: '<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/>',
    skull: '<path d="m12.5 17-.5-1-.5 1h1z"/><path d="M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="12" r="1"/>',
    pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
    bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
    pen: '<path d="M12 20h9"/><path d="M16.4 3.6a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    swords: '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" x2="19" y1="19" y2="13"/><line x1="16" x2="20" y1="16" y2="20"/><line x1="19" x2="21" y1="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" x2="9" y1="14" y2="18"/><line x1="7" x2="4" y1="17" y2="20"/><line x1="3" x2="5" y1="19" y2="21"/>',
    compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    aim: '<circle cx="12" cy="12" r="10"/><line x1="22" x2="18" y1="12" y2="12"/><line x1="6" x2="2" y1="12" y2="12"/><line x1="12" x2="12" y1="6" y2="2"/><line x1="12" x2="12" y1="22" y2="18"/>',
    grid: '<rect width="7" height="7" x="3" y="3"/><rect width="7" height="7" x="14" y="3"/><rect width="7" height="7" x="14" y="14"/><rect width="7" height="7" x="3" y="14"/>',
    gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    insta: '<rect width="20" height="20" x="2" y="2" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>',
    yt: '<path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/>',
    twitch: '<path d="M21 2H3v16h5v4l4-4h5l4-4V2zm-10 9V7m5 4V7"/>',
    x: '<path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/>',
    tiktok: '<path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/>',
    discord: '<path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M21 16v2a4 4 0 0 1-4 4h-5"/>',
    steam: '<circle cx="12" cy="12" r="10"/><circle cx="15.5" cy="9.5" r="2.5"/><path d="m3.5 13 5 2m0 0a2 2 0 1 0 1.5 3.4A2 2 0 0 0 8.5 15z"/>',
    wa: '<path d="M3 21l1.65-4.9A8.5 8.5 0 1 1 8 19.3z"/><path d="M9 10c.5 2 2 3.5 4 4l1.2-1.2a.6.6 0 0 1 .7-.1l1.6.8c.3.2.4.5.3.8-.3 1-1.3 1.7-2.4 1.6-3.2-.4-6-3.2-6.4-6.4-.1-1.1.6-2.1 1.6-2.4.3-.1.6 0 .8.3l.8 1.6c.1.2.1.5-.1.7z"/>'
  };
  const ic = n => `<svg class="i" viewBox="0 0 24 24">${P[n] || ''}</svg>`;
  const GENRE_ICON = { 'Ação': 'swords', 'Luta': 'swords', 'Aventura': 'compass', 'Mundo aberto': 'compass', 'Metroidvania': 'compass', 'RPG': 'shield', 'JRPG': 'shield', 'Soulslike': 'shield',
    'Terror': 'skull', 'Sobrevivência': 'skull', 'Tiro': 'aim', 'Estratégia': 'grid', 'Puzzle': 'grid', 'Simulação': 'grid', 'Esportes': 'trophy', 'Corrida': 'gauge' };
  const gIcon = g => ic(GENRE_ICON[g] || 'gamepad');

  /* ================= dados ================= */
  const STATUS_COLORS = { 'Quero jogar': '#38bdf8', 'Jogando': '#818cf8', 'Finalizado': '#34d399', '100% / Platinado': '#fbbf24', 'Pausado': '#94a3b8', 'Abandonado': '#f87171' };
  const STATUS_PLAYED = ['Jogando', 'Finalizado', '100% / Platinado', 'Pausado', 'Abandonado'];
  const CLASS_COLORS = { 'L': '#22c55e', '10': '#38bdf8', '12': '#facc15', '14': '#fb923c', '16': '#ef4444', '18': '#e5e7eb' };
  const CRIT = [['gameplay', 'Jogabilidade'], ['historia', 'História'], ['direcaoArtistica', 'Direção artística'], ['som', 'Trilha sonora'], ['designEExp', 'Design & experiência']];

  function normalize(j) {
    const n = j.notas || {};
    const arr = a => Array.isArray(a) ? a.filter(Boolean) : [];
    const num = v => (v === '' || v == null || isNaN(Number(v))) ? null : Number(v);
    return {
      id: j.id, titulo: String(j.titulo || ''), subtitulo: j.subtitulo || '', desenvolvedora: j.desenvolvedora || '', lancamento: j.lancamento || '',
      plataformas: arr(j.plataformas), generos: arr(j.generos), classificacao: String(j.classificacao || ''), capa: j.capa || '', sinopse: j.sinopse || '',
      screenshots: arr(j.screenshots).map(safeUrl).filter(Boolean), status: j.status || '', top10: num(j.top10), destaque: !!j.destaque,
      notas: { gameplay: num(n.gameplay), historia: num(n.historia), direcaoArtistica: num(n.direcaoArtistica), som: num(n.som), designEExp: num(n.designEExp), final: num(n.final) },
      tempoJogo: num(j.tempoJogo), dificuldade: j.dificuldade || '', replay: j.replay || '', recomendo: j.recomendo || '',
      positivos: arr(j.positivos), negativos: arr(j.negativos), fraseDestaque: j.fraseDestaque || '', veredito: j.veredito || '', resenha: j.resenha || '', data: j.data || ''
    };
  }
  const J = () => DATA.jogos;
  const POSTS = () => DATA.posts;
  const normPost = p => ({ id: String(p.id), titulo: String(p.titulo), resumo: String(p.resumo || ''), capa: safeUrl(p.capa), tags: (Array.isArray(p.tags) ? p.tags : String(p.tags || '').split(',')).map(t => String(t).trim()).filter(Boolean), data: String(p.data || '').slice(0, 10), jogoId: String(p.jogoId || ''), texto: String(p.texto || '') });
  const readMin = p => Math.max(1, Math.round(p.texto.split(/\s+/).filter(Boolean).length / 200));

  const isQuero = j => j.status === 'Quero jogar';
  const hasScore = j => j.notas.final != null;
  const hasReview = j => !!String(j.resenha || '').trim();
  const finished = j => j.status === 'Finalizado' || j.status === '100% / Platinado';
  const byDate = (a, b) => String(b.data || '').localeCompare(String(a.data || '')) || (Number(b.id) - Number(a.id));
  const lnk = j => '#/jogo/' + enc(j.id);
  const exc = (j, n) => {
    const t = (j.fraseDestaque || j.veredito || j.resenha || j.sinopse || '').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t;
  };
  function genreStats() {
    const m = new Map();
    J().filter(hasReview).forEach(j => j.generos.forEach(g => m.set(g, (m.get(g) || 0) + 1)));
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
  }
  const SORT = {
    recentes: byDate,
    nota: (a, b) => (b.notas.final == null ? -1 : b.notas.final) - (a.notas.final == null ? -1 : a.notas.final) || byDate(a, b),
    titulo: (a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'),
    horas: (a, b) => (b.tempoJogo == null ? -1 : b.tempoJogo) - (a.tempoJogo == null ? -1 : a.tempoJogo),
    lancamento: (a, b) => String(b.lancamento).localeCompare(String(a.lancamento))
  };
  const SORT_LABELS = [['recentes', 'Mais recentes'], ['nota', 'Maior nota'], ['titulo', 'Título (A–Z)'], ['horas', 'Mais horas jogadas'], ['lancamento', 'Lançamento']];

  /* ================= componentes ================= */
  function pic(src, title, cls) {
    const u = safeUrl(src);
    return `<div class="pic ${cls || ''}" style="--h:${hue(title)}"><span class="ph">${esc(initials(title))}</span>${u ? `<img src="${esc(u)}" alt="${esc(title)}" loading="lazy" referrerpolicy="no-referrer">` : ''}</div>`;
  }
  const chip = s => s ? `<span class="schip" style="--c:${STATUS_COLORS[s] || '#888'}">${esc(s)}</span>` : '';
  /* Markdown simples e seguro (usado no site e na prévia do formulário) */
  /* ---- incorporar vídeos/posts: só sites conhecidos, sempre com IDs validados ---- */
  function embedHtml(url) {
    const E = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    let x; try { x = new URL(url); } catch (e) { return ''; }
    if (!/^https?:$/.test(x.protocol)) return '';
    const h = x.hostname.toLowerCase().replace(/^(www|m|mobile|music|open|store|clips|player)\./, ''), p = x.pathname, q = x.searchParams; let m;
    const PLAY = '<span class="emb-play"><svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="7 4 20 12 7 20"/></svg></span>';
    const cap = (nome, href, label) => '<figcaption><span class="emb-src">' + nome + '</span><a href="' + E(href) + '" target="_blank" rel="noopener noreferrer">' + label + '</a></figcaption>';
    const wrap = (cls, inner, nome, href, label) => '<figure class="emb ' + cls + '">' + inner + cap(nome, href, label) + '</figure>';
    /* YouTube */
    let id = '';
    if (h === 'youtu.be') id = p.slice(1).split('/')[0];
    else if (h === 'youtube.com' || h === 'youtube-nocookie.com') { if (p === '/watch') id = q.get('v') || ''; else if ((m = /^\/(shorts|live|embed|v)\/([\w-]+)/.exec(p))) id = m[2]; }
    if (id) {
      if (!/^[\w-]{11}$/.test(id)) return '';
      const ts = q.get('t') || q.get('start') || '0'; let t = 0;
      if (/^\d+$/.test(ts)) t = +ts; else if ((m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(ts))) t = (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
      return wrap('emb-yt', '<div class="emb-box" data-load="yt" data-id="' + id + '" data-t="' + t + '" role="button" tabindex="0" aria-label="Reproduzir vídeo"><img src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer">' + PLAY + '</div>', 'YouTube', 'https://www.youtube.com/watch?v=' + id, 'Abrir no YouTube');
    }
    /* Twitch */
    if (h === 'twitch.tv' || h === 'twitch.tv') {
      let k = '', v = '';
      if ((m = /^\/videos\/(\d+)/.exec(p))) { k = 'video'; v = m[1]; }
      else if ((m = /^\/[\w]{3,25}\/clip\/([\w-]+)/.exec(p))) { k = 'clip'; v = m[1]; }
      else if ((m = /^\/([A-Za-z0-9_]{3,25})\/?$/.exec(p))) { k = 'channel'; v = m[1]; }
      if (k) return wrap('emb-tw', '<div class="emb-box tw" data-load="tw" data-k="' + k + '" data-id="' + E(v) + '" role="button" tabindex="0" aria-label="Carregar player da Twitch">' + PLAY + '<b class="emb-lab">' + (k === 'video' ? 'Vídeo da Twitch' : k === 'clip' ? 'Clipe da Twitch' : 'Canal ' + E(v) + ' na Twitch') + '</b></div>', 'Twitch', 'https://www.twitch.tv' + (k === 'video' ? '/videos/' + v : k === 'channel' ? '/' + v : p), 'Abrir na Twitch');
    }
    if (x.hostname.toLowerCase() === 'clips.twitch.tv' && (m = /^\/([\w-]+)/.exec(p))) return wrap('emb-tw', '<div class="emb-box tw" data-load="tw" data-k="clip" data-id="' + E(m[1]) + '" role="button" tabindex="0" aria-label="Carregar clipe">' + PLAY + '<b class="emb-lab">Clipe da Twitch</b></div>', 'Twitch', 'https://clips.twitch.tv/' + m[1], 'Abrir na Twitch');
    /* Spotify */
    if (x.hostname.toLowerCase() === 'open.spotify.com' && (m = /^\/(?:intl-[\w-]+\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{22})/.exec(p))) {
      const alto = /album|playlist|artist/.test(m[1]) ? 352 : 152;
      return wrap('emb-sp', '<iframe src="https://open.spotify.com/embed/' + m[1] + '/' + m[2] + '" height="' + alto + '" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" title="Spotify"></iframe>', 'Spotify', 'https://open.spotify.com/' + m[1] + '/' + m[2], 'Abrir no Spotify');
    }
    /* SoundCloud */
    if (h === 'soundcloud.com' && /^\/[\w-]+\/[\w-]+/.test(p)) {
      const alto = /\/sets\//.test(p) ? 300 : 166;
      return wrap('emb-sc', '<iframe src="https://w.soundcloud.com/player/?url=' + encodeURIComponent('https://soundcloud.com' + p) + '&color=%23b4f03b&visual=false&show_comments=false" height="' + alto + '" allow="autoplay" loading="lazy" title="SoundCloud"></iframe>', 'SoundCloud', 'https://soundcloud.com' + p, 'Abrir no SoundCloud');
    }
    /* Vimeo */
    if (h === 'vimeo.com' && (m = /^\/(\d{5,12})/.exec(p))) return wrap('emb-vm', '<div class="emb-16x9"><iframe src="https://player.vimeo.com/video/' + m[1] + '?dnt=1" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy" title="Vimeo"></iframe></div>', 'Vimeo', 'https://vimeo.com/' + m[1], 'Abrir no Vimeo');
    /* Steam (cartão do jogo) */
    if (x.hostname.toLowerCase() === 'store.steampowered.com' && (m = /^\/app\/(\d{1,9})/.exec(p))) return wrap('emb-st', '<iframe src="https://store.steampowered.com/widget/' + m[1] + '/" height="190" loading="lazy" title="Steam"></iframe>', 'Steam', 'https://store.steampowered.com/app/' + m[1], 'Abrir na Steam');
    /* X / Twitter */
    if ((h === 'x.com' || h === 'twitter.com') && (m = /^\/(\w{1,20})\/status\/(\d{5,25})/.exec(p))) {
      const u = 'https://twitter.com/' + m[1] + '/status/' + m[2];
      return wrap('emb-x', '<div class="emb-box x" data-load="x" data-url="' + E(u) + '" role="button" tabindex="0" aria-label="Carregar post do X"><b class="emb-lab">Post de @' + E(m[1]) + ' no X</b><span class="emb-sub">Toque para carregar o post</span></div>', 'X', u, 'Abrir no X');
    }
    /* outros sites conhecidos: cartão com link (sem player) */
    const OUT = { 'instagram.com': 'Instagram', 'tiktok.com': 'TikTok', 'bsky.app': 'Bluesky', 'reddit.com': 'Reddit', 'facebook.com': 'Facebook', 'kick.com': 'Kick' };
    if (OUT[h]) return '<figure class="emb emb-link"><a class="emb-box lk" href="' + E(x.href) + '" target="_blank" rel="noopener noreferrer"><b class="emb-lab">Ver no ' + OUT[h] + '</b><span class="emb-sub">' + E(x.hostname.replace(/^www\./, '') + (p.length > 1 ? p.slice(0, 40) : '')) + '</span></a></figure>';
    return '';
  }

  function mdHtml(src) {
    const E = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const inl = s => E(s)
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, t, u) => '<a href="' + u + '" target="_blank" rel="noopener">' + t + '</a>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/__(.+?)__/g, '<u>$1</u>')
      .replace(/~~(.+?)~~/g, '<s>$1</s>')
      .replace(/(^|[^*])\*(?!\s)([^*]+?)\*(?!\*)/g, '$1<em>$2</em>');
    const L = String(src || '').replace(/\r/g, '').split('\n'), out = []; let i = 0, para = [];
    const flush = () => { if (para.length) { out.push('<p>' + para.map(inl).join('<br>') + '</p>'); para = []; } };
    const img = ln => { const m = /^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)(?:\{(larga|esq|dir)\})?$/.exec(ln.trim()); return m ? { alt: m[1], url: m[2], mode: m[3] || 'larga' } : null; };
    const fig = (g, cls) => '<figure' + (cls ? ' class="' + cls + '"' : '') + '><img src="' + E(g.url) + '" alt="' + E(g.alt) + '" loading="lazy" referrerpolicy="no-referrer">' + (g.alt ? '<figcaption>' + inl(g.alt) + '</figcaption>' : '') + '</figure>';
    while (i < L.length) {
      const t = L[i].trim(); let m;
      if (!t) { flush(); i++; continue; }
      if (t === ':::galeria') { flush(); const gs = []; i++; while (i < L.length && L[i].trim() !== ':::') { const g = img(L[i]); if (g) gs.push(g); i++; } i++; if (gs.length) out.push('<div class="gal n' + Math.min(gs.length, 4) + '">' + gs.map(g => fig(g)).join('') + '</div>'); continue; }
      if (/^https?:\/\/\S+$/.test(t)) { const eh = embedHtml(t); if (eh) { flush(); out.push(eh); i++; continue; } }
      const g = img(t); if (g) { flush(); out.push(fig(g, 'fig ' + g.mode)); i++; continue; }
      if ((m = /^(#{2,3})\s+(.+)$/.exec(t))) { flush(); out.push('<h' + m[1].length + '>' + inl(m[2]) + '</h' + m[1].length + '>'); i++; continue; }
      if (/^-{3,}$/.test(t)) { flush(); out.push('<hr>'); i++; continue; }
      if (t[0] === '>') { flush(); const q = []; while (i < L.length && L[i].trim()[0] === '>') { q.push(L[i].trim().replace(/^>\s?/, '')); i++; } out.push('<blockquote>' + q.map(inl).join('<br>') + '</blockquote>'); continue; }
      if (/^[-*]\s+/.test(t)) { flush(); const it = []; while (i < L.length && /^[-*]\s+/.test(L[i].trim())) { it.push(L[i].trim().replace(/^[-*]\s+/, '')); i++; } out.push('<ul>' + it.map(x => '<li>' + inl(x) + '</li>').join('') + '</ul>'); continue; }
      if (/^\d+[.)]\s+/.test(t)) { flush(); const it = []; while (i < L.length && /^\d+[.)]\s+/.test(L[i].trim())) { it.push(L[i].trim().replace(/^\d+[.)]\s+/, '')); i++; } out.push('<ol>' + it.map(x => '<li>' + inl(x) + '</li>').join('') + '</ol>'); continue; }
      para.push(t); i++;
    }
    flush(); return out.join('\n');
  }
  
  function sec(title, icon, href, body, label) {
    return `<section class="sec"><div class="sec-h"><span class="ico">${ic(icon)}</span><h2>${esc(title)}</h2>${href ? `<a class="btn line" href="${href}">${esc(label || 'Ver todos')}</a>` : ''}</div>${body}</section>`;
  }
  /* só jogos com resenha têm página própria; os outros viram cartões sem link */
  const tagOpen = (j, cls) => hasReview(j) ? `<a class="${cls}" href="${lnk(j)}">` : `<div class="${cls} nolink">`;
  const tagClose = j => hasReview(j) ? '</a>' : '</div>';
  function gcard(j, o) {
    o = o || {};
    const info = !hasReview(j) ? `<small class="gc-info">${[j.data ? fdataC(j.data) : '', j.status || ''].filter(Boolean).map(esc).join(' · ')}</small>` : '';
    return `${tagOpen(j, 'gcard')}${pic(j.capa, j.titulo, 'p34')}${o.rank ? `<span class="rank r${o.rank}">${o.rank}</span>` : ''}<div class="gc-foot"><span class="gc-t"><b>${esc(j.titulo)}</b>${info}</span>${j.tempoJogo != null ? `<span class="hbadge">${fnum(j.tempoJogo)}h</span>` : ''}</div>${tagClose(j)}`;
  }
  function rail(list, rank) {
    return `<div class="rail-wrap"><button class="rail-btn l" data-rail="-1" aria-label="Anterior">${ic('chl')}</button><div class="rail">${list.map((j, i) => gcard(j, rank ? { rank: j.top10 || i + 1 } : {})).join('')}</div><button class="rail-btn r" data-rail="1" aria-label="Próximo">${ic('chr')}</button></div>`;
  }
  function rcard(j) {
    return `<a class="rcard" href="${lnk(j)}"><div class="rc-img">${pic(j.capa || j.screenshots[0], j.titulo)}${hasScore(j) ? `<span class="sbadge">${nota(j.notas.final)}</span>` : ''}<h3>${esc(j.titulo)}</h3></div>
      <div class="rc-body"><div class="rc-meta"><span>${esc(j.generos.slice(0, 2).join(' / '))}</span><span>${ic('cal')}${esc(fdataC(j.data))}</span></div><p>${esc(exc(j, 95))}</p><span class="rc-link">Ler resenha ${ic('arr')}</span></div></a>`;
  }
  function row(j, o) {
    o = o || {};
    const sc = j.notas.final, sep = '<i class="sep"></i>';
    const meta = [j.generos.length ? `<span>${esc(j.generos.slice(0, 2).join(' / '))}</span>` : '', j.tempoJogo != null ? `<span>${ic('clock')}${fnum(j.tempoJogo)}h</span>` : '', j.plataformas.length ? `<span>${esc(j.plataformas.slice(0, 2).join(', '))}</span>` : ''].filter(Boolean).join(sep);
    return `${tagOpen(j, 'row')}${o.rank ? `<span class="rowrank">${o.rank}</span>` : ''}${pic(j.capa || j.screenshots[0], j.titulo, 'rimg')}
      <div class="rbody"><div class="rhead"><h3>${esc(j.titulo)}</h3>${j.data ? `<span class="rdate">${ic('cal')}${esc(fdataC(j.data))}</span>` : ''}</div><p>${esc(exc(j, 150))}</p>
      <div class="rmeta">${meta}${chip(j.status)}</div></div>
      <div class="rscore">${sc != null ? `${cnt(sc)}<small>/10</small>` : ''}</div>${tagClose(j)}`;
  }
  /* ---- barra lateral das páginas internas ---- */
  const platIco = p => { const m = PLAT_FA.find(([re]) => re.test(p)); return m ? `<i class="fa-brands fa-${m[1]}"></i>` : ic('monitor'); };
  const sbox = (t, body, cls) => `<div class="sbox ${cls || ''}"><h3>${esc(t)}</h3>${body}</div>`;
  function sideGens(cur) {
    const gs = genreStats(); if (!gs.length) return '';
    const MAX = 8, many = gs.length > MAX;
    let show = many ? gs.slice(0, MAX) : gs;
    if (many && cur && !show.some(x => x[0] === cur)) { const c = gs.find(x => x[0] === cur); if (c) show = show.slice(0, MAX - 1).concat([c]); }
    const sel = many ? `<select class="gsel" id="gsel" aria-label="Todos os gêneros"><option value="">Todos os gêneros (${gs.length})</option>${[...gs].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR')).map(([g]) => `<option value="${esc(g)}"${g === cur ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select>` : '';
    return sbox('Navegação por gênero', '<div class="sgens">' + show.map(([g, n]) => `<a href="#/genero/${enc(g)}" class="${g === cur ? 'on' : ''}">${gIcon(g)}<span><b>${esc(g)}</b><small>${n} ${n === 1 ? 'resenha' : 'resenhas'}</small></span></a>`).join('') + '</div>' + sel);
  }
  function sideHot() {
    const l = J().filter(j => hasReview(j) && hasScore(j)).sort(SORT.nota).slice(0, 4); if (!l.length) return '';
    return sbox('Em alta', '<div class="shl">' + l.map(j => `<a href="${lnk(j)}">${pic(j.capa || j.screenshots[0], j.titulo, 'simg')}<b>${esc(j.titulo)}</b><span>${nota(j.notas.final)}<small>/10</small></span></a>`).join('') + '</div>');
  }
  function gtile(g, n) {
    return `<a class="gtile" href="#/genero/${enc(g)}">${gIcon(g)}<b>${esc(g)}</b><small>${n} ${n === 1 ? 'resenha' : 'resenhas'}</small></a>`;
  }
  function scoreBox(j, vazio) {
    const n = j.notas;
    /* sem nota: mantém o espaço com tudo zerado, para o layout ser sempre o mesmo */
    const rows = CRIT.filter(([k]) => vazio || n[k] != null).map(([k, l], i) => `<li style="--i:${i}"><span>${l}</span><b>${vazio ? '0.0' : nota(n[k])}</b><i class="bar" style="--w:${vazio ? 0 : n[k] * 10}%"></i></li>`).join('');
    return `<aside class="scorebox${vazio ? ' nil' : ''}"><div class="sb-lab">Minha nota</div><div class="sb-big">${vazio ? '0.0' : cnt(n.final)}<small>/10</small></div>${rows ? `<ul>${rows}</ul>` : ''}${vazio ? '<q>Ainda sem nota.</q>' : j.fraseDestaque ? `<q>“${esc(j.fraseDestaque)}”</q>` : ''}</aside>`;
  }
  /* ícones de marca (Font Awesome) para as plataformas que têm um; as outras viram texto */
  const PLAT_FA = [[/^(pc|windows)\b/i, 'windows'], [/steam/i, 'steam'], [/playstation|^ps\s?\d|^psp|vita/i, 'playstation'], [/xbox/i, 'xbox'], [/switch/i, 'nintendo-switch'],
    [/android/i, 'android'], [/^(ios|iphone|ipad|mac)/i, 'apple'], [/linux/i, 'linux']];
  function platsHtml(list) {
    const ico = new Map(), txt = [];
    list.forEach(p => { const m = PLAT_FA.find(([re]) => re.test(p)); if (m) { if (!ico.has(m[1])) ico.set(m[1], []); ico.get(m[1]).push(p); } else txt.push(p); });
    const mais = txt.length > 6 ? txt.length - 6 : 0;
    return [...ico].map(([fa, ps]) => `<i class="fa-brands fa-${fa} pf" data-tip="${esc(ps.join(', '))}" aria-label="${esc(ps.join(', '))}"></i>`).join('')
      + (txt.length ? `<span class="ptxt">${esc(txt.slice(0, 6).join(' · '))}${mais ? ` <em data-tip="${esc(txt.slice(6).join(', '))}">+${mais}</em>` : ''}</span>` : '');
  }
  const empty = (t, d) => `<div class="state"><h2>${esc(t)}</h2><p>${esc(d || '')}</p></div>`;
  const emptyBtn = (t, d, href, label) => `<div class="state"><h2>${esc(t)}</h2><p>${esc(d || '')}</p><a class="btn primary" href="${href}">${esc(label)}</a></div>`;
  function pagerHtml(cur, pages) {
    if (pages <= 1) return '';
    const nums = [];
    for (let i = 1; i <= pages; i++) {
      if (i === 1 || i === pages || Math.abs(i - cur) <= 1) nums.push(i);
      else if (nums[nums.length - 1] !== '…') nums.push('…');
    }
    return `<button data-page="${cur - 1}" ${cur === 1 ? 'disabled' : ''} aria-label="Página anterior">${ic('chl')}</button>` +
      nums.map(n => n === '…' ? '<span>…</span>' : `<button data-page="${n}" class="${n === cur ? 'on' : ''}">${n}</button>`).join('') +
      `<button data-page="${cur + 1}" ${cur === pages ? 'disabled' : ''} aria-label="Próxima página">${ic('chr')}</button>`;
  }
  const paras = t => String(t).split(/\n{2,}/).map(p => p.trim()).filter(Boolean).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');

  /* ================= tema ================= */
  function lum(hex) {
    const c = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4));
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  }
  function applyTheme(t) {
    const ok = /^#[0-9a-f]{6}$/i;
    if (!t || !ok.test(t.acc) || !ok.test(t.acc2)) return;
    const s = document.documentElement.style;
    s.setProperty('--acc', t.acc); s.setProperty('--acc2', t.acc2);
    s.setProperty('--on-acc', lum(t.acc) > .38 ? '#0a0a0e' : '#ffffff');
    s.setProperty('--on-acc2', lum(t.acc2) > .38 ? '#0a0a0e' : '#ffffff');
    try { localStorage.setItem('junigami:tema', JSON.stringify({ acc: t.acc, acc2: t.acc2 })); } catch (e) {}
    setFavicon();
  }

  /* ================= cabeçalho / rodapé ================= */
  const NAV_ALL = [['inicio', '#/', 'Início'], ['resenhas', '#/resenhas', 'Resenhas'], ['top10', '#/top10', 'Top 10'], ['blog', '#/blog', 'Blog'], ['generos', '#/generos', 'Gêneros'], ['listas', '#/listas', 'Listas'], ['sobre', '#/sobre', 'Sobre']];
  const NAV = () => NAV_ALL.filter(([k]) => k !== 'blog' || POSTS().length);
  const SOC_FA = [['instagram', 'instagram', 'Instagram'], ['youtube', 'youtube', 'YouTube'], ['twitch', 'twitch', 'Twitch'], ['x', 'x-twitter', 'X'], ['tiktok', 'tiktok', 'TikTok'], ['discord', 'discord', 'Discord'], ['steam', 'steam', 'Steam'],
    ['facebook', 'facebook', 'Facebook'], ['threads', 'threads', 'Threads'], ['bluesky', 'bluesky', 'Bluesky'], ['reddit', 'reddit-alien', 'Reddit'], ['github', 'github', 'GitHub'], ['telegram', 'telegram', 'Telegram'],
    ['spotify', 'spotify', 'Spotify'], ['pinterest', 'pinterest', 'Pinterest'], ['linkedin', 'linkedin-in', 'LinkedIn'], ['whatsapp', 'whatsapp', 'WhatsApp']];
  /* domínio -> ícone de marca (para os links livres) */
  const HOST_FA = [[/instagram\.com/, 'instagram'], [/youtu(\.be|be\.com)/, 'youtube'], [/twitch\.tv/, 'twitch'], [/(^|\.)(x|twitter)\.com/, 'x-twitter'], [/tiktok\.com/, 'tiktok'], [/discord\.(gg|com)/, 'discord'],
    [/steam(community|powered)\.com/, 'steam'], [/facebook\.com|fb\.com/, 'facebook'], [/threads\.net/, 'threads'], [/bsky\.app/, 'bluesky'], [/reddit\.com/, 'reddit-alien'], [/github\.com/, 'github'], [/(t\.me|telegram\.)/, 'telegram'],
    [/spotify\.com/, 'spotify'], [/pinterest\./, 'pinterest'], [/linkedin\.com/, 'linkedin-in'], [/(wa\.me|whatsapp\.com)/, 'whatsapp'], [/twitter\.com/, 'x-twitter'], [/(playstation\.com|psnprofiles)/, 'playstation'], [/xbox\.com/, 'xbox'],
    [/itch\.io/, 'itch-io'], [/patreon\.com/, 'patreon'], [/paypal\./, 'paypal'], [/behance\.net/, 'behance'], [/dribbble\.com/, 'dribbble'], [/medium\.com/, 'medium'], [/vimeo\.com/, 'vimeo'], [/soundcloud\.com/, 'soundcloud'], [/deviantart\.com/, 'deviantart'], [/mastodon/, 'mastodon'], [/kick\.com/, 'kickstarter-k'], [/letterboxd\.com/, 'letterboxd'], [/gog\.com/, 'gg'], [/epicgames\.com/, 'epic-games']];
  const hostDe = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  function socialLinks() {
    const s = CFG.SOCIAL || {}, out = [];
    SOC_FA.forEach(([k, fa, label]) => { if (s[k]) out.push({ fa, label, href: s[k] }); });
    if (s.email) out.push({ icon: 'mail', label: 'E-mail', href: 'mailto:' + s.email });
    (CFG.LINKS || []).forEach(l => {
      const host = hostDe(l.url); if (!host) return;
      const m = HOST_FA.find(([re]) => re.test(host));
      out.push({ label: l.nome || host, href: l.url, img: safeUrl(l.icone) || '', fa: !l.icone && m ? m[1] : '', fav: !l.icone && !m ? 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(host) + '&sz=64' : '' });
    });
    return out.filter(o => /^(https?:|mailto:)/i.test(o.href));
  }
  const socIcon = o => o.fa ? `<i class="fa-brands fa-${o.fa}"></i>` : o.icon ? ic(o.icon)
    : `<img class="socimg" src="${esc(o.img || o.fav)}" alt="" loading="lazy" referrerpolicy="no-referrer"${o.fav ? ` onerror="this.replaceWith(Object.assign(document.createElement('i'),{className:'fa-brands fa-link'}))"` : ''}>`;
  const socA = o => `<a href="${esc(o.href)}" target="_blank" rel="noopener" aria-label="${esc(o.label)}" data-tip="${esc(o.label)}">${socIcon(o)}</a>`;
  const brandHtml = () => `<span class="logo">${ic('gamepad')}</span><span><b>${esc(CFG.SITE_NAME)}</b>${CFG.TAGLINE ? `<small>${esc(CFG.TAGLINE)}</small>` : ''}</span>`;
  function renderChrome() {
    const soc = socialLinks();
    $('#header').innerHTML = `<div class="top-in">
      <a class="brand" href="#/" aria-label="${esc(CFG.SITE_NAME)}">${brandHtml()}</a>
      <button class="burger" id="burger" aria-label="Menu">${ic('menu')}</button>
      <nav class="nav" id="nav">${NAV().map(([k, h, l]) => `<a href="${h}" data-nav="${k}">${l}</a>`).join('')}</nav>
      <div class="top-r">
        <form class="search" id="sform" role="search">${ic('search')}<input id="sq" type="search" placeholder="Buscar resenhas e posts..." aria-label="Buscar resenhas e posts"></form>
      </div></div>`;
    $('#sform').addEventListener('submit', e => { e.preventDefault(); const v = $('#sq').value.trim(); document.body.classList.remove('menu'); location.hash = v ? '#/busca?q=' + enc(v) : '#/resenhas'; });
    $('#burger').addEventListener('click', () => document.body.classList.toggle('menu'));
    renderFooter();
    const cur = (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]) || 'inicio';
    setNav({ jogo: 'resenhas', genero: 'generos' }[cur] || cur);
  }
  function renderFooter() {
    const soc = socialLinks(), top = genreStats().slice(0, 6);
    $('#footer').innerHTML = `<div class="foot-in">
      <div><a class="brand" href="#/">${brandHtml()}</a>${CFG.RODAPE ? `<p>${esc(CFG.RODAPE)}</p>` : ''}</div>
      <div><h4>Navegação</h4><ul>${NAV().map(([, h, l]) => `<li><a href="${h}">${l}</a></li>`).join('')}</ul></div>
      <div><h4>Categorias populares</h4><ul>${top.length ? top.map(([g]) => `<li><a href="#/genero/${enc(g)}">${esc(g)}</a></li>`).join('') : '<li>—</li>'}</ul></div>
      <div><h4>Conecte-se</h4>${soc.length ? `<div class="social">${soc.map(socA).join('')}</div>` : '<p style="margin:0">Em breve.</p>'}</div>
    </div><div class="foot-bot"><span>© ${new Date().getFullYear()} ${esc(CFG.SITE_NAME)}${CFG.TAGLINE ? ' · ' + esc(CFG.TAGLINE) : ''}.</span><span>${esc(CFG.COPY)}</span></div>`;
  }
  function setNav(key) { $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === key)); }

  /* ================= páginas ================= */
  function home() {
    setMeta('', CFG.DESCRICAO);
    const all = J();
    if (!all.length) { app.innerHTML = empty('Ainda não há jogos', 'Cadastre o primeiro jogo no formulário e ele aparece aqui.'); return; }
    const H = CFG.HOME || {};
    const played = all.filter(j => !isQuero(j));
    const reviews = all.filter(hasReview).sort(byDate);
    const feat = all.find(j => j.destaque && !isQuero(j)) || reviews[0] || played[0] || all[0];
    const fin = all.filter(j => finished(j) && !hasReview(j)).sort(byDate).slice(0, 16);
    const top10 = all.filter(j => j.top10).sort((a, b) => a.top10 - b.top10).slice(0, 10);
    const gens = genreStats().slice(0, 7);

    /* banner rotativo: só resenhas e posts do blog (o destaque primeiro, depois os mais recentes) */
    const tms = x => { const t = new Date(x && x.data).getTime(); return isNaN(t) ? 0 : t; };
    const cand = [...reviews.map(j => ({ k: 'j', j, t: tms(j) })), ...POSTS().map(p => ({ k: 'p', p, t: tms(p) }))].sort((x, y) => y.t - x.t);
    const fr = reviews.find(j => j.destaque), hs = [];
    if (fr) hs.push(cand.find(c => c.j === fr));
    cand.forEach(c => { if (hs.length < CFG.HERO.qtd && !hs.includes(c)) hs.push(c); });
    if (!hs.length) hs.push({ k: 'j', j: feat });
    const hslide = (c, i) => {
      const isP = c.k === 'p', j = c.j, p = c.p;
      const capaU = safeUrl(isP ? p.capa : j.capa), bg = capaU || (!isP && j.screenshots[0]);
      const href = isP ? '#/post/' + enc(p.id) : (hasReview(j) ? lnk(j) : '');
      const titulo = isP ? p.titulo : j.titulo, sub = !isP && j.subtitulo, txt = isP ? (p.resumo || '') : exc({ sinopse: j.sinopse }, 200);
      const tag = isP ? 'Do blog' : (j.destaque ? 'Resenha em destaque' : 'Resenha recente');
      return `<article class="hslide${i ? '' : ' on'}"${i ? ' aria-hidden="true"' : ''}>${bg ? `<img class="hero-bg${capaU ? ' soft' : ''}" src="${esc(bg)}" alt="" referrerpolicy="no-referrer"${i ? '' : ' fetchpriority="high"'} decoding="async">` : ''}<div class="hero-fade"></div>
        <div class="wrap jwrap"><div class="jinfo hinfo">
          <span class="tag-feat" style="--k:0">${tag}</span>
          <h1 style="--k:1">${href ? `<a href="${href}">${esc(titulo)}</a>` : esc(titulo)}</h1>${sub ? `<div class="sub" style="--k:2">${esc(j.subtitulo)}</div>` : ''}
          <p style="--k:3">${esc(txt)}</p>
          <div class="hact" style="--k:4">${href ? `<a class="btn primary" href="${href}">${isP ? 'Ler matéria' : 'Ler resenha completa'} ${ic('arr')}</a>` : ''}</div>
        </div></div></article>`;
    };
    const ht = c => c.k === 'p' ? c.p.titulo : c.j.titulo;
    const heroHtml = `<section class="jhero hhero" aria-roledescription="carousel" aria-label="Destaques" tabindex="-1"><div class="hslides">${hs.map(hslide).join('')}</div>
      ${hs.length > 1 ? `<div class="wrap hctl"><div class="hdots">${hs.map((c, i) => `<button class="hdot${i ? '' : ' on'}" type="button" data-i="${i}" aria-label="${esc(ht(c))}"><i></i><span>${esc(ht(c))}</span></button>`).join('')}</div>
        <div class="hnavs"><button class="hnav" type="button" data-d="-1" aria-label="Anterior">${ic('arr')}</button><button class="hnav" type="button" data-d="1" aria-label="Próximo">${ic('arr')}</button></div></div>` : ''}</section>`;

    let html = heroHtml + liveStripHtml() + `<div class="wrap">`;
    if (H.finalizados !== false && fin.length) html += sec('Jogos que passaram pelo controle', 'gamepad', '#/listas/finalizados?v=grid', rail(fin));
    if (H.ultimas !== false && reviews.length) html += sec('Últimas resenhas', 'pen', '#/resenhas', `<div class="rgrid">${reviews.slice(0, 4).map(rcard).join('')}</div>`, 'Ver todas as resenhas');
    if (H.posts !== false && POSTS().length) html += sec('Do blog', 'pen', '#/blog', `<div class="pgrid">${POSTS().slice(0, 3).map(p => pcard(p)).join('')}</div>`, 'Ver todos os posts');
    if (H.generos !== false && gens.length) html += sec('Navegue por gênero', 'gamepad', '#/generos', `<div class="gtiles">${gens.map(([g, n]) => gtile(g, n)).join('')}</div>`);
    app.innerHTML = html + '</div>';
    initHero(app);
  }

  /* controles do banner: pontos com barra de tempo, setas, deslizar e teclado */
  function initHero(root) {
    const el = $('.hhero', root); if (!el) return;
    const sl = $$('.hslide', el), dots = $$('.hdot', el), n = sl.length;
    if (n < 2) return;
    el.style.setProperty('--hdur', CFG.HERO.seg + 's');
    if (REDUCED) el.classList.add('manual');
    let cur = 0;
    let busy = false;
    function go(i) {
      i = (i + n) % n;
      /* só troca de slide quando a imagem do próximo já carregou (no máx. 2s), para não aparecer vazio */
      const im = $('img.hero-bg', sl[i]);
      if (im && !im.complete && !busy) {
        busy = true; let done = false;
        const fire = () => { if (done) return; done = true; busy = false; go(i); };
        im.addEventListener('load', fire, { once: true }); im.addEventListener('error', fire, { once: true }); setTimeout(fire, 2000);
        return;
      }
      sl[cur].classList.remove('on'); sl[cur].setAttribute('aria-hidden', 'true'); dots[cur].classList.remove('on');
      cur = i;
      sl[cur].classList.add('on'); sl[cur].removeAttribute('aria-hidden');
      void dots[cur].offsetWidth; dots[cur].classList.add('on');
    }
    dots.forEach(d => { d.onclick = () => go(+d.dataset.i); d.addEventListener('animationend', e => { if (e.animationName === 'hprog' && d.classList.contains('on')) go(cur + 1); }); });
    $$('.hnav', el).forEach(b => { b.onclick = () => go(cur + Number(b.dataset.d)); });
    el.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') go(cur - 1); else if (e.key === 'ArrowRight') go(cur + 1); });
    let x0 = null;
    el.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') x0 = e.clientX; });
    el.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50) go(cur + (dx < 0 ? 1 : -1)); });
    /* pausa quando a aba está oculta ou o banner saiu da tela */
    const hold = on => el.classList.toggle('hold', on);
    document.addEventListener('visibilitychange', () => hold(document.hidden));
    if ('IntersectionObserver' in window) new IntersectionObserver(es => hold(!es[0].isIntersecting), { threshold: .2 }).observe(el);
  }

  const DUR = [['', 'Tempo de jogo'], ['0-10', 'Até 10h'], ['10-30', '10 a 30h'], ['30-60', '30 a 60h'], ['60-', 'Mais de 60h']];
  const NOTAMIN = [['', 'Nota mínima'], ['7', '7 ou mais'], ['8', '8 ou mais'], ['9', '9 ou mais']];
  let VIEW = 'list'; try { VIEW = localStorage.getItem('junigami:view') || 'list'; } catch (e) {}
  /* Página de navegação reutilizável: Resenhas (simples), Gênero e Listas (completas) */
  function browse(o) {
    { const v = o.q && o.q.get('v'); if (v === 'grid' || v === 'list') VIEW = v; }
    const q = o.q, fixedGen = o.fixedGen || '', simple = !!o.simple;
    const base = o.items;
    const uniq = a => [...new Set(a)].sort((x, y) => x.localeCompare(y, 'pt-BR'));
    const gens = uniq(base.flatMap(j => j.generos));
    const pc = new Map(); base.forEach(j => j.plataformas.forEach(p => pc.set(p, (pc.get(p) || 0) + 1)));
    const platList = [...pc].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
    const f = { q: q.get('q') || '', status: q.get('status') || '', plat: q.get('plat') || '', gen: fixedGen || q.get('gen') || '', nota: q.get('nota') || '', dur: q.get('dur') || '', sort: q.get('sort') || 'recentes', page: Math.max(1, parseInt(q.get('page'), 10) || 1) };
    const noun = o.noun || ['jogo', 'jogos'];
    const opt = (arr, cur, all) => `<option value="">${all}</option>` + arr.map(v => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(v)}</option>`).join('');
    const opt2 = (arr, cur) => arr.map(([v, l]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`).join('');
    app.innerHTML = `<div class="wrap page">
      <nav class="crumbs">${o.crumbs}</nav>
      <div class="play${simple ? ' solo' : ''}"><div class="pmain">
        <div class="ph-h"><div><h1>${esc(o.title)}</h1><p class="pdesc">${esc(o.desc || '')}</p></div><div class="count" id="cnt"></div></div>
        ${o.tabs || ''}
        <div class="filters">
          <label class="fsearch">${ic('search')}<input id="fq" type="search" placeholder="Buscar por título..." value="${esc(f.q)}" aria-label="Buscar"></label>
          ${simple ? `<select id="fo" aria-label="Ordenar">${opt2(SORT_LABELS, f.sort)}</select>` : ''}
          <div class="vt" role="group" aria-label="Visualização"><button type="button" data-v="list" data-tip="Lista" aria-label="Lista">${ic('menu')}</button><button type="button" data-v="grid" data-tip="Grade" aria-label="Grade">${ic('grid')}</button></div>
          <button type="button" class="fclear" id="fclear" data-tip="Limpar filtros" aria-label="Limpar filtros">${ic('xc')}<span>Limpar</span></button>
          ${simple ? '' : `
          ${o.status ? `<select id="fs" aria-label="Status">${opt(STATUS_PLAYED, f.status, 'Status')}</select>` : ''}
          ${o.listSel ? `<select id="fl" class="lsel" aria-label="Lista">${o.listSel}</select>` : ''}
          <select id="fo" aria-label="Ordenar">${opt2(SORT_LABELS, f.sort)}</select>`}
        </div>
        <div id="results"></div><div class="pager" id="pager"></div>${o.postsTag ? postsByTag(o.postsTag) : ''}</div>
      ${simple ? '' : `<aside class="pside">
        ${o.sideTop || ''}
        ${sideGens(fixedGen)}
        ${platList.length ? sbox('Plataformas', '<div class="splat">' + platList.map(([p, n]) => `<button type="button" data-plat="${esc(p)}">${platIco(p)}<span>${esc(p)}</span><em>${n}</em></button>`).join('') + '</div>') : ''}
        ${sideHot()}
      </aside>`}</div></div>`;

    function update(scroll) {
      const nq = norm(f.q), nmin = f.nota ? Number(f.nota) : null, [d0, d1] = f.dur ? f.dur.split('-') : [null, null];
      const list = base.filter(j => (!f.status || j.status === f.status) && (!f.plat || j.plataformas.includes(f.plat)) && (!f.gen || j.generos.includes(f.gen)) &&
        (nmin == null || (j.notas.final != null && j.notas.final >= nmin)) &&
        (!f.dur || (j.tempoJogo != null && j.tempoJogo >= Number(d0) && (d1 === '' || j.tempoJogo < Number(d1)))) &&
        (!nq || norm(j.titulo + ' ' + j.desenvolvedora).includes(nq))).sort(SORT[f.sort] || SORT.recentes);
      const per = CFG.PER_PAGE || 10, pages = Math.max(1, Math.ceil(list.length / per));
      if (f.page > pages) f.page = pages;
      $('#cnt').innerHTML = `<b>${list.length}</b> ${noun[list.length === 1 ? 0 : 1]}`;
      const pg = list.slice((f.page - 1) * per, f.page * per);
      $('#results').className = VIEW === 'grid' ? 'ggrid' : '';
      $('#results').innerHTML = list.length ? (VIEW === 'grid' ? pg.map(j => gcard(j)).join('') : pg.map(j => row(j)).join('')) : empty(o.vazio || 'Nada encontrado', o.vazioDesc || 'Tente mudar os filtros ou a busca.');
      $('#pager').innerHTML = pagerHtml(f.page, pages);
      $$('.vt button', app).forEach(b => b.classList.toggle('on', b.dataset.v === VIEW));
      $$('[data-plat]', app).forEach(b => b.classList.toggle('on', b.dataset.plat === f.plat));
      $('#fclear').disabled = !(f.q || f.status || f.plat || f.nota || f.dur || (!fixedGen && f.gen) || f.sort !== 'recentes');
      const p = new URLSearchParams();
      if (f.q) p.set('q', f.q); if (f.status) p.set('status', f.status); if (f.plat) p.set('plat', f.plat); if (f.nota) p.set('nota', f.nota); if (f.dur) p.set('dur', f.dur);
      if (!fixedGen && f.gen) p.set('gen', f.gen); if (f.sort !== 'recentes') p.set('sort', f.sort); if (f.page > 1) p.set('page', f.page);
      const qs = p.toString();
      history.replaceState(null, '', o.basePath + (qs ? '?' + qs : ''));
      fx($('#results')); markImgs($('#results'));
      if (scroll) $('#results').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    let t;
    $('#fq').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { f.q = e.target.value; f.page = 1; update(); }, 180); });
    [['fs', 'status'], ['fo', 'sort']].forEach(([id, k]) => { const el = $('#' + id); if (el) el.addEventListener('change', e => { f[k] = e.target.value; f.page = 1; update(); }); });
    $('.vt', app).addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; VIEW = b.dataset.v; try { localStorage.setItem('junigami:view', VIEW); } catch (x) {} update(); });
    $('.splat', app) && $('.splat', app).addEventListener('click', e => { const b = e.target.closest('[data-plat]'); if (!b) return; f.plat = f.plat === b.dataset.plat ? '' : b.dataset.plat; f.page = 1; update(); });
    $('#fclear').addEventListener('click', () => { f.status = f.plat = f.nota = f.dur = f.q = ''; f.sort = 'recentes'; if (!fixedGen) f.gen = ''; f.page = 1; $('#fq').value = ''; ['fs'].forEach(id => { const el = $('#' + id); if (el) el.value = ''; }); $('#fo').value = 'recentes'; update(); });
    const gsel = $('#gsel'); if (gsel) gsel.addEventListener('change', e => { if (e.target.value) location.hash = '#/genero/' + enc(e.target.value); });
    const lsel = $('#fl'); if (lsel) lsel.addEventListener('change', e => { location.hash = '#/listas/' + e.target.value; });
    $('#pager').addEventListener('click', e => { const b = e.target.closest('[data-page]'); if (b && !b.disabled) { f.page = +b.dataset.page; update(true); } });
    update();
  }
  function postsByTag(t) {
    const nt = norm(t), l = POSTS().filter(p => p.tags.some(x => norm(x) === nt));
    return l.length ? sec('Do blog', 'tag', '', '<div class="pgrid">' + l.map(p => pcard(p)).join('') + '</div>') : '';
  }
  /* Busca geral: só resenhas e posts do blog (jogos sem resenha ficam de fora) */
  function busca(q) {
    const v = (q.get('q') || '').trim(), nq = norm(v);
    setMeta('Busca: ' + v, 'Resultados da busca.');
    const js = nq ? J().filter(hasReview).filter(j => norm([j.titulo, j.desenvolvedora, j.generos.join(' ')].join(' ')).includes(nq)).sort(byDate) : [];
    const ps = nq ? POSTS().filter(p => norm([p.titulo, p.resumo, p.tags.join(' '), p.texto].join(' ')).includes(nq)) : [];
    const n = js.length + ps.length;
    app.innerHTML = `<div class="wrap page"><nav class="crumbs"><a href="#/">Início</a>${ic('chr')}<span>Busca</span></nav>
      <div class="ph-h"><div><h1>Busca</h1><p class="pdesc">${v ? 'Resultados para “' + esc(v) + '”' : 'Digite algo na caixa de busca.'}</p></div><div class="count"><b>${n}</b> ${n === 1 ? 'resultado' : 'resultados'}</div></div>
      ${js.length ? sec('Resenhas', 'gamepad', '', '<div>' + js.map(j => row(j)).join('') + '</div>') : ''}
      ${ps.length ? sec('Do blog', 'tag', '', '<div class="pgrid">' + ps.map(p => pcard(p)).join('') + '</div>') : ''}
      ${n ? '' : empty('Nada encontrado', 'Só resenhas e posts do blog aparecem na busca. Tente outra palavra.')}</div>`;
  }
  function listPage(q, fixedGen) {
    if (fixedGen) {
      const title = 'Gênero: ' + fixedGen;
      setMeta(title, 'Jogos do gênero ' + fixedGen + '.');
      return browse({ q, fixedGen, title, desc: 'Resenhas e posts do blog sobre ' + fixedGen + '.', basePath: '#/genero/' + enc(fixedGen), items: J().filter(hasReview), noun: ['resenha', 'resenhas'], postsTag: fixedGen,
        crumbs: `<a href="#/">Início</a>${ic('chr')}<a href="#/generos">Gêneros</a>${ic('chr')}<span>${esc(title)}</span>` });
    }
    setMeta('Resenhas', 'Todas as resenhas de jogos.');
    browse({ q, simple: true, title: 'Resenhas', desc: 'Só os jogos que ganharam uma resenha completa.', basePath: '#/resenhas', items: J().filter(hasReview), noun: ['resenha', 'resenhas'],
      vazio: 'Nenhuma resenha ainda', vazioDesc: 'Os jogos aparecem aqui quando a resenha for escrita.',
      crumbs: `<a href="#/">Início</a>${ic('chr')}<span>Resenhas</span>` });
  }

  function generos() {
    setMeta('Gêneros', 'Navegue pelas resenhas por gênero.');
    const gs = genreStats();
    app.innerHTML = `<div class="wrap page"><nav class="crumbs"><a href="#/">Início</a>${ic('chr')}<span>Gêneros</span></nav>
      <div class="ph-h"><h1>Gêneros</h1><div class="count">${gs.length} ${gs.length === 1 ? 'gênero' : 'gêneros'}</div></div>
      ${gs.length ? `<div class="gtiles big">${gs.map(([g, n]) => gtile(g, n)).join('')}</div>` : empty('Nenhum gênero ainda', 'Os gêneros aparecem conforme você cadastra jogos.')}</div>`;
  }

  const LISTAS = [
    ['jogando', 'Jogando agora', 'gamepad', j => j.status === 'Jogando', byDate],
    ['quero', 'Quero jogar', 'bookmark', isQuero, byDate],
    ['finalizados', 'Finalizados', 'check', finished, byDate],
    ['platinados', '100% / Platinados', 'crown', j => j.status === '100% / Platinado', byDate],
    ['pausados', 'Pausados', 'pause', j => j.status === 'Pausado', byDate],
    ['abandonados', 'Abandonados', 'skull', j => j.status === 'Abandonado', byDate]
  ];
  function listas(key, q) {
    if (key === 'top10') { location.replace('#/top10'); return; }
    setMeta('Listas', 'Jogando agora, quero jogar, finalizados e mais.');
    const sets = LISTAS.map(([k, l, i, fl, so]) => ({ k, l, i, items: J().filter(fl).sort(so) }));
    const cur = sets.find(s => s.k === key) || sets.find(s => s.items.length) || sets[0];
    const sideTop = sbox('Listas', '<div class="slists">' + sets.map(x => `<a href="#/listas/${x.k}" class="${x.k === cur.k ? 'on' : ''}">${ic(x.i)}<span>${x.l}</span><em>${x.items.length}</em></a>`).join('') + '</div>');
    const listSel = sets.map(x => `<option value="${x.k}"${x.k === cur.k ? ' selected' : ''}>${x.l} (${x.items.length})</option>`).join('');
    browse({ q: q || new URLSearchParams(), title: 'Listas', desc: cur.l, basePath: '#/listas/' + cur.k, items: cur.items, sideTop, listSel,
      vazio: 'Lista vazia', vazioDesc: 'Ainda não há jogos nesta lista.', crumbs: `<a href="#/">Início</a>${ic('chr')}<span>Listas</span>` });
  }

  /* ================= Blog ================= */
  const tagLine = (tags, link) => tags.length ? `<div class="ptags">${ic('tag')}<span>${tags.map((t, i) => (link ? `<a href="#/blog?tag=${enc(t)}">${esc(t)}</a>` : `<em>${esc(t)}</em>`) + (i < tags.length - 1 ? ', ' : '')).join('')}</span></div>` : '';
  function pcard(p, big) {
    return `<a class="pcard${big ? ' big' : ''}" href="#/post/${enc(p.id)}">${pic(p.capa, p.titulo, 'pimg')}<div class="pbody">
      <h3>${esc(p.titulo)}</h3>${p.resumo ? `<p>${esc(p.resumo)}</p>` : ''}
      <div class="pfoot">${p.data ? `<span>${ic('cal')}${esc(fdataC(p.data))}</span>` : ''}<span>${ic('clock')}${readMin(p)} min de leitura</span></div>${tagLine(p.tags.slice(0, 4), false)}</div></a>`;
  }
  function blog(q) {
    setMeta('Blog', 'Textos, opiniões e novidades.');
    const tag = q.get('tag') || '', page = Math.max(1, parseInt(q.get('page'), 10) || 1);
    const tags = [...new Set(POSTS().flatMap(p => p.tags))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const list = POSTS().filter(p => !tag || p.tags.includes(tag)), per = 9, pages = Math.max(1, Math.ceil(list.length / per)), pg = Math.min(page, pages);
    const items = list.slice((pg - 1) * per, pg * per);
    const href = (t, n) => '#/blog' + (t || n > 1 ? '?' + [t ? 'tag=' + enc(t) : '', n > 1 ? 'page=' + n : ''].filter(Boolean).join('&') : '');
    app.innerHTML = `<div class="wrap page"><nav class="crumbs"><a href="#/">Início</a>${ic('chr')}<span>Blog</span></nav>
      <div class="ph-h"><div><h1>Blog</h1><p class="pdesc">Textos, opiniões e novidades que não cabem numa resenha.</p></div><div class="count"><b>${list.length}</b> ${list.length === 1 ? 'post' : 'posts'}</div></div>
      ${tags.length ? `<div class="tagbar"><a href="#/blog" class="${tag ? '' : 'on'}">Todos</a>${tags.map(t => `<a href="${href(t, 1)}" class="${t === tag ? 'on' : ''}">${esc(t)}</a>`).join('')}</div>` : ''}
      ${items.length ? `<div class="pgrid">${items.map((p, i) => pcard(p, pg === 1 && i === 0 && !tag && items.length > 1)).join('')}</div>` : empty('Nenhum post', 'Ainda não há posts por aqui.')}
      <div class="pager" id="pager">${pagerHtml(pg, pages)}</div></div>`;
    const gsel = $('#gsel'); if (gsel) gsel.addEventListener('change', e => { if (e.target.value) location.hash = '#/genero/' + enc(e.target.value); });
    const lsel = $('#fl'); if (lsel) lsel.addEventListener('change', e => { location.hash = '#/listas/' + e.target.value; });
    $('#pager').addEventListener('click', e => { const b = e.target.closest('[data-page]'); if (b && !b.disabled) { location.hash = href(tag, +b.dataset.page); } });
  }
  function postPage(id) {
    const ps = POSTS(), i = ps.findIndex(p => p.id === id), p = ps[i];
    if (!p) { setMeta('Post não encontrado'); app.innerHTML = emptyBtn('Post não encontrado', 'Esse post não existe ou foi removido.', '#/blog', 'Ver o blog'); return; }
    setMeta(p.titulo, p.resumo);
    const jogo = p.jogoId && J().find(j => String(j.id) === p.jogoId);
    const nx = ps[i - 1], pv = ps[i + 1];
    const rec = ps.filter(x => x.id !== p.id).slice(0, 5);
    const allTags = [...new Set(ps.flatMap(x => x.tags))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const postUrl = location.href.split('#')[0] + '#/post/' + enc(p.id);
    const side = [
      rec.length ? sbox('Matérias recentes', '<div class="shl">' + rec.map(x => `<a href="#/post/${enc(x.id)}">${pic(x.capa, x.titulo, 'simg')}<b>${esc(x.titulo)}<small class="sdt">${x.data ? esc(fdata(x.data)) : ''}</small></b></a>`).join('') + '</div>') : '',
      allTags.length ? sbox('Tags', '<div class="tagbar tcloud">' + allTags.map(t => `<a href="#/blog?tag=${enc(t)}">${esc(t)}</a>`).join('') + '</div>') : '',
      jogo && hasReview(jogo) ? sbox('Jogo relacionado', '<div class="shl">' + `<a href="${lnk(jogo)}">${pic(jogo.capa || jogo.screenshots[0], jogo.titulo, 'simg')}<b>${esc(jogo.titulo)}</b>${hasScore(jogo) ? `<span>${nota(jogo.notas.final)}<small>/10</small></span>` : ''}</a></div>`) : '',
      sbox('Navegue pelo site', '<div class="slinks">' + NAV().filter(([k]) => k !== 'inicio').map(([k, h, l]) => `<a href="${h}">${l}${ic('chr')}</a>`).join('') + '</div>')
    ].join('');
    app.innerHTML = `<div class="wrap page post"><nav class="crumbs"><a href="#/">Início</a>${ic('chr')}<a href="#/blog">Blog</a>${ic('chr')}<span>${esc(p.titulo)}</span></nav>
      <div class="post-layout"><article class="post-main">
      <header class="post-h"><h1>${esc(p.titulo)}</h1>${p.resumo ? `<p class="lead">${esc(p.resumo)}</p>` : ''}
        <div class="pfoot">${p.data ? `<span>${ic('cal')}${esc(fdata(p.data))}</span>` : ''}<span>${ic('clock')}${readMin(p)} min de leitura</span></div></header>
      ${p.capa ? `<figure class="post-cover"><img src="${esc(p.capa)}" alt="" referrerpolicy="no-referrer"></figure>` : ''}
      <div class="prose">${mdHtml(p.texto)}</div>
      <footer class="post-tags">${tagLine(p.tags, true)}<div class="post-share"><div class="share">
        <a href="https://twitter.com/intent/tweet?text=${enc(p.titulo + ' · ' + CFG.SITE_NAME)}&url=${enc(postUrl)}" target="_blank" rel="noopener" aria-label="Compartilhar no X" data-tip="X">${ic('x')}</a>
        <a href="https://wa.me/?text=${enc(p.titulo + ' ' + postUrl)}" target="_blank" rel="noopener" aria-label="Compartilhar no WhatsApp" data-tip="WhatsApp">${ic('wa')}</a>
        <button type="button" id="copyPost" aria-label="Copiar link" data-tip="Copiar link">${ic('link')}</button></div></div></footer>
      ${(nx || pv) ? `<nav class="post-nav">${pv ? `<a href="#/post/${enc(pv.id)}" class="prev"><small>← Anterior</small><b>${esc(pv.titulo)}</b></a>` : '<span></span>'}${nx ? `<a href="#/post/${enc(nx.id)}" class="next"><small>Próximo →</small><b>${esc(nx.titulo)}</b></a>` : '<span></span>'}</nav>` : ''}
      </article><aside class="post-side">${side}</aside></div></div>`;
    const cp = $('#copyPost');
    cp.addEventListener('click', () => copyText(postUrl).then(() => { toast('Link copiado!'); cp.classList.add('ok'); cp.innerHTML = ic('tick'); setTimeout(() => { cp.classList.remove('ok'); cp.innerHTML = ic('link'); }, 1600); }));
  }

  /* ================= Top 10 ================= */
  function top10Page() {
    setMeta('Meu Top 10', 'Os dez jogos que mais marcaram.');
    const l = J().filter(j => j.top10).sort((a, b) => a.top10 - b.top10).slice(0, 10);
    const pod = (j, n) => `${tagOpen(j, 'pod p' + n)}${pic(j.capa || j.screenshots[0], j.titulo, 'podimg')}<span class="pnum">${j.top10}</span>
      <div class="pinfo">${n === 1 ? `<span class="pcrown">${ic('crown')}Número 1</span>` : ''}<h3>${esc(j.titulo)}</h3><div class="pmeta">${j.generos.length ? `<span>${esc(j.generos.slice(0, 2).join(' / '))}</span>` : ''}${j.notas.final != null ? `<b class="pscore">${nota(j.notas.final)}<small>/10</small></b>` : ''}</div></div>${tagClose(j)}`;
    app.innerHTML = `<div class="wrap page top10">
      <nav class="crumbs"><a href="#/">Início</a>${ic('chr')}<span>Top 10</span></nav>
      <div class="t10-h"><span class="t10-ic">${ic('trophy')}</span><div><h1>Meu Top 10</h1><p class="pdesc">Os jogos que mais marcaram, do mais especial para baixo.</p></div></div>
      ${l.length ? `<div class="podium">${l.slice(0, 3).map((j, i) => pod(j, i + 1)).join('')}</div>
      ${l.length > 3 ? `<div class="t10-rest">${l.slice(3).map(j => row(j, { rank: j.top10 })).join('')}</div>` : ''}`
        : empty('Top 10 vazio', 'Marque a posição de um jogo no formulário para ele aparecer aqui.')}</div>`;
  }

  function jogo(id) {
    const j = J().find(x => String(x.id) === String(id));
    if (!j) { setMeta('Não encontrado'); app.innerHTML = emptyBtn('Jogo não encontrado', 'Esse jogo não existe (ou foi removido).', '#/resenhas', 'Ver resenhas'); return; }
    setMeta(j.titulo, exc(j, 150));
    const capaUrl = safeUrl(j.capa);
    const bg = capaUrl || j.screenshots[0];
    const sc = hasScore(j), quero = isQuero(j);
    const meta = [];
    if (j.generos.length) meta.push(`<li>${ic('gamepad')}<span class="gen">${j.generos.map(g => `<a href="#/genero/${enc(g)}">${esc(g)}</a>`).join('<i class="sl">/</i>')}</span></li>`);
    if (j.lancamento) meta.push(`<li>${ic('cal')}<span class="lab">Lançamento:</span> <b>${esc(String(j.lancamento).slice(0, 4))}</b></li>`);
    if (j.desenvolvedora) meta.push(`<li>${ic('code')}<span class="lab">Desenvolvedora:</span> <b>${esc(j.desenvolvedora)}</b></li>`);
    if (j.plataformas.length) meta.push(`<li class="plats">${ic('monitor')}<span class="lab">Plataformas:</span> ${platsHtml(j.plataformas)}</li>`);

    const RC = { 'Sim': 'rc-Sim', 'Talvez': 'rc-Talvez', 'Não': 'rc-Nao', 'Nunca': 'rc-Nunca', 'Nem morto': 'rc-Nem-morto' };
    const stxt = s => s ? `<span style="color:${STATUS_COLORS[s] || 'inherit'}">${esc(s)}</span>` : '';
    const clsf = j.classificacao ? `<span class="cbadge" data-tip="Classificação indicativa" style="--c:${CLASS_COLORS[j.classificacao] || '#999'}">${esc(j.classificacao)}</span>` : '';
    const stats = [['Status', stxt(j.status)], ['Classificação', clsf], ['Tempo de jogo', j.tempoJogo != null ? fnum(j.tempoJogo) + ' horas' : ''], ['Dificuldade', esc(j.dificuldade)], ['Replay', esc(j.replay)],
      ['Recomendo', j.recomendo ? `<span class="${RC[j.recomendo] || ''}">${esc(j.recomendo)}</span>` : '']];
    const shots = j.screenshots;
    const related = J().filter(x => x.id !== j.id && hasReview(x) && x.generos.some(g => j.generos.includes(g))).sort(SORT.nota).slice(0, 5);
    const au = CFG.AUTHOR || {};
    const avatar = safeUrl(au.foto) ? `<img src="${esc(safeUrl(au.foto))}" alt="" referrerpolicy="no-referrer">` : esc((au.nome || CFG.SITE_NAME)[0].toUpperCase());
    const pageUrl = location.href.split('#')[0] + '#/jogo/' + enc(j.id);
    const shareText = j.titulo + (sc ? ' — nota ' + nota(j.notas.final) + '/10' : '') + ' · ' + CFG.SITE_NAME;

    app.innerHTML = `<section class="jhero">${bg ? `<img class="hero-bg${capaUrl ? ' soft' : ''}" src="${esc(bg)}" alt="" referrerpolicy="no-referrer">` : ''}<div class="hero-fade"></div>
      <div class="wrap jwrap">
        <div class="jinfo"><nav class="crumbs"><a href="#/">Início</a>${ic('chr')}<a href="#/resenhas">Resenhas</a>${ic('chr')}<span>${esc(j.titulo)}</span></nav>
          <h1>${esc(j.titulo)}</h1>${j.subtitulo ? `<div class="sub">${esc(j.subtitulo)}</div>` : ''}<ul class="jmeta">${meta.join('')}</ul>
          <div class="jstats">${stats.map(([l, v]) => `<div class="stat"><small>${l}</small><b>${v || '<span class="nil">—</span>'}</b></div>`).join('')}</div></div>
        ${scoreBox(j, !sc)}
      </div></section>
      <div class="wrap jbody">
        <aside class="jside"><div class="jposter${capaUrl ? ' zoom' : ''}"${capaUrl ? ' data-zoom="1" role="button" tabindex="0" aria-label="Ampliar a capa"' : ''}>${pic(j.capa, j.titulo, 'p34')}${j.top10 ? `<span class="rank r${j.top10}">Top ${j.top10}</span>` : ''}</div></aside>
        <div class="jmain">
          ${quero ? `<div class="wish">${ic('bookmark')}<span>Este jogo está na minha lista de desejos. Ainda não joguei, então não há nota nem resenha.</span></div>` : ''}
          ${j.sinopse ? `<section class="block"><h2>Sobre o jogo</h2><div class="prose">${paras(j.sinopse)}</div></section>` : ''}
          ${j.resenha ? `<section class="block"><h2>Minha experiência</h2><div class="prose">${paras(j.resenha)}</div></section>` : ''}
          ${shots.length ? `<section class="block"><h2>Galeria</h2><div class="gal-main"><img id="galMain" src="${esc(shots[0])}" alt="Screenshot de ${esc(j.titulo)}" referrerpolicy="no-referrer">${shots.length > 1 ? `<button class="gal-b l" id="galPrev" aria-label="Anterior">${ic('chl')}</button><button class="gal-b r" id="galNext" aria-label="Próxima">${ic('chr')}</button>` : ''}</div>
            ${shots.length > 1 ? `<div class="gal-thumbs">${shots.map((s, i) => `<button class="gal-thumb ${i ? '' : 'on'}" data-i="${i}" aria-label="Screenshot ${i + 1}"><img src="${esc(s)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`).join('')}</div>` : ''}</section>` : ''}
          ${(j.positivos.length || j.negativos.length) ? `<section class="block"><div class="pcgrid">
            ${j.positivos.length ? `<div class="pros"><h3>Pontos positivos</h3><ul>${j.positivos.map(p => `<li>${ic('check')}<span>${esc(p)}</span></li>`).join('')}</ul></div>` : ''}
            ${j.negativos.length ? `<div class="cons"><h3>Pontos negativos</h3><ul>${j.negativos.map(p => `<li>${ic('xc')}<span>${esc(p)}</span></li>`).join('')}</ul></div>` : ''}</div></section>` : ''}
          ${sc ? `<div class="verdict"><div><h3>Veredito final</h3><p>${esc(j.veredito || j.fraseDestaque || 'Esta é a minha nota final para o jogo.')}</p></div><div class="vscore">${cnt(j.notas.final)}<small>/10</small></div></div>` : ''}
          <div class="duo">
            <div class="box"><h3>Sobre o autor</h3><div class="author"><div class="avatar">${avatar}</div><div><b>${esc(au.nome || CFG.SITE_NAME)}</b><p>${esc(au.bio || '')}</p></div></div></div>
            <div class="box"><h3>Compartilhe esta resenha</h3><div class="share">
              <a href="https://twitter.com/intent/tweet?text=${enc(shareText)}&url=${enc(pageUrl)}" target="_blank" rel="noopener" aria-label="Compartilhar no X">${ic('x')}</a>
              <a href="https://wa.me/?text=${enc(shareText + ' ' + pageUrl)}" target="_blank" rel="noopener" aria-label="Compartilhar no WhatsApp">${ic('wa')}</a>
              <button id="copyLink" aria-label="Copiar link">${ic('link')}</button></div></div>
          </div>
          ${related.length ? `<section class="block"><h2>Você também pode gostar</h2><div class="ggrid">${related.map(x => gcard(x)).join('')}</div></section>` : ''}
        </div>
      </div>`;

    const cl = $('#copyLink');
    cl.addEventListener('click', () => copyText(pageUrl).then(() => {
      toast('Link copiado!'); cl.classList.add('ok'); cl.innerHTML = ic('tick');
      setTimeout(() => { cl.classList.remove('ok'); cl.innerHTML = ic('link'); }, 1600);
    }));
    if (shots.length) {
      const main = $('#galMain'); let i = 0;
      const set = n => {
        i = (n + shots.length) % shots.length;
        main.classList.add('swap');
        setTimeout(() => { main.onload = main.onerror = () => main.classList.remove('swap'); main.src = shots[i]; setTimeout(() => main.classList.remove('swap'), 700); }, 160);
        $$('.gal-thumb').forEach((t, k) => t.classList.toggle('on', k === i));
      };
      if ($('#galPrev')) { $('#galPrev').onclick = () => set(i - 1); $('#galNext').onclick = () => set(i + 1); }
      $$('.gal-thumb').forEach(t => t.onclick = () => set(+t.dataset.i));
      main.onclick = () => openLB(shots, i);
    }
  }

  function sobre() {
    setMeta('Sobre', (CFG.ABOUT || [])[0] || '');
    const au = CFG.AUTHOR || {}, soc = socialLinks();
    const avatar = safeUrl(au.foto) ? `<img src="${esc(safeUrl(au.foto))}" alt="" referrerpolicy="no-referrer">` : esc((au.nome || CFG.SITE_NAME)[0].toUpperCase());
    app.innerHTML = `<div class="wrap page"><nav class="crumbs"><a href="#/">Início</a>${ic('chr')}<span>Sobre</span></nav>
      <div class="ph-h"><h1>Sobre o ${esc(CFG.SITE_NAME)}</h1></div>
      <div class="about"><div class="prose">${(CFG.ABOUT || []).map(p => `<p>${esc(p)}</p>`).join('') || '<p>Em breve.</p>'}</div>
        <div><div class="box"><h3>Quem escreve</h3><div class="author"><div class="avatar">${avatar}</div><div><b>${esc(au.nome || CFG.SITE_NAME)}</b><p>${esc(au.bio || '')}</p></div></div></div>
        ${soc.length ? `<div class="box" style="margin-top:16px"><h3>Vamos conversar?</h3><ul class="contact">${soc.map(o => `<li><a href="${esc(o.href)}" target="_blank" rel="noopener">${socIcon(o)}${esc(o.label)}</a></li>`).join('')}</ul></div>` : ''}</div></div></div>`;
  }

  /* ================= lightbox / copiar ================= */
  let lbList = [], lbI = 0;
  function openLB(list, i) { lbList = list; lbI = i; showLB(); $('#lb').classList.remove('hide'); }
  function showLB() { $('#lbImg').src = lbList[lbI]; $('#lbP').style.visibility = $('#lbN').style.visibility = lbList.length > 1 ? 'visible' : 'hidden'; }
  const closeLB = () => $('#lb').classList.add('hide');
  const stepLB = d => { lbI = (lbI + d + lbList.length) % lbList.length; showLB(); };
  /* ---- incorporados: o player só carrega quando a pessoa clica (página rápida e sem anúncio ao abrir) ---- */
  function embLoad(box) {
    const k = box.dataset.load, fig = box.closest('.emb'); if (!k || !fig) return;
    const ifr = (src, extra) => { const f = document.createElement('iframe'); f.src = src; f.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media'; f.allowFullscreen = true; f.title = 'Player incorporado'; f.referrerPolicy = 'strict-origin-when-cross-origin'; if (extra) f.className = extra; return f; };
    const host = location.hostname;
    if (k === 'yt') {
      const t = +box.dataset.t || 0;
      box.replaceWith(Object.assign(document.createElement('div'), { className: 'emb-16x9' })); const w = $('.emb-16x9', fig);
      w.appendChild(ifr('https://www.youtube-nocookie.com/embed/' + box.dataset.id + '?autoplay=1&rel=0&modestbranding=1' + (t ? '&start=' + t : '')));
    } else if (k === 'tw') {
      if (!/^[\w.-]+\.[a-z]{2,}$/i.test(host) && host !== 'localhost') { window.open(box.closest('.emb').querySelector('figcaption a').href, '_blank', 'noopener'); return; }
      const id = encodeURIComponent(box.dataset.id), par = 'parent=' + encodeURIComponent(host);
      const src = box.dataset.k === 'video' ? 'https://player.twitch.tv/?video=v' + id + '&' + par + '&autoplay=true' : box.dataset.k === 'clip' ? 'https://clips.twitch.tv/embed?clip=' + id + '&' + par + '&autoplay=true' : 'https://player.twitch.tv/?channel=' + id + '&' + par + '&autoplay=true&muted=false';
      box.replaceWith(Object.assign(document.createElement('div'), { className: 'emb-16x9' })); $('.emb-16x9', fig).appendChild(ifr(src));
    } else if (k === 'x') {
      const bq = document.createElement('blockquote'); bq.className = 'twitter-tweet'; bq.dataset.theme = 'dark'; bq.dataset.dnt = 'true'; bq.dataset.lang = 'pt';
      const a = document.createElement('a'); a.href = box.dataset.url; bq.appendChild(a); box.replaceWith(bq);
      const run = () => { try { window.twttr.widgets.load(fig); } catch (e) {} };
      if (window.twttr && window.twttr.widgets) run();
      else { const sc = document.createElement('script'); sc.src = 'https://platform.twitter.com/widgets.js'; sc.async = true; sc.onload = run; document.head.appendChild(sc); }
    }
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.emb-box[data-load]'); if (b) { e.preventDefault(); embLoad(b); } });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.emb-box[data-load]')) { e.preventDefault(); embLoad(e.target); } });

  function copyText(t) {
    const fallback = () => new Promise(res => { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e) {} a.remove(); res(); });
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).catch(fallback);
    return fallback();
  }

  /* ================= efeitos e microinterações ================= */
  /* contador animado das notas */
  function countUp(el) {
    const to = parseFloat(el.dataset.count); if (isNaN(to)) return;
    const fmt = v => { const r = Math.round(v * 10) / 10; return r >= 10 ? '10' : r.toFixed(1); };
    const dur = 1100, t0 = performance.now();
    (function step(now) {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = p < 1 ? fmt(to * e) : fmt(to);
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  /* aparece suavemente ao rolar a página */
  const REVEAL_SEL = '.pcard,.post-h,.prose,.sec,.hero,.rcard,.ggrid>.gcard,.rail .gcard,.gtile,.row,.block,.box,.verdict,.stats,.tabs,.wish,.jposter,.pcgrid li,.state,.ph-h,.filters';
  const IO = ('IntersectionObserver' in window && !REDUCED) ? new IntersectionObserver(ents => {
    ents.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target; IO.unobserve(el);
      el.classList.add('in');
      if (el.dataset && el.dataset.count != null) countUp(el);
      if (el.classList.contains('reveal')) setTimeout(() => { el.classList.remove('reveal', 'in'); el.style.removeProperty('--d'); }, 1100);
    });
  }, { threshold: .1, rootMargin: '0px 0px -5% 0px' }) : null;
  if (!IO) document.documentElement.classList.add('no-fx');
  function fx(root) {
    root = root || app;
    if (!IO) return;
    let i = 0;
    $$(REVEAL_SEL, root).forEach(el => {
      if (el.classList.contains('reveal')) return;
      el.classList.add('reveal'); el.style.setProperty('--d', (i++ % 7) * 65 + 'ms'); IO.observe(el);
    });
    $$('.scorebox,[data-count]', root).filter(el => !el.closest('.hslide')).forEach(el => IO.observe(el));
  }
  function markImgs(root) {
    $$('.pic img', root || app).forEach(i => { if (i.complete && i.naturalWidth) i.classList.add('loaded'); });
  }
  /* carrosséis: esconde setas quando não há o que rolar */
  function initRails(root) {
    $$('.rail-wrap', root || app).forEach(w => {
      const r = $('.rail', w), l = $('.l', w), rr = $('.r', w);
      const upd = () => {
        const can = r.scrollWidth > r.clientWidth + 4;
        l.style.display = rr.style.display = can ? '' : 'none';
        l.disabled = r.scrollLeft <= 2; rr.disabled = r.scrollLeft + r.clientWidth >= r.scrollWidth - 2;
      };
      r.addEventListener('scroll', () => requestAnimationFrame(upd), { passive: true });
      if ('ResizeObserver' in window) new ResizeObserver(upd).observe(r);
      upd(); setTimeout(upd, 350);
    });
  }
  /* confete (código secreto) */
  function confetti() {
    if (REDUCED) return;
    const box = document.createElement('div'); box.className = 'confetti';
    const cols = ['var(--acc)', 'var(--acc2)', '#ffffff', '#fbbf24', '#f472b6'];
    for (let i = 0; i < 90; i++) {
      const p = document.createElement('i');
      p.style.cssText = `left:${Math.random() * 100}%;--t:${2.4 + Math.random() * 2}s;--dl:${Math.random() * .7}s;--r:${Math.random() * 720 - 360}deg;--dx:${Math.random() * 240 - 120}px;background:${cols[i % cols.length]};width:${6 + Math.random() * 6}px;height:${8 + Math.random() * 10}px`;
      box.appendChild(p);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 5600);
  }

  /* inclinação 3D das capas */
  if (FINE) {
    let raf = 0, last = null;
    document.addEventListener('pointermove', e => {
      last = e; if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0; const t = last.target; if (!t || !t.closest) return;
        const el = t.closest('.gcard,.rcard,.row,.gtile,.box,.jposter,.stat'); if (!el) return;
        const r = el.getBoundingClientRect(), x = last.clientX - r.left, y = last.clientY - r.top;
        if (!REDUCED && el.matches('.gcard,.jposter')) {
          el.style.setProperty('--ry', ((x / r.width - .5) * 12).toFixed(2) + 'deg');
          el.style.setProperty('--rx', (-(y / r.height - .5) * 12).toFixed(2) + 'deg');
        }
      });
    }, { passive: true });
    document.addEventListener('pointerout', e => {
      const el = e.target.closest && e.target.closest('.gcard,.jposter');
      if (el && !el.contains(e.relatedTarget)) { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); }
    });
  }
  /* ondinha ao clicar */
  document.addEventListener('pointerdown', e => {
    if (REDUCED) return;
    const b = e.target.closest && e.target.closest('.btn,.pager button,.share a,.share button,.fchip,.tabs a,.totop,.gal-b,.rail-btn,.lb button');
    if (!b) return;
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2, sp = document.createElement('span');
    sp.className = 'rip'; sp.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left}px;top:${e.clientY - r.top}px`;
    b.appendChild(sp); setTimeout(() => sp.remove(), 700);
  });
  /* rolagem: barra de progresso, cabeçalho compacto, voltar ao topo, parallax */
  let ticking = false; const progEl = $('#progress i');
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight;
      progEl.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h).toFixed(4) : 0) + ')';
      $('#header').classList.toggle('scrolled', y > 12);
      $('#toTop').classList.toggle('show', y > 600);
      if (!REDUCED && y < 1400) { const t = '0 ' + (y * .14).toFixed(1) + 'px'; app.querySelectorAll('.hero-bg').forEach(bg => { bg.style.translate = t; }); }
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  $('#toTop').innerHTML = ic('chu');
  $('#toTop').addEventListener('click', () => window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }));
  /* código secreto */
  const KON = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']; let kpos = 0;
  document.addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    kpos = k === KON[kpos] ? kpos + 1 : (k === KON[0] ? 1 : 0);
    if (kpos === KON.length) { kpos = 0; confetti(); toast('+30 vidas! Código secreto ativado'); }
  });

  /* ================= roteador ================= */
  function route(scroll) {
    if (!loaded) return;
    const h = location.hash.replace(/^#\/?/, '');
    const qi = h.indexOf('?');
    const path = qi < 0 ? h : h.slice(0, qi), q = new URLSearchParams(qi < 0 ? '' : h.slice(qi + 1));
    const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
    const [a, b] = parts;
    const navKey = { jogo: 'resenhas', genero: 'generos', post: 'blog' }[a] || a || 'inicio';
    setNav(navKey); document.body.classList.remove('menu');
    switch (a) {
      case undefined: home(); break;
      case 'resenhas': listPage(q); break;
      case 'busca': busca(q); break;
      case 'generos': generos(); break;
      case 'genero': b ? listPage(q, b) : generos(); break;
      case 'listas': listas(b, q); break;
      case 'top10': top10Page(); break;
      case 'blog': blog(q); break;
      case 'post': postPage(b); break;
      case 'jogo': jogo(b); break;
      case 'sobre': sobre(); break;
      default: setMeta('Página não encontrada'); app.innerHTML = emptyBtn('Página não encontrada', 'O endereço não existe.', '#/', 'Voltar ao início');
    }
    renderFooter();
    if (!REDUCED) { app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter'); }
    fx(app); initRails(app); markImgs(app); livePaint();
    if (scroll) window.scrollTo(0, 0);
    onScroll();
  }

  /* ================= carregamento ================= */
  function setData(d, scroll) {
    const sig = JSON.stringify(d);
    if (loaded && sig === lastSig) return;
    lastSig = sig;
    if (d.site) { applySite(d.site); try { localStorage.setItem('junigami:site', JSON.stringify(d.site)); } catch (e) {} }
    DATA = { jogos: (Array.isArray(d.jogos) ? d.jogos : []).filter(j => j && j.titulo).map(normalize), tema: d.tema || null,
      posts: (Array.isArray(d.posts) ? d.posts : []).filter(p => p && p.id && p.titulo).map(normPost).sort((x, y) => String(y.data).localeCompare(String(x.data))) };
    if (DATA.tema) applyTheme(DATA.tema);
    const first = !loaded; loaded = true;
    renderChrome();
    route(first || scroll);
    if (first && window.__splashDone) window.__splashDone();
  }
  function showError(msg) {
    loaded = false;
    app.innerHTML = `<div class="state"><h2>Não foi possível carregar</h2><p>${esc(msg)}</p><button class="btn primary" id="retry">Tentar de novo</button></div>`;
    $('#retry').onclick = () => { app.innerHTML = ''; load(); };
    if (window.__splashDone) window.__splashDone();
  }
  async function load() {
    DEMO = !CFG.API_URL || /COLE_AQUI/i.test(CFG.API_URL);
    if (DEMO) {
      if (window.DEMO_DATA) {
        const bar = $('#demo-bar'); bar.textContent = 'Modo demonstração: jogos fictícios. Cole a URL do Apps Script em config.js para mostrar os jogos reais.'; bar.classList.remove('hide');
        setData(window.DEMO_DATA);
      } else showError('Configure a API_URL no arquivo config.js.');
      return;
    }
    const KEY = 'junigami:dados';
    if (!loaded) { try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && Array.isArray(c.jogos)) setData(c); } catch (e) {} }
    try {
      const sep = CFG.API_URL.indexOf('?') < 0 ? '?' : '&';
      const r = await fetch(CFG.API_URL + sep + 'api=tudo', { cache: 'no-store' });
      const d = await r.json();
      if (!d || !Array.isArray(d.jogos)) throw new Error('Resposta inesperada da API.');
      try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
      setData(d);
    } catch (e) {
      if (!loaded) showError('Confira se a URL em config.js está certa e se o app do Apps Script foi publicado com acesso para "Qualquer pessoa". (' + (e.message || e) + ')');
    }
  }

  /* ================= eventos globais ================= */
  document.addEventListener('load', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.closest && t.closest('.pic')) t.classList.add('loaded'); }, true);
  document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.closest && t.closest('.pic')) t.remove(); }, true);
  setTimeout(() => $$('.pic img').forEach(i => i.classList.add('loaded')), 6000); /* segurança */
  document.addEventListener('click', e => {
    const rb = e.target.closest('[data-rail]');
    if (rb) { const rl = rb.parentElement.querySelector('.rail'); rl.scrollBy({ left: +rb.dataset.rail * rl.clientWidth * .85, behavior: 'smooth' }); }
    const pi = e.target.closest && e.target.closest('.prose img:not(.emb img)');
    if (pi) { const all = $$('.prose img:not(.emb img)'); openLB(all.map(x => x.src), Math.max(0, all.indexOf(pi))); return; }
    const z = e.target.closest('[data-zoom]');
    if (z) { const u = safeUrl((J().find(x => String(x.id) === decodeURIComponent((location.hash.split('/')[2] || '').split('?')[0])) || {}).capa); if (u) openLB([u], 0); }
  });
  document.addEventListener('keydown', e => {
    const z = e.target.closest && e.target.closest('[data-zoom]');
    if (z && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); z.click(); }
  });
  $('#lbX').onclick = closeLB; $('#lbP').onclick = () => stepLB(-1); $('#lbN').onclick = () => stepLB(1);
  $('#lb').addEventListener('click', e => { if (e.target.id === 'lb') closeLB(); });
  document.addEventListener('keydown', e => {
    if ($('#lb').classList.contains('hide')) return;
    if (e.key === 'Escape') closeLB(); else if (e.key === 'ArrowLeft') stepLB(-1); else if (e.key === 'ArrowRight') stepLB(1);
  });
  window.addEventListener('hashchange', () => route(true));

  /* início: aplica o último site salvo (para o nome certo aparecer logo) e carrega os dados */
  try { const cs = JSON.parse(localStorage.getItem('junigami:site') || 'null'); if (cs) applySite(cs); } catch (e) {}
  renderChrome();
  load();
  setInterval(() => { if (!DEMO && !document.hidden) load(); }, 5 * 60 * 1000); // atualiza sozinho a cada 5 min
})();

/* ===== tooltips personalizados ===== */
(function () {
  const t = document.createElement('div'); t.className = 'tip'; t.setAttribute('role', 'tooltip'); document.body.appendChild(t);
  let alvo = null;
  const pos = () => { if (!alvo) return; const r = alvo.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight; const x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)); let y = r.top - h - 10; if (y < 8) y = r.bottom + 10; t.style.left = x + 'px'; t.style.top = y + 'px'; };
  const mostrar = el => { alvo = el; t.textContent = el.dataset.tip; t.classList.add('on'); pos(); };
  const esconder = () => { alvo = null; t.classList.remove('on'); };
  const achar = e => { const el = e.target.closest && e.target.closest('[title],[data-tip]'); if (!el) return null; if (el.hasAttribute('title')) { const v = el.getAttribute('title'); el.removeAttribute('title'); if (v) { el.dataset.tip = v; if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', v); } } return el.dataset.tip ? el : null; };
  document.addEventListener('mouseover', e => { const el = achar(e); if (el) mostrar(el); else if (alvo && !alvo.contains(e.target)) esconder(); });
  document.addEventListener('mouseout', e => { if (alvo && !alvo.contains(e.relatedTarget)) esconder(); });
  document.addEventListener('focusin', e => { const el = achar(e); if (el) mostrar(el); });
  document.addEventListener('focusout', esconder);
  addEventListener('scroll', esconder, true); document.addEventListener('click', esconder, true);
})();
