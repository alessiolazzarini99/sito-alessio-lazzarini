// Worker del sito alessiolazzarini.com
//
// POST /api/questionario  → questionario degli sposi (questionario.html)
// POST /api/contatti      → modulo contatti della home
// Tutto il resto          → file statici (env.ASSETS)
//
// Le risposte arrivano per email ad Alessio tramite il binding EMAIL (Cloudflare Email Service).
// Il binding ha `destination_address`: può scrivere solo all'indirizzo verificato, a nessun altro.
// Accetta JSON (dalle pagine, via fetch) e moduli classici (senza JavaScript: risponde con un redirect).

const MAX_BODY = 64 * 1024; // byte
const BREVE = 200;          // caratteri, campi di una riga
const LUNGO = 3000;         // caratteri, campi di testo
const RE_EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const ESCA = 'sito_web'; // campo nascosto: lo compilano solo i bot

// ── Schemi dei moduli ───────────────────────────────────────────────
// sezione: titolo nella email · campi: [nome, etichetta, max, opzioni ammesse (radio)]
const QUESTIONARIO = [
  ['1 · Contatti', [
    ['nomi', 'Nomi degli sposi', BREVE],
    ['data', 'Data del matrimonio', 10],
    ['email', 'Email', BREVE],
    ['telefono', 'Telefono', 40],
    ['referente', 'Referente del giorno', BREVE],
  ]],
  ['2 · Orari e luoghi', [
    ['prep_indirizzi', 'Indirizzi delle preparazioni', LUNGO],
    ['luoghi', 'Luogo del rito e del ricevimento', LUNGO],
    ['orari_riprese', 'Inizio riprese e fine prevista', LUNGO],
    ['tempo_strada', 'Tempo di strada tra le case', LUNGO],
  ]],
  ['3 · Il rito', [
    ['rito_tipo', 'Tipo di rito e chi lo celebra', LUNGO],
    ['rito_momenti', 'Letture, musica, momenti particolari', LUNGO],
    ['rito_regole', 'Regole sulle riprese', LUNGO],
    ['microfono', 'Microfono addosso durante il rito', 60, ['Sì', 'Solo uno dei due', 'Preferiamo di no']],
    ['camera_fissa', 'Camera fissa in fondo alla chiesa', 60, ['Sì', 'No', 'Non abbiamo il secondo operatore']],
  ]],
  ['4 · Persone importanti', [
    ['persone', 'Nome e ruolo', LUNGO],
    ['in_disparte', 'Chi potrebbe stare in disparte', LUNGO],
    ['discrezione', 'Situazioni da gestire con discrezione', LUNGO],
  ]],
  ['5 · Il ricevimento', [
    ['scaletta', 'Scaletta', LUNGO],
    ['pasto_operatore', "Dove mangia l'operatore", LUNGO],
  ]],
  ['6 · Drone', [
    ['drone_volo', 'Si può volare', 40, ['Sì', 'No', 'Non lo sappiamo']],
    ['drone_contatto', 'Contatto della location', LUNGO],
  ]],
  ['7 · Stile, ispirazioni e musica', [
    ['ispirazioni', 'Video di ispirazione e cosa piace', LUNGO],
    ['musica', 'Brani preferiti e da evitare', LUNGO],
    ['bianco_nero', 'Parti in bianco e nero', 40, ['Sì', 'No', 'Decidi tu']],
  ]],
  ['8 · Altri fornitori', [
    ['fornitori', 'Fotografo, wedding planner, DJ', LUNGO],
  ]],
  ['9 · Consenso', [
    ['consenso', 'Uso come esempio', 80, ['Sì, solo con link privato alle coppie che mi contattano', 'Sì, anche sul sito e sui social', 'Preferiamo di no']],
  ]],
  ['10 · Per finire', [
    ['non_mancare', 'Cosa non deve mancare', LUNGO],
  ]],
];

const TIPI_CONTATTO = ['Fotografia', 'Videomaking', 'Riprese drone', 'Contenuti social', 'Matrimonio', 'Altro'];
const CONTATTI = [
  ['Richiesta', [
    ['nome', 'Nome e cognome', BREVE],
    ['email', 'Email', BREVE],
    ['tipo', 'Tipo di progetto', 40, TIPI_CONTATTO],
    ['messaggio', 'Messaggio', LUNGO],
  ]],
];

// ── Utilità ─────────────────────────────────────────────────────────
const json = (status, data) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

function pulisci(v, max) {
  if (typeof v !== 'string') return '';
  // niente caratteri di controllo (tranne a capo e tab), spazi ai bordi via
  const s = v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  return s.length > max ? null : s; // null = troppo lungo
}

