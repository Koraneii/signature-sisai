'use strict';
/* Console SISAI, version 5.2.2. Cette page ne contient ni donnée ni secret : tout est vérifié côté Google. */
const GUICHET = 'https://script.google.com/macros/s/AKfycbwWv-8kbKE5obEQC4F_TtVEhngO81zPtURLD6a33kuj7zjzxzAxfWHStNrvUvSvxJScag/exec';
const CLIENT_ID = '374260790545-t0d35r29nnnt9k6c913vqfhug6krsepo.apps.googleusercontent.com';
const NIV = {1: 'Secret défense', 2: 'Secret', 3: 'Confidentiel', 4: 'Public'};
const MAX = 80;
const $ = s => document.querySelector(s);
const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const plat = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/gi, 'o').replace(/[’']/g, ' ').toLowerCase();
const fr = d => d ? d.split('-').reverse().join('/') : 'sans limite';
const niv = n => '<span class="niv b' + n + '">' + NIV[n] + '</span>';
/* Rien n'est écrit sur l'appareil : fermer la page efface tout. La clé d'accès est gardée par le téléphone lui-même. */
let session = '', cid = '', decalage = 0, moi = '', R = null, version = '', vue = 'faire', F = {q: '', m: '', n: ''}, titres = null, minuterie = 0, tour = 0;

/* ---- Guichet ---- */
async function guichet(d) {
  let r;
  try {
    const x = await fetch(GUICHET, {method: 'POST', credentials: 'omit', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(d)});
    r = await x.json();
  } catch (e) { throw new Error('Connexion impossible. Vérifie ta connexion internet et réessaie.'); }
  if (r.heure) decalage = r.heure - Date.now();
  if (!r.ok) { const e = new Error(r.erreur); e.fin = /verrouillée|session|n’a pas accès|arrêtée|n’est pas enregistré/.test(r.erreur); throw e; }
  return r;
}
async function lire() {
  const r = await guichet({a: 'lire', s: session, version});
  moi = r.moi;
  if (!r.meme) { R = JSON.parse(r.releve); version = r.version; }
}
async function actualiser(silence) {
  const t = tour;
  try { if (!silence) etat('Lecture…'); await lire(); if (t === tour) { etat('Relevé du ' + R.le + '.'); dessiner(); } }
  catch (e) { if (t !== tour) return; if (e.fin) quitter(e.message); else if (!silence) etat(e.message); }
}
const etat = t => { $('#etat').textContent = t; };

/* ---- Clé d'accès : empreinte, visage ou code du téléphone ---- */
const b64 = o => btoa(String.fromCharCode(...new Uint8Array(o))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const octets = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const empreinte = t => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
const lisible = e => e && e.name === 'NotAllowedError' ? new Error('Vérification annulée ou refusée. Réessaie.') : e && e.name === 'SecurityError' ? new Error('Cette adresse n’est pas la bonne. Ouvre https://sisai.wozorfoz.org/console/') : e;
const nouvelle = (type, p) => JSON.stringify(Object.assign({}, p, {id: crypto.randomUUID(), type, t: Date.now() + decalage}));
async function signer(action) {
  const o = {challenge: await empreinte(action), rpId: location.hostname, userVerification: 'required', timeout: 90000};
  if (cid) o.allowCredentials = [{type: 'public-key', id: octets(cid)}];
  let c;
  try { c = await navigator.credentials.get({publicKey: o}); } catch (e) { throw lisible(e); }
  return {cid: c.id, auth: b64(c.response.authenticatorData), client: b64(c.response.clientDataJSON), sig: b64(c.response.signature)};
}
async function ouvrirSession() {
  const b = $('#ouvrir'), dire = t => { const e = $('#erreur'); if (e) e.innerHTML = t ? '<div class="erreur">' + h(t) + '</div>' : ''; };
  b.disabled = true; dire('');
  try {
    if (!decalage) await guichet({a: 'heure'});
    const action = nouvelle('ouvrir', {}), preuve = await signer(action);
    etat('Ouverture…');
    const r = await guichet({a: 'ouvrir', action, preuve});
    session = r.s; cid = preuve.cid;
    await lire();
    $('#nav').hidden = false; $('#quitter').hidden = false; etat('Relevé du ' + R.le + '.'); vue = 'faire'; dessiner(); activite();
  } catch (e) { session = ''; cid = ''; etat(''); dire(e.message); b.disabled = false; }
}
function entree(message) {
  $('#nav').hidden = true; $('#quitter').hidden = true; $('#mode').textContent = ''; etat('');
  const ok = !!(window.PublicKeyCredential && navigator.credentials);
  $('#vue').innerHTML = '<div class="entree"><img src="icone-192.png" alt="" width="96" height="96" class="embleme"><h2>Accès réservé au haut gouvernement</h2>' + (message ? '<div class="carte">' + h(message) + '</div>' : '') + '<div id="erreur" role="alert"></div>'
    + (ok ? '<p><button class="btn fort grand" id="ouvrir">Ouvrir avec l’empreinte</button></p><p class="petit">Ou le visage, ou le code de l’appareil.</p><p><button class="btn" id="nouvel">Enregistrer cet appareil</button></p>' : '<div class="erreur">Ce navigateur ne sait pas utiliser l’empreinte. Ouvre l’application dans Chrome.</div>') + '</div>';
}

/* ---- Enregistrer un appareil : code de la console, clé créée par le téléphone, puis compte Google ---- */
let gsi = null;
function chargerGoogle() {
  return gsi = gsi || new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok;
    s.onerror = () => { gsi = null; ko(new Error('Le bouton de Google ne se charge pas. Vérifie ta connexion, ou un bloqueur de publicité.')); };
    document.head.append(s);
  });
}
function enregistrer() {
  $('#vue').innerHTML = '<div class="carte"><h2>Enregistrer cet appareil</h2><p>Demande un code à Koraneii. Il se crée dans la console, sert une seule fois et dure trente minutes.</p><label for="nc">Code</label><input id="nc" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14" placeholder="XXXXX-XXXXX"><label for="nn">Nom de l’appareil</label><input id="nn" maxlength="40" value="' + (/Android|iPhone|Mobile/.test(navigator.userAgent) ? 'Téléphone' : 'Ordinateur') + '"><div id="erreur" role="alert"></div><div class="pied"><button class="btn" id="retourEntree">Annuler</button><button class="btn fort" id="creer">Continuer</button></div></div>';
}
async function creerCle() {
  const code = $('#nc').value.toUpperCase().replace(/[^A-Z0-9]/g, ''), nom = $('#nn').value.trim() || 'Appareil', dire = t => { $('#erreur').innerHTML = '<div class="erreur">' + h(t) + '</div>'; };
  if (code.length !== 10) { dire('Le code compte dix caractères.'); return; }
  $('#creer').disabled = true;
  try {
    let c;
    try {
      c = await navigator.credentials.create({publicKey: {challenge: crypto.getRandomValues(new Uint8Array(32)), rp: {id: location.hostname, name: 'Console SISAI'}, user: {id: crypto.getRandomValues(new Uint8Array(16)), name: 'Console SISAI (' + nom + ')', displayName: 'Console SISAI'},
        pubKeyCredParams: [{type: 'public-key', alg: -7}, {type: 'public-key', alg: -257}], authenticatorSelection: {residentKey: 'required', userVerification: 'required'}, attestation: 'none', timeout: 120000}});
    } catch (e) { throw lisible(e); }
    const alg = c.response.getPublicKeyAlgorithm(), k = await crypto.subtle.importKey('spki', c.response.getPublicKey(), alg === -7 ? {name: 'ECDSA', namedCurve: 'P-256'} : {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, true, ['verify']), w = await crypto.subtle.exportKey('jwk', k);
    const action = nouvelle('appareil', {code, nom, cid: c.id, cle: alg === -7 ? {alg, x: w.x, y: w.y} : {alg, n: w.n, e: w.e}});
    $('#vue').innerHTML = '<div class="carte"><h2>Dernière étape</h2><p>Confirme avec ton compte Google. Ensuite, tu n’en auras plus besoin sur cet appareil.</p><div class="google" id="g"></div><div id="erreur" role="alert"></div><div class="pied"><button class="btn" id="retourEntree">Annuler</button></div></div>';
    const n = b64(await empreinte(action));
    await chargerGoogle();
    window.google.accounts.id.initialize({client_id: CLIENT_ID, nonce: n, auto_select: false, ux_mode: 'popup', callback: r => terminer(action, r.credential)});
    window.google.accounts.id.renderButton($('#g'), {type: 'standard', size: 'large', text: 'continue_with', locale: 'fr', width: 260});
  } catch (e) { if ($('#erreur')) dire(e.message); if ($('#creer')) $('#creer').disabled = false; }
}
async function terminer(action, jeton) {
  $('#g').innerHTML = ''; etat('Vérification du code. Jusqu’à une minute…');
  try {
    const {id} = await guichet({a: 'appareil', jeton, action}), debut = Date.now();
    while (Date.now() - debut < 4 * 60000) {
      await new Promise(z => setTimeout(z, 2000));
      const r = await guichet({a: 'suiviAppareil', jeton, id});
      if (r.etat !== 'fait') continue;
      const x = JSON.parse(r.resultat);
      if (!x.ok) throw new Error(x.erreur);
      entree('Appareil enregistré. Tu peux ouvrir l’application avec ton empreinte.');
      return;
    }
    throw new Error('Pas de réponse de la console. Réessaie dans quelques minutes.');
  } catch (e) { etat(''); entree(''); $('#erreur').innerHTML = '<div class="erreur">' + h(e.message) + ' Il faudra recommencer l’enregistrement.</div>'; }
}

/* ---- Verrouillage ---- */
let repos = 0, cache = 0;
function activite() { clearTimeout(repos); if (session) repos = setTimeout(() => quitter('Verrouillée après quinze minutes sans usage.'), 15 * 60000); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cache = Date.now(); return; }
  if (session && cache && Date.now() - cache > 2 * 60000) quitter('Verrouillée pendant ton absence.');
  cache = 0;
});
function quitter(message) {
  tour++; session = ''; cid = ''; moi = ''; R = null; version = ''; cacherTitres(); cours = []; avis = []; mails = {}; clearTimeout(repos); bandeau();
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
/* Réponses OUI de la fiche : le sujet de chaque question, et la fiche à ouvrir. */
const alerteOui = x => !x.oui ? '' : '<div class="erreur"><b>A répondu OUI</b>' + (Array.isArray(x.oui) ? x.oui.map(t => '<br>' + h(t)).join('') : '<br>Lis sa fiche.') + '</div>';
const lienFiche = x => x.l ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="https://drive.google.com/open?id=' + encodeURIComponent(x.l) + '">Ouvrir la fiche</a>' : '';
function carteVote(v) {
  const x = maVoixPour(v), peut = x && !v.voix[x] && !mienne(v), c = R.habs.find(y => y.num === v.h);
  return '<div class="carte"><b>' + h(v.quoi.replace(/^./, c => c.toUpperCase())) + '</b><p class="titre">' + h(objet(v)) + (c ? ' : ' + h(c.nom) + ', ' + h(R.mins[c.m] || '') + ' ' + niv(c.n) + '' : '') + '</p>'
    + (c ? alerteOui(c) : '')
    + (v.de ? '<p>' + niv(v.de) + ' vers ' + niv(v.vers) + '</p>' : '') + '<p class="petit">Motif : ' + h(v.motif) + '</p>'
    + '<p class="petit">N° ' + v.num + ', demandé par ' + h(gens(v.auteur).nom) + ' le ' + h(v.cree) + '. ' + v.besoin.map(b => h(gens(b).nom) + ' : ' + (v.voix[b] ? (v.voix[b].oui ? 'oui' : 'non') + (v.voix[b].par !== b ? ' (par ' + h(gens(v.voix[b].par).nom) + ')' : '') : 'attendu')).join(', ') + '.</p>'
    + '<div class="actions">' + (peut ? '<button class="btn fort" data-oui="' + v.num + '">Voter oui</button><button class="btn" data-non="' + v.num + '">Voter non</button>' : '') + (c ? lienFiche(c) : '') + (v.auteur === moi ? '<button class="btn" data-abandon="' + v.num + '">Retirer ma demande</button>' : '') + '</div>'
    + (mienne(v) ? '<p class="petit">C’est ta propre habilitation : tu ne peux pas voter.</p>' : '') + '</div>';
}
function vFaire() {
  const a = aVoter(), b = R.votes.filter(v => !a.includes(v)), g = gens(moi), t = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const fin = R.habs.filter(x => x.etat === 'Active' && x.fin && x.fin <= t), att = R.habs.filter(x => x.etat === 'À accorder' && !R.votes.some(v => v.h === x.num));
  const cav = R.docs.filter(d => d.v && d.c && !R.votes.some(v => v.type === 'niveau' && (v.objet === d.c || v.objet === d.t))), reex = R.docs.filter(d => d.r && d.r <= t).sort((x, y) => x.r < y.r ? -1 : 1);
  const alertes = R.ronde && R.ronde.nb || 0, agir = maVoix() ? cav.length + att.filter(x => x.signe && x.k !== moi).length + reex.length : 0, pl = (n, m) => n + ' ' + m + (n > 1 ? 's' : '');
  const tuile = (n, m, v, c) => '<button class="tuile' + (c ? ' ' + c : '') + '" data-v="' + v + '"><b>' + n + '</b><span>' + m + '</span></button>', actives = R.habs.filter(x => x.etat === 'Active' || x.etat === 'Essai').length;
  let s = '<div class="accueil"><img src="icone-192.png" alt=""><div><h2>Bonjour ' + h(g.nom) + '</h2><p>' + (a.length ? pl(a.length, 'vote') + (a.length > 1 ? ' t’attendent.' : ' t’attend.') : agir ? 'Aucun vote en attente, mais ' + pl(agir, 'action') + ' à mener.' : 'Rien ne t’attend.') + '</p></div></div>'
    + '<div class="tuiles">' + tuile(R.docs.length, R.docs.length > 1 ? 'documents' : 'document', 'docs') + tuile(actives, actives > 1 ? 'habilitations actives' : 'habilitation active', 'habs') + tuile(R.votes.length, R.votes.length > 1 ? 'votes ouverts' : 'vote ouvert', 'votes', a.length ? 'chaud' : '') + (R.ronde ? tuile(alertes, 'alerte' + (alertes > 1 ? 's' : '') + ' de la ronde', 'ronde', alertes ? 'rouge' : '') : '') + '</div>'
    + (R.docs.length ? '<div class="carte"><b>Documents par niveau</b><div class="barre" aria-hidden="true">' + [1, 2, 3, 4].map(n => { const k = R.docs.filter(d => d.n === n).length; return k ? '<i class="p' + n + '" style="flex-grow:' + k + '"></i>' : ''; }).join('') + '</div><div class="legende">' + [1, 2, 3, 4].map(n => '<button class="niv b' + n + '" data-filtre="' + n + '">' + NIV[n] + ' : ' + R.docs.filter(d => d.n === n).length + '</button>').join('') + '</div></div>' : '');
  if (g.pour) s += '<p class="petit">' + (maVoix() ? 'Tu portes la voix de ' + h(gens(g.pour).nom) + ' jusqu’au ' + fr(gens(g.pour).absent) + '.' : h(gens(g.pour).nom) + ' est présent : tu peux tout consulter, mais pas voter.') + '</p>';
  else if (g.absent) s += '<div class="carte">Tu es noté absent jusqu’au ' + fr(g.absent) + '.<div class="actions"><button class="btn fort" data-retour>Je suis de retour</button></div></div>';
  if (a.length) s += '<h2>Ton vote est attendu</h2>' + a.map(carteVote).join('');
  if (cav.length) s += '<h2>Copies caviardées à relire</h2>' + cav.map(d => '<div class="carte"><b>' + h(titreDoc(d)) + '</b><p>' + niv(d.n) + ' vers ' + niv(d.v.cible) + '</p><p class="petit">Motif : ' + h(d.v.motif) + '</p><p class="petit">Ouvre la copie et vérifie chaque page avant de la proposer.</p><div class="actions"><a class="btn" target="_blank" rel="noopener noreferrer" href="https://drive.google.com/open?id=' + encodeURIComponent(d.v.l) + '">Relire la copie</a>' + (maVoix() ? '<button class="btn fort" data-proposer="' + h(d.c) + '">Proposer la déclassification</button>' : '') + '</div></div>').join('');
  if (reex.length) s += '<h2>À réexaminer</h2>' + reex.map(d => '<div class="carte"><b>' + h(titreDoc(d)) + '</b><p>' + niv(d.n) + ' <span class="petit">prévu le ' + fr(d.r) + '</span></p>' + (maVoix() ? '<div class="actions"><button class="btn" data-niveau="' + h(d.c) + '">Changer le niveau</button><button class="btn" data-reexamen="' + h(d.c) + '">Garder et reporter</button></div>' : '') + '</div>').join('');
  if (b.length) s += '<h2 id="votes">Autres votes ouverts</h2>' + b.map(carteVote).join('');
  if (att.length) s += '<h2>Fiches en préparation</h2>' + att.map(carteHab).join('');
  if (R.ronde && R.ronde.nb) s += '<h2 id="ronde">Ronde de nuit</h2><div class="carte"><p class="petit">' + h(R.ronde.le) + ', ' + R.ronde.nb + ' alerte' + (R.ronde.nb > 1 ? 's' : '') + '</p>' + R.ronde.l.map(x => '<p>' + h(x.t) + (x.o ? ' : ' + h(titres && titres[x.o] ? x.o + ', ' + titres[x.o].t : x.o) : '') + '</p>').join('') + '</div>';
  if (fin.length) s += '<h2>Habilitations qui se terminent</h2>' + fin.map(carteHab).join('');
  if (R.finis.length) s += '<h2>Votes terminés</h2><div class="carte">' + R.finis.slice(0, 6).map(v => '<p>' + h(v.etat) + ' : ' + h(v.quoi) + '<span class="petit"><br>N° ' + v.num + ', ' + h(objet(v)) + ', ' + h(v.le) + '</span></p>').join('') + '</div>';
  if (R.journal.length) s += '<h2>Dernières activités</h2><div class="carte fil">' + R.journal.slice(0, 5).map(ligneJournal).join('') + '<div class="actions"><button class="btn" data-v="journal">Tout le journal</button></div></div>';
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
    return '<div class="carte"><b>' + h(titreDoc(d)) + '</b><p>' + niv(d.n) + (d.b ? '<span class="niv b0">🔒 Téléchargement bloqué</span>' : '') + (d.v ? '<span class="niv b0">Copie caviardée</span>' : '') + (d.r ? '<span class="niv b0">Réexamen le ' + fr(d.r) + '</span>' : '') + '</p><p class="petit">' + h(nomMin(d.m) + (d.s ? ' / ' + d.s : '')) + '</p><div class="actions">'
      + (d.c && maVoix() ? '<button class="btn" data-niveau="' + h(d.c) + '">Changer le niveau</button><button class="btn" data-' + (d.b ? 'debloquer' : 'bloquer') + '="' + h(d.c) + '">' + (d.b ? 'Autoriser le téléchargement' : 'Bloquer le téléchargement') + '</button>' : '')
      + (d.c && maVoix() ? '<button class="btn" data-reexamen="' + h(d.c) + '">' + (d.r ? 'Changer la date de réexamen' : 'Date de réexamen') + '</button>' : '')
      + (id ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="https://drive.google.com/open?id=' + encodeURIComponent(id) + '">Ouvrir</a>' : '') + '</div></div>'; }).join('');
}
function carteHab(x) {
  const v = R.votes.find(y => y.h === x.num), voix = maVoix();
  return '<div class="carte"><b>' + h(x.nom) + '</b><p><span class="niv b' + x.n + '">' + h((R.mins[x.m] || '') + ' : ' + NIV[x.n]) + '</span>' + '</p>' + (x.etat === 'À accorder' || x.etat === 'Essai' ? alerteOui(x) : '') + '<p class="petit">' + h(x.code) + ', ' + (x.etat === 'À accorder' ? (x.signe ? 'signée le ' + h(x.signe) : x.envoi ? 'envoyée à signer le ' + h(x.envoi) : 'pas encore envoyée') : h(x.etat.toLowerCase()) + ', ' + (x.fin ? 'jusqu’au ' + fr(x.fin) : 'sans limite')) + '</p><div class="actions">'
    + (x.etat === 'À accorder' && x.signe && voix && !v && x.k !== moi ? '<button class="btn fort" data-accorder="' + h(x.num) + '">Demander l’accord</button>' : '') + (v ? '<span class="petit">Vote n° ' + v.num + ' ouvert</span>' : '')
    + lienFiche(x)
    + (voix && x.etat === 'À accorder' && !x.signe ? '<button class="btn" data-renvoyer="' + h(x.num) + '">Renvoyer le lien</button>' : '')
    + (voix ? '<button class="btn" data-revoquer="' + h(x.num) + '">' + (x.etat === 'À accorder' ? 'Abandonner' : 'Révoquer') + '</button>' : '') + '</div></div>';
}
function vHabs() { return '<p class="petit">Accorder demande deux voix. Révoquer n’en demande qu’une. Pour préparer une fiche, ouvre la personne dans Effectifs.</p>' + (R.habs.map(carteHab).join('') || '<p class="petit">Aucune habilitation.</p>'); }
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
    + (voix && x.mail && x.nom && !x.c ? '<button class="btn fort" data-hab="' + x.p + '">Préparer une habilitation</button>' : '')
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
const ligneJournal = l => '<p>' + h(l[2]) + (l[3] ? ' : ' + h(titres && titres[l[3]] ? l[3] + ', ' + titres[l[3]].t : l[3]) : '') + '<span class="petit"><br>' + h(l[1]) + ', ' + h(l[0]) + '</span></p>';
function vJournal() { return '<div class="carte fil">' + (R.journal.map(ligneJournal).join('') || '<p class="petit">Rien pour l’instant.</p>') + '</div>'; }

/* ---- Actions : on choisit, puis l'empreinte signe cette action précise ---- */
function ouvrir(x) { const d = $('#dlg'); d.innerHTML = x; if (!d.open) d.showModal(); }
const pied = t => '<div id="de"></div><div class="pied"><button class="btn" data-fermer>Annuler</button><button class="btn fort" id="suite">' + t + '</button></div>';
/* champs : html du formulaire. lireChamps : renvoie les valeurs, ou un texte d'erreur. */
function preparer(titre, texte, champs, lireChamps, type) {
  ouvrir('<h2>' + h(titre) + '</h2>' + texte + champs + pied('Valider avec l’empreinte'));
  $('#suite').onclick = () => {
    const p = lireChamps();
    if (typeof p === 'string') { $('#de').innerHTML = '<div class="erreur">' + h(p) + '</div>'; return; }
    confirmer(titre, type, p);
  };
}
async function confirmer(titre, type, p) {
  const action = nouvelle(type, p), t = tour;
  try { const preuve = await signer(action); if (t === tour) envoyer(titre, type, action, preuve); }
  catch (e) {
    if (t !== tour) return;
    if ($('#dlg').open && $('#de')) $('#de').innerHTML = '<div class="erreur">' + h(e.message) + '</div>';
    else { avis = [{titre, texte: e.message, ok: false}].concat(avis).slice(0, 4); bandeau(); }
  }
}
/* La demande part, la fenêtre se ferme : on peut continuer pendant que la console répond. */
let cours = [], avis = [];
function bandeau() {
  $('#avis').innerHTML = cours.map(c => '<div class="carte encours" role="status">En cours : ' + h(c.titre) + '…</div>').join('')
    + avis.map((x, i) => '<div class="' + (x.ok ? 'ok' : 'erreur') + ' avis" role="status"><span><b>' + h(x.titre) + '</b><br>' + h(x.texte) + '</span><button class="btn clair" data-avis="' + i + '" aria-label="Fermer ce message">Fermer</button></div>').join('');
}
async function envoyer(titre, type, action, preuve) {
  const t = tour, c = {titre}, debut = Date.now(), dire = (ok, texte) => { if (t !== tour) return; cours = cours.filter(x => x !== c); avis = [{titre, texte, ok}].concat(avis).slice(0, 4); bandeau(); };
  if ($('#dlg').open) $('#dlg').close();
  cours.push(c); bandeau();
  try {
    const {id} = await guichet({a: 'agir', action, preuve});
    while (t === tour && Date.now() - debut < 5 * 60000) {
      await new Promise(z => setTimeout(z, Date.now() - debut < 40000 ? 1500 : 4000));
      let r;
      try { r = await guichet({a: 'suivi', s: session, id}); } catch (e) { if (e.fin) throw e; continue; }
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
  if (b.id === 'quitter') { quitter(''); return; }
  if (b.id === 'ouvrir') { ouvrirSession(); return; }
  if (b.id === 'nouvel') { enregistrer(); return; }
  if (b.id === 'creer') { creerCle(); return; }
  if (b.id === 'retourEntree') { entree(''); return; }
  if (x.v === 'votes' || x.v === 'ronde') { const e = $('#' + x.v) || $('[data-oui]'); if (e) e.scrollIntoView({block: 'start'}); return; }
  if (x.filtre) { F = {q: '', m: '', n: x.filtre}; vue = 'docs'; dessiner(); scrollTo(0, 0); return; }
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
  if (x.accorder) { const y = R.habs.find(z => z.num === x.accorder); preparer('Demander l’accord', '<p>' + h(y.nom) + '<br>' + h(R.mins[y.m] || '') + ' ' + niv(y.n) + '</p>' + alerteOui(y) + (y.oui ? '<p>Lis sa fiche avant de voter.</p>' : '') + '<p>Ta voix compte tout de suite. Il en faut une deuxième.</p>', '', () => ({num: y.num}), 'accorder'); }
  if (x.revoquer) { const y = R.habs.find(z => z.num === x.revoquer); preparer((y.etat === 'À accorder' ? 'Abandonner la fiche de ' : 'Révoquer ') + y.nom, '<p>' + (y.etat === 'À accorder' ? 'La fiche part à la corbeille.' : 'L’accès est coupé, la fiche est marquée RÉVOQUÉ et archivée.') + '</p>', champMotif, () => lireMotif({num: y.num}), 'revoquer'); }
  if (x.oui || x.non) { const v = R.votes.find(z => z.num === +(x.oui || x.non)), pub = x.oui && v.vers === 4; preparer((x.oui ? 'Voter oui' : 'Voter non') + ', n° ' + v.num, '<p>' + h(v.quoi) + '<br><span class="titre">' + h(objet(v)) + '</span></p><p class="petit">Motif : ' + h(v.motif) + '</p>', pub ? champPublic : '', () => pub && $('#cp').value.trim() !== 'PUBLIC' ? 'Écris PUBLIC pour confirmer.' : {num: v.num, oui: !!x.oui, confirme: pub ? 'PUBLIC' : ''}, 'vote'); }
  if (x.voirmail) confirmer('Voir l’adresse de ' + (pers(x.voirmail).nom || 'cette personne'), 'voirMail', {p: x.voirmail});
  if (x.mail) { const y = pers(x.mail); preparer('Adresse de ' + y.nom, '<p>Elle sera écrite dans « mail gouvernement ». Aucun accès n’est donné.</p>', '<label for="ca">Adresse mail</label><input id="ca" type="email" autocomplete="off">', () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($('#ca').value.trim()) ? {p: y.p, mail: $('#ca').value.trim()} : 'Adresse invalide.', 'mail'); }
  if (x.oter) { const y = pers(x.oter); preparer('Retirer un accès', '<p>' + h(y.nom || 'Adresse non reliée') + ' : ' + h(R.mins[x.m] || '') + '</p><p>S’il existe une fiche pour cet accès, utilise plutôt « Révoquer » dans Habilitations.</p>', champMotif, () => lireMotif({p: y.p, m: +x.m}), 'oter'); }
  if (x.depart) { const y = pers(x.depart); preparer('Départ de ' + (y.nom || 'cette adresse'), '<p>Tous ses accès sont coupés, ses fiches sont archivées et son adresse est effacée de la liste.</p>', champMotif, () => lireMotif({p: y.p}), 'depart'); }
  if (x.hab) {
    const y = pers(x.hab), o = (v, t) => '<option value="' + v + '">' + h(t) + '</option>';
    preparer('Habilitation de ' + y.nom, '<p>Son identité et sa fonction viennent de l’IRI et de Statarion. La personne reçoit tout de suite un lien pour signer. L’accès demandera ensuite deux voix.</p>', '<label for="hm">Ministère</label><select id="hm">' + o('', 'Choisir…') + Object.keys(R.mins).filter(m => +m < 11).map(m => o(m, R.mins[m])).join('') + '</select><label for="hn">Niveau</label><select id="hn">' + o('', 'Choisir…') + [3, 2, 1].map(n => o(n, NIV[n])).join('') + '</select><label for="hd">Durée</label><select id="hd">' + o(6, '6 mois') + o(3, '3 mois') + o(12, '1 an') + o(0, 'Sans limite') + '</select>',
      () => $('#hm').value && $('#hn').value ? {p: y.p, m: +$('#hm').value, n: +$('#hn').value, mois: +$('#hd').value} : 'Choisis un ministère et un niveau.', 'preparer');
  }
  if (x.renvoyer) { const y = R.habs.find(z => z.num === x.renvoyer); preparer('Renvoyer le lien', '<p>' + h(y.nom) + ' reçoit un nouveau lien. L’ancien ne marchera plus.</p>', '', () => ({num: y.num}), 'renvoyer'); }
  if (x.reexamen) { const d = doc(x.reexamen); preparer('Date de réexamen', '<p class="titre">' + h(titreDoc(d)) + '</p><p>Le document reviendra dans « À faire » trente jours avant.</p>', '<label for="cr">Date</label><input id="cr" type="date" value="' + h(d.r || '') + '">' + (d.r ? '<p class="petit">Vide la date pour ne plus prévoir de réexamen.</p>' : ''), () => $('#cr').value || d.r ? {doc: d.c, date: $('#cr').value} : 'Choisis une date.', 'reexamen'); }
  if (x.proposer) { const d = doc(x.proposer), pub = d.v.cible === 4; preparer('Proposer la déclassification', '<p class="titre">' + h(titreDoc(d)) + '</p><p>' + niv(d.n) + ' vers ' + niv(d.v.cible) + '. L’original garde son niveau. Il faut deux voix.</p>', pub ? champPublic : '', () => pub && $('#cp').value.trim() !== 'PUBLIC' ? 'Écris PUBLIC pour confirmer.' : {doc: d.c, cible: d.v.cible, motif: d.v.motif, confirme: pub ? 'PUBLIC' : ''}, 'niveau'); }
  if (x.abandon) preparer('Retirer la demande n° ' + x.abandon, '<p>Le vote est fermé sans suite.</p>', '', () => ({num: +x.abandon}), 'abandon');
  if ('retour' in x) preparer('Je suis de retour', '<p>Tu reprends ta voix. Ton conseiller ne pourra plus voter à ta place.</p>', '', () => ({}), 'retour');
  const date = '<label for="cd">Date de retour</label><input id="cd" type="date">';
  if ('absence' in x) preparer('Déclarer mon absence', '<p>' + h(R.gens.find(y => y.pour === moi).nom) + ' portera ta voix jusqu’à cette date incluse.</p>', date, () => $('#cd').value ? {retour: $('#cd').value} : 'Choisis une date de retour.', 'absence');
  if (x.absencede) preparer('Absence imprévue de ' + gens(x.absencede).nom, '<p>L’autre Consul et le conseiller concerné doivent confirmer. ' + h(gens(x.absencede).nom) + ' reçoit un mail et peut signaler son retour à tout moment.</p>', date + champMotif, () => $('#cd').value ? lireMotif({de: x.absencede, retour: $('#cd').value}) : 'Choisis une date de retour.', 'absenceDe');
});
document.addEventListener('input', ev => { const k = {q: 'q', fm: 'm', fn: 'n'}[ev.target.id]; if (k) { F[k] = ev.target.value; $('#liste').innerHTML = liste(); } });
/* Relevé rafraîchi toutes les deux minutes, seulement si la page est regardée et qu'aucune fenêtre n'est ouverte. */
['pointerdown', 'keydown'].forEach(n => document.addEventListener(n, activite, {passive: true}));
setInterval(() => { if (session && R && !document.hidden && !$('#dlg').open && document.activeElement.id !== 'q') actualiser(true); }, 120000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
/* Refuse de s'afficher à l'intérieur d'un autre site. */
if (window.top !== window.self) document.body.textContent = 'Ouvre l’application directement.';
else entree('');
