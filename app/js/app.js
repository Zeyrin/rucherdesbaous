import * as S from './store.js';
import { esc, today, addDays, daysBetween, fmtDate, byDateDesc, byDateAsc, num, openForm, closeModal, toast, download, toCSV } from './ui.js';

// =====================================================================
// Listes de choix
// =====================================================================
const MIELS = ['Toutes fleurs', 'Printemps', 'Été', 'Montagne', 'Garrigue', 'Thym', 'Romarin', 'Lavande', 'Châtaignier', 'Acacia', 'Tilleul', 'Bruyère', 'Miellat', 'Autre'];
const PRODUITS = ['Miel', 'Pollen', 'Propolis', 'Cire', 'Gelée royale', 'Pain d’abeille'];
const PROFIL_ID = '00000000-0000-4000-8000-000000000001';
const profil = () => S.get(PROFIL_ID) || {};
const FORMATS = [['250', '250 g'], ['500', '500 g'], ['1000', '1 kg']];
const ACTIVE = (r) => !['morte', 'vendue'].includes(r.statut);

const sortNum = (a, b) => String(a.numero ?? '').localeCompare(String(b.numero ?? ''), 'fr', { numeric: true });
const sortNom = (a, b) => String(a.nom ?? '').localeCompare(String(b.nom ?? ''), 'fr');

const ruchers = () => S.all('rucher').sort(sortNom);
const ruches = (rucherId) => S.all('ruche').filter(r => !rucherId || r.rucher_id === rucherId).sort(sortNum);
const rucherOpts = () => ruchers().map(r => [r.id, r.nom]);
const rucheOpts = (rucherId) => ruches(rucherId).filter(ACTIVE).map(r => [r.id, `Ruche ${r.numero}` + (rucherId ? '' : ` — ${nomRucher(r.rucher_id)}`)]);
const nomRucher = (id) => S.get(id)?.nom || '—';
const nomRuche = (id) => { const r = S.get(id); return r ? `Ruche ${r.numero}` : ''; };
const lotOpts = () => S.all('lot').sort((a, b) => String(b.numero).localeCompare(String(a.numero), 'fr', { numeric: true })).map(l => [l.id, `${l.numero} — ${l.miel || ''}`]);

// =====================================================================
// Définition des fiches
// =====================================================================
const F = {
  rucher: () => [
    { k: 'nom', label: 'Nom du rucher', required: true },
    { k: 'commune', label: 'Commune' },
    { k: 'emplacement', label: 'Emplacement / GPS', placeholder: 'lieu-dit ou 43.70, 7.12' },
    { k: 'proprietaire', label: 'Propriétaire du terrain' },
    { k: 'notes', label: 'Notes', type: 'textarea' },
  ],
  ruche: () => [
    { k: 'numero', label: 'Numéro', required: true },
    { k: 'rucher_id', label: 'Rucher', type: 'select', options: rucherOpts(), required: true },
    { k: 'modele', label: 'Modèle', type: 'select', options: ['Dadant 10', 'Dadant 12', 'Langstroth', 'Warré', 'Ruchette', 'Autre'].map(x => [x, x]) },
    { k: 'reine_annee', label: 'Année de la reine', type: 'number', step: '1' },
    { k: 'reine_origine', label: 'Origine de la reine', type: 'chips', options: [['elevage', 'Élevage'], ['achat', 'Achat'], ['essaim', 'Essaim'], ['inconnue', 'Inconnue']] },
    { k: 'reine_marquee', label: 'Reine marquée', type: 'check' },
    { k: 'statut', label: 'Statut', type: 'chips', options: [['active', 'Active'], ['faible', 'Faible'], ['orpheline', 'Orpheline'], ['morte', 'Morte'], ['vendue', 'Vendue']] },
    { k: 'notes', label: 'Notes', type: 'textarea' },
  ],
  visite: (rucherId) => [
    { k: 'date', label: 'Date', type: 'date', required: true },
    { k: 'rucher_id', label: 'Rucher', type: 'select', options: rucherOpts(), required: true },
    { k: 'ruche_id', label: 'Ruche (vide = tout le rucher)', type: 'select', options: rucheOpts(rucherId) },
    { k: 'force', label: 'Force (cadres de couvain/abeilles)', type: 'chips', options: [['1', '1 faible'], ['2', '2'], ['3', '3 moyenne'], ['4', '4'], ['5', '5 très forte']] },
    { k: 'couvain', label: 'Couvain', type: 'chips', options: [['compact', 'Compact'], ['irregulier', 'Irrégulier'], ['male', 'Bourdonneuse'], ['absent', 'Absent']] },
    { k: 'reine', label: 'Reine', type: 'chips', options: [['vue', 'Vue'], ['oeufs', 'Œufs vus'], ['non_vue', 'Non vue'], ['orpheline', 'Orpheline'], ['cellules', 'Cellules royales']] },
    { k: 'reserves', label: 'Réserves', type: 'chips', options: [['faibles', 'Faibles'], ['moyennes', 'Moyennes'], ['bonnes', 'Bonnes']] },
    { k: 'humeur', label: 'Comportement', type: 'chips', options: [['calme', 'Calme'], ['nerveuse', 'Nerveuse'], ['agressive', 'Agressive']] },
    { k: 'hausses', label: 'Hausses en place', type: 'number', step: '1' },
    { k: 'varroa', label: 'Comptage varroa', type: 'number', step: '1', help: 'Lange, sucre glace… préciser en note' },
    { k: 'actions', label: 'Interventions', type: 'multi', options: [['hausse_posee', 'Hausse posée'], ['hausse_retiree', 'Hausse retirée'], ['nourrissement', 'Nourrissement'], ['cire', 'Cadres/cire ajoutés'], ['division', 'Division'], ['reine', 'Changement de reine'], ['essaimage', 'A essaimé'], ['reunion', 'Réunion']] },
    { k: 'a_revoir', label: 'À revoir le', type: 'date', help: 'Crée un rappel dans l’agenda' },
    { k: 'notes', label: 'Notes', type: 'textarea' },
  ],
  traitement: (rucherId) => [
    { k: 'date_debut', label: 'Début', type: 'date', required: true },
    { k: 'date_fin', label: 'Fin prévue', type: 'date', help: 'Crée un rappel de retrait' },
    { k: 'rucher_id', label: 'Rucher', type: 'select', options: rucherOpts(), required: true },
    { k: 'ruche_id', label: 'Ruche (vide = tout le rucher)', type: 'select', options: rucheOpts(rucherId) },
    { k: 'nb_ruches', label: 'Nombre de colonies traitées', type: 'number', step: '1' },
    { k: 'produit', label: 'Médicament / produit', required: true, placeholder: 'Apivar, Apitraz, acide oxalique…' },
    { k: 'amm', label: 'N° AMM' },
    { k: 'lot_produit', label: 'N° de lot du produit' },
    { k: 'dose', label: 'Dose / posologie', placeholder: '2 lanières / ruche' },
    { k: 'ordonnance', label: 'Ordonnance / vétérinaire' },
    { k: 'fournisseur', label: 'Fournisseur' },
    { k: 'notes', label: 'Notes', type: 'textarea' },
  ],
  mouvement: () => [
    { k: 'date', label: 'Date', type: 'date', required: true },
    { k: 'type', label: 'Type', type: 'chips', required: true, options: [['achat', 'Achat'], ['vente', 'Vente'], ['essaim', 'Essaim capturé'], ['division', 'Division'], ['transhumance', 'Transhumance'], ['mortalite', 'Mortalité'], ['reunion', 'Réunion']] },
    { k: 'ruche_id', label: 'Ruche concernée', type: 'select', options: rucheOpts() },
    { k: 'rucher_id', label: 'Rucher (destination pour une transhumance)', type: 'select', options: rucherOpts() },
    { k: 'nb', label: 'Nombre de colonies', type: 'number', step: '1' },
    { k: 'tiers', label: 'Fournisseur / acheteur' },
    { k: 'notes', label: 'Notes', type: 'textarea' },
  ],
  recolte: () => [
    { k: 'date', label: 'Date', type: 'date', required: true },
    { k: 'rucher_id', label: 'Rucher', type: 'select', options: rucherOpts(), required: true },
    { k: 'produit', label: 'Produit', type: 'chips', options: PRODUITS.map(p => [p, p]) },
    { k: 'miel', label: 'Type de miel', type: 'select', options: MIELS.map(m => [m, m]) },
    { k: 'nb_hausses', label: 'Nombre de hausses', type: 'number', step: '1' },
    { k: 'poids_kg', label: 'Quantité récoltée (kg)', type: 'number', step: '0.01' },
    { k: 'contenant', label: 'Conditionnement utilisé', placeholder: 'hausses, seaux, fût, trappe à pollen…' },
    { k: 'lot_id', label: 'Lot d’extraction', type: 'select', options: lotOpts(), help: 'Peut être renseigné plus tard, depuis le lot' },
    { k: 'notes', label: 'Notes', type: 'textarea' },
  ],
  lot: (lotId) => {
    const recs = S.all('recolte').filter(r => !r.lot_id || r.lot_id === lotId).sort(byDateDesc);
    return [
      { k: 'numero', label: 'N° de lot', required: true },
      { k: 'produit', label: 'Produit', type: 'chips', options: PRODUITS.map(p => [p, p]) },
      { k: 'miel', label: 'Type de miel', type: 'select', options: MIELS.map(m => [m, m]) },
      { k: 'date_extraction', label: 'Extraction', type: 'date', required: true },
      { k: 'recoltes', label: 'Récoltes extraites dans ce lot', type: 'multi', options: recs.map(r => [r.id, `${fmtDate(r.date)} ${nomRucher(r.rucher_id)} — ${r.produit && r.produit !== 'Miel' ? r.produit : (r.miel || 'miel')}${r.poids_kg ? ' ' + r.poids_kg + ' kg' : ''}${r.nb_hausses ? ' (' + r.nb_hausses + ' h.)' : ''}`]) },
      { k: 'poids_kg', label: 'Poids extrait (kg)', type: 'number', step: '0.1' },
      { k: 'humidite', label: 'Humidité (%)', type: 'number', step: '0.1', help: 'Idéalement ≤ 18 %' },
      { k: 'date_mise_en_pot', label: 'Mise en pot', type: 'date' },
      { k: 'pots_250', label: 'Pots 250 g', type: 'number', step: '1' },
      { k: 'pots_500', label: 'Pots 500 g', type: 'number', step: '1' },
      { k: 'pots_1000', label: 'Pots 1 kg', type: 'number', step: '1' },
      { k: 'emballage', label: 'Type d’emballage', placeholder: 'pots verre, seau 1 kg, sachet…' },
      { k: 'autre_conditionnement', label: 'Autre conditionnement', placeholder: 'ex. 20 sachets pollen 250 g, 30 kg en fût' },
      { k: 'ddm', label: 'DDM / DLUO', type: 'date' },
      { k: 'notes', label: 'Notes', type: 'textarea' },
    ];
  },
  sortie: () => [
    { k: 'date', label: 'Date', type: 'date', required: true },
    { k: 'lot_id', label: 'Lot', type: 'select', options: lotOpts(), required: true },
    { k: 'format', label: 'Format', type: 'chips', options: FORMATS, required: true },
    { k: 'nb', label: 'Nombre de pots', type: 'number', step: '1', required: true },
    { k: 'type', label: 'Type', type: 'chips', options: [['vente', 'Vente directe'], ['marche', 'Marché'], ['revendeur', 'Revendeur'], ['don', 'Don'], ['perte', 'Perte/casse']] },
    { k: 'client', label: 'Client / lieu' },
    { k: 'notes', label: 'Notes', type: 'textarea' },
  ],
  hygiene: () => [
    { k: 'date', label: 'Date', type: 'date', required: true },
    { k: 'type', label: 'Type', type: 'chips', required: true, options: [['nettoyage', 'Nettoyage'], ['desinfection', 'Désinfection'], ['nuisibles', 'Contrôle nuisibles'], ['temperature', 'Relevé T°/humidité'], ['autre', 'Autre']] },
    { k: 'zone', label: 'Zone / matériel', placeholder: 'extracteur, maturateurs, sol…' },
    { k: 'produit', label: 'Produit utilisé' },
    { k: 'releve', label: 'Relevé', placeholder: '18 °C / 55 %' },
    { k: 'fait_par', label: 'Fait par' },
    { k: 'notes', label: 'Notes', type: 'textarea' },
  ],
  tache: (rucherId) => [
    { k: 'date', label: 'Date', type: 'date', required: true },
    { k: 'titre', label: 'À faire', required: true },
    { k: 'rucher_id', label: 'Rucher', type: 'select', options: rucherOpts() },
    { k: 'ruche_id', label: 'Ruche', type: 'select', options: rucheOpts(rucherId) },
    { k: 'faite', label: 'Fait', type: 'check' },
    { k: 'notes', label: 'Notes', type: 'textarea' },
  ],
};

