/* komavil — script commun : thème, langue, menu mobile, révélation au défilement, recherche dans les manuels.
   Copié vers site/assets/ par outils/construire.py. Aucune dépendance. Seule requête hors du site : la dernière release
   de chaque appli sur l'API publique GitHub (bloc « versions », cache local d'une heure, repli sur les valeurs du build). */
(function () {
  'use strict';
  var root = document.documentElement;
  if (/[?&]capture/.test(location.search)) root.classList.add('cap');

  /* ---- thème : Auto (système, par défaut) / Clair / Sombre, mémorisé ; en Auto, suit le système en direct ---- */
  var mq = matchMedia('(prefers-color-scheme: dark)'), K = 'komavil-theme';
  function lire() { try { return localStorage.getItem(K) || 'auto'; } catch (e) { return 'auto'; } }
  function appliquer(choix) {
    if (choix === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', choix);
    root.dataset.resolu = choix === 'auto' ? (mq.matches ? 'dark' : 'light') : choix;
    document.querySelectorAll('.th button').forEach(function (b) {
      var on = b.dataset.t === choix; b.classList.toggle('on', on); b.setAttribute('aria-checked', on);
    });
  }
  document.querySelectorAll('.th button').forEach(function (b) {
    b.addEventListener('click', function () {
      try { if (b.dataset.t === 'auto') localStorage.removeItem(K); else localStorage.setItem(K, b.dataset.t); } catch (e) {}
      appliquer(b.dataset.t);
    });
  });
  mq.addEventListener('change', function () { if (lire() === 'auto') appliquer('auto'); });
  addEventListener('storage', function (e) { if (e.key === K) appliquer(lire()); });
  appliquer(lire());

  /* ---- langue : le choix explicite est mémorisé (la page d'entrée / le lit avant la langue du navigateur) ---- */
  document.querySelectorAll('.lg a').forEach(function (a) {
    a.addEventListener('click', function () { try { localStorage.setItem('komavil-lang', a.dataset.l); } catch (e) {} });
  });
  /* pages dont les ancres sont les mêmes dans les deux langues (KB) : FR / EN garde l'article affiché */
  if (document.body.dataset.ancres === 'memes') document.querySelectorAll('.lg a').forEach(function (a) {
    a.addEventListener('click', function () { if (location.hash) a.href = a.href.split('#')[0] + location.hash; });
  });

  /* ---- menu mobile ---- */
  var mb = document.querySelector('.menu-b'), mp = document.querySelector('.menu-p');
  if (mb && mp) mb.addEventListener('click', function () {
    var o = mp.classList.toggle('open'); mb.setAttribute('aria-expanded', o);
    document.body.style.overflow = o ? 'hidden' : '';
  });

  /* ---- sommaire du manuel : replié par défaut sur petit écran ---- */
  if (matchMedia('(max-width: 900px)').matches) document.querySelectorAll('details.toc').forEach(function (d) { d.open = false; });

  /* ---- révélation au défilement ---- */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.15 });
    document.querySelectorAll('.rv,.stage').forEach(function (e) { io.observe(e); });
  } else document.querySelectorAll('.rv,.stage').forEach(function (e) { e.classList.add('in'); });

  /* ---- recherche : index JSON généré à la construction (titre, app, rubrique, intertitres, texte) ---- */
  var LANG = root.lang === 'en' ? 'en' : 'fr';
  var T = LANG === 'en'
    ? { none: 'No results.', all: 'See all results', n1: '1 result', n: ' results', for: ' for ', all_apps: 'All' }
    : { none: 'Aucun résultat.', all: 'Voir tous les résultats', n1: '1 résultat', n: ' résultats', for: ' pour ', all_apps: 'Tout' };
  var index = null, attente = null;
  function charger() {
    if (index) return Promise.resolve(index);
    if (!attente) attente = fetch('/' + LANG + '/index-recherche.json').then(function (r) { return r.json(); }).then(function (d) {
      d.forEach(function (e) { e._t = norm(e.t); e._h = norm(e.h.join(' ')); e._x = norm(e.x); e._a = norm(e.a); });
      return (index = d);
    });
    return attente;
  }
  function norm(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function mots(q) { return norm(q).split(/[^a-z0-9.+_/-]+/).filter(function (m) { return m.length > 1 || /\d/.test(m); }); }
  function compte(h, m) { var n = 0, i = h.indexOf(m); while (i !== -1 && n < 8) { n++; i = h.indexOf(m, i + m.length); } return n; }
  function chercher(q, app) {
    var ms = mots(q); if (!ms.length) return [];
    var res = [];
    index.forEach(function (e) {
      if (app && e.a !== app) return;
      var s = 0, ok = true;
      ms.forEach(function (m) {
        var re = new RegExp('(^|[^a-z0-9])' + m.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'));
        var t = re.test(e._t), h = re.test(e._h), a = e._a === m, x = compte(e._x, m);
        if (!t && !h && !a && !x) { ok = false; return; }
        s += (t ? 12 : 0) + (h ? 5 : 0) + (a ? 6 : 0) + Math.min(x, 6);
      });
      if (ok) res.push({ e: e, s: s + (e.k === 'produit' ? 1 : 0) });
    });
    return res.sort(function (a, b) { return b.s - a.s; });
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function surligner(txt, ms) {
    var n = norm(txt), out = '', i = 0, zones = [];
    ms.forEach(function (m) { var p = n.indexOf(m); while (p !== -1) { zones.push([p, p + m.length]); p = n.indexOf(m, p + m.length); } });
    zones.sort(function (a, b) { return a[0] - b[0]; });
    zones.forEach(function (z) { if (z[0] < i) return; out += esc(txt.slice(i, z[0])) + '<mark>' + esc(txt.slice(z[0], z[1])) + '</mark>'; i = z[1]; });
    return out + esc(txt.slice(i));
  }
  function extrait(e, ms) {
    var p = -1; ms.some(function (m) { p = e._x.indexOf(m); return p !== -1; });
    if (p === -1) return e.x.slice(0, 170) + (e.x.length > 170 ? '…' : '');
    var d = Math.max(0, p - 70), f = Math.min(e.x.length, p + 130);
    return (d ? '…' : '') + e.x.slice(d, f) + (f < e.x.length ? '…' : '');
  }
  var pageRecherche = document.body.dataset.page === 'recherche' ? document.body.dataset.url : '/' + LANG + (LANG === 'en' ? '/search/' : '/recherche/');

  /* menu déroulant sous le champ (manuels) */
  document.querySelectorAll('.sbox[data-live]').forEach(function (box) {
    var inp = box.querySelector('input'), list = box.querySelector('.sres'), act = -1;
    function fermer() { list.classList.remove('open'); act = -1; }
    function rendre() {
      var q = inp.value.trim(); if (q.length < 2) { fermer(); return; }
      charger().then(function () {
        var ms = mots(q), r = chercher(q, '');
        var pref = box.dataset.app;
        if (pref) r.sort(function (a, b) { return (b.e.a === pref) - (a.e.a === pref) || b.s - a.s; });
        var h = r.slice(0, 7).map(function (x) {
          return '<a href="' + x.e.u + '"><small>' + esc(x.e.a + ' › ' + x.e.g) + '</small>' + surligner(x.e.t, ms) + '</a>';
        }).join('');
        h = h ? h + '<a class="all" href="' + pageRecherche + '?q=' + encodeURIComponent(q) + '">' + T.all + ' (' + r.length + ')</a>'
              : '<div class="none">' + T.none + '</div>';
        list.innerHTML = h; list.classList.add('open'); act = -1;
      });
    }
    inp.addEventListener('input', rendre);
    inp.addEventListener('focus', function () { charger(); if (inp.value.trim().length > 1) rendre(); });
    inp.addEventListener('keydown', function (ev) {
      var liens = list.querySelectorAll('a');
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        if (!liens.length) return; ev.preventDefault();
        act = (act + (ev.key === 'ArrowDown' ? 1 : -1) + liens.length) % liens.length;
        liens.forEach(function (l, i) { l.classList.toggle('act', i === act); });
      } else if (ev.key === 'Escape') fermer();
    });
    box.closest('form').addEventListener('submit', function (ev) {
      var liens = list.querySelectorAll('a');
      if (act >= 0 && liens[act]) { ev.preventDefault(); location.href = liens[act].href; }
    });
    document.addEventListener('click', function (ev) { if (!box.contains(ev.target)) fermer(); });
  });

  /* page de résultats */
  var zone = document.querySelector('.sr-list');
  if (zone) {
    var inp = document.querySelector('.sbox input'), filtres = document.querySelector('.sr-f'), appSel = '';
    var q0 = new URLSearchParams(location.search).get('q') || '';
    inp.value = q0;
    function afficher() {
      var q = inp.value.trim();
      history.replaceState(null, '', q ? '?q=' + encodeURIComponent(q) : location.pathname);
      if (!q) { zone.innerHTML = ''; return; }
      charger().then(function () {
        var ms = mots(q), r = chercher(q, appSel);
        zone.innerHTML = '<p class="sr-n">' + (r.length === 1 ? T.n1 : r.length + T.n) + T.for + '« ' + esc(q) + ' »</p>' +
          (r.length ? r.map(function (x) {
            return '<div class="sr-i"><a href="' + x.e.u + '">' + surligner(x.e.t, ms) + '</a><small>' + esc(x.e.a + ' › ' + x.e.g) +
              '</small><p>' + surligner(extrait(x.e, ms), ms) + '</p></div>';
          }).join('') : '<p>' + T.none + '</p>');
      });
    }
    filtres.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        appSel = b.dataset.app; filtres.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); afficher();
      });
    });
    document.querySelector('.sbox').closest('form').addEventListener('submit', function (ev) { ev.preventDefault(); afficher(); });
    inp.addEventListener('input', afficher);
    afficher();
  }

  /* ---- carrousel de l'accueil : flèches, points, clavier (← →), glissement natif (scroll-snap) ----
     Défilement automatique toutes les 8 s seulement sans interaction : arrêté définitivement au premier geste
     (clic, toucher, clavier, molette), suspendu au survol et au focus, jamais avec prefers-reduced-motion. */
  document.querySelectorAll('.car').forEach(function (car) {
    var track = car.querySelector('.car-track'), slides = [].slice.call(car.querySelectorAll('.slide'));
    var dots = [].slice.call(car.querySelectorAll('.car-dot')), play = car.querySelector('.car-play');
    if (slides.length < 2) { car.querySelector('.car-nav').hidden = true; return; }
    var reduit = matchMedia('(prefers-reduced-motion: reduce)').matches, cur = 0, minuteur = null, survol = false;
    function idx() { return Math.round(track.scrollLeft / track.clientWidth); }
    function aller(i, focus) {
      i = (i + slides.length) % slides.length;
      track.scrollTo({ left: i * track.clientWidth, behavior: reduit ? 'auto' : 'smooth' });
      maj(i);
      if (focus) dots[i].focus();
    }
    function maj(i) {
      cur = i;
      slides.forEach(function (s, k) { s.inert = k !== i; s.setAttribute('aria-hidden', k !== i ? 'true' : 'false'); });
      dots.forEach(function (d, k) { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      var st = slides[i].querySelector('.stage'); if (st) st.classList.add('in');
    }
    function arreter() {
      clearInterval(minuteur); minuteur = null;
      play.classList.add('off'); play.setAttribute('aria-label', play.dataset.lire);
    }
    function lancer() {
      if (reduit) return;
      clearInterval(minuteur);
      minuteur = setInterval(function () { if (!survol && !car.contains(document.activeElement)) aller(cur + 1); }, 8000);
      play.classList.remove('off'); play.setAttribute('aria-label', play.dataset.pause);
    }
    var t = null;
    track.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(function () { if (idx() !== cur) maj(idx()); }, 80); });
    car.querySelector('.car-prev').addEventListener('click', function () { arreter(); aller(cur - 1); });
    car.querySelector('.car-next').addEventListener('click', function () { arreter(); aller(cur + 1); });
    dots.forEach(function (d, k) { d.addEventListener('click', function () { arreter(); aller(k); }); });
    play.addEventListener('click', function () { if (minuteur) arreter(); else lancer(); });
    car.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); arreter();
      aller(cur + (e.key === 'ArrowRight' ? 1 : -1), e.target.classList.contains('car-dot'));
    });
    ['touchstart', 'wheel', 'pointerdown'].forEach(function (ev) {
      track.addEventListener(ev, function (e) { if (ev !== 'wheel' || Math.abs(e.deltaX) > Math.abs(e.deltaY)) arreter(); }, { passive: true });
    });
    car.addEventListener('mouseenter', function () { survol = true; });
    car.addEventListener('mouseleave', function () { survol = false; });
    addEventListener('resize', function () { track.scrollTo({ left: cur * track.clientWidth, behavior: 'auto' }); });
    maj(0);
    if (reduit || /[?&]capture/.test(location.search)) arreter(); else lancer();
  });
  /* agrandissement des captures des manuels */
  var figs = document.querySelectorAll('.art figure img, .gal figure img');
  function fermerZoom(z, retour) { z.remove(); document.removeEventListener('keydown', z._k); if (retour) retour.focus(); }
  figs.forEach(function (img) {
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', (document.documentElement.lang === 'en' ? 'Enlarge: ' : 'Agrandir : ') + img.alt);
    function ouvrir() {
      var z = document.createElement('div');
      z.className = 'zoom';
      z.setAttribute('role', 'dialog');
      z.setAttribute('aria-modal', 'true');
      z.setAttribute('aria-label', img.alt);
      var g = document.createDocumentFragment();          /* les deux versions : l'agrandissement suit aussi le thème */
      img.parentNode.querySelectorAll(':scope > img').forEach(function (i) {
        var c = document.createElement('img');
        c.src = i.src; c.alt = i.alt; c.className = i.classList.contains('im-l') ? 'im-l' : i.classList.contains('im-d') ? 'im-d' : '';
        g.append(c);
      });
      var p = document.createElement('p'); p.textContent = img.alt;
      var b = document.createElement('button'); b.type = 'button'; b.textContent = '×';
      b.setAttribute('aria-label', document.documentElement.lang === 'en' ? 'Close' : 'Fermer');
      z.append(g, p, b);
      z.addEventListener('click', function () { fermerZoom(z, img); });
      z._k = function (e) { if (e.key === 'Escape') fermerZoom(z, img); };
      document.addEventListener('keydown', z._k);
      document.body.appendChild(z);
      b.focus();
    }
    img.addEventListener('click', ouvrir);
    img.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrir(); } });
  });
  /* ---- versions : dernière release GitHub de chaque appli, lue dans le navigateur ----
     Le HTML porte les valeurs du build (justes sans JavaScript). Éléments tenus à jour :
       data-kv="app"  texte = version          data-kr="app"  href = page de la release
       data-kd="app"  texte = date de parution data-kfs="app" un lien par format de la release (pastilles)
     Libellés des formats : mêmes règles que formats() de outils/construire.py (format, système, architecture déduits
     du nom de chaque fichier ; empreintes regroupées). Applis : bloc JSON #k-rel. Cache localStorage
     d'une heure (limite de l'API sans jeton : 60 requêtes par heure et par adresse) ; en cas d'échec, valeurs du
     cache ou du build, sans message. */
  (function () {
    var el = document.getElementById('k-rel'), cfg;
    if (!el || !window.fetch || !window.Promise) return;
    try { cfg = JSON.parse(el.textContent); } catch (e) { return; }
    var apps = Object.keys(cfg), KR = 'komavil-releases', TTL = 3600e3, cache = null;
    if (!apps.length) return;
    try { cache = JSON.parse(localStorage.getItem(KR) || 'null'); } catch (e) {}
    if (!cache || typeof cache !== 'object' || !cache.d) cache = { t: 0, d: {} };
    /* organisation GitHub de chaque appli : écrite par le générateur (cfg[app].o, contenu/depots.json). Une valeur du
       cache lue à une autre adresse (appli déplacée depuis) est ignorée. */
    apps = apps.filter(function (a) { return /^[A-Za-z0-9-]{1,39}$/.test(cfg[a].o || ''); });
    function lienSur(app, u) {
      var p = 'https://github.com/' + cfg[app].o + '/';
      return typeof u === 'string' && u.slice(0, p.length).toLowerCase() === p.toLowerCase()
        && /^[\w.-]+\/releases\/(tag|download)\//.test(u.slice(p.length));
    }
    Object.keys(cache.d).forEach(function (a) {
      if (apps.indexOf(a) < 0 || !cache.d[a] || !lienSur(a, cache.d[a].u)) { delete cache.d[a]; if (apps.indexOf(a) >= 0) cache.t = 0; }
    });
    var MOIS = {
      fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
      en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    };
    function dateTxt(iso) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return null;
      var a = +m[1], mo = +m[2] - 1, j = +m[3], en = root.lang === 'en';
      return en ? MOIS.en[mo] + ' ' + j + ', ' + a : j + (j === 1 ? 'er' : '') + ' ' + MOIS.fr[mo] + ' ' + a;
    }
    function normaliser(app, d) {     /* garde seulement des valeurs sûres : version courte, liens du dépôt de l'appli */
      if (!d || typeof d.tag_name !== 'string' || !lienSur(app, d.html_url)) return null;
      var v = d.tag_name.replace(/^v/, '');
      if (!/^[0-9A-Za-z.+-]{1,32}$/.test(v)) return null;
      var f = (d.assets || []).filter(function (x) { return x && typeof x.name === 'string' && lienSur(app, x.browser_download_url); })
        .map(function (x) { return { n: x.name, u: x.browser_download_url }; });
      return { v: v, u: d.html_url, d: String(d.published_at || '').slice(0, 10), f: f };
    }
    /* ---- formats : copie de format_fichier() / formats() de outils/construire.py ---- */
    var MOTS = {
      fr: { installateur: 'installateur', binaire: 'binaire', image: 'image', usb: 'image USB', portable: 'ZIP portable', empreintes: 'empreintes', secours: 'clé de secours' },
      en: { installateur: 'installer', binaire: 'binary', image: 'image', usb: 'USB image', portable: 'portable ZIP', empreintes: 'checksums', secours: 'rescue key' }
    };
    var ARCH = { amd64: 'amd64', x86_64: 'amd64', x64: 'x64', win64: 'x64', arm64: 'arm64', aarch64: 'arm64', armv7: 'armv7', armhf: 'armv7', i386: 'i386', x86: 'x86' };
    var OS = { windows: 'Windows', win64: 'Windows', win: 'Windows', linux: 'Linux', android: 'Android', macos: 'macOS', darwin: 'macOS' };
    var ORDRE = ['OVA', 'ISO', 'DEB', 'AppImage', 'installateur', 'EXE', 'portable', 'ZIP', 'APK', 'usb', 'image', 'binaire'];
    var SYS = ['Windows', 'Linux', 'Android', 'macOS'], ARCHS = ['amd64', 'x64', 'arm64', 'armv7', 'i386', 'x86'];
    function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function esc(x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    function estEmpreinte(nom) {
      var n = nom.toLowerCase();
      return n.indexOf('sha256sums') === 0 || /\.(sha256|sha512|sig|asc|minisig)$/.test(n) || n === 'latest.json' || /-latest\.json$/.test(n);
    }
    function estRapport(nom) {   /* pip-audit, SBOM : restent sur GitHub, pas dans « Télécharger » */
      var n = nom.toLowerCase();
      return n.indexOf('pip-audit') >= 0 || n.indexOf('sbom') >= 0 || /\.(cdx|spdx)\.json$/.test(n)
        || /\.(efi|raw)$/.test(n) || n.indexOf('-donnees.') >= 0 || n.indexOf('-systeme.') >= 0;   /* fichiers de MAJ de l'appliance */
    }
    function formatFichier(nom, app, version) {
      var n = nom.toLowerCase(), ext = '', m, i;
      var longues = ['.img.xz', '.img.gz', '.tar.gz', '.tar.xz', '.tar.zst'];
      for (i = 0; i < longues.length; i++) if (n.slice(-longues[i].length) === longues[i]) { ext = longues[i].slice(1); n = n.slice(0, -longues[i].length); break; }
      if (!ext && (m = /\.([a-z][a-z0-9]{0,9})$/.exec(n))) { ext = m[1]; n = n.slice(0, m.index); }
      var variante = '', vb = version.toLowerCase().split('-'), vp = vb.slice(1).join('-'), debut = new RegExp('^' + esc(app.toLowerCase()) + '[-_]?');
      /* version écrite « 0.0.1-alpha », « 0.0.1~alpha », « 0.0.1.alpha » ou « 0.0.1 » : voir _motif_version() */
      var mv = vb[0] ? new RegExp(esc(vb[0]) + (vp ? '(?:[-~._+]?' + esc(vp) + '(?![a-z0-9]))?' : '')).exec(n) : null;
      if (mv) {
        var avant = n.slice(0, mv.index).replace(/^[-_]+|[-_]+$/g, '');
        n = n.slice(mv.index + mv[0].length); variante = avant === app.toLowerCase() ? '' : avant;
      } else n = n.replace(debut, '');
      n = n.replace(/x86[-_]64/g, 'amd64');
      var jetons = n.split(/[-_.]+/).filter(Boolean), os = '', arch = '', quals = [], setup = false, portable = false, usb = false;
      jetons.forEach(function (j) {
        if (has(OS, j) && !os) os = OS[j];
        if (has(ARCH, j) && !arch) arch = ARCH[j];
        if (has(OS, j) || has(ARCH, j) || j === 'all') return;
        if (j === 'setup') setup = true; else if (j === 'portable') portable = true; else if (j === 'usb') usb = true;
        else if (!/^\d+$/.test(j)) quals.push(j);
      });
      var cle;
      if (ext === 'exe') { cle = setup ? 'installateur' : 'EXE'; os = os || 'Windows'; }
      else if (ext === 'zip') cle = portable ? 'portable' : 'ZIP';
      else if (ext === 'img' || ext === 'img.xz' || ext === 'img.gz') cle = usb ? 'usb' : 'image';
      else if (ext === 'appimage') cle = 'AppImage';
      else if (['ova', 'iso', 'deb', 'apk', 'rpm', 'msi', 'dmg', 'tar.gz', 'tar.xz', 'tar.zst'].indexOf(ext) >= 0) cle = ext.toUpperCase();
      else if (ext) cle = '.' + ext;
      else cle = 'binaire';
      if (ext === 'apk') os = '';
      var rang = ORDRE.indexOf(cle); if (rang < 0) rang = ORDRE.length;
      return { rang: rang, cle: cle, autres: [variante].concat(quals).filter(Boolean).concat([os, arch].filter(Boolean)) };
    }
    function formats(app, r) {
      var mots = MOTS[root.lang === 'en' ? 'en' : 'fr'], res = [];
      r.f.forEach(function (x) {
        if (estEmpreinte(x.n) || estRapport(x.n)) return;
        var f = formatFichier(x.n, app, r.v);
        var pre = f.autres.filter(function (a) { return SYS.indexOf(a) < 0 && ARCHS.indexOf(a) < 0; });
        var suf = f.autres.filter(function (a) { return pre.indexOf(a) < 0; });
        var ra = 9; ['amd64', 'x64', 'arm64', 'armv7'].some(function (a, k) { if (suf.indexOf(a) >= 0) { ra = k; return true; } return false; });
        res.push({ k: [pre.length ? 1 : 0, f.rang, ra, x.n], l: pre.concat([has(mots, f.cle) ? mots[f.cle] : f.cle]).concat(suf).join(' ').replace('secours ' + mots.image, mots.secours || 'secours'), u: x.u });
      });
      res.sort(function (a, b) { for (var i = 0; i < 4; i++) { if (a.k[i] < b.k[i]) return -1; if (a.k[i] > b.k[i]) return 1; } return 0; });
      if (r.f.some(function (x) { return estEmpreinte(x.n); })) res.push({ l: mots.empreintes, u: r.u });
      return res;
    }
    function chaque(sel, fn) { document.querySelectorAll(sel).forEach(fn); }
    function appliquer(data) {
      apps.forEach(function (app) {
        var r = data[app]; if (!r) return;
        var q = '="' + app + '"]', dt = dateTxt(r.d), liste = formats(app, r);
        chaque('[data-kv' + q, function (n) { n.textContent = r.v; });
        chaque('[data-kr' + q, function (n) { n.href = r.u; });
        if (dt) chaque('[data-kd' + q, function (n) { n.textContent = dt; });
        chaque('[data-kfs' + q, function (n) {
          if (n.dataset.kdk) liste = [{ l: n.dataset.kdl || 'Docker image', u: n.dataset.kdk }].concat(liste);
          if (!liste.length) liste = [{ l: n.dataset.kl || 'Download', u: r.u }];
          n.textContent = '';
          liste.forEach(function (x) { var a = document.createElement('a'); a.href = x.u; a.textContent = x.l; n.appendChild(a); });
        });
      });
    }
    if (Object.keys(cache.d).length) appliquer(cache.d);
    if (Date.now() - cache.t < TTL) return;     /* au plus une série de requêtes par heure, même après un échec */
    Promise.all(apps.map(function (app) {
      return fetch('https://api.github.com/repos/' + cfg[app].o + '/' + app + '/releases/latest',
                   { headers: { Accept: 'application/vnd.github+json' }, credentials: 'omit', referrerPolicy: 'no-referrer' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { var n = normaliser(app, d); if (n) cache.d[app] = n; })
        .catch(function () {});
    })).then(function () {
      cache.t = Date.now();
      try { localStorage.setItem(KR, JSON.stringify(cache)); } catch (e) {}
      appliquer(cache.d);
    });
  })();

  /* ---- section Ports : composant Ports commun (ports-view.js, chargé seulement sur les pages qui en ont une).
     Le HTML statique (premier schéma + tableau) est remplacé par le rendu complet : onglets, légende, bouton Copier.
     Thème 'auto' : ports.css fait suivre au composant le thème choisi dans komavil (data-theme), sinon le système. ---- */
  if (window.PortsView) {
    document.querySelectorAll('[data-ports]').forEach(function (el) {
      var s = document.getElementById(el.dataset.ports);
      if (!s) return;
      try { PortsView.render(el, JSON.parse(s.textContent), el.getAttribute('lang') || root.lang, 'auto'); } catch (e) {}
    });
  }
})();