function dataValida(s) {
  const m = RE_DATA.exec(s);
  if (!m) return false;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return y >= 2025 && y <= 2035 && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

const dataLeggibile = (s) => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// niente a capo o virgolette nell'oggetto e nel nome del mittente
const riga = (s) => s.replace(/[\r\n"]+/g, ' ').slice(0, 120);

async function leggiCorpo(request) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > MAX_BODY) return { errore: 413 };
  const testo = await request.text();
  if (testo.length > MAX_BODY) return { errore: 413 };
  const tipo = (request.headers.get('content-type') || '').toLowerCase();
  try {
    if (tipo.includes('application/json')) {
      const dati = JSON.parse(testo);
      if (!dati || typeof dati !== 'object' || Array.isArray(dati)) return { errore: 400 };
      return { dati, modulo: false };
    }
    if (tipo.includes('application/x-www-form-urlencoded')) {
      return { dati: Object.fromEntries(new URLSearchParams(testo)), modulo: true };
    }
  } catch {
    return { errore: 400 };
  }
  return { errore: 415 };
}

// Valida i dati secondo lo schema. Ritorna { valori, errori }.
function valida(dati, schema, obbligatori) {
  const valori = {};
  const errori = {};
  for (const [, campi] of schema) {
    for (const [nome, , max, opzioni] of campi) {
      const v = pulisci(dati[nome], max);
      if (v === null) { errori[nome] = `Testo troppo lungo (massimo ${max} caratteri).`; continue; }
      if (v && opzioni && !opzioni.includes(v)) { errori[nome] = 'Scelta non valida.'; continue; }
      valori[nome] = v;
    }
  }
  for (const [nome, messaggio] of Object.entries(obbligatori)) {
    if (!errori[nome] && !valori[nome]) errori[nome] = messaggio;
  }
  if (valori.email && !RE_EMAIL.test(valori.email)) errori.email = 'Serve un indirizzo email valido.';
  if ('data' in obbligatori && valori.data && !dataValida(valori.data)) errori.data = 'Indicate una data valida.';
  return { valori, errori };
}

function componiEmail(titolo, schema, valori) {
  const testo = [titolo, ''];
  const html = [`<h2 style="font-family:sans-serif">${esc(titolo)}</h2>`];
  for (const [sezione, campi] of schema) {
    testo.push(sezione.toUpperCase());
    html.push(`<h3 style="font-family:sans-serif;margin:24px 0 8px">${esc(sezione)}</h3><table style="font-family:sans-serif;font-size:14px;border-collapse:collapse">`);
    for (const [nome, etichetta] of campi) {
      let v = valori[nome] || '';
      if (nome === 'data' && v) v = dataLeggibile(v);
      testo.push(`${etichetta}: ${v ? (v.includes('\n') ? '\n  ' + v.replace(/\n/g, '\n  ') : v) : '—'}`);
      html.push(`<tr><td style="padding:4px 16px 4px 0;vertical-align:top;color:#555;white-space:nowrap">${esc(etichetta)}</td><td style="padding:4px 0;white-space:pre-wrap">${v ? esc(v) : '—'}</td></tr>`);
    }
    testo.push('');
    html.push('</table>');
  }
  testo.push('— Inviato dal sito alessiolazzarini.com');
  html.push('<p style="font-family:sans-serif;color:#888;font-size:12px;margin-top:24px">Inviato dal sito alessiolazzarini.com. Rispondendo a questa email scrivi direttamente a chi ha compilato il modulo.</p>');
  return { text: testo.join('\n'), html: html.join('') };
}

async function invia(env, { oggetto, replyTo, corpo }) {
  await env.EMAIL.send({
    to: env.MAIL_TO,
    from: { email: env.MAIL_FROM, name: 'Sito alessiolazzarini.com' },
    replyTo,
    subject: oggetto,
    text: corpo.text,
    html: corpo.html,
  });
}

// ── Endpoint ────────────────────────────────────────────────────────
const ENDPOINT = {
  '/api/questionario': {
    schema: QUESTIONARIO,
    obbligatori: { nomi: 'Scrivete i vostri nomi.', data: 'Indicate la data del matrimonio.', email: 'Serve un indirizzo email valido.' },
    redirect: '/questionario',
    email: (v) => ({
      oggetto: riga(`Questionario matrimonio – ${v.nomi} – ${dataLeggibile(v.data)}`),
      replyTo: v.email,
      corpo: componiEmail(`Questionario matrimonio – ${v.nomi} – ${dataLeggibile(v.data)}`, QUESTIONARIO, v),
    }),
  },
  '/api/contatti': {
    schema: CONTATTI,
    obbligatori: { nome: 'Inserisci il tuo nome.', email: "Inserisci un'email valida.", messaggio: 'Scrivi un messaggio.' },
    redirect: '/',
    email: (v) => ({
      oggetto: riga(`Richiesta dal sito – ${v.tipo || 'Generale'}`),
      replyTo: v.email,
      corpo: componiEmail(`Richiesta dal sito – ${v.tipo || 'Generale'} – ${v.nome}`, CONTATTI, v),
    }),
  },
};

async function gestisciApi(request, env, url) {
  const ep = ENDPOINT[url.pathname];
  if (!ep) return json(404, { ok: false, error: 'non_trovato' });
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'metodo_non_ammesso' }), {
      status: 405, headers: { allow: 'POST', 'content-type': 'application/json; charset=utf-8' },
    });
  }
  // Solo richieste dal sito stesso (se il browser manda Origin)
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== url.host) return json(403, { ok: false, error: 'origine_non_ammessa' });

  const { dati, modulo, errore } = await leggiCorpo(request);
  if (errore) return json(errore, { ok: false, error: errore === 413 ? 'troppo_grande' : errore === 415 ? 'formato_non_supportato' : 'dati_non_validi' });

  const vaiA = (esito) => Response.redirect(new URL(`${ep.redirect}?${esito}`, url).toString(), 303);

  // Campo esca compilato: è un bot. Risposta di successo, nessuna email.
  if (typeof dati[ESCA] === 'string' && dati[ESCA].trim() !== '') {
    return modulo ? vaiA('inviato=1') : json(200, { ok: true });
  }

  const { valori, errori } = valida(dati, ep.schema, ep.obbligatori);
  if (Object.keys(errori).length) return modulo ? vaiA('errore=dati') : json(400, { ok: false, error: 'dati_non_validi', errors: errori });

  try {
    await invia(env, ep.email(valori));
  } catch (e) {
    console.error('Invio email non riuscito', e && e.code, e && e.message);
    return modulo ? vaiA('errore=invio') : json(502, { ok: false, error: 'invio_non_riuscito' });
  }
  return modulo ? vaiA('inviato=1') : json(200, { ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return gestisciApi(request, env, url);
    return env.ASSETS.fetch(request);
  },
};
