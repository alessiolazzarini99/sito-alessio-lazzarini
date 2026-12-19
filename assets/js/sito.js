/* Poco JavaScript, niente GSAP. Le animazioni allo scroll sono in sito.css. */
(function () {
  var fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Menu: display none/flex, l'unico modo affidabile su iOS Safari (regola 8 di CLAUDE.md)
  var foglio = document.getElementById('foglio');
  if (foglio) document.querySelectorAll('[data-menu]').forEach(function (b) {
    function chiudi() { foglio.style.display = 'none'; b.setAttribute('aria-expanded', 'false'); b.textContent = 'Menu'; }
    b.addEventListener('click', function () {
      if (b.getAttribute('aria-expanded') === 'true') return chiudi();
      foglio.style.display = 'flex'; b.setAttribute('aria-expanded', 'true'); b.textContent = 'Chiudi';
    });
    foglio.addEventListener('click', function (e) { if (e.target.closest('a')) chiudi(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') chiudi(); });
  });

  // Video: partono solo quando si vedono; con «riduci movimento» restano fermi sul poster con i comandi
  var regola = function () {}, video = document.querySelectorAll('video:not([data-fermo]):not([data-passa])');
  if (fermo) video.forEach(function (v) { if (!v.closest('a, .passo')) v.controls = true; });
  else {
    // Sul telefono un video parte solo quando si vede per metà: più video insieme facevano scattare lo scroll
    var tel = matchMedia('(max-width: 1020px)').matches, inVista = new Set();
    regola = function () {
      video.forEach(function (v) {
        // nel Racconto: sul telefono gira solo il pannello fermo in vista, su computer anche quelli in movimento
        var p = v.closest('.scatti .pagina'), coperto = p && (tel ? !p.classList.contains('qui') || p.mossa : !p.classList.contains('qui') && !p.mossa);
        if (inVista.has(v) && !coperto) { if (v.paused) v.play().catch(function () {}); }
        else if (!v.paused) { v.pause(); if (v.dataset.audio) v.muted = true; }
      });
    };
    var oss = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting && (!tel || e.intersectionRatio >= 0.5)) inVista.add(e.target); else inVista.delete(e.target); });
      regola();
    }, tel ? { threshold: [0, 0.5] } : { rootMargin: '120px 0px' });
    video.forEach(function (v) { oss.observe(v); });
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
  var tacche = Array.from(document.querySelectorAll('.mini a'));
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
      if (/-540\.mp4$/.test(v.currentSrc) || (!v.currentSrc && matchMedia('(max-width: 768px)').matches)) {
        v.src = v.dataset.audio; v.load();
      }
      v.muted = false; v.play().catch(function () {});
    });
  });

  // Video «clicca e guarda»
  document.querySelectorAll('[data-gioca]').forEach(function (b) {
    b.addEventListener('click', function () { var v = b.parentNode.querySelector('video'); b.remove(); v.controls = true; v.play().catch(function () {}); v.focus(); });
  });

  // Frecce dei post con più video
  document.querySelectorAll('.scorri').forEach(function (s) {
    var ul = s.querySelector('ul'), n = ul.children.length, conta = s.parentNode.querySelector('header i');
    function ora() { return Math.round(ul.scrollLeft / ul.clientWidth); }
    s.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () { ul.scrollTo({ left: ((ora() + (b.className === 'av' ? 1 : n - 1)) % n) * ul.clientWidth, behavior: fermo ? 'auto' : 'smooth' }); });
    });
    if (conta) ul.addEventListener('scroll', function () { conta.textContent = (ora() + 1) + ' di ' + n; }, { passive: true });
  });

  // Passaggi a soglia: lo scroll decide quale pannello, il movimento dura sempre uguale e parte e arriva piano (stessa cosa con rotella, trackpad e dito)
  var ra = document.querySelector('.racconto'), feed = document.querySelector('.feed');
  if (ra && getComputedStyle(ra.querySelector('.palco')).position !== 'sticky') ra = null;
  if (feed && (fermo || !window.CSS || !CSS.supports('(animation-timeline:view()) and (animation-range:entry)'))) feed = null;
  if (ra || feed) {
    var gruppi = ra ? [ra.querySelectorAll('.parole>span'), ra.querySelectorAll('.pagina')] : [], era = -1, attesa = false;
    var soglie = [0.16, 0.45, 0.74];
    // Non una transizione CSS: in Safari l'ultimo istante può mostrare per un fotogramma la posizione di partenza
    var muovi = function (els, cambia, durata) {
      var da = els.map(function (el) { return getComputedStyle(el).transform; });
      els.forEach(function (el) { if (el.mossa) { el.mossa.cancel(); el.mossa = null; } });
      cambia();
      els.forEach(function (el, i) {
        var a = getComputedStyle(el).transform;
        if (!pronti || a === da[i] || !el.animate) return;
        var m = el.mossa = el.animate([{ transform: da[i] }, { transform: a }], { duration: durata, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'both' });
        m.onfinish = function () { m.cancel(); if (el.mossa === m) el.mossa = null; regola(); };
      });
    };
    var pronti = false, tutti = [].concat.apply([], gruppi.map(function (g) { return Array.from(g); })), card = feed ? Array.from(feed.children) : [];
    var passi = function () {
      attesa = false;
      if (ra) {
        var r = ra.getBoundingClientRect(), q = -r.top / (r.height - innerHeight), n = soglie.filter(function (s) { return q >= s; }).length;
        if (n !== era) { era = n; muovi(tutti, function () { gruppi.forEach(function (g) { g.forEach(function (el, i) { el.classList.toggle('qui', i === n); el.classList.toggle('fatto', i < n); }); }); }, 950); regola(); }
      }
      if (feed) {
        var su = feed.getBoundingClientRect().top / innerHeight;
        var apri = su < 0.66 ? true : su > 1 ? false : feed.classList.contains('aperto');
        if (apri !== feed.classList.contains('aperto')) muovi(card, function () { feed.classList.toggle('aperto', apri); }, 1050);
      }
    };
    passi(); if (ra) { ra.classList.add('scatti'); regola(); } if (feed) feed.classList.add('scatti');
    pronti = true;
    var chiedi = function () { if (!attesa) { attesa = true; requestAnimationFrame(passi); } };
    addEventListener('scroll', chiedi, { passive: true }); addEventListener('resize', chiedi);
  }
  // Con il tasto Tab la pagina si sposta sulla voce giusta, perché le altre sono coperte
  if (ra) ra.querySelectorAll('.pagina').forEach(function (p, i) {
    p.addEventListener('focus', function () {
      if (p.matches(':focus-visible')) scrollTo(0, ra.offsetTop + (ra.offsetHeight - innerHeight) * [0.08, 0.3, 0.6, 0.87][i]);
    });
  });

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
  // Anteprime: con il mouse o con la tastiera al passaggio, sul telefono quando il riquadro è al centro dello schermo
  var anteprime = document.querySelectorAll('[data-passa]');
  if (anteprime.length && !fermo) {
    if (matchMedia('(hover: hover)').matches) anteprime.forEach(function (v) {
      var a = v.closest('a'), via = function () { v.play().catch(function () {}); }, stop = function () { v.pause(); };
      a.addEventListener('mouseenter', via); a.addEventListener('mouseleave', stop); a.addEventListener('focus', via); a.addEventListener('blur', stop);
    });
    else {
      var centro = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) e.target.play().catch(function () {}); else e.target.pause(); });
      }, { rootMargin: '-38% 0px -38% 0px' });
      anteprime.forEach(function (v) { centro.observe(v); });
    }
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