// Rappel automatique lié à une fiche (visite, traitement…)
function upsertRappel(sourceId, date, titre, rucherId, rucheId) {
  const existing = S.all('tache').find(t => t.source === sourceId);
  if (!date) { if (existing && !existing.faite) S.remove(existing.id); return; }
  const data = { ...(existing || {}), date, titre, rucher_id: rucherId || '', ruche_id: rucheId || '', source: sourceId, faite: existing?.faite || false };
  S.save('tache', data, existing?.id);
}

// =====================================================================
// Formulaires (ouverture + règles métier)
// =====================================================================
const edit = {
  rucher(id) {
    const v = id ? S.get(id) : {};
    openForm({ title: id ? 'Modifier le rucher' : 'Nouveau rucher', fields: F.rucher(), values: v,
      onSave: d => { const nid = S.save('rucher', d, id); if (!id) location.hash = '#/rucher/' + nid; },
      onDelete: id && (() => {
        if (ruches(id).some(ACTIVE)) { alert('Ce rucher contient encore des ruches actives.'); return; }
        S.remove(id); location.hash = '#/ruchers';
      }) });
  },
  ruche(id, rucherId) {
    const v = id ? S.get(id) : { rucher_id: rucherId, statut: 'active', reine_annee: new Date().getFullYear() };
    openForm({ title: id ? 'Modifier la ruche' : 'Nouvelle ruche', fields: F.ruche(), values: v,
      onSave: d => {
        if (S.all('ruche').some(r => r.id !== id && r.rucher_id === d.rucher_id && String(r.numero) === String(d.numero) && ACTIVE(r))) {
          alert('Ce numéro existe déjà dans ce rucher.'); return false;
        }
        S.save('ruche', d, id);
      },
      onDelete: id && (() => { S.remove(id); history.back(); }) });
  },
  ruchesEnSerie(rucherId) {
    const fields = [
      { k: 'de', label: 'Du numéro', type: 'number', step: '1', required: true },
      { k: 'a', label: 'Au numéro', type: 'number', step: '1', required: true },
      { k: 'prefixe', label: 'Préfixe (facultatif)', placeholder: 'ex. B-' },
      { k: 'modele', label: 'Modèle', type: 'select', options: ['Dadant 10', 'Dadant 12', 'Langstroth', 'Warré', 'Ruchette', 'Autre'].map(x => [x, x]) },
    ];
    const existing = ruches(rucherId).map(r => parseInt(String(r.numero).replace(/\D/g, ''), 10)).filter(n => !isNaN(n));
    const start = existing.length ? Math.max(...existing) + 1 : 1;
    openForm({ title: 'Ajouter plusieurs ruches', fields, values: { de: start, a: start + 9 },
      onSave: d => {
        const de = Math.round(d.de), a = Math.round(d.a);
        if (a < de || a - de > 300) { alert('Plage invalide (300 ruches max).'); return false; }
        const taken = new Set(ruches(rucherId).filter(ACTIVE).map(r => String(r.numero)));
        let n = 0;
        for (let i = de; i <= a; i++) {
          const numero = (d.prefixe || '') + i;
          if (taken.has(numero)) continue;
          S.save('ruche', { numero, rucher_id: rucherId, modele: d.modele, statut: 'active', reine_annee: new Date().getFullYear() });
          n++;
        }
        toast(`${n} ruche(s) ajoutée(s)`);
      } });
  },
  visite(id, preset = {}) {
    const v = id ? S.get(id) : { date: today(), ...preset };
    const rucherId = v.rucher_id;
    const order = rucherId ? ruches(rucherId).filter(ACTIVE) : [];
    const idx = order.findIndex(r => r.id === v.ruche_id);
    const next = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : null;
    const doSave = d => {
      const nid = S.save('visite', d, id);
      upsertRappel(nid, d.a_revoir, `Revoir ${nomRuche(d.ruche_id) || 'le rucher'} — ${nomRucher(d.rucher_id)}`, d.rucher_id, d.ruche_id);
      if (d.ruche_id) {
        const r = S.get(d.ruche_id);
        if (r && d.reine === 'orpheline' && r.statut !== 'orpheline') S.patch(r.id, { statut: 'orpheline' });
        else if (r && r.statut === 'orpheline' && ['vue', 'oeufs'].includes(d.reine)) S.patch(r.id, { statut: 'active' });
        if (r && d.actions?.includes('reine')) S.patch(r.id, { reine_annee: new Date(d.date).getFullYear() });
      }
      return nid;
    };
    const title = id ? 'Modifier la visite' : `Visite${v.ruche_id ? ' — ' + nomRuche(v.ruche_id) : ''}`;
    openForm({ title, fields: F.visite(rucherId), values: v,
      intro: !id && v.ruche_id ? lastVisitHint(v.ruche_id) : '',
      onSave: d => { doSave(d); toast('Visite enregistrée'); },
      extraButtons: !id && next ? [{ label: `Suivante → ${next.numero}`, onClick: d => {
        doSave(d);
        edit.visite(null, { rucher_id: d.rucher_id, ruche_id: next.id, date: d.date, hausses: lastVisit(next.id)?.hausses ?? '' });
      } }] : [],
      onDelete: id && (() => { upsertRappel(id, null); S.remove(id); }) });
  },
  traitement(id, preset = {}) {
    const v = id ? S.get(id) : { date_debut: today(), ...preset };
    if (!id && v.rucher_id && !v.nb_ruches) v.nb_ruches = ruches(v.rucher_id).filter(ACTIVE).length;
    openForm({ title: id ? 'Modifier le traitement' : 'Nouveau traitement', fields: F.traitement(v.rucher_id), values: v,
      onSave: d => {
        const nid = S.save('traitement', d, id);
        upsertRappel(nid, d.date_fin, `Retirer ${d.produit} — ${nomRucher(d.rucher_id)}`, d.rucher_id, d.ruche_id);
      },
      onDelete: id && (() => { upsertRappel(id, null); S.remove(id); }) });
  },
  mouvement(id, preset = {}) {
    const v = id ? S.get(id) : { date: today(), nb: 1, ...preset };
    openForm({ title: id ? 'Modifier le mouvement' : 'Mouvement de colonies', fields: F.mouvement(), values: v,
      onSave: d => {
        S.save('mouvement', d, id);
        if (!id && d.ruche_id) {
          if (d.type === 'transhumance' && d.rucher_id) S.patch(d.ruche_id, { rucher_id: d.rucher_id });
          if (d.type === 'mortalite') S.patch(d.ruche_id, { statut: 'morte' });
          if (d.type === 'vente') S.patch(d.ruche_id, { statut: 'vendue' });
        }
      },
      onDelete: id && (() => S.remove(id)) });
  },
  recolte(id, preset = {}) {
    const v = id ? S.get(id) : { date: today(), produit: 'Miel', contenant: 'Hausses', ...preset };
    openForm({ title: id ? 'Modifier la récolte' : 'Récolte (hausses)', fields: F.recolte(), values: v,
      onSave: d => { S.save('recolte', d, id); toast('Récolte enregistrée'); },
      onDelete: id && (() => S.remove(id)) });
  },
  lot(id) {
    const year = new Date().getFullYear();
    const n = S.all('lot').filter(l => String(l.numero).startsWith(year + '-')).length + 1;
    const v = id ? { ...S.get(id) } : { numero: `${year}-${String(n).padStart(3, '0')}`, produit: 'Miel', emballage: 'Pots verre', date_extraction: today(), ddm: addDays(today(), 730) };
    v.recoltes = S.all('recolte').filter(r => id && r.lot_id === id).map(r => r.id);
    const fields = F.lot(id);
    openForm({ title: id ? 'Modifier le lot' : 'Nouveau lot (extraction)', fields, values: v,
      onSave: d => {
        const sel = new Set(d.recoltes || []);
        delete d.recoltes;
        if (!d.miel && sel.size) d.miel = S.get([...sel][0])?.miel || '';
        if (!d.produit && sel.size) d.produit = S.get([...sel][0])?.produit || '';
        const nid = S.save('lot', d, id);
        for (const r of S.all('recolte')) {
          if (sel.has(r.id) && r.lot_id !== nid) S.patch(r.id, { lot_id: nid });
          if (!sel.has(r.id) && r.lot_id === nid) S.patch(r.id, { lot_id: '' });
        }
        if (!id) location.hash = '#/lot/' + nid;
      },
      onDelete: id && (() => {
        if (S.all('sortie').some(s => s.lot_id === id)) { alert('Des sorties sont rattachées à ce lot.'); return; }
        S.all('recolte').filter(r => r.lot_id === id).forEach(r => S.patch(r.id, { lot_id: '' }));
        S.remove(id); location.hash = '#/miellerie';
      }) });
  },
  sortie(id, preset = {}) {
    const v = id ? S.get(id) : { date: today(), format: '500', type: 'vente', ...preset };
    openForm({ title: id ? 'Modifier la sortie' : 'Sortie de pots', fields: F.sortie(), values: v,
      onSave: d => {
        const st = stockLot(S.get(d.lot_id), id)[d.format] ?? 0;
        if (num(d.nb) > st && !confirm(`Stock disponible : ${st} pot(s). Enregistrer quand même ?`)) return false;
        S.save('sortie', d, id);
      },
      onDelete: id && (() => S.remove(id)) });
  },
  hygiene(id) {
    const v = id ? S.get(id) : { date: today(), type: 'nettoyage' };
    openForm({ title: id ? 'Modifier' : 'Hygiène miellerie', fields: F.hygiene(), values: v,
      onSave: d => S.save('hygiene', d, id), onDelete: id && (() => S.remove(id)) });
  },
  tache(id, preset = {}) {
    const v = id ? S.get(id) : { date: today(), ...preset };
    openForm({ title: id ? 'Modifier' : 'Nouvelle tâche', fields: F.tache(v.rucher_id), values: v,
      onSave: d => S.save('tache', { ...v, ...d }, id), onDelete: id && (() => S.remove(id)) });
  },
};

