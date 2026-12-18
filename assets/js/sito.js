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
  var video = document.querySelectorAll('video:not([data-fermo]):not([data-passa])');
  if (fermo) video.forEach(function (v) { if (!v.closest('a, .passo')) v.controls = true; });
  else {
    var oss = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) e.target.play().catch(function () {}); else e.target.pause(); });
    }, { rootMargin: '120px 0px' });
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
    var sez = tacche.map(function (a) { return document.getElementById(a.hash.slice(1)); }), avanzo = document.querySelector('.avanzo i'), inCoda = false;
    var aggiorna = function () {
      inCoda = false;
      var meta = innerHeight / 2, su = sez.map(function (s) { return s.getBoundingClientRect(); }), ora = -1;
      su.forEach(function (r, i) { if (r.top <= meta) ora = i; });
      tacche.forEach(function (a, i) {
        if (i === ora) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        var q = i < ora ? 1 : i > ora || i === su.length - 1 ? 0 : (meta - su[i].top) / (su[i + 1].top - su[i].top);
        a.lastElementChild.style.transform = 'scaleY(' + q + ')';
      });
      avanzo.style.transform = 'scaleY(' + scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) + ')';
    };
    var chiama = function () { if (!inCoda) { inCoda = true; requestAnimationFrame(aggiorna); } };
    addEventListener('scroll', chiama, { passive: true }); addEventListener('resize', chiama); addEventListener('load', chiama); aggiorna();
  }

  // Loghi: si copiano quanto basta per un giro continuo; con «riduci movimento» restano tre, fermi
  var loghi = document.querySelector('.loghi');
  if (loghi && !fermo) {
    var ul = loghi.firstElementChild, base = Array.from(ul.children), giri = Math.max(2, Math.ceil(innerWidth / 700) * 2);
    for (var g = 1; g < giri; g++) base.forEach(function (li) {
      var c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.firstElementChild.alt = ''; ul.appendChild(c);
    });
    loghi.classList.add('gira'); loghi.style.setProperty('--durata', giri * 8 + 's');
  }

  // «Guarda con l'audio»: il video riparte da capo con la sua musica; un secondo clic la toglie
  document.querySelectorAll('[data-con-audio]').forEach(function (b) {
    var v = b.parentNode.querySelector('video');
    b.addEventListener('click', function () {
      if (!v.muted) { v.muted = true; b.textContent = 'Guarda con l\'audio'; return; }
      // sul telefono la versione leggera è senza traccia audio: si passa a quella a 720
      if (/-540\.mp4$/.test(v.currentSrc) || (!v.currentSrc && matchMedia('(max-width: 768px)').matches)) { v.src = v.dataset.audio; v.load(); }
      else v.currentTime = 0;
      v.muted = false; v.play().catch(function () {}); b.textContent = 'Togli l\'audio';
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

  // Racconto: con il tasto Tab la pagina si sposta sulla voce giusta, perché le altre sono coperte
  var ra = document.querySelector('.racconto');
  if (ra && getComputedStyle(ra.querySelector('.palco')).position === 'sticky') {
    ra.querySelectorAll('.pagina').forEach(function (p, i) {
      p.addEventListener('focus', function () {
        if (!p.matches(':focus-visible')) return;
        scrollTo(0, ra.offsetTop + (ra.offsetHeight - innerHeight) * [0.08, 0.37, 0.62, 0.92][i]);
      });
    });
  }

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
