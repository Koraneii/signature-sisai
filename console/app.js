'use strict';
/* Console SISAI, version 5. Cette page ne contient ni donnée ni secret : tout est vérifié côté Google. */
const GUICHET = 'https://script.google.com/macros/s/AKfycbwWv-8kbKE5obEQC4F_TtVEhngO81zPtURLD6a33kuj7zjzxzAxfWHStNrvUvSvxJScag/exec';
const CLIENT_ID = '374260790545-t0d35r29nnnt9k6c913vqfhug6krsepo.apps.googleusercontent.com';
const NIV = {1: 'Secret défense', 2: 'Secret', 3: 'Confidentiel', 4: 'Public'};
const MAX = 80;
const $ = s => document.querySelector(s);
const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const plat = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/gi, 'o').replace(/[’']/g, ' ').toLowerCase();
const fr = d => d ? d.split('-').reverse().join('/') : 'sans limite';
const niv = n => '<span class="niv b' + n + '">' + NIV[n] + '</span>';
/* Rien n'est écrit sur l'appareil : fermer la page efface tout. */
let jeton = '', moi = '', R = null, version = '', vue = 'faire', F = {q: '', m: '', n: ''}, titres = null, minuterie = 0, tour = 0;

/* ---- Guichet ---- */
async function guichet(d) {
  let r;
  try {
    const x = await fetch(GUICHET, {method: 'POST', credentials: 'omit', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(d)});
    r = await x.json();
  } catch (e) { throw new Error('Connexion impossible. Vérifie ta connexion internet et réessaie.'); }
  if (!r.ok) { const e = new Error(r.erreur); e.fin = /expiré|session|n’a pas accès|arrêtée|invalide/.test(r.erreur); throw e; }
  return r;
}
async function lire() {
  const r = await guichet({a: 'lire', jeton, version});
  moi = r.moi;
  if (!r.meme) { R = JSON.parse(r.releve); version = r.version; }
}
async function actualiser(silence) {
  const t = tour;
  try { if (!silence) etat('Lecture…'); await lire(); if (t === tour) { etat('Relevé du ' + R.le + '.'); dessiner(); } }
  catch (e) { if (t !== tour) return; if (e.fin) quitter(e.message); else if (!silence) etat(e.message); }
}
const etat = t => { $('#etat').textContent = t; };

/* ---- Connexion Google ---- */
let gsi = null;
function chargerGoogle() {
  return gsi = gsi || new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok;
    s.onerror = () => { gsi = null; ko(new Error('Le bouton de Google ne se charge pas. Vérifie ta connexion, ou un bloqueur de publicité.')); };
    document.head.append(s);
  });
}
async function boutonGoogle(ou, nonce, texte, suite) {
  await chargerGoogle();
  const c = {client_id: CLIENT_ID, callback: r => suite(r.credential), auto_select: false, ux_mode: 'popup'};
  if (nonce) c.nonce = nonce;
  window.google.accounts.id.initialize(c);
  ou.innerHTML = '';
  window.google.accounts.id.renderButton(ou, {type: 'standard', size: 'large', text: texte, locale: 'fr', width: 260});
}
function entree(message) {
  $('#nav').hidden = true; $('#quitter').hidden = true; $('#mode').textContent = ''; etat('');
  $('#vue').innerHTML = '<div class="entree"><img src="icone-192.png" alt="" width="96" height="96" class="embleme"><h2>Accès réservé au haut gouvernement</h2>' + (message ? '<div class="erreur">' + h(message) + '</div>' : '') + '<div class="google" id="g"></div><p class="petit">Connecte-toi avec l’adresse enregistrée pour toi. La session dure une heure au plus.</p></div>';
  boutonGoogle($('#g'), '', 'signin_with', async j => {
    jeton = j; etat('Connexion…');
    try { await lire(); } catch (e) { jeton = ''; entree(e.message); return; }
    $('#nav').hidden = false; $('#quitter').hidden = false; etat('Relevé du ' + R.le + '.'); vue = 'faire'; dessiner();
    const fin = JSON.parse(atob(j.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 - Date.now(), t = tour;
    setTimeout(() => { if (t === tour) quitter('La session a duré une heure. Reconnecte-toi.'); }, Math.max(1000, fin - 20000));
  }).catch(e => { $('#g').innerHTML = '<div class="erreur">' + h(e.message) + '</div>'; });
}
function quitter(message) {
  tour++; jeton = ''; moi = ''; R = null; version = ''; cacherTitres(); cours = []; avis = []; mails = {}; bandeau();
  if ($('#dlg').open) $('#dlg').close();
  $('#dlg').innerHTML = '';
  entree(message);
}
function cacherTitres() { titres = null; clearTimeout(minuterie); }

/* ---- Voix : la page s'en sert pour l'affichage. La console revérifie tout. ---- */
const gens = k => R.gens.find(g => g.k === k);
function maVoix() { const g = gens(moi); return g.pour ? (gens(g.pour).absent ? g.pour : '') : g.absent ? '' : g.k; }
const maVoixPour = v => v.type === 'absenceDe' ? (v.besoin.includes(moi) && !gens(moi).absent ? moi : '') : maVoix();
const mienne = v => { const x = R.habs.find(y => y.num === v.h); return !!x && x.k === moi; };
const aVoter = () => R.votes.filter(v => { const x = maVoixPour(v); return x && !v.voix[x] && !mienne(v); });
const objet = v => titres && titres[v.objet] ? v.objet + ' : ' + titres[v.objet].t : v.objet;

/* ---- Pages ---- */
const PAGES = {faire: 'À faire', docs: 'Documents', habs: 'Habilitations', eff: 'Effectifs', nous: 'Absences', journal: 'Journal'};
function dessiner() {
  if (!R) return;
  const n = aVoter().length;
  $('#mode').textContent = R.mode === 'COMPLET' ? '' : 'Mode essai';
  $('#nav').innerHTML = Object.keys(PAGES).map(k => '<button data-v="' + k + '" aria-selected="' + (k === vue) + '">' + PAGES[k] + (k === 'faire' && n ? ' (' + n + ')' : '') + '</button>').join('');
  $('#vue').innerHTML = {faire: vFaire, docs: vDocs, habs: vHabs, eff: vEff, nous: vNous, journal: vJournal}[vue]();
}
function carteVote(v) {
  const x = maVoixPour(v), peut = x && !v.voix[x] && !mienne(v), c = R.habs.find(y => y.num === v.h);
  return '<div class="carte"><b>' + h(v.quoi.replace(/^./, c => c.toUpperCase())) + '</b><p class="titre">' + h(objet(v)) + (c ? ' : ' + h(c.nom) + ', ' + h(R.mins[c.m] || '') + ' ' + niv(c.n) + (c.oui ? '<span class="niv b1">A répondu OUI : lis sa fiche</span>' : '') : '') + '</p>'
    + (v.de ? '<p>' + niv(v.de) + ' vers ' + niv(v.vers) + '</p>' : '') + '<p class="petit">Motif : ' + h(v.motif) + '</p>'
    + '<p class="petit">N° ' + v.num + ', demandé par ' + h(gens(v.auteur).nom) + ' le ' + h(v.cree) + '. ' + v.besoin.map(b => h(gens(b).nom) + ' : ' + (v.voix[b] ? (v.voix[b].oui ? 'oui' : 'non') + (v.voix[b].par !== b ? ' (par ' + h(gens(v.voix[b].par).nom) + ')' : '') : 'attendu')).join(', ') + '.</p>'
    + '<div class="actions">' + (peut ? '<button class="btn fort" data-oui="' + v.num + '">Voter oui</button><button class="btn" data-non="' + v.num + '">Voter non</button>' : '') + (v.auteur === moi ? '<button class="btn" data-abandon="' + v.num + '">Retirer ma demande</button>' : '') + '</div>'
    + (mienne(v) ? '<p class="petit">C’est ta propre habilitation : tu ne peux pas voter.</p>' : '') + '</div>';
}
function vFaire() {
  const a = aVoter(), b = R.votes.filter(v => !a.includes(v)), g = gens(moi), t = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const fin = R.habs.filter(x => x.etat === 'Active' && x.fin && x.fin <= t), att = R.habs.filter(x => x.etat === 'À accorder' && !R.votes.some(v => v.h === x.num));
  let s = '<h2>Bonjour ' + h(g.nom) + '</h2>';
  if (g.pour) s += '<p class="petit">' + (maVoix() ? 'Tu portes la voix de ' + h(gens(g.pour).nom) + ' jusqu’au ' + fr(gens(g.pour).absent) + '.' : h(gens(g.pour).nom) + ' est présent : tu peux tout consulter, mais pas voter.') + '</p>';
  else if (g.absent) s += '<div class="carte">Tu es noté absent jusqu’au ' + fr(g.absent) + '.<div class="actions"><button class="btn fort" data-retour>Je suis de retour</button></div></div>';
  s += '<h2>Ton vote est attendu</h2>' + (a.map(carteVote).join('') || '<p class="petit">Rien en attente.</p>');
  if (b.length) s += '<h2>Autres votes ouverts</h2>' + b.map(carteVote).join('');
  if (att.length) s += '<h2>Fiches en préparation</h2>' + att.map(carteHab).join('');
  if (R.ronde && R.ronde.nb) s += '<h2>Ronde de nuit</h2><div class="carte"><p class="petit">' + h(R.ronde.le) + ', ' + R.ronde.nb + ' alerte' + (R.ronde.nb > 1 ? 's' : '') + '</p>' + R.ronde.l.map(x => '<p>' + h(x.t) + (x.o ? ' : ' + h(titres && titres[x.o] ? x.o + ', ' + titres[x.o].t : x.o) : '') + '</p>').join('') + '</div>';
  if (fin.length) s += '<h2>Habilitations qui se terminent</h2>' + fin.map(carteHab).join('');
  if (R.finis.length) s += '<h2>Votes terminés</h2><div class="carte">' + R.finis.slice(0, 6).map(v => '<p>' + h(v.etat) + ' : ' + h(v.quoi) + '<span class="petit"><br>N° ' + v.num + ', ' + h(objet(v)) + ', ' + h(v.le) + '</span></p>').join('') + '</div>';
  return s + '<div class="actions"><button class="btn" data-relire>Actualiser</button></div>';
}
function vDocs() {
  const o = (v, t, s) => '<option value="' + v + '"' + (String(v) === s ? ' selected' : '') + '>' + h(t) + '</option>', ms = [...new Set(R.docs.map(d => d.m))].sort((a, b) => a - b);
  return '<div class="filtres"><input id="q" type="search" placeholder="Chercher un document" aria-label="Chercher un document" value="' + h(F.q) + '"><select id="fm" aria-label="Ministère">' + o('', 'Tous les ministères', F.m) + ms.map(m => o(m, nomMin(m), F.m)).join('') + '</select><select id="fn" aria-label="Niveau">' + o('', 'Tous les niveaux', F.n) + [1, 2, 3, 4].map(n => o(n, NIV[n], F.n)).join('') + '</select></div>'
    + (R.docs.some(d => d.n === 1) ? '<p>' + (titres ? '<button class="btn" data-cacher>Masquer les titres Secret défense</button>' : '<button class="btn" data-titres>Afficher les titres Secret défense</button>') + '</p>' : '') + '<div id="liste">' + liste() + '</div>';
}
const nomMin = m => m === 90 ? 'Dossier d’essai' : R.mins[m] || 'Ministère ' + m;
const titreDoc = d => d.n === 1 ? (d.c ? d.c + (titres && titres[d.c] ? ' : ' + titres[d.c].t : '') : 'Pièce sans numéro') : d.t;
function liste() {
  const w = plat(F.q).split(/\s+/).filter(Boolean), l = R.docs.filter(d => (!F.m || d.m === +F.m) && (!F.n || d.n === +F.n) && w.every(x => plat(titreDoc(d) + ' ' + nomMin(d.m) + ' ' + (d.s || '')).includes(x)));
  if (!l.length) return '<p class="petit">Aucun document ne correspond.</p>';
  return '<p class="petit">' + l.length + ' document' + (l.length > 1 ? 's' : '') + (l.length > MAX ? ' : les ' + MAX + ' premiers sont affichés, précise la recherche.' : '') + '</p>' + l.slice(0, MAX).map(d => {
    const id = d.n === 1 ? titres && titres[d.c] && titres[d.c].id : d.c;
    return '<div class="carte"><b>' + h(titreDoc(d)) + '</b><p>' + niv(d.n) + (d.b ? '<span class="niv b0">🔒 Téléchargement bloqué</span>' : '') + '</p><p class="petit">' + h(nomMin(d.m) + (d.s ? ' / ' + d.s : '')) + '</p><div class="actions">'
      + (d.c && maVoix() ? '<button class="btn" data-niveau="' + h(d.c) + '">Changer le niveau</button><button class="btn" data-' + (d.b ? 'debloquer' : 'bloquer') + '="' + h(d.c) + '">' + (d.b ? 'Autoriser le téléchargement' : 'Bloquer le téléchargement') + '</button>' : '')
      + (id ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="https://drive.google.com/open?id=' + encodeURIComponent(id) + '">Ouvrir</a>' : '') + '</div></div>'; }).join('');
}
function carteHab(x) {
  const v = R.votes.find(y => y.h === x.num), voix = maVoix();
  return '<div class="carte"><b>' + h(x.nom) + '</b><p><span class="niv b' + x.n + '">' + h((R.mins[x.m] || '') + ' : ' + NIV[x.n]) + '</span>' + (x.oui ? '<span class="niv b1">A répondu OUI : lis sa fiche</span>' : '') + '</p><p class="petit">' + h(x.code) + ', ' + (x.etat === 'À accorder' ? (x.signe ? 'signée le ' + h(x.signe) : 'pas encore signée') : h(x.etat.toLowerCase()) + ', ' + (x.fin ? 'jusqu’au ' + fr(x.fin) : 'sans limite')) + '</p><div class="actions">'
    + (x.etat === 'À accorder' && x.signe && voix && !v && x.k !== moi ? '<button class="btn fort" data-accorder="' + h(x.num) + '">Demander l’accord</button>' : '') + (v ? '<span class="petit">Vote n° ' + v.num + ' ouvert</span>' : '')
    + (voix ? '<button class="btn" data-revoquer="' + h(x.num) + '">' + (x.etat === 'À accorder' ? 'Abandonner' : 'Révoquer') + '</button>' : '') + '</div></div>';
}
function vHabs() { return '<p class="petit">Accorder demande deux voix. Révoquer n’en demande qu’une. Les fiches se préparent dans la console du compte Gouvernement.</p>' + (R.habs.map(carteHab).join('') || '<p class="petit">Aucune habilitation.</p>'); }
let mails = {};
function vEff() {
  const E = R.eff || {l: []}, voix = maVoix();
  if (E.erreur) return '<div class="erreur">Effectifs illisibles : ' + h(E.erreur) + '</div>';
  const carte = x => '<div class="carte"><b>' + h(x.nom || 'Adresse non reliée') + '</b><p>' + (h(x.f) || '<span class="petit">Sans fonction</span>') + '</p>' + x.e.map(t => '<p><span class="niv b2">' + h(t) + '</span></p>').join('')
    + '<p>' + (x.c ? '<span class="niv b0">Consulat</span>' : '') + (x.a.map(y => '<span class="niv b' + y[1] + '">' + h((R.mins[y[0]] || '') + ' : ' + NIV[y[1]]) + '</span>').join('') || (x.c ? '' : '<span class="petit">Aucun accès</span>')) + '</p>'
    + '<p class="petit">' + (mails[x.p] ? h(mails[x.p]) : x.mail ? 'Adresse enregistrée' : 'Pas d’adresse') + '</p><div class="actions">'
    + (x.mail && !mails[x.p] ? '<button class="btn" data-voirmail="' + x.p + '">Voir l’adresse</button>' : '')
    + (voix && x.nom ? '<button class="btn" data-mail="' + x.p + '">' + (x.mail ? 'Changer l’adresse' : 'Ajouter son adresse') + '</button>' : '')
    + (voix && x.a.length ? x.a.map(y => '<button class="btn" data-oter="' + x.p + '" data-m="' + y[0] + '">Retirer l’accès (' + h(R.mins[y[0]] || '') + ')</button>').join('') : '')
    + (voix && x.mail && !x.c ? '<button class="btn" data-depart="' + x.p + '">Départ</button>' : '') + '</div></div>';
  const a = E.l.filter(x => x.e.length), b = E.l.filter(x => !x.e.length);
  return '<p class="petit">Les noms et les fonctions viennent de Statarion et de l’IRI. Une fonction ne donne jamais un accès toute seule. Mis à jour toutes les trente minutes.</p>'
    + (a.length ? '<h2>Écarts à examiner (' + a.length + ')</h2>' + a.map(carte).join('') : '') + '<h2>En règle</h2>' + (b.map(carte).join('') || '<p class="petit">Personne.</p>');
}
const pers = p => R.eff.l.find(x => x.p === p);
function vNous() {
  const g = gens(moi);
  return R.gens.map(x => {
    const cons = !x.pour && R.gens.find(y => y.pour === x.k);
    return '<div class="carte"><b>' + h(x.nom) + '</b><p class="petit">' + h(x.role) + (x.pour ? ', remplace ' + h(gens(x.pour).nom) : '') + (x.pret ? '' : ', pas encore d’adresse') + (x.vu ? ', dernière connexion le ' + h(x.vu) : '') + '</p>' + (x.absent ? '<p><span class="niv b2">Absent jusqu’au ' + fr(x.absent) + '</span></p>' : '')
      + '<div class="actions">' + (x.k === moi && !x.pour ? (x.absent ? '<button class="btn fort" data-retour>Je suis de retour</button>' : '<button class="btn" data-absence>Déclarer mon absence</button>') : '')
      + (cons && !x.absent && x.k !== moi && (moi === cons.k || !g.pour) && !g.absent ? '<button class="btn" data-absencede="' + x.k + '">Signaler une absence imprévue</button>' : '') + '</div></div>'; }).join('')
    + '<p class="petit">Pendant l’absence d’un Consul, son conseiller porte sa voix, cinq mois au plus. Une absence imprévue doit être confirmée par l’autre Consul et par le conseiller concerné.</p>';
}
function vJournal() { return '<div class="carte">' + (R.journal.map(l => '<p>' + h(l[2]) + (l[3] ? ' : ' + h(titres && titres[l[3]] ? l[3] + ', ' + titres[l[3]].t : l[3]) : '') + '<span class="petit"><br>' + h(l[1]) + ', ' + h(l[0]) + '</span></p>').join('') || '<p class="petit">Rien pour l’instant.</p>') + '</div>'; }

/* ---- Actions : on choisit, puis Google confirme cette action précise ---- */
function ouvrir(x) { const d = $('#dlg'); d.innerHTML = x; if (!d.open) d.showModal(); }
const pied = t => '<div id="de"></div><div class="pied"><button class="btn" data-fermer>Annuler</button><button class="btn fort" id="suite">' + t + '</button></div>';
/* champs : html du formulaire. lireChamps : renvoie les valeurs, ou un texte d'erreur. */
function preparer(titre, texte, champs, lireChamps, type) {
  ouvrir('<h2>' + h(titre) + '</h2>' + texte + champs + pied('Continuer'));
  $('#suite').onclick = () => {
    const p = lireChamps();
    if (typeof p === 'string') { $('#de').innerHTML = '<div class="erreur">' + h(p) + '</div>'; return; }
    confirmer(titre, type, p);
  };
}
async function confirmer(titre, type, p) {
  const action = JSON.stringify(Object.assign({}, p, {id: crypto.randomUUID(), type, t: Date.now()}));
  const o = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(action)));
  const nonce = btoa(String.fromCharCode(...o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  ouvrir('<h2>' + h(titre) + '</h2><p>Confirme avec ton compte Google. Cette connexion ne sert que pour cette action.</p><div class="google" id="gc"></div><div id="de"></div><div class="pied"><button class="btn" data-fermer>Annuler</button></div>');
  try { await boutonGoogle($('#gc'), nonce, 'continue_with', j => envoyer(titre, type, action, j)); }
  catch (e) { $('#de').innerHTML = '<div class="erreur">' + h(e.message) + '</div>'; }
}
/* La demande part, la fenêtre se ferme : on peut continuer pendant que la console répond. */
let cours = [], avis = [];
function bandeau() {
  $('#avis').innerHTML = cours.map(c => '<div class="carte encours" role="status">En cours : ' + h(c.titre) + '…</div>').join('')
    + avis.map((x, i) => '<div class="' + (x.ok ? 'ok' : 'erreur') + ' avis" role="status"><span><b>' + h(x.titre) + '</b><br>' + h(x.texte) + '</span><button class="btn clair" data-avis="' + i + '" aria-label="Fermer ce message">Fermer</button></div>').join('');
}
async function envoyer(titre, type, action, j) {
  const t = tour, c = {titre}, debut = Date.now(), dire = (ok, texte) => { if (t !== tour) return; cours = cours.filter(x => x !== c); avis = [{titre, texte, ok}].concat(avis).slice(0, 4); bandeau(); };
  $('#dlg').close(); cours.push(c); bandeau();
  try {
    const {id} = await guichet({a: 'agir', jeton: j, action});
    while (t === tour && Date.now() - debut < 5 * 60000) {
      await new Promise(z => setTimeout(z, Date.now() - debut < 40000 ? 1500 : 4000));
      let r;
      try { r = await guichet({a: 'suivi', jeton, id}); } catch (e) { if (e.fin) throw e; continue; }
      if (r.etat !== 'fait') continue;
      const x = JSON.parse(r.resultat);
      if (t !== tour) return;
      if (!x.ok) { dire(false, x.erreur); return; }
      if (type === 'voirMail') { const p = JSON.parse(action).p; mails[p] = x.mail; setTimeout(() => { delete mails[p]; if (R) dessiner(); }, 10 * 60000); cours = cours.filter(y => y !== c); bandeau(); dessiner(); return; }
      if (type === 'titres') {
        titres = x.titres; clearTimeout(minuterie);
        minuterie = setTimeout(() => { cacherTitres(); dessiner(); etat('Les titres Secret défense sont de nouveau masqués.'); }, 10 * 60000);
        cours = cours.filter(y => y !== c); bandeau(); dessiner(); etat('Titres visibles dix minutes.');
        return;
      }
      dire(true, x.message || 'Fait.');
      /* La réponse arrive un peu avant le nouveau relevé. */
      const avant = version;
      for (let n = 0; n < 12 && t === tour && version === avant; n++) { await new Promise(z => setTimeout(z, 2000)); if (!$('#dlg').open) await actualiser(true); }
      return;
    }
    dire(false, 'Pas encore de réponse. La demande est enregistrée : regarde le journal avant de recommencer.');
  } catch (e) { if (t === tour && e.fin) { quitter(e.message); return; } dire(false, e.message); }
}
const champMotif = '<label for="cm">Motif</label><textarea id="cm" rows="3" maxlength="500" placeholder="Il reste dans le journal, visible par vous quatre."></textarea>';
const lireMotif = p => { const m = $('#cm').value.trim(); return m.length < 5 ? 'Écris un motif.' : Object.assign({motif: m}, p); };
const champPublic = '<div class="erreur">Toute personne qui a le lien pourra lire ce document. Vérifie qu’il ne contient ni donnée personnelle, ni information encore classée.</div><label for="cp">Écris PUBLIC pour confirmer</label><input id="cp" autocomplete="off">';
const doc = c => R.docs.find(d => d.c === c);

document.addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  const x = b.dataset;
  if ('fermer' in x) { $('#dlg').close(); return; }
  if (x.avis) { avis.splice(+x.avis, 1); bandeau(); return; }
  if (b.id === 'quitter') { if (window.google) window.google.accounts.id.disableAutoSelect(); quitter(''); return; }
  if (x.v) { vue = x.v; dessiner(); scrollTo(0, 0); return; }
  if ('relire' in x) { actualiser(); return; }
  if ('cacher' in x) { cacherTitres(); dessiner(); return; }
  if ('titres' in x) confirmer('Afficher les titres Secret défense', 'titres', {});
  if (x.niveau) {
    const d = doc(x.niveau);
    preparer(titreDoc(d), '<p>Niveau actuel : ' + niv(d.n) + '</p>', '<label for="cn">Nouveau niveau</label><select id="cn"><option value="">Choisir…</option>' + [1, 2, 3, 4].filter(n => n !== d.n).map(n => '<option value="' + n + '">' + NIV[n] + (n > d.n ? ' (deux voix)' : ' (immédiat)') + '</option>').join('') + '</select><div id="pub"></div>' + champMotif,
      () => { const n = +$('#cn').value; if (!n) return 'Choisis un niveau.'; const c = $('#cp'); if (n === 4 && (!c || c.value.trim() !== 'PUBLIC')) return 'Écris PUBLIC pour confirmer.'; return lireMotif({doc: d.c, cible: n, confirme: n === 4 ? 'PUBLIC' : ''}); }, 'niveau');
    $('#cn').onchange = () => { $('#pub').innerHTML = $('#cn').value === '4' ? champPublic : ''; };
  }
  if (x.bloquer) { const d = doc(x.bloquer); preparer('Bloquer le téléchargement', '<p class="titre">' + h(titreDoc(d)) + '</p>' + (d.x ? '<div class="erreur">Ce type de fichier n’a pas d’aperçu : une fois bloqué, plus personne ne pourra l’utiliser.</div>' : '') + '<p>Le téléchargement, l’impression et la copie seront bloqués, même pour les personnes habilitées. Une capture d’écran reste possible.</p>', '', () => ({doc: d.c}), 'bloquer'); }
  if (x.debloquer) { const d = doc(x.debloquer); preparer('Autoriser le téléchargement', '<p class="titre">' + h(titreDoc(d)) + '</p><p>Il faut deux voix.</p>', champMotif, () => lireMotif({doc: d.c}), 'debloquer'); }
  if (x.accorder) { const y = R.habs.find(z => z.num === x.accorder); preparer('Demander l’accord', '<p>' + h(y.nom) + '<br>' + h(R.mins[y.m] || '') + ' ' + niv(y.n) + '</p>' + (y.oui ? '<div class="erreur">Cette personne a répondu OUI à une question de sécurité. Lis sa fiche avant de voter.</div>' : '') + '<p>Ta voix compte tout de suite. Il en faut une deuxième.</p>', '', () => ({num: y.num}), 'accorder'); }
  if (x.revoquer) { const y = R.habs.find(z => z.num === x.revoquer); preparer((y.etat === 'À accorder' ? 'Abandonner la fiche de ' : 'Révoquer ') + y.nom, '<p>' + (y.etat === 'À accorder' ? 'La fiche part à la corbeille.' : 'L’accès est coupé, la fiche est marquée RÉVOQUÉ et archivée.') + '</p>', champMotif, () => lireMotif({num: y.num}), 'revoquer'); }
  if (x.oui || x.non) { const v = R.votes.find(z => z.num === +(x.oui || x.non)), pub = x.oui && v.vers === 4; preparer((x.oui ? 'Voter oui' : 'Voter non') + ', n° ' + v.num, '<p>' + h(v.quoi) + '<br><span class="titre">' + h(objet(v)) + '</span></p><p class="petit">Motif : ' + h(v.motif) + '</p>', pub ? champPublic : '', () => pub && $('#cp').value.trim() !== 'PUBLIC' ? 'Écris PUBLIC pour confirmer.' : {num: v.num, oui: !!x.oui, confirme: pub ? 'PUBLIC' : ''}, 'vote'); }
  if (x.voirmail) confirmer('Voir l’adresse de ' + (pers(x.voirmail).nom || 'cette personne'), 'voirMail', {p: x.voirmail});
  if (x.mail) { const y = pers(x.mail); preparer('Adresse de ' + y.nom, '<p>Elle sera écrite dans « mail gouvernement ». Aucun accès n’est donné.</p>', '<label for="ca">Adresse mail</label><input id="ca" type="email" autocomplete="off">', () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($('#ca').value.trim()) ? {p: y.p, mail: $('#ca').value.trim()} : 'Adresse invalide.', 'mail'); }
  if (x.oter) { const y = pers(x.oter); preparer('Retirer un accès', '<p>' + h(y.nom || 'Adresse non reliée') + ' : ' + h(R.mins[x.m] || '') + '</p><p>S’il existe une fiche pour cet accès, utilise plutôt « Révoquer » dans Habilitations.</p>', champMotif, () => lireMotif({p: y.p, m: +x.m}), 'oter'); }
  if (x.depart) { const y = pers(x.depart); preparer('Départ de ' + (y.nom || 'cette adresse'), '<p>Tous ses accès sont coupés, ses fiches sont archivées et son adresse est effacée de la liste.</p>', champMotif, () => lireMotif({p: y.p}), 'depart'); }
  if (x.abandon) preparer('Retirer la demande n° ' + x.abandon, '<p>Le vote est fermé sans suite.</p>', '', () => ({num: +x.abandon}), 'abandon');
  if ('retour' in x) preparer('Je suis de retour', '<p>Tu reprends ta voix. Ton conseiller ne pourra plus voter à ta place.</p>', '', () => ({}), 'retour');
  const date = '<label for="cd">Date de retour</label><input id="cd" type="date">';
  if ('absence' in x) preparer('Déclarer mon absence', '<p>' + h(R.gens.find(y => y.pour === moi).nom) + ' portera ta voix jusqu’à cette date incluse.</p>', date, () => $('#cd').value ? {retour: $('#cd').value} : 'Choisis une date de retour.', 'absence');
  if (x.absencede) preparer('Absence imprévue de ' + gens(x.absencede).nom, '<p>L’autre Consul et le conseiller concerné doivent confirmer. ' + h(gens(x.absencede).nom) + ' reçoit un mail et peut signaler son retour à tout moment.</p>', date + champMotif, () => $('#cd').value ? lireMotif({de: x.absencede, retour: $('#cd').value}) : 'Choisis une date de retour.', 'absenceDe');
});
document.addEventListener('input', ev => { const k = {q: 'q', fm: 'm', fn: 'n'}[ev.target.id]; if (k) { F[k] = ev.target.value; $('#liste').innerHTML = liste(); } });
/* Relevé rafraîchi toutes les deux minutes, seulement si la page est regardée et qu'aucune fenêtre n'est ouverte. */
setInterval(() => { if (jeton && R && !document.hidden && !$('#dlg').open && document.activeElement.id !== 'q') actualiser(true); }, 120000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
/* Refuse de s'afficher à l'intérieur d'un autre site. */
if (window.top !== window.self) document.body.textContent = 'Ouvre l’application directement.';
else entree('');