// =====================================================================
// Calculs
// =====================================================================
function lastVisit(rucheId) {
  return S.all('visite').filter(v => v.ruche_id === rucheId).sort(byDateDesc)[0] || null;
}
function lastVisitRucher(rucherId) {
  return S.all('visite').filter(v => v.rucher_id === rucherId).sort(byDateDesc)[0] || null;
}
function lastVisitHint(rucheId) {
  const lv = lastVisit(rucheId);
  if (!lv) return '<p class="hint">Première visite enregistrée pour cette ruche.</p>';
  return `<p class="hint">Dernière visite le ${fmtDate(lv.date)} : ${visitSummary(lv)}</p>`;
}
const LAB = {
  couvain: { compact: 'couvain compact', irregulier: 'couvain irrégulier', male: 'bourdonneuse', absent: 'pas de couvain' },
  reine: { vue: 'reine vue', oeufs: 'œufs', non_vue: 'reine non vue', orpheline: 'ORPHELINE', cellules: 'cellules royales' },
  reserves: { faibles: 'réserves faibles', moyennes: 'réserves moyennes', bonnes: 'bonnes réserves' },
  humeur: { calme: '', nerveuse: 'nerveuse', agressive: 'agressive' },
  actions: { hausse_posee: 'hausse posée', hausse_retiree: 'hausse retirée', nourrissement: 'nourrie', cire: 'cire ajoutée', division: 'division', reine: 'reine changée', essaimage: 'a essaimé', reunion: 'réunion' },
  mouvement: { achat: 'Achat', vente: 'Vente', essaim: 'Essaim capturé', division: 'Division', transhumance: 'Transhumance', mortalite: 'Mortalité', reunion: 'Réunion' },
  hygiene: { nettoyage: 'Nettoyage', desinfection: 'Désinfection', nuisibles: 'Nuisibles', temperature: 'T°/humidité', autre: 'Autre' },
  sortie: { vente: 'Vente', marche: 'Marché', revendeur: 'Revendeur', don: 'Don', perte: 'Perte' },
};
function visitSummary(v) {
  const parts = [];
  if (v.force) parts.push(`force ${v.force}/5`);
  ['couvain', 'reine', 'reserves', 'humeur'].forEach(k => { if (v[k] && LAB[k][v[k]]) parts.push(LAB[k][v[k]]); });
  if (v.hausses !== '' && v.hausses != null) parts.push(`${v.hausses} hausse(s)`);
  if (v.varroa !== '' && v.varroa != null) parts.push(`varroa ${v.varroa}`);
  (v.actions || []).forEach(a => parts.push(LAB.actions[a] || a));
  if (v.notes) parts.push(`« ${v.notes} »`);
  return esc(parts.join(' · ') || '—');
}
function stockLot(lot, excludeSortieId) {
  if (!lot) return {};
  const st = { '250': num(lot.pots_250), '500': num(lot.pots_500), '1000': num(lot.pots_1000) };
  S.all('sortie').filter(s => s.lot_id === lot.id && s.id !== excludeSortieId).forEach(s => { st[s.format] = (st[s.format] || 0) - num(s.nb); });
  return st;
}
const stockTotal = (st) => Object.values(st).reduce((a, b) => a + b, 0);
const stockKg = (st) => (st['250'] || 0) * 0.25 + (st['500'] || 0) * 0.5 + (st['1000'] || 0);
const traitementEnCours = (t) => t.date_debut <= today() && (!t.date_fin || t.date_fin >= today());

