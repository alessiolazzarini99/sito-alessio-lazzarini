/* Poco JavaScript, niente GSAP. Le animazioni allo scroll sono in sito.css. */
(function () {
  var fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Telefono e tablet (stessa condizione in fondo a stile.css): scroll nativo, qui nessuno ascolta scroll, rotella o dita
  var suTel = matchMedia('(max-width: 899.98px), (hover: none) and (pointer: coarse)'), tel = suTel.matches;

  // Menu: display none/flex, l'unico modo affidabile su iOS Safari (regola 8 di CLAUDE.md)
  var foglio = document.getElementById('foglio');
  if (foglio) {
    var pulsanti = Array.from(document.querySelectorAll('[data-menu]')), daDove = null;
    var mostra = function (aperto) {
      foglio.style.display = aperto ? 'flex' : 'none';
      document.body.classList.toggle('menu-aperto', aperto);
      pulsanti.forEach(function (b) { b.setAttribute('aria-expanded', String(aperto)); (b.querySelector('span') || b).textContent = aperto ? 'Chiudi' : 'Menu'; });
    };
    var aperto = function () { return foglio.style.display === 'flex'; };
    // Aprire aggiunge un passo alla cronologia, così il tasto Indietro chiude il menu invece di lasciare la pagina
    var chiudi = function () { if (!aperto()) return; if (history.state && history.state.menu) history.back(); else mostra(false); };
    pulsanti.forEach(function (b) {
      b.addEventListener('click', function () { if (aperto()) return chiudi(); daDove = b; mostra(true); history.pushState({ menu: true }, ''); });
    });
    addEventListener('popstate', function () { if (aperto()) { mostra(false); if (daDove) daDove.focus({ preventScroll: true }); } });
    foglio.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (!a) return chiudi();
      mostra(false);
      // la pagina scelta prende il posto del passo aggiunto dal menu: così Indietro torna subito dov'eri
      if (history.state && history.state.menu && !e.metaKey && !e.ctrlKey && !e.shiftKey && a.target !== '_blank') { e.preventDefault(); location.replace(a.href); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') chiudi(); });
  }

  // Poster dei video in data-poster (regola 6): si scaricano solo a 800 px dallo schermo, non all'apertura della pagina
  var conPoster = document.querySelectorAll('video[data-poster]'), metti = function (v) { v.poster = v.dataset.poster; };
  // si comincia dopo il «load», così non tolgono banda alla foto d'apertura
  // si osserva la sezione, non il video: le slide dei caroselli e i pannelli del Racconto sono ritagliati e non risulterebbero mai vicini
  var osservaPoster = function () {
    var ossPoster = new IntersectionObserver(function (es) { es.forEach(function (e) {
      if (!e.isIntersecting) return;
      (e.target.matches('video') ? [e.target] : e.target.querySelectorAll('video[data-poster]')).forEach(metti);
      ossPoster.unobserve(e.target);
    }); }, { rootMargin: '800px' });
    var visti = new Set();
    conPoster.forEach(function (v) { var s = v.closest('section, footer') || v; if (!visti.has(s)) { visti.add(s); ossPoster.observe(s); } });
  };
  if (!window.IntersectionObserver) conPoster.forEach(metti);
  else if (document.readyState === 'complete') osservaPoster();
  else addEventListener('load', osservaPoster);

  // Video: partono solo quando si vedono; con «riduci movimento» restano fermi sul poster con i comandi
  var regola = function () {}, video = document.querySelectorAll('video:not([data-fermo]):not([data-passa])');
  if (fermo) video.forEach(function (v) { if (!v.closest('a, .passo')) v.controls = true; });
  else if (tel) {
    // Uno alla volta: gira quello più vicino al centro, se si vede almeno per metà. Se ne parte uno con il suo pulsante, gli altri si fermano
    var tutti1 = Array.from(document.querySelectorAll('video:not(.dopo)')), inVista = new Set();
    regola = function () {
      var scelto = tutti1.find(function (v) { return v.hasAttribute('data-fermo') && !v.paused; }), vicino1 = Infinity;
      if (!scelto) inVista.forEach(function (v) {
        var r = v.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - innerHeight / 2);
        if (d < vicino1 - 1) { vicino1 = d; scelto = v; }
      });
      tutti1.forEach(function (v) {
        if (v === scelto) { if (v.paused) v.play().catch(function () {}); }
        else if (!v.paused && !v.hasAttribute('data-fermo')) { v.pause(); if (v.dataset.audio) v.muted = true; }
      });
    };
    var ossTel = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (!v.hasAttribute('data-fermo')) { if (e.intersectionRatio >= 0.5) inVista.add(v); else inVista.delete(v); }
        else if (!e.isIntersecting && !v.paused && !document.fullscreenElement && !v.webkitDisplayingFullscreen) v.pause();
      });
      regola();
    }, { threshold: [0, 0.5, 0.99] });
    tutti1.forEach(function (v) { ossTel.observe(v); });
    ['play', 'pause'].forEach(function (n) { document.addEventListener(n, function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-fermo')) regola(); }, true); });
  } else {
    var inVista = new Set();
    regola = function () {
      video.forEach(function (v) {
        // nel Racconto girano il pannello fermo e quelli in movimento
        var p = v.closest('.scatti .pagina'), s = v.closest('.scatti .passo'), coperto = s ? !s.classList.contains('ora') && !s.mossa : p && !p.classList.contains('qui') && !p.mossa;
        if (inVista.has(v) && !coperto) { if (v.paused) v.play().catch(function () {}); }
        else if (!v.paused) { v.pause(); if (v.dataset.audio) v.muted = true; }
      });
    };
    var oss = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) inVista.add(e.target); else inVista.delete(e.target); });
      regola();
    }, { rootMargin: '120px 0px' });
    video.forEach(function (v) { oss.observe(v); });
  }

  // Telefono: una comparsa leggera, una volta sola, per ciò che sta sotto il primo schermo. Senza script è tutto già visibile
  var ferma = function (s) { return !!s && getComputedStyle(s.querySelector('.palco')).position === 'sticky'; };
  var ra = document.querySelector('.racconto'), raFermo = ferma(ra), piFermo = ferma(document.querySelector('.pipeline'));
  if (tel && !fermo && window.IntersectionObserver && document.body.animate) {
    var comparsa = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        comparsa.unobserve(e.target); e.target.classList.remove('attende');
        e.target.animate(e.target.matches('.passo') ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: e.target.matches('.passo') ? 350 : 450, easing: 'ease-in-out' });
      });
    });
    document.querySelectorAll((raFermo ? '' : '.pagina, ') + (piFermo ? '' : '.passo, ') + '.frasi p, .marca, .ventaglio li, .mese li').forEach(function (el) {
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.classList.add('attende'); comparsa.observe(el);
    });
  }

  // I film su Vidflow li gestisce consenso.js

  // Testi che si scrivono da soli: sono già nella pagina, qui si scopre una lettera alla volta senza spostare nulla
  function scrivi(el) {
    var tutto = el.textContent, n = 0, vis = document.createElement('span'), cur = document.createElement('span'), resto = document.createElement('span'), letto = document.createElement('span');
    [vis, cur, resto].forEach(function (s) { s.setAttribute('aria-hidden', 'true'); });
    letto.className = 'solo-lettori'; letto.textContent = tutto; cur.className = 'cur'; resto.className = 'resto'; resto.textContent = tutto;
    el.textContent = ''; el.append(letto, vis, cur, resto);
    return function batti() {
      vis.textContent = tutto.slice(0, ++n); resto.textContent = tutto.slice(n);
      if (n < tutto.length) setTimeout(batti, 55); else setTimeout(function () { cur.remove(); }, 2400);
    };
  }
  var ruoli = document.querySelector('[data-batti]');
  if (ruoli && !fermo) setTimeout(scrivi(ruoli), 700);
  // Formati della pipeline: partono quando il passaggio 1 si vede
  var formati = document.querySelector('[data-scrivi]');
  if (formati && !fermo) {
    var parti = scrivi(formati);
    new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { o.disconnect(); parti(); } }, { threshold: 1 }).observe(formati);
  }

  // Mini-timeline: la tacca accesa è l'ultima sezione arrivata a metà schermo, il tratto dopo si riempie fino alla prossima
  var tacche = tel ? [] : Array.from(document.querySelectorAll('.mini a'));
  if (tacche.length) {
    var sez = tacche.map(function (a) { return document.getElementById(a.hash.slice(1)); }), avanzo = document.querySelector('.avanzo i'), contatti = document.querySelector('.contatti'), inCoda = false, su = [], suOcra = Infinity, corsa = 1, conTacche = true;
    // Le posizioni si misurano una volta (e quando la pagina cambia altezza), non a ogni fotogramma
    var misura = function () {
      var y = scrollY, cima = function (s) { return s.getBoundingClientRect().top + y; };
      conTacche = getComputedStyle(document.querySelector('.mini')).display !== 'none';
      su = sez.map(cima); suOcra = contatti ? cima(contatti) : Infinity;
      corsa = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    };
    var aggiorna = function () {
      inCoda = false;
      var y = scrollY, meta = y + innerHeight / 2, ora = -1;
      avanzo.style.transform = 'scaleY(' + y / corsa + ')';
      document.body.classList.toggle('su-ocra', suOcra - y < innerHeight * 0.55);
      if (!conTacche) return;
      su.forEach(function (s, i) { if (s <= meta) ora = i; });
      tacche.forEach(function (a, i) {
        if (i === ora) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        var q = i < ora ? 1 : i > ora || i === su.length - 1 ? 0 : (meta - su[i]) / (su[i + 1] - su[i]);
        a.lastElementChild.style.transform = 'scaleY(' + q + ')';
      });
    };
    var chiama = function () { if (!inCoda) { inCoda = true; requestAnimationFrame(aggiorna); } };
    addEventListener('scroll', chiama, { passive: true }); 
    var rimisura = function () { misura(); chiama(); };
    addEventListener('resize', rimisura); addEventListener('load', rimisura);
    if (window.ResizeObserver) new ResizeObserver(rimisura).observe(document.body);
    misura(); aggiorna();
  }

  // Loghi: si copiano quanto basta per un giro continuo; con «riduci movimento» restano tre, fermi
  var loghi = document.querySelector('.loghi');
  if (loghi && !fermo) {
    var ul = loghi.firstElementChild, base = Array.from(ul.children), giri = Math.max(2, Math.ceil(innerWidth / 700) * 2);
    for (var g = 1; g < giri; g++) base.forEach(function (li) {
      var c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.firstElementChild.alt = ''; ul.appendChild(c);
    });
    loghi.classList.add('gira'); loghi.style.setProperty('--durata', giri * 8 + 's');
    new IntersectionObserver(function (es) { loghi.classList.toggle('via', !es[es.length - 1].isIntersecting); }).observe(loghi);
  }

  // Pulsante «Audio»: i video partono sempre muti; il suono c'è solo dopo il clic e si spegne uscendo dallo schermo
  document.querySelectorAll('[data-con-audio]').forEach(function (b) {
    var v = b.parentNode.querySelector('video');
    v.addEventListener('volumechange', function () { b.setAttribute('aria-pressed', String(!v.muted)); });
    b.addEventListener('click', function () {
      if (!v.muted) { v.muted = true; return; }
      // sul telefono la versione leggera è senza traccia audio: si passa a quella a 720, che parte dall'inizio
      if (v.dataset.audio && (/-540\.mp4$/.test(v.currentSrc) || (!v.currentSrc && matchMedia('(max-width: 768px)').matches))) {
        v.src = v.dataset.audio; v.load();
      }
      v.muted = false; v.play().catch(function () {});
    });
  });

  // Video «clicca e guarda»
  document.querySelectorAll('[data-gioca]').forEach(function (b) {
    var v = b.parentNode.querySelector('video'), togli = function () { if (b.isConnected) { b.remove(); v.controls = true; } };
    // data-suono: il video parte muto per il pulsante «Audio», ma con il play si sente subito
    b.addEventListener('click', function () { togli(); if (v.hasAttribute('data-suono')) v.muted = false; v.play().catch(function () {}); v.focus(); });
    v.addEventListener('play', togli); // partito dal pulsante «Audio»
  });

  // Frecce dei post con più video
  document.querySelectorAll('.scorri').forEach(function (s) {
    var ul = s.querySelector('ul'), n = ul.children.length, conta = s.parentNode.querySelector('header i');
    function ora() { return Math.round(ul.scrollLeft / ul.clientWidth); }
    // solo le frecce: dentro una slide possono esserci altri pulsanti (play, Audio)
    s.querySelectorAll(':scope > .in, :scope > .av').forEach(function (b) {
      b.addEventListener('click', function () { ul.scrollTo({ left: ((ora() + (b.className === 'av' ? 1 : n - 1)) % n) * ul.clientWidth, behavior: fermo ? 'auto' : 'smooth' }); });
    });
    if (conta) ul.addEventListener('scroll', function () { conta.textContent = (ora() + 1) + ' di ' + n; }, { passive: true });
    // un video «clicca e guarda» si ferma quando si passa all'altra slide
    var attesa1 = 0;
    ul.addEventListener('scroll', function () {
      clearTimeout(attesa1);
      attesa1 = setTimeout(function () { var k = ora(); Array.from(ul.children).forEach(function (li, i) { if (i !== k) li.querySelectorAll('video[data-fermo]').forEach(function (v) { if (!v.paused) v.pause(); }); }); }, 120);
    }, { passive: true });
  });

  // Fase 3r: intervista con un lettore sobrio. Parte muta quando si vede per metà, si ferma (e torna muta) quando esce.
  // Se la versione su R2 non si carica, al suo posto gira il loop muto di 8 s del sito e lettore e «Audio» spariscono: mai un lettore rotto
  document.querySelectorAll('[data-lettore]').forEach(function (box) {
    var v = box.querySelector('video'), pp = box.querySelector('.pp'), barra = box.querySelector('.lettore input'), tempo = box.querySelector('.ora');
    var fermata = false, visto = false, tira = false;
    var mmss = function (s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    var stato = function () {
      var va = !v.paused && !v.ended;
      pp.classList.toggle('va', va); pp.setAttribute('aria-label', va ? 'Pausa' : 'Riproduci');
    };
    var avanza = function () {
      if (tira || !v.duration) return;
      var q = v.currentTime / v.duration;
      barra.value = Math.round(q * 1000); barra.style.setProperty('--pos', (q * 100).toFixed(2) + '%');
      barra.setAttribute('aria-valuetext', mmss(v.currentTime) + ' di ' + mmss(v.duration));
      tempo.textContent = mmss(v.currentTime) + ' / ' + mmss(v.duration);
    };
    var riserva = function () {
      if (box.classList.contains('riserva')) return;
      box.classList.add('riserva');
      v.querySelectorAll('source').forEach(function (s) { s.remove(); });
      v.src = matchMedia('(max-width: 768px)').matches ? box.dataset.riservaTel : box.dataset.riserva;
      v.loop = true; v.muted = true; v.setAttribute('aria-label', 'Due interviste al pubblico del Bike Festival, senza audio');
      v.load(); if (visto && !fermo) v.play().catch(function () {});
    };
    var ultima = v.querySelector('source:last-of-type');
    if (ultima) ultima.addEventListener('error', riserva);
    v.addEventListener('error', function () { if (v.error && !box.classList.contains('riserva')) riserva(); });
    ['play', 'pause', 'ended'].forEach(function (n) { v.addEventListener(n, stato); });
    v.addEventListener('play', function () { fermata = false; });
    v.addEventListener('ended', function () { fermata = true; });
    v.addEventListener('timeupdate', avanza); v.addEventListener('loadedmetadata', avanza);
    pp.addEventListener('click', function () {
      if (v.paused || v.ended) { fermata = false; v.play().catch(function () {}); }
      else { fermata = true; v.pause(); }
    });
    barra.addEventListener('input', function () {
      tira = true; var q = barra.value / 1000;
      barra.style.setProperty('--pos', (q * 100).toFixed(2) + '%');
      if (v.duration) { v.currentTime = q * v.duration; tempo.textContent = mmss(v.currentTime) + ' / ' + mmss(v.duration); }
    });
    barra.addEventListener('change', function () { tira = false; avanza(); });
    if (window.IntersectionObserver) new IntersectionObserver(function (es) {
      var e = es[es.length - 1]; visto = e.intersectionRatio >= 0.5;
      if (visto && !fermata && !fermo && v.paused) v.play().catch(function () {});
      else if (!e.isIntersecting) { if (!v.paused) v.pause(); v.muted = true; } // sul telefono la pausa può averla già data la regola «un video alla volta»
    }, { threshold: [0, 0.5] }).observe(v);
    stato();
  });

  // Fase 3r: foto che si aprono intere (il rig nella pipeline). Si chiude con X, Esc, tocco fuori o Indietro; la pagina sotto non scorre
  var finestra = null, daFoto = null;
  var chiudiFoto = function () { if (!finestra || !finestra.open) return; if (history.state && history.state.foto) history.back(); else finestra.close(); };
  document.querySelectorAll('[data-intera]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!finestra) {
        finestra = document.createElement('dialog'); finestra.className = 'intera'; finestra.setAttribute('aria-label', 'Foto intera');
        finestra.innerHTML = '<img alt="" decoding="async"><button type="button" class="chiudi" aria-label="Chiudi">×</button>';
        document.body.appendChild(finestra);
        finestra.addEventListener('click', function (e) { if (e.target === finestra || e.target.closest('.chiudi')) chiudiFoto(); });
        finestra.addEventListener('cancel', function (e) { e.preventDefault(); chiudiFoto(); });
        finestra.addEventListener('close', function () { document.documentElement.classList.remove('foto-aperta'); if (daFoto) daFoto.focus({ preventScroll: true }); });
        addEventListener('popstate', function () { if (finestra.open) finestra.close(); });
      }
      var img = finestra.querySelector('img');
      img.src = b.dataset.intera; img.alt = b.dataset.alt; img.width = +b.dataset.w; img.height = +b.dataset.h;
      daFoto = b; document.documentElement.classList.add('foto-aperta');
      finestra.showModal(); history.pushState({ foto: true }, '');
    });
  });

  // Non una transizione CSS: in Safari l'ultimo istante può mostrare per un fotogramma la posizione di partenza
  var pronti = false;
  function muovi(els, cosa, cambia, durata, curva) {
    var da = els.map(function (el) { return getComputedStyle(el)[cosa]; });
    els.forEach(function (el) { if (el.mossa) { el.mossa.cancel(); el.mossa = null; } });
    cambia();
    els.forEach(function (el, i) {
      var a = getComputedStyle(el)[cosa], k0 = {}, k1 = {};
      if (!pronti || a === da[i] || !el.animate) return;
      k0[cosa] = da[i]; k1[cosa] = a;
      var m = el.mossa = el.animate([k0, k1], { duration: durata, easing: curva || 'cubic-bezier(.65,0,.35,1)', fill: 'both' });
      m.onfinish = function () { m.cancel(); if (el.mossa === m) el.mossa = null; regola(); };
    });
  }
  function cimaDi(el) { return el.getBoundingClientRect().top + scrollY; }
  var daMisurare = [], daSeguire = [];

  // Racconto: un gesto, un pannello. Lo scroll resta del browser; mentre la sezione è agganciata la posizione esatta non si vede,
  // quindi dopo ogni passaggio la pagina viene riportata sul punto di riposo del pannello finché il gesto e la sua inerzia non finiscono.
  // Su telefono e tablet fa tutto il CSS: qui resta solo il tasto Tab, che porta al pannello giusto
  if (raFermo && tel) ra.querySelectorAll('.pagina').forEach(function (p, i, t) {
    p.addEventListener('focus', function () { var s = p.closest('.racconto'); if (p.matches(':focus-visible')) scrollTo(0, cimaDi(s) + (s.offsetHeight - s.firstElementChild.offsetHeight) * i / (t.length - 1)); });
  });
  // Le foto dei pannelli nascosti per il browser sono fuori schermo: si chiedono tutte quando la sezione è a uno schermo di distanza (non prima: rallenterebbero l'apertura)
  if (tel && window.IntersectionObserver) [raFermo && ra, piFermo && document.querySelector('.pipeline')].forEach(function (s) {
    if (s) new IntersectionObserver(function (es, o) {
      if (es[0].isIntersecting) { o.disconnect(); s.querySelectorAll('img').forEach(function (i) { i.loading = 'eager'; }); }
    }, { rootMargin: '100% 0px' }).observe(s);
  });
  if (tel || !raFermo) ra = null;
  if (ra) {
    var PASSO = 240, SOGLIA = 80, DURATA = 800, QUIETE = 200;
    var gruppi = [ra.querySelectorAll('.parole>span'), ra.querySelectorAll('.pagina')], tutti = gruppi.reduce(function (t, g) { return t.concat(Array.from(g)); }, []);
    var ultimo = gruppi[1].length - 1, cima = 0, lungo = 0, bordo = 0, era = -1, prima = 0, base = 0;
    var gesto = false, fermo1 = false, finoA = 0, mosso = 0, dita = false, ruote = [], conto = 0;
    var riposo = function (n) { return bordo + n * PASSO; };
    var vicino = function (y) { return Math.max(0, Math.min(ultimo, Math.round((y - bordo) / PASSO))); };
    // Fase 3r: la classe è «passato», non «fatto»: .fatto era anche il testo dei Riconoscimenti (19 px) e rimpiccioliva la parola che usciva
    var mostraPannello = function (n) {
      if (n === era) return;
      era = n;
      muovi(tutti, 'transform', function () { gruppi.forEach(function (g) { g.forEach(function (el, i) { el.classList.toggle('qui', i === n); el.classList.toggle('passato', i < n); }); }); }, DURATA);
      regola();
    };
    var posa = function () { base = riposo(era); if (Math.abs(scrollY - cima - base) > 1) scrollTo(0, cima + base); prima = scrollY - cima; };
    var libera = function () {
      conto = 0;
      var ora = performance.now(), manca = Math.max(finoA - ora, mosso + QUIETE - ora, dita ? 60 : 0);
      if (manca > 0) { conto = setTimeout(libera, manca); return; }
      if (fermo1) { posa(); fermo1 = false; }
      gesto = false; ruote = [];
    };
    var ferma = function (n, durata) {
      fermo1 = true; finoA = performance.now() + durata; mosso = performance.now();
      mostraPannello(n); posa();
      if (!conto) conto = setTimeout(libera, QUIETE);
    };
    var segui = function () {
      if (suTel.matches) { fermo1 = false; return; } // finestra ristretta dopo il caricamento
      var y = scrollY - cima, salto = Math.abs(y - prima), dentro = y >= 0 && y <= lungo, eraDentro = prima >= 0 && prima <= lungo;
      if (Math.abs(y - prima) < 1) return;
      // senza un gesto (link, tastiera, barra di scorrimento) la sezione segue la posizione e non trattiene nulla
      if (!gesto || salto > innerHeight * 0.9) { fermo1 = false; prima = y; base = y; mostraPannello(vicino(y)); return; }
      mosso = performance.now(); if (!conto) conto = setTimeout(libera, QUIETE);
      if (fermo1) { posa(); return; }
      var attraversa = !eraDentro && (dentro || (prima < 0) !== (y < 0));
      if (attraversa) return ferma(prima < 0 ? 0 : ultimo, 400);
      if (dentro && y - base > SOGLIA && era < ultimo) return ferma(era + 1, DURATA);
      if (dentro && base - y > SOGLIA && era > 0) return ferma(era - 1, DURATA);
      prima = y;
    };
    // Un gesto nuovo si riconosce anche mentre la coda di quello vecchio non è ancora finita: un altro tocco, uno scatto di rotella, una spinta più forte.
    // L'inerzia invece può solo calare.
    var nuovoGesto = function () { if (fermo1 && performance.now() >= finoA) { posa(); fermo1 = false; } };
    addEventListener('wheel', function (e) {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      var d = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : 1), t = e.timeStamp, pausa = ruote.length ? t - ruote[ruote.length - 1].t : 1e4;
      ruote = ruote.filter(function (r) { return t - r.t < 300; });
      var debole = ruote.reduce(function (m, r) { return Math.min(m, r.d); }, 1e4);
      // la terza condizione è per chi gira la rotella senza mai fermarsi: avanza comunque, un pannello alla volta
      if (d >= 25 && (pausa >= 80 || d > debole * 3 || (d >= 60 && d >= debole && performance.now() > finoA + 700))) nuovoGesto();
      ruote.push({ t: t, d: d }); gesto = true; mosso = performance.now(); if (!conto) conto = setTimeout(libera, QUIETE);
    }, { passive: true });
    addEventListener('touchstart', function () { nuovoGesto(); dita = gesto = true; mosso = performance.now(); if (!conto) conto = setTimeout(libera, QUIETE); }, { passive: true });
    ['touchend', 'touchcancel'].forEach(function (n) { addEventListener(n, function (e) { dita = !!(e.touches && e.touches.length); mosso = performance.now(); }, { passive: true }); });
    ['keydown', 'mousedown'].forEach(function (n) { addEventListener(n, function () { gesto = fermo1 = false; }, { passive: true }); });
    addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href*="#"]')) gesto = fermo1 = false; });
    daMisurare.push(function () { cima = cimaDi(ra); lungo = ra.offsetHeight - ra.querySelector('.palco').offsetHeight; bordo = (lungo - ultimo * PASSO) / 2; });
    daSeguire.push(segui);
    // Con il tasto Tab la pagina si sposta sulla voce giusta, perché le altre sono coperte
    gruppi[1].forEach(function (p, i) {
      p.addEventListener('focus', function () { if (p.matches(':focus-visible')) { gesto = false; scrollTo(0, cima + riposo(i)); } });
    });
  }

  // Progetti e collaborazioni: le card si aprono una volta sola, a soglia. Un solo passaggio, quindi non c'è niente da saltare
  var feed = document.querySelector('.feed'), conScroll = !fermo && !tel && window.CSS && CSS.supports('(animation-timeline:view()) and (animation-range:entry)');
  if (feed && conScroll) {
    var card = Array.from(feed.children), cimaFeed = 0;
    daMisurare.push(function () { cimaFeed = cimaDi(feed); });
    daSeguire.push(function () {
      var su = (cimaFeed - scrollY) / innerHeight, era1 = feed.classList.contains('aperto'), apri = su < 0.66 ? true : su > 1 ? false : era1;
      if (apri !== era1) muovi(card, 'transform', function () { feed.classList.toggle('aperto', apri); }, 1050);
    });
  } else feed = null;

  // Pipeline: tra un passaggio e l'altro una dissolvenza incrociata breve. Senza script resta lo stacco dei keyframe
  var pi = document.querySelector('.pipeline'), visore = pi && pi.querySelector('.visore');
  if (visore && conScroll) {
    var passaggi = Array.from(visore.children), cimaPi = 0, lungoPi = 1, quale = -1;
    daMisurare.push(function () { cimaPi = cimaDi(pi); lungoPi = pi.offsetHeight - innerHeight; });
    daSeguire.push(function () {
      var n = Math.max(0, Math.min(passaggi.length - 1, Math.floor((scrollY - cimaPi) / lungoPi * passaggi.length)));
      if (n === quale) return;
      quale = n; muovi(passaggi, 'opacity', function () { passaggi.forEach(function (p, i) { p.classList.toggle('ora', i === n); }); }, 350, 'ease-in-out');
      regola();
    });
  } else visore = null;

  if (daSeguire.length) {
    var attesa = false, tutteLeMisure = function () { daMisurare.forEach(function (f) { f(); }); };
    var chiedi = function () { if (!attesa) { attesa = true; requestAnimationFrame(function () { attesa = false; daSeguire.forEach(function (f) { f(); }); }); } };
    var daCapo = function () { tutteLeMisure(); chiedi(); };
    tutteLeMisure();
    if (ra) { prima = base = scrollY - cima; mostraPannello(vicino(prima)); ra.classList.add('scatti'); }
    if (feed) feed.classList.add('scatti');
    if (visore) visore.classList.add('scatti');
    daSeguire.forEach(function (f) { f(); });
    pronti = true; regola();
    // il Racconto si segue a ogni evento, senza aspettare il fotogramma dopo: così l'inerzia viene fermata prima che si veda
    addEventListener('scroll', function () { if (ra) segui(); chiedi(); }, { passive: true });
    addEventListener('resize', daCapo); addEventListener('load', daCapo);
    if (window.ResizeObserver) new ResizeObserver(daCapo).observe(document.body);
  }

  // Striscia di foto: scorre con la pagina finché non la si prende in mano (frecce, trascinamento, dito, trackpad, tastiera).
  // Da lì è uno scorrimento normale; quando esce dallo schermo torna a seguire la pagina.
  document.querySelectorAll('.striscia').forEach(function (s) {
    var ul = s.firstElementChild, com = s.nextElementSibling, frecce = com.querySelectorAll('button'), segue = getComputedStyle(ul).animationName !== 'none', meta = 0, quando = 0, giu = null;
    com.hidden = false;
    function fine() { return ul.offsetWidth - s.clientWidth; }
    function stato() { frecce[0].setAttribute('aria-disabled', String(s.scrollLeft < 2)); frecce[1].setAttribute('aria-disabled', String(s.scrollLeft > fine() - 2)); }
    function prendi() {
      com.classList.add('usati');
      if (!segue || s.classList.contains('mano')) return;
      var x = -new DOMMatrix(getComputedStyle(ul).transform).m41;
      s.classList.add('mano'); s.scrollLeft = x; stato();
    }
    function vai(verso) {
      prendi();
      var ora = Date.now() - quando < 700 ? meta : s.scrollLeft, m = parseFloat(getComputedStyle(ul).paddingLeft);
      var punti = Array.from(ul.children).map(function (li) { return Math.min(fine(), li.offsetLeft - m); });
      if (verso > 0) { var dopo = punti.filter(function (p) { return p > ora + 4; }); meta = dopo.length ? dopo[0] : fine(); }
      else { var prima = punti.filter(function (p) { return p < ora - 4; }); meta = prima.length ? prima[prima.length - 1] : 0; }
      quando = Date.now(); s.scrollTo({ left: meta, behavior: fermo ? 'auto' : 'smooth' });
    }
    frecce.forEach(function (b) { b.addEventListener('click', function () { vai(+b.dataset.verso); }); });
    s.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); vai(e.key === 'ArrowRight' ? 1 : -1); } });
    s.addEventListener('scroll', function () { stato(); if (s.scrollLeft > 24) com.classList.add('usati'); }, { passive: true });
    s.addEventListener('wheel', function (e) { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.5) prendi(); }, { passive: true });
    s.addEventListener('dragstart', function (e) { e.preventDefault(); });
    // Con il dito serve solo per il primo gesto: dopo ci pensa lo scorrimento del telefono
    s.addEventListener('pointerdown', function (e) {
      if (e.button || (e.pointerType !== 'mouse' && (!segue || s.classList.contains('mano')))) return;
      giu = { x: e.clientX, y: e.clientY, id: e.pointerId, da: null, ux: e.clientX, t: e.timeStamp, v: 0 };
    });
    s.addEventListener('pointermove', function (e) {
      if (!giu || e.pointerId !== giu.id) return;
      var dx = e.clientX - giu.x;
      if (giu.da === null) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - giu.y)) return;
        prendi(); giu.da = s.scrollLeft; giu.x = e.clientX; dx = 0; s.setPointerCapture(e.pointerId);
      }
      if (e.timeStamp > giu.t) { giu.v = 0.6 * giu.v + 0.4 * (e.clientX - giu.ux) / (e.timeStamp - giu.t); giu.ux = e.clientX; giu.t = e.timeStamp; }
      s.scrollLeft = giu.da - dx;
    });
    function lascia(e) {
      if (!giu) return;
      var g = giu; giu = null;
      if (g.da !== null && e.type === 'pointerup' && e.timeStamp - g.t < 80 && Math.abs(g.v) > 0.15 && !fermo) s.scrollBy({ left: -g.v * 260, behavior: 'smooth' });
    }
    s.addEventListener('pointerup', lascia); s.addEventListener('pointercancel', lascia);
    if (segue) new IntersectionObserver(function (es) {
      if (!es[es.length - 1].isIntersecting && s.classList.contains('mano')) { s.classList.remove('mano'); s.scrollLeft = 0; frecce.forEach(function (b) { b.removeAttribute('aria-disabled'); }); }
    }).observe(s); else stato();
  });

  // Il 2026: con il tasto Tab la timeline si sposta sul lavoro giusto
  var an = document.querySelector('.anno');
  if (an && getComputedStyle(an.querySelector('.palco')).position === 'sticky') {
    var tempo = an.querySelector('.tempo');
    an.querySelectorAll('.lav').forEach(function (l) {
      l.firstElementChild.addEventListener('focus', function () {
        if (!this.matches(':focus-visible')) return;
        var q = Math.min(1, Math.max(0, (l.offsetLeft + l.offsetWidth / 2 - innerWidth / 2) / (tempo.offsetWidth - innerWidth)));
        scrollTo(0, an.offsetTop + (an.offsetHeight - innerHeight) * (0.04 + 0.92 * q));
      });
    });
  }

  // Lavori: filtri. Il filtro sta anche nell'indirizzo (portfolio.html#fotografia)
  var filtri = document.querySelectorAll('[data-filtro]');
  if (filtri.length) {
    var pezzi = document.querySelectorAll('.griglia li'), conta = document.querySelector('[data-conta]');
    var filtra = function (c) {
      var n = 0;
      filtri.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.filtro === c)); });
      pezzi.forEach(function (p) { p.hidden = !!c && p.dataset.cat.split(' ').indexOf(c) < 0; if (!p.hidden) n++; });
      conta.textContent = n + ' lavori';
    };
    filtri.forEach(function (b) { b.addEventListener('click', function () { filtra(b.dataset.filtro); history.replaceState(null, '', b.dataset.filtro ? '#' + b.dataset.filtro : location.pathname); }); });
    var daIndirizzo = function () {
      var c = location.hash.slice(1);
      if (!c || !Array.from(filtri).some(function (b) { return b.dataset.filtro === c; })) return;
      filtra(c); document.getElementById('tutti').scrollIntoView();
    };
    addEventListener('hashchange', daIndirizzo); daIndirizzo(); addEventListener('load', daIndirizzo);
  }
  // Anteprime: con il mouse o con la tastiera al passaggio; sul telefono le accende la regola «uno alla volta», più su
  var anteprime = document.querySelectorAll('[data-passa]');
  if (anteprime.length && !fermo && matchMedia('(hover: hover)').matches) {
    anteprime.forEach(function (v) {
      if (tel && !v.matches('.dopo')) return;
      var a = v.closest('a'), via = function () { v.play().catch(function () {}); }, stop = function () { v.pause(); };
      a.addEventListener('mouseenter', via); a.addEventListener('mouseleave', stop); a.addEventListener('focus', via); a.addEventListener('blur', stop);
    });
  }

  // Finto Siri
  var ehi = document.querySelector('.siri .ehi');
  if (ehi && !fermo) {
    var testo = ehi.textContent;
    new IntersectionObserver(function (es, o) {
      if (!es[0].isIntersecting) return;
      o.disconnect(); var i = 0;
      (function batti() { ehi.textContent = testo.slice(0, ++i); if (i < testo.length) setTimeout(batti, 70); })();
    }, { threshold: 1 }).observe(ehi);
  }
  // «Rifiuta» chiude la card; «Aggiungi» porta ai contatti
  var no = document.querySelector('[data-rifiuta]');
  if (no) no.addEventListener('click', function () { no.closest('.card').hidden = true; });

  // Modulo contatti: come oggi, prepara l'email nel programma di posta di chi scrive
  var form = document.querySelector('.contatti form');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = form.elements, esito = form.querySelector('.esito'), manca = [d.nome, d.email, d.messaggio].filter(function (c) {
      var no = !c.value.trim() || (c.type === 'email' && !c.validity.valid);
      c.setAttribute('aria-invalid', String(no)); return no;
    });
    if (manca.length) { esito.textContent = 'Controlla i campi segnati: servono nome, email valida e messaggio.'; manca[0].focus(); return; }
    location.href = 'mailto:alessio.lazzarini99@gmail.com?subject=' + encodeURIComponent('Richiesta dal sito: ' + d.tipo.value) + '&body=' + encodeURIComponent(
      'Nome: ' + d.nome.value.trim() + '\nEmail: ' + d.email.value.trim() + '\nProgetto: ' + d.tipo.value + '\n\n' + d.messaggio.value.trim());
    esito.textContent = 'Si apre il tuo programma di posta con il messaggio pronto: premi invia da lì. Se non si apre, scrivimi su WhatsApp.';
  });
})();
