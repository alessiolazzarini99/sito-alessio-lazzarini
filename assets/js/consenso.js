// Gestore del consenso (cookie, statistiche, contenuti esterni). Nessuna libreria, nessun servizio esterno.
//
// - Gli script facoltativi si scrivono così e partono solo se la categoria è accettata:
//     <script type="text/plain" data-consenso="statistiche" data-src="https://..."></script>
// - I film ospitati su Vidflow si scrivono come <div class="film-esterno" data-film="https://galleries.vidflow.co/...">:
//   il player si carica al clic, oppure subito se «Contenuti esterni» è già accettato.
// - Ogni volta che si aggiunge un servizio: aggiornare le policy e aumentare CONSENSO_VERSIONE (il banner si ripropone a tutti).
(function () {
  'use strict';

  var CONSENSO_VERSIONE = '2026-12-18';
  var CF_ANALYTICS_TOKEN = '51bebc18520944d5833af5d394461508';   // token di Cloudflare Web Analytics; vuoto = statistiche ferme
  var TONO_BANNER = 'tracce';    // 'tracce' | 'ciak' | 'quinte' | 'standard'
  var DURATA_MESI = 6;
  var CHIAVE = 'consenso';
  var ORIGINE_FILM = 'https://galleries.vidflow.co/';

  // Cookie che il sito può cancellare quando si toglie un consenso.
  // Oggi nessuno: Web Analytics non ne usa e quelli di Vidflow stanno sul suo dominio.
  var COOKIE = { statistiche: [], marketing: [] };

  var TONI = {
    tracce: {
      titolo: 'Cosa teniamo nel montaggio?',
      testo: 'Il sito usa solo ciò che serve a farlo funzionare. Se mi dai l’ok, accendo anche le statistiche, anonime, per capire quali lavori guardate di più, e i video ospitati su Vidflow. Chiudere con la X equivale a rifiutare.',
      accetta: ['Accetta tutto'], rifiuta: ['Solo il necessario'], scegli: ['Scegli le tracce'],
      pannello: 'Le tracce', salva: 'Salva il montaggio'
    },
    ciak: {
      titolo: 'Prima del ciak.',
      testo: 'Uso i cookie tecnici per far funzionare il sito. Con il tuo permesso aggiungo le statistiche, anonime, e i video ospitati su Vidflow. Niente pubblicità, niente profili. La X vale come rifiuto.',
      accetta: ['Azione', 'accetta tutto'], rifiuta: ['Stop', 'rifiuta'], scegli: ['Regolo io', 'scegli'],
      pannello: 'Le impostazioni della scena', salva: 'Salva le mie scelte'
    },
    quinte: {
      titolo: 'Un’occhiata dietro le quinte?',
      testo: 'Con il tuo permesso conto le visite in forma anonima, per capire quali lavori guardate di più, e carico i video ospitati su Vidflow. Se dici no il sito funziona lo stesso. La X vale come rifiuto.',
      accetta: ['Va bene'], rifiuta: ['No, grazie'], scegli: ['Scelgo io'],
      pannello: 'Cosa accendere', salva: 'Salva le mie scelte'
    },
    standard: {
      titolo: 'Questo sito usa i cookie',
      testo: 'Usiamo cookie tecnici, necessari al funzionamento del sito, e, solo con il tuo consenso, statistiche anonime e contenuti esterni (video su Vidflow). Puoi accettare, rifiutare o scegliere. Puoi cambiare idea quando vuoi da «Preferenze cookie» in fondo alla pagina. La X vale come rifiuto.',
      accetta: ['Accetta'], rifiuta: ['Rifiuta'], scegli: ['Personalizza'],
      pannello: 'Preferenze cookie', salva: 'Salva le mie scelte'
    }
  };

  var CATEGORIE = [
    { id: 'necessari', traccia: 'V1', nome: 'Necessari', testo: 'Fanno funzionare il sito e ricordano le tue scelte. Sempre attivi.' },
    { id: 'statistiche', traccia: 'V2', nome: 'Statistiche', testo: 'Cloudflare Web Analytics: pagine viste, paese e dispositivo, in forma aggregata. Nessun cookie, nessun profilo.' },
    { id: 'marketing', traccia: 'V3', nome: 'Contenuti esterni', testo: 'Video ospitati su Vidflow, che può usare cookie propri.' }
  ];

  var io = document.currentScript;
  var linkPolicy = (io && io.getAttribute('data-cookie')) || '/cookie/';

  // ?banner=... mostra un tono senza salvare nulla. Sono ammessi solo i quattro valori previsti.
  var anteprima = new URLSearchParams(location.search).get('banner');
  if (!anteprima || !Object.prototype.hasOwnProperty.call(TONI, anteprima)) anteprima = null;
  var tono = anteprima || TONO_BANNER;
  var testi = TONI[tono];

  // ── Scelta salvata ──
  function leggi() {
    try {
      var s = JSON.parse(localStorage.getItem(CHIAVE));
      if (!s || s.versione !== CONSENSO_VERSIONE) return null;
      var scade = new Date(s.data);
      if (isNaN(scade)) return null;
      scade.setMonth(scade.getMonth() + DURATA_MESI);
      if (scade < new Date()) return null;
      return { statistiche: s.statistiche === true, marketing: s.marketing === true };
    } catch (e) { return null; }
  }
  var scelta = leggi();   // null = non ha ancora scelto
  if (!scelta) togli();   // scaduta o di una versione vecchia: non resta in memoria

  function togli() { try { localStorage.removeItem(CHIAVE); } catch (e) { /* memoria non disponibile */ } }

  function salva(nuova) {
    var prima = scelta || { statistiche: false, marketing: false };
    scelta = nuova;
    if (!anteprima) {
      try {
        localStorage.setItem(CHIAVE, JSON.stringify({
          versione: CONSENSO_VERSIONE, data: new Date().toISOString(),
          necessari: true, statistiche: nuova.statistiche, marketing: nuova.marketing
        }));
      } catch (e) { /* senza memoria la scelta vale solo per questa pagina */ }
    }
    var tolte = ['statistiche', 'marketing'].filter(function (c) { return prima[c] && !nuova[c]; });
    chiudi();
    if (tolte.length) {
      tolte.forEach(cancellaCookie);
      if (!anteprima) { location.reload(); return; }
    }
    applica();
  }

  function cancellaCookie(categoria) {
    var dominio = location.hostname.replace(/^www\./, '');
    COOKIE[categoria].forEach(function (nome) {
      ['', '; domain=.' + dominio].forEach(function (d) {
        document.cookie = nome + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
      });
    });
  }

  // ── Attivazione di ciò che è stato accettato ──
  function applica() {
    if (!scelta) return;
    document.querySelectorAll('script[type="text/plain"][data-consenso]').forEach(function (spento) {
      if (scelta[spento.getAttribute('data-consenso')] !== true) return;
      var attivo = document.createElement('script');
      if (spento.hasAttribute('data-cf-analytics')) {
        if (!CF_ANALYTICS_TOKEN) return;
        attivo.setAttribute('data-cf-beacon', JSON.stringify({ token: CF_ANALYTICS_TOKEN }));
      }
      attivo.defer = true;
      if (spento.hasAttribute('data-src')) attivo.src = spento.getAttribute('data-src');
      else attivo.textContent = spento.textContent;
      spento.replaceWith(attivo);
    });
    if (scelta.marketing) document.querySelectorAll('.film-esterno').forEach(function (f) { caricaFilm(f, false); });
  }

  function caricaFilm(riquadro, daClic) {
    var indirizzo = riquadro.getAttribute('data-film') || '';
    if (indirizzo.indexOf(ORIGINE_FILM) !== 0 || riquadro.querySelector('iframe')) return;
    var f = document.createElement('iframe');
    f.title = riquadro.getAttribute('data-titolo') || 'Film su Vidflow';
    f.setAttribute('allow', 'autoplay; fullscreen');
    f.setAttribute('allowfullscreen', '');
    if (!daClic) f.loading = 'lazy';
    f.src = indirizzo;
    riquadro.replaceChildren(f);
    riquadro.classList.add('film-aperto');
    if (daClic) f.focus();
  }

  // ── Banner e pannello ──
  function el(tag, classe, testo) {
    var n = document.createElement(tag);
    if (classe) n.className = classe;
    if (testo) n.textContent = testo;
    return n;
  }
  function pulsante(classe, parole, azione) {
    var b = el('button', 'cns-btn ' + classe);
    b.type = 'button';
    b.appendChild(el('span', '', parole[0]));
    if (parole[1]) b.appendChild(el('small', '', parole[1]));
    b.addEventListener('click', azione);
    return b;
  }
  function croce(etichetta, azione) {
    var b = el('button', 'cns-x');
    b.type = 'button';
    b.setAttribute('aria-label', etichetta);
    b.addEventListener('click', azione);
    return b;
  }

  var riquadro = null, aperturaDa = null;

  function monta(vista, etichetta) {
    if (!riquadro) {
      riquadro = el('section', 'cns');
      document.body.insertBefore(riquadro, document.body.firstChild);
      document.documentElement.classList.add('consenso-aperto');
    }
    riquadro.className = 'cns cns-' + tono + ' cns-' + vista;
    riquadro.setAttribute('role', vista === 'pannello' ? 'dialog' : 'region');
    riquadro.setAttribute('aria-label', etichetta);
    riquadro.replaceChildren();
    return riquadro;
  }
  function chiudi() {
    if (riquadro) { riquadro.remove(); riquadro = null; }
    document.documentElement.classList.remove('consenso-aperto');
    if (aperturaDa) { aperturaDa.focus(); aperturaDa = null; }
  }

  function rifiuta() { salva({ statistiche: false, marketing: false }); }

  function mostraBanner(conFuoco) {
    var r = monta('banner', 'Cookie e preferenze');
    r.appendChild(croce('Chiudi e rifiuta', rifiuta));
    r.appendChild(el('h2', 'cns-titolo', testi.titolo));
    var p = el('p', 'cns-testo', testi.testo + ' ');
    var a = el('a', '', 'Cookie policy');
    a.href = linkPolicy;
    p.appendChild(a);
    r.appendChild(p);
    var g = el('div', 'cns-azioni');
    g.appendChild(pulsante('cns-pieno', testi.accetta, function () { salva({ statistiche: true, marketing: true }); }));
    g.appendChild(pulsante('cns-pieno', testi.rifiuta, rifiuta));
    var s = pulsante('cns-vuoto', testi.scegli, mostraPannello);
    g.appendChild(s);
    r.appendChild(g);
    if (conFuoco) s.focus();
  }

  function mostraPannello() {
    var r = monta('pannello', testi.pannello);
    var ora = scelta || { statistiche: false, marketing: false };
    var stato = { necessari: true, statistiche: ora.statistiche, marketing: ora.marketing };
    r.appendChild(croce('Chiudi senza cambiare', indietro));
    var h = el('h2', 'cns-titolo', testi.pannello);
    h.tabIndex = -1;
    r.appendChild(h);
    var lista = el('div', 'cns-righe');
    CATEGORIE.forEach(function (c) {
      var riga = el('div', 'cns-riga');
      if (tono === 'tracce') {
        var t = el('span', 'cns-traccia', c.traccia);
        t.setAttribute('aria-hidden', 'true');
        riga.appendChild(t);
      }
      var corpo = el('div', 'cns-corpo');
      var nome = el('strong', '', c.nome), desc = el('p', '', c.testo);
      nome.id = 'cns-n-' + c.id;
      desc.id = 'cns-d-' + c.id;
      corpo.appendChild(nome);
      corpo.appendChild(desc);
      riga.appendChild(corpo);
      var sw = el('button', 'cns-sw');
      sw.type = 'button';
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-labelledby', nome.id);
      sw.setAttribute('aria-describedby', desc.id);
      var disegna = function () {
        sw.setAttribute('aria-checked', String(stato[c.id]));
        riga.classList.toggle('accesa', stato[c.id]);
      };
      if (c.id === 'necessari') {
        sw.setAttribute('aria-disabled', 'true');
        sw.classList.add('cns-lucchetto');
      } else {
        sw.addEventListener('click', function () { stato[c.id] = !stato[c.id]; disegna(); });
      }
      disegna();
      riga.appendChild(sw);
      lista.appendChild(riga);
    });
    r.appendChild(lista);
    r.appendChild(pulsante('cns-pieno cns-salva', [testi.salva], function () {
      salva({ statistiche: stato.statistiche, marketing: stato.marketing });
    }));
    h.focus({ preventScroll: true });
  }

  // X ed Esc nel pannello: chi non ha ancora scelto torna al banner, gli altri tengono la scelta di prima
  function indietro() { if (scelta) chiudi(); else mostraBanner(true); }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && riquadro && riquadro.classList.contains('cns-pannello')) indietro();
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-preferenze-cookie], .film-esterno .film-avvia') : null;
    if (!t) return;
    e.preventDefault();
    if (t.hasAttribute('data-preferenze-cookie')) { mostraPannello(); aperturaDa = t; }
    else caricaFilm(t.closest('.film-esterno'), true);
  });

  function avvia() {
    applica();
    if (anteprima || !scelta) mostraBanner(false);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia); else avvia();
})();