// =====================================================================
// Vues
// =====================================================================
const view = () => document.getElementById('view');
const btn = (label, action, cls = '') => `<button class="btn ${cls}" data-act="${esc(action)}">${label}</button>`;
const empty = (msg) => `<p class="empty">${msg}</p>`;

function tacheRow(t) {
  const late = !t.faite && t.date < today();
  const where = [t.rucher_id && nomRucher(t.rucher_id), t.ruche_id && nomRuche(t.ruche_id)].filter(Boolean).join(' · ');
  return `<li class="task ${t.faite ? 'done' : ''} ${late ? 'late' : ''}">
    <input type="checkbox" data-toggle="${t.id}" ${t.faite ? 'checked' : ''} aria-label="Fait">
    <button class="linklike" data-act="tache:${t.id}"><strong>${esc(t.titre)}</strong>
    <small>${fmtDate(t.date)}${where ? ' · ' + esc(where) : ''}${late ? ' · en retard' : ''}</small></button></li>`;
}

const views = {
  accueil() {
    const rs = ruchers();
    const actives = S.all('ruche').filter(ACTIVE);
    const t = today();
    const taches = S.all('tache').filter(x => !x.faite && x.date <= addDays(t, 14)).sort(byDateAsc);
    const enCours = S.all('traitement').filter(traitementEnCours);
    const visites = S.all('visite');
    const lastByRuche = {};
    visites.forEach(v => { if (v.ruche_id && (!lastByRuche[v.ruche_id] || v.date > lastByRuche[v.ruche_id])) lastByRuche[v.ruche_id] = v.date; });
    const lastByRucher = {};
    visites.forEach(v => { if (!lastByRucher[v.rucher_id] || v.date > lastByRucher[v.rucher_id]) lastByRucher[v.rucher_id] = v.date; });
    const nonVues = rs.filter(r => ruches(r.id).some(ACTIVE)).map(r => ({ r, d: lastByRucher[r.id] }))
      .filter(x => !x.d || daysBetween(x.d, t) > 21).sort((a, b) => (a.d || '').localeCompare(b.d || ''));
    const orphelines = actives.filter(r => r.statut === 'orpheline');
    const stockAll = S.all('lot').reduce((acc, l) => { const s = stockLot(l); acc.pots += stockTotal(s); acc.kg += stockKg(s); return acc; }, { pots: 0, kg: 0 });
    const year = String(new Date().getFullYear());
    const kgAnnee = S.all('lot').filter(l => (l.date_extraction || '').startsWith(year)).reduce((a, l) => a + num(l.poids_kg), 0);

    return `
    <section class="quick">
      ${btn('🐝 Visite', 'new:visite', 'primary')}
      ${btn('💊 Traitement', 'new:traitement')}
      ${btn('🍯 Récolte', 'new:recolte')}
      ${btn('🫙 Extraction', 'new:lot')}
      ${btn('🛒 Sortie pots', 'new:sortie')}
      ${btn('📝 Tâche', 'new:tache')}
    </section>
    <section class="kpis">
      <a class="kpi" href="#/ruchers"><b>${actives.length}</b><span>ruches actives</span><small>${rs.length} rucher(s)</small></a>
      <a class="kpi" href="#/miellerie"><b>${Math.round(kgAnnee)} kg</b><span>extraits en ${year}</span></a>
      <a class="kpi" href="#/miellerie"><b>${stockAll.pots}</b><span>pots en stock</span><small>${Math.round(stockAll.kg)} kg</small></a>
      <a class="kpi ${orphelines.length ? 'warn' : ''}" href="#/ruchers"><b>${orphelines.length}</b><span>orpheline(s)</span></a>
    </section>
    <div class="cols">
      <section class="card">
        <header><h2>À faire (14 jours)</h2><a href="#/agenda">Agenda →</a></header>
        ${taches.length ? `<ul class="tasks">${taches.map(tacheRow).join('')}</ul>` : empty('Rien de prévu. 🌿')}
      </section>
      <section class="card">
        <header><h2>Traitements en cours</h2></header>
        ${enCours.length ? `<ul class="list">${enCours.map(x => `<li><button class="linklike" data-act="traitement:${x.id}"><strong>${esc(x.produit)}</strong> — ${esc(nomRucher(x.rucher_id))}${x.ruche_id ? ' · ' + esc(nomRuche(x.ruche_id)) : ''}<small>depuis le ${fmtDate(x.date_debut)}${x.date_fin ? ', retrait le ' + fmtDate(x.date_fin) : ''}</small></button></li>`).join('')}</ul>` : empty('Aucun traitement en cours.')}
      </section>
      <section class="card">
        <header><h2>Ruchers non visités depuis 3 semaines</h2></header>
        ${nonVues.length ? `<ul class="list">${nonVues.map(x => `<li><a href="#/rucher/${x.r.id}"><strong>${esc(x.r.nom)}</strong><small>${x.d ? 'dernière visite le ' + fmtDate(x.d) + ` (${daysBetween(x.d, t)} j)` : 'jamais visité'}</small></a></li>`).join('')}</ul>` : empty('Tous les ruchers ont été vus récemment.')}
      </section>
    </div>
    ${rs.length ? '' : `<section class="card onboarding"><h2>Pour commencer</h2><p>Créez vos ruchers, puis ajoutez vos ruches (une par une ou en série : « de 1 à 40 »).</p>${btn('Créer un rucher', 'new:rucher', 'primary')}</section>`}`;
  },

  ruchers() {
    const rs = ruchers();
    const all = S.all('ruche');
    return `<header class="page-head"><h1>Ruchers</h1>${btn('+ Rucher', 'new:rucher', 'primary')}</header>
    ${rs.length ? `<div class="tiles">${rs.map(r => {
      const rr = all.filter(x => x.rucher_id === r.id && ACTIVE(x));
      const lv = lastVisitRucher(r.id);
      const orph = rr.filter(x => x.statut === 'orpheline').length;
      const faibles = rr.filter(x => x.statut === 'faible').length;
      return `<a class="tile" href="#/rucher/${r.id}">
        <h3>${esc(r.nom)}</h3><p>${esc(r.commune || '')}</p>
        <p><b>${rr.length}</b> ruche(s)${orph ? ` · <span class="tag warn">${orph} orpheline(s)</span>` : ''}${faibles ? ` · <span class="tag">${faibles} faible(s)</span>` : ''}</p>
        <small>${lv ? 'Vu le ' + fmtDate(lv.date) : 'Pas encore visité'}</small></a>`;
    }).join('')}</div>` : empty('Aucun rucher pour l’instant.')}
    <section class="card"><header><h2>Mouvements de colonies</h2>${btn('+ Mouvement', 'new:mouvement')}</header>
      ${mouvementsTable(S.all('mouvement').sort(byDateDesc).slice(0, 15))}</section>`;
  },

  rucher(id) {
    const r = S.get(id);
    if (!r) return empty('Rucher introuvable.');
    const rr = ruches(id);
    const actives = rr.filter(ACTIVE);
    const inactives = rr.filter(x => !ACTIVE(x));
    const visites = S.all('visite').filter(v => v.rucher_id === id).sort(byDateDesc);
    const traits = S.all('traitement').filter(t => t.rucher_id === id).sort((a, b) => b.date_debut.localeCompare(a.date_debut));
    const recs = S.all('recolte').filter(x => x.rucher_id === id).sort(byDateDesc);
    const lastBy = {};
    visites.forEach(v => { if (v.ruche_id && !lastBy[v.ruche_id]) lastBy[v.ruche_id] = v; });
    return `<header class="page-head"><div><a href="#/ruchers" class="back">← Ruchers</a><h1>${esc(r.nom)}</h1>
      <p class="muted">${esc([r.commune, r.emplacement].filter(Boolean).join(' · '))}</p></div>
      ${btn('Modifier', 'rucher:' + id)}</header>
    <section class="quick">
      ${actives.length ? btn('🐝 Visiter ruche par ruche', 'visiterRucher:' + id, 'primary') : ''}
      ${btn('📋 Visite globale', 'visiteGlobale:' + id)}
      ${btn('💊 Traitement', 'traitementRucher:' + id)}
      ${btn('🍯 Récolte', 'recolteRucher:' + id)}
      ${btn('📝 Tâche', 'tacheRucher:' + id)}
    </section>
    <section class="card">
      <header><h2>${actives.length} ruche(s) active(s)</h2><span>${btn('+ Ruche', 'newRuche:' + id)} ${btn('+ Plusieurs', 'serie:' + id)}</span></header>
      ${actives.length ? `<div class="hives">${actives.map(h => {
        const lv = lastBy[h.id];
        return `<button class="hive s-${esc(h.statut || 'active')}" data-act="visiteRuche:${h.id}" title="Nouvelle visite">
          <b>${esc(h.numero)}</b>
          <small>${lv ? fmtDate(lv.date).slice(0, 5) + (lv.force ? ' · F' + esc(lv.force) : '') : '—'}</small>
          ${h.statut && h.statut !== 'active' ? `<em>${esc(h.statut)}</em>` : ''}
        </button>`;
      }).join('')}</div><p class="hint">Touchez une ruche pour saisir une visite. Fiche détaillée : <a href="#/ruche-list/${id}">liste des ruches</a>.</p>` : empty('Aucune ruche. Ajoutez-en une ou plusieurs.')}
      ${inactives.length ? `<details><summary>${inactives.length} ruche(s) mortes ou vendues</summary><p>${inactives.map(h => `<a href="#/ruche/${h.id}">${esc(h.numero)}</a> (${esc(h.statut)})`).join(', ')}</p></details>` : ''}
    </section>
    <section class="card"><header><h2>Dernières visites</h2></header>${visitesTable(visites.slice(0, 30), false)}</section>
    <section class="card"><header><h2>Traitements</h2></header>${traitementsTable(traits)}</section>
    <section class="card"><header><h2>Récoltes</h2></header>${recoltesTable(recs)}</section>`;
  },

  'ruche-list'(rucherId) {
    const r = S.get(rucherId);
    const rr = ruches(rucherId);
    return `<header class="page-head"><div><a href="#/rucher/${rucherId}" class="back">← ${esc(r?.nom || '')}</a><h1>Ruches</h1></div></header>
    <section class="card"><table class="tbl"><thead><tr><th>N°</th><th>Statut</th><th>Reine</th><th>Dernière visite</th></tr></thead><tbody>
    ${rr.map(h => { const lv = lastVisit(h.id); return `<tr><td><a href="#/ruche/${h.id}"><b>${esc(h.numero)}</b></a></td><td>${esc(h.statut || '')}</td><td>${esc(h.reine_annee || '')}${h.reine_marquee ? ' ●' : ''}</td><td>${lv ? fmtDate(lv.date) + ' — ' + visitSummary(lv) : '—'}</td></tr>`; }).join('')}
    </tbody></table></section>`;
  },

  ruche(id) {
    const h = S.get(id);
    if (!h) return empty('Ruche introuvable.');
    const visites = S.all('visite').filter(v => v.ruche_id === id).sort(byDateDesc);
    const mvts = S.all('mouvement').filter(m => m.ruche_id === id).sort(byDateDesc);
    const traits = S.all('traitement').filter(t => t.ruche_id === id || (!t.ruche_id && t.rucher_id === h.rucher_id)).sort((a, b) => b.date_debut.localeCompare(a.date_debut));
    return `<header class="page-head"><div><a href="#/rucher/${h.rucher_id}" class="back">← ${esc(nomRucher(h.rucher_id))}</a><h1>Ruche ${esc(h.numero)}</h1>
      <p class="muted">${esc([h.modele, h.statut, h.reine_annee && 'reine ' + h.reine_annee + (h.reine_marquee ? ' (marquée)' : '')].filter(Boolean).join(' · '))}</p></div>
      ${btn('Modifier', 'ruche:' + id)}</header>
    <section class="quick">${btn('🐝 Visite', 'visiteRuche:' + id, 'primary')}${btn('🚚 Mouvement', 'mouvementRuche:' + id)}${btn('📝 Tâche', 'tacheRuche:' + id)}</section>
    ${h.notes ? `<section class="card"><p>${esc(h.notes)}</p></section>` : ''}
    <section class="card"><header><h2>Visites</h2></header>${visitesTable(visites, true)}</section>
    <section class="card"><header><h2>Traitements</h2></header>${traitementsTable(traits)}</section>
    <section class="card"><header><h2>Mouvements</h2></header>${mouvementsTable(mvts)}</section>`;
  },

  agenda() {
    const all = S.all('tache');
    const t = today();
    const late = all.filter(x => !x.faite && x.date < t).sort(byDateAsc);
    const next = all.filter(x => !x.faite && x.date >= t).sort(byDateAsc);
    const done = all.filter(x => x.faite).sort(byDateDesc).slice(0, 30);
    const groups = {};
    next.forEach(x => { const m = x.date.slice(0, 7); (groups[m] = groups[m] || []).push(x); });
    const monthName = (m) => new Date(m + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    return `<header class="page-head"><h1>Agenda</h1>${btn('+ Tâche', 'new:tache', 'primary')}</header>
    ${late.length ? `<section class="card"><header><h2 class="warn-text">En retard (${late.length})</h2></header><ul class="tasks">${late.map(tacheRow).join('')}</ul></section>` : ''}
    ${Object.keys(groups).length ? Object.entries(groups).map(([m, list]) => `<section class="card"><header><h2>${esc(monthName(m))}</h2></header><ul class="tasks">${list.map(tacheRow).join('')}</ul></section>`).join('') : `<section class="card">${empty('Aucune tâche à venir.')}</section>`}
    ${done.length ? `<details class="card"><summary>Faites récemment</summary><ul class="tasks">${done.map(tacheRow).join('')}</ul></details>` : ''}
    <p class="hint">Les rappels se créent aussi automatiquement : date « à revoir » d’une visite, fin d’un traitement.</p>`;
  },

  miellerie() {
    const lots = S.all('lot').sort((a, b) => String(b.numero).localeCompare(String(a.numero), 'fr', { numeric: true }));
    const sansLot = S.all('recolte').filter(r => !r.lot_id).sort(byDateDesc);
    const sorties = S.all('sortie').sort(byDateDesc).slice(0, 20);
    const hyg = S.all('hygiene').sort(byDateDesc).slice(0, 20);
    return `<header class="page-head"><h1>Miellerie</h1></header>
    <section class="quick">${btn('🫙 Nouveau lot / extraction', 'new:lot', 'primary')}${btn('🛒 Sortie de pots', 'new:sortie')}${btn('🧽 Hygiène', 'new:hygiene')}</section>
    ${sansLot.length ? `<section class="card"><header><h2>Récoltes pas encore extraites</h2></header>${recoltesTable(sansLot)}</section>` : ''}
    <section class="card"><header><h2>Lots et stock</h2></header>
    ${lots.length ? `<table class="tbl"><thead><tr><th>Lot</th><th>Miel</th><th>Extraction</th><th class="r">Kg</th><th class="r">Hum.</th><th class="r">Stock 250/500/1kg</th></tr></thead><tbody>
      ${lots.map(l => { const s = stockLot(l); return `<tr><td><a href="#/lot/${l.id}"><b>${esc(l.numero)}</b></a></td><td>${esc(l.produit && l.produit !== 'Miel' ? l.produit : (l.miel || ''))}</td><td>${fmtDate(l.date_extraction)}</td><td class="r">${esc(l.poids_kg ?? '')}</td><td class="r ${num(l.humidite) > 18 ? 'warn-text' : ''}">${l.humidite ? esc(l.humidite) + ' %' : ''}</td><td class="r">${s['250']} / ${s['500']} / ${s['1000']}</td></tr>`; }).join('')}
    </tbody></table>` : empty('Aucun lot. Un lot regroupe une extraction et sert à la traçabilité (n° sur les étiquettes).')}</section>
    <section class="card"><header><h2>Dernières sorties</h2></header>${sortiesTable(sorties)}</section>
    <section class="card"><header><h2>Hygiène</h2></header>${hygieneTable(hyg)}</section>`;
  },

  lot(id) {
    const l = S.get(id);
    if (!l) return empty('Lot introuvable.');
    const recs = S.all('recolte').filter(r => r.lot_id === id).sort(byDateDesc);
    const rucherIds = [...new Set(recs.map(r => r.rucher_id))];
    const year = (l.date_extraction || '').slice(0, 4);
    const traits = S.all('traitement').filter(t => rucherIds.includes(t.rucher_id) && (t.date_debut || '').slice(0, 4) >= String(+year - 1) && (t.date_debut || '') <= (l.date_extraction || '9999'));
    const sorties = S.all('sortie').filter(s => s.lot_id === id).sort(byDateDesc);
    const st = stockLot(l);
    return `<header class="page-head"><div><a href="#/miellerie" class="back">← Miellerie</a><h1>Lot ${esc(l.numero)}</h1>
      <p class="muted">${esc(l.miel || '')} · extrait le ${fmtDate(l.date_extraction)}${l.ddm ? ' · DDM ' + fmtDate(l.ddm) : ''}</p></div>${btn('Modifier', 'lot:' + id)}</header>
    <section class="kpis">
      <div class="kpi"><b>${esc(l.poids_kg ?? '—')} kg</b><span>extraits</span></div>
      <div class="kpi ${num(l.humidite) > 18 ? 'warn' : ''}"><b>${l.humidite ? esc(l.humidite) + ' %' : '—'}</b><span>humidité</span></div>
      <div class="kpi"><b>${stockTotal(st)}</b><span>pots en stock</span><small>${st['250']}×250g · ${st['500']}×500g · ${st['1000']}×1kg</small></div>
    </section>
    <section class="quick">${btn('🛒 Sortie de pots', 'sortieLot:' + id, 'primary')}</section>
    <section class="card"><header><h2>Origine (traçabilité)</h2></header>
      ${recs.length ? recoltesTable(recs) : empty('Aucune récolte rattachée. Modifiez le lot pour cocher les récoltes extraites.')}
      ${traits.length ? `<h3>Traitements sur ces ruchers avant extraction</h3>${traitementsTable(traits)}` : ''}
    </section>
    <section class="card"><header><h2>Sorties</h2></header>${sortiesTable(sorties)}</section>
    ${l.notes ? `<section class="card"><p>${esc(l.notes)}</p></section>` : ''}`;
  },

  registre() {
    const years = new Set([String(new Date().getFullYear())]);
    ['visite', 'traitement', 'mouvement', 'recolte', 'hygiene', 'sortie'].forEach(k => S.all(k).forEach(x => { const d = x.date || x.date_debut; if (d) years.add(d.slice(0, 4)); }));
    S.all('lot').forEach(l => l.date_extraction && years.add(l.date_extraction.slice(0, 4)));
    const y = registreYear || String(new Date().getFullYear());
    const inY = (d) => (d || '').startsWith(y);
    const traits = S.all('traitement').filter(t => inY(t.date_debut)).sort((a, b) => a.date_debut.localeCompare(b.date_debut));
    const mvts = S.all('mouvement').filter(m => inY(m.date)).sort(byDateAsc);
    const lots = S.all('lot').filter(l => inY(l.date_extraction)).sort((a, b) => String(a.numero).localeCompare(String(b.numero), 'fr', { numeric: true }));
    const recs = S.all('recolte').filter(r => inY(r.date)).sort(byDateAsc);
    const hyg = S.all('hygiene').filter(h => inY(h.date)).sort(byDateAsc);
    const visites = S.all('visite').filter(v => inY(v.date)).sort(byDateAsc);
    return `<header class="page-head noprint"><h1>Registres</h1>
      <span><select id="reg-year">${[...years].sort().reverse().map(x => `<option ${x === y ? 'selected' : ''}>${x}</option>`).join('')}</select>
      ${btn('🖨️ Imprimer / PDF', 'print', 'primary')}</span></header>
    <section class="card noprint"><header><h2>Exports tableur (CSV)</h2></header>
      <div class="quick">${['ruche', 'visite', 'traitement', 'mouvement', 'recolte', 'lot', 'sortie', 'hygiene', 'tache'].map(k => btn(k, 'csv:' + k)).join('')}</div>
      <p class="hint">Ouvrables dans Excel, LibreOffice ou Google Sheets. Toutes années confondues.</p></section>
    <article class="register">
      <h1 class="printonly">Registres ${esc(y)} — ${esc(profil().exploitation || 'Rucher des Baous')}</h1>
      <section class="card identite"><h2>Identification de l’exploitation</h2>
        ${(() => { const pf = profil(); return Object.keys(pf).length > 1 ? `<p><b>${esc([pf.prenom, pf.nom].filter(Boolean).join(' '))}</b>${pf.exploitation ? ' — ' + esc(pf.exploitation) : ''}<br>${esc(pf.adresse || '')}<br>N° NAPI : <b>${esc(pf.napi || '—')}</b> · SIRET : <b>${esc(pf.siret || '—')}</b></p>` : `<p class="empty noprint">À compléter dans <a href="#/reglages">Réglages</a> (nom, adresse, NAPI, SIRET).</p>`; })()}
        <p class="hint">Registres à conserver au moins 5 ans.</p></section>
      <section class="card"><h2>1. Registre d’élevage — ruchers et cheptel</h2>
        <table class="tbl"><thead><tr><th>Rucher</th><th>Commune / emplacement</th><th class="r">Colonies actives</th></tr></thead><tbody>
        ${ruchers().map(r => `<tr><td>${esc(r.nom)}</td><td>${esc([r.commune, r.emplacement].filter(Boolean).join(' · '))}</td><td class="r">${ruches(r.id).filter(ACTIVE).length}</td></tr>`).join('')}
        </tbody></table></section>
      <section class="card"><h2>2. Traitements et interventions sanitaires</h2>${traitementsTable(traits, true)}</section>
      <section class="card"><h2>3. Mouvements de colonies</h2>${mouvementsTable(mvts)}</section>
      <section class="card"><h2>4. Cahier de miellerie — Récolte</h2>
        ${recs.length ? `<table class="tbl"><thead><tr><th>Date de récolte</th><th>Produit</th><th>Zone de récolte</th><th class="r">Quantité (kg)</th><th>Conditionnement utilisé</th><th>Lot</th></tr></thead><tbody>
        ${recs.map(r => { const ru = S.get(r.rucher_id); return `<tr><td>${fmtDate(r.date)}</td><td>${esc(r.produit || 'Miel')}${r.miel ? ' — ' + esc(r.miel) : ''}</td><td>${esc(ru ? [ru.nom, ru.commune].filter(Boolean).join(', ') : '')}</td><td class="r">${esc(r.poids_kg ?? '')}</td><td>${esc(r.contenant || (r.nb_hausses ? r.nb_hausses + ' hausses' : ''))}</td><td>${esc(S.get(r.lot_id)?.numero || '')}</td></tr>`; }).join('')}
        </tbody></table>` : empty('Aucune récolte.')}</section>
      <section class="card"><h2>5. Cahier de miellerie — Conditionnement</h2>
        ${lots.filter(l => l.date_mise_en_pot).length ? `<table class="tbl"><thead><tr><th>Date</th><th>N° lot</th><th>Produit</th><th>Quantité</th><th>Type d’emballage</th><th>DDM / DLUO</th></tr></thead><tbody>
        ${lots.filter(l => l.date_mise_en_pot).map(l => { const q = [num(l.pots_250) && num(l.pots_250) + ' × 250 g', num(l.pots_500) && num(l.pots_500) + ' × 500 g', num(l.pots_1000) && num(l.pots_1000) + ' × 1 kg', l.autre_conditionnement].filter(Boolean).join(', '); return `<tr><td>${fmtDate(l.date_mise_en_pot)}</td><td>${esc(l.numero)}</td><td>${esc(l.produit || 'Miel')}${l.miel ? ' — ' + esc(l.miel) : ''}</td><td>${esc(q)}</td><td>${esc(l.emballage || '')}</td><td>${fmtDate(l.ddm)}</td></tr>`; }).join('')}
        </tbody></table>` : empty('Aucune mise en pot.')}</section>
      <section class="card"><h2>5 bis. Lots — extraction et origine</h2>
        ${lots.length ? `<table class="tbl"><thead><tr><th>Lot</th><th>Miel</th><th>Ruchers d’origine</th><th>Extraction</th><th class="r">Kg</th><th class="r">Hum.</th><th>Mise en pot</th><th>Pots 250/500/1kg</th><th>DDM</th></tr></thead><tbody>
        ${lots.map(l => { const o = [...new Set(S.all('recolte').filter(r => r.lot_id === l.id).map(r => nomRucher(r.rucher_id)))].join(', '); return `<tr><td>${esc(l.numero)}</td><td>${esc(l.miel || '')}</td><td>${esc(o)}</td><td>${fmtDate(l.date_extraction)}</td><td class="r">${esc(l.poids_kg ?? '')}</td><td class="r">${l.humidite ? esc(l.humidite) + ' %' : ''}</td><td>${fmtDate(l.date_mise_en_pot)}</td><td>${num(l.pots_250)} / ${num(l.pots_500)} / ${num(l.pots_1000)}</td><td>${fmtDate(l.ddm)}</td></tr>`; }).join('')}
        </tbody></table>` : empty('Aucun lot.')}</section>
      <section class="card"><h2>6. Miellerie — hygiène</h2>${hygieneTable(hyg)}</section>
      <section class="card"><h2>7. Cahier de visites</h2>${visitesTable(visites, false, true)}</section>
    </article>`;
  },

  reglages() {
    const cfg = S.getConfig();
    const st = S.syncState;
    return `<header class="page-head"><h1>Réglages</h1></header>
    <section class="card"><header><h2>Synchronisation téléphone ⇄ ordinateur</h2></header>
      <p class="sync-line s-${esc(st.status)}">${esc(st.message)}${st.user ? ' · ' + esc(st.user) : ''}</p>
      <form id="cfg-form" class="grid">
        <div class="field wide"><label>URL du projet Supabase</label><input name="supabaseUrl" value="${esc(cfg.supabaseUrl)}" placeholder="https://xxxx.supabase.co"></div>
        <div class="field wide"><label>Clé publique (anon key)</label><input name="supabaseKey" value="${esc(cfg.supabaseKey)}"></div>
        <div class="field wide"><button class="btn" type="submit">Enregistrer la configuration</button></div>
      </form>
      ${cfg.supabaseUrl ? (st.user ? `<p>${btn('Synchroniser maintenant', 'syncNow', 'primary')} ${btn('Se déconnecter', 'signOut')}</p>` : `
      <form id="login-form" class="grid">
        <div class="field"><label>E-mail</label><input name="email" type="email" autocomplete="username" required></div>
        <div class="field"><label>Mot de passe</label><input name="password" type="password" autocomplete="current-password" required></div>
        <div class="field wide"><button class="btn primary" type="submit">Se connecter</button></div>
      </form>`) : '<p class="hint">Sans configuration, les données restent sur cet appareil. Voir le fichier README du dépôt pour créer la base (gratuit, 10 minutes).</p>'}
    </section>
    <section class="card"><header><h2>Mon exploitation</h2>${btn('Modifier', 'profil')}</header>
      ${(() => { const pf = profil(); return Object.keys(pf).length > 1 ? `<p>${esc([pf.prenom, pf.nom].filter(Boolean).join(' '))}${pf.exploitation ? ' — ' + esc(pf.exploitation) : ''}<br>${esc(pf.adresse || '')}<br>NAPI : ${esc(pf.napi || '—')} · SIRET : ${esc(pf.siret || '—')}</p>` : '<p class="empty">Nom, adresse, NAPI et SIRET : imprimés en tête des registres.</p>'; })()}</section>
    <section class="card"><header><h2>Sauvegarde</h2></header>
      <p>${btn('⬇️ Télécharger une sauvegarde', 'backup', 'primary')} <label class="btn">⬆️ Restaurer<input type="file" id="restore" accept="application/json" hidden></label></p>
      <p class="hint">Conseillé une fois par mois, même avec la synchro. La restauration fusionne : elle n’efface rien.</p></section>
    <section class="card"><header><h2>Installer l’appli</h2></header>
      <p>Sur téléphone : ouvrir cette page dans le navigateur puis « Ajouter à l’écran d’accueil ». L’appli fonctionne ensuite sans réseau au rucher ; les saisies partent dès que le réseau revient.</p></section>`;
  },
};

// ---------- Tableaux réutilisables ----------
function visitesTable(list, hideRuche, showRucher) {
  if (!list.length) return empty('Aucune visite.');
  return `<table class="tbl"><thead><tr><th>Date</th>${showRucher ? '<th>Rucher</th>' : ''}${hideRuche ? '' : '<th>Ruche</th>'}<th>Observations</th></tr></thead><tbody>
  ${list.map(v => `<tr data-act="visite:${v.id}" class="clickable"><td>${fmtDate(v.date)}</td>${showRucher ? `<td>${esc(nomRucher(v.rucher_id))}</td>` : ''}${hideRuche ? '' : `<td>${esc(nomRuche(v.ruche_id) || 'Tout le rucher')}</td>`}<td>${visitSummary(v)}</td></tr>`).join('')}</tbody></table>`;
}
function traitementsTable(list, full) {
  if (!list.length) return empty('Aucun traitement.');
  return `<table class="tbl"><thead><tr><th>Début</th><th>Fin</th><th>Rucher / ruche</th><th class="r">Col.</th><th>Produit</th>${full ? '<th>AMM</th><th>Lot produit</th><th>Dose</th><th>Ordonnance</th>' : '<th>Lot</th>'}</tr></thead><tbody>
  ${list.map(t => `<tr data-act="traitement:${t.id}" class="clickable"><td>${fmtDate(t.date_debut)}</td><td>${fmtDate(t.date_fin)}</td><td>${esc(nomRucher(t.rucher_id))}${t.ruche_id ? ' · ' + esc(nomRuche(t.ruche_id)) : ''}</td><td class="r">${esc(t.nb_ruches ?? '')}</td><td>${esc(t.produit)}</td>${full ? `<td>${esc(t.amm || '')}</td><td>${esc(t.lot_produit || '')}</td><td>${esc(t.dose || '')}</td><td>${esc(t.ordonnance || '')}</td>` : `<td>${esc(t.lot_produit || '')}</td>`}</tr>`).join('')}</tbody></table>`;
}
function mouvementsTable(list) {
  if (!list.length) return empty('Aucun mouvement.');
  return `<table class="tbl"><thead><tr><th>Date</th><th>Type</th><th>Ruche</th><th>Rucher</th><th class="r">Nb</th><th>Tiers</th></tr></thead><tbody>
  ${list.map(m => `<tr data-act="mouvement:${m.id}" class="clickable"><td>${fmtDate(m.date)}</td><td>${esc(LAB.mouvement[m.type] || m.type)}</td><td>${esc(nomRuche(m.ruche_id))}</td><td>${esc(m.rucher_id ? nomRucher(m.rucher_id) : '')}</td><td class="r">${esc(m.nb ?? '')}</td><td>${esc(m.tiers || '')}</td></tr>`).join('')}</tbody></table>`;
}
function recoltesTable(list) {
  if (!list.length) return empty('Aucune récolte.');
  return `<table class="tbl"><thead><tr><th>Date</th><th>Rucher</th><th>Produit</th><th class="r">Hausses</th><th class="r">Kg</th><th>Lot</th></tr></thead><tbody>
  ${list.map(r => `<tr data-act="recolte:${r.id}" class="clickable"><td>${fmtDate(r.date)}</td><td>${esc(nomRucher(r.rucher_id))}</td><td>${esc(r.produit && r.produit !== 'Miel' ? r.produit : (r.miel || ''))}</td><td class="r">${esc(r.nb_hausses ?? '')}</td><td class="r">${esc(r.poids_kg ?? '')}</td><td>${r.lot_id ? esc(S.get(r.lot_id)?.numero || '') : '<span class="tag">à extraire</span>'}</td></tr>`).join('')}</tbody></table>`;
}
function sortiesTable(list) {
  if (!list.length) return empty('Aucune sortie.');
  return `<table class="tbl"><thead><tr><th>Date</th><th>Lot</th><th>Format</th><th class="r">Pots</th><th>Type</th><th>Client</th></tr></thead><tbody>
  ${list.map(s => `<tr data-act="sortie:${s.id}" class="clickable"><td>${fmtDate(s.date)}</td><td>${esc(S.get(s.lot_id)?.numero || '')}</td><td>${esc((FORMATS.find(f => f[0] === s.format) || [, s.format])[1])}</td><td class="r">${esc(s.nb)}</td><td>${esc(LAB.sortie[s.type] || s.type || '')}</td><td>${esc(s.client || '')}</td></tr>`).join('')}</tbody></table>`;
}
function hygieneTable(list) {
  if (!list.length) return empty('Aucun relevé.');
  return `<table class="tbl"><thead><tr><th>Date</th><th>Type</th><th>Zone</th><th>Produit</th><th>Relevé</th><th>Par</th></tr></thead><tbody>
  ${list.map(h => `<tr data-act="hygiene:${h.id}" class="clickable"><td>${fmtDate(h.date)}</td><td>${esc(LAB.hygiene[h.type] || h.type)}</td><td>${esc(h.zone || '')}</td><td>${esc(h.produit || '')}</td><td>${esc(h.releve || '')}</td><td>${esc(h.fait_par || '')}</td></tr>`).join('')}</tbody></table>`;
}

// =====================================================================
// Actions (clics)
// =====================================================================
let registreYear = null;

function nextRucheToVisit(rucherId) {
  const list = ruches(rucherId).filter(ACTIVE);
  const t = today();
  return list.find(h => lastVisit(h.id)?.date !== t) || list[0];
}

function csvExport(kind) {
  const rows = S.all(kind);
  const keys = [...new Set(rows.flatMap(r => Object.keys(r)))].filter(k => k !== 'id' && k !== 'source');
  const cols = keys.map(k => {
    if (k === 'rucher_id') return [r => nomRucher(r.rucher_id), 'rucher'];
    if (k === 'ruche_id') return [r => nomRuche(r.ruche_id), 'ruche'];
    if (k === 'lot_id') return [r => S.get(r.lot_id)?.numero || '', 'lot'];
    return [k, k];
  });
  download(`${kind}s-${today()}.csv`, toCSV(rows, cols), 'text/csv;charset=utf-8');
}

const actions = {
  'new': (k) => k === 'rucher' ? edit.rucher() : edit[k](),
  rucher: (id) => edit.rucher(id),
  ruche: (id) => edit.ruche(id),
  newRuche: (rid) => edit.ruche(null, rid),
  serie: (rid) => edit.ruchesEnSerie(rid),
  visite: (id) => edit.visite(id),
  visiteRuche: (hid) => { const h = S.get(hid); edit.visite(null, { rucher_id: h.rucher_id, ruche_id: hid, hausses: lastVisit(hid)?.hausses ?? '' }); },
  visiterRucher: (rid) => { const h = nextRucheToVisit(rid); if (h) actions.visiteRuche(h.id); },
  visiteGlobale: (rid) => edit.visite(null, { rucher_id: rid }),
  traitement: (id) => edit.traitement(id),
  traitementRucher: (rid) => edit.traitement(null, { rucher_id: rid }),
  mouvement: (id) => edit.mouvement(id),
  mouvementRuche: (hid) => edit.mouvement(null, { ruche_id: hid }),
  recolte: (id) => edit.recolte(id),
  recolteRucher: (rid) => edit.recolte(null, { rucher_id: rid }),
  lot: (id) => edit.lot(id),
  sortie: (id) => edit.sortie(id),
  sortieLot: (lid) => edit.sortie(null, { lot_id: lid }),
  hygiene: (id) => edit.hygiene(id),
  tache: (id) => edit.tache(id),
  tacheRucher: (rid) => edit.tache(null, { rucher_id: rid }),
  tacheRuche: (hid) => edit.tache(null, { rucher_id: S.get(hid)?.rucher_id, ruche_id: hid }),
  profil: () => openForm({ title: 'Mon exploitation', values: profil(), fields: [
    { k: 'prenom', label: 'Prénom' }, { k: 'nom', label: 'Nom' },
    { k: 'exploitation', label: 'Nom de l’exploitation', wide: true },
    { k: 'adresse', label: 'Adresse de l’exploitation', type: 'textarea' },
    { k: 'napi', label: 'N° NAPI' }, { k: 'siret', label: 'N° SIRET' },
  ], onSave: d => { S.save('profil', d, PROFIL_ID); } }),
  print: () => window.print(),
  csv: (k) => csvExport(k),
  backup: () => download(`sauvegarde-rucher-${today()}.json`, S.exportAll(), 'application/json'),
  syncNow: () => S.sync(),
  signOut: () => S.signOut().then(render),
};

document.addEventListener('click', (e) => {
  const tog = e.target.closest('[data-toggle]');
  if (tog) { S.patch(tog.dataset.toggle, { faite: tog.checked }); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  e.preventDefault();
  const [name, ...rest] = el.dataset.act.split(':');
  const arg = rest.join(':');
  if (actions[name]) actions[name](arg || undefined);
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'reg-year') { registreYear = e.target.value; render(); }
  if (e.target.id === 'restore' && e.target.files[0]) {
    e.target.files[0].text().then(txt => {
      try { const n = S.importAll(txt); toast(`${n} fiche(s) restaurée(s)`); }
      catch { alert('Fichier de sauvegarde illisible.'); }
    });
  }
  // Dans un formulaire : changer de rucher met à jour la liste des ruches
  if (e.target.name === 'rucher_id' && e.target.closest('#modal')) {
    const sel = e.target.closest('form').elements['ruche_id'];
    if (sel && sel.tagName === 'SELECT') {
      const cur = sel.value;
      sel.innerHTML = '<option value="">—</option>' + rucheOpts(e.target.value || undefined).map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('');
    }
  }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id === 'cfg-form') {
    e.preventDefault();
    const f = e.target.elements;
    S.setConfig({ supabaseUrl: f.supabaseUrl.value.trim().replace(/\/$/, ''), supabaseKey: f.supabaseKey.value.trim() });
    toast('Configuration enregistrée');
    await S.sync();
    render();
  }
  if (e.target.id === 'login-form') {
    e.preventDefault();
    const f = e.target.elements;
    try { await S.signIn(f.email.value.trim(), f.password.value); toast('Connecté'); render(); }
    catch (err) { alert('Connexion impossible : ' + (err.message || err)); }
  }
});

// =====================================================================
// Routage
// =====================================================================
function render() {
  const [, name = 'accueil', id] = (location.hash || '#/').split('/');
  const fn = views[name || 'accueil'] || views.accueil;
  view().innerHTML = fn(id);
  document.querySelectorAll('nav a').forEach(a => {
    const target = a.getAttribute('href').split('/')[1];
    const map = { rucher: 'ruchers', ruche: 'ruchers', 'ruche-list': 'ruchers', lot: 'miellerie' };
    a.classList.toggle('active', target === (map[name] || name || 'accueil') || (target === '' && !name));
  });
  updateSyncBadge();
}

function updateSyncBadge() {
  const b = document.getElementById('sync-badge');
  if (!b) return;
  const st = S.syncState;
  b.className = 'sync-badge s-' + st.status;
  b.title = st.message;
  b.textContent = { ok: '●', syncing: '↻', error: '!', offline: '○', auth: '○', local: '○' }[st.status] || '○';
}

let renderQueued = false;
S.onChange(() => {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    // Ne pas redessiner un écran de réglages en cours de saisie
    const active = document.activeElement;
    if (active && view().contains(active) && ['INPUT', 'TEXTAREA'].includes(active.tagName)) { updateSyncBadge(); return; }
    render();
  });
});
window.addEventListener('hashchange', () => { closeModal(); render(); window.scrollTo(0, 0); });

render();
S.sync().catch(() => {});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Accès pour le débogage depuis la console
window.rdb = { S, edit };
