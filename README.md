# Rucher des Baous

Application web de suivi pour l'exploitation : **cahier de rucher** (registre d'élevage) et **cahier de miellerie** (lots, traçabilité, hygiène, stock), avec un agenda de rappels.

Elle s'utilise sur téléphone (au rucher, même sans réseau) et sur ordinateur. Les données se synchronisent entre les appareils.

## Ce que fait l'appli

| Écran | Contenu |
|---|---|
| **Accueil** | Boutons de saisie rapide, chiffres clés (ruches actives, kg extraits, stock de pots, orphelines), tâches des 14 prochains jours, traitements en cours, ruchers non visités depuis 3 semaines |
| **Ruchers** | Liste des ruchers. Dans un rucher : grille des ruches (une case par ruche), **visite ruche par ruche** avec le bouton « Suivante → », visite globale, traitement, récolte. Ajout de ruches en série (ex. de 1 à 40). Mouvements de colonies : achat, vente, essaim, division, transhumance, mortalité |
| **Agenda** | Tâches en retard, à venir (par mois) et faites. Rappels créés automatiquement : date « à revoir » d'une visite, fin d'un traitement |
| **Miellerie** | Récoltes pas encore extraites, **lots** (numérotés 2026-001, 2026-002…), humidité, mise en pot, DDM, stock par format, sorties (ventes, marchés, dons), cahier d'hygiène |
| **Registres** | Registre d'élevage et cahier de miellerie par année, **imprimable / PDF**, et exports CSV pour Excel. L'en-tête reprend l'identification de l'exploitation (nom, adresse, NAPI, SIRET). Le cahier de miellerie suit le modèle courant : tableau **Récolte** (date, produit, zone, quantité, conditionnement utilisé) et tableau **Conditionnement** (date, n° de lot, quantité, type d'emballage, DDM/DLUO). Miel et autres produits de la ruche (pollen, propolis, cire…). À conserver au moins 5 ans |
| **Réglages** | Synchronisation, sauvegarde et restauration |

Quelques automatismes :
- Une visite « Orpheline » passe la ruche en orpheline ; une visite suivante avec « Reine vue » ou « Œufs vus » la remet en active.
- Une transhumance déplace la ruche ; une mortalité ou une vente la retire des ruches actives.
- Un lot rassemble les récoltes extraites. La fiche du lot montre les ruchers d'origine et les traitements appliqués avant extraction : c'est la traçabilité.

## Structure du dépôt

```
app/                 l'application (HTML/CSS/JS, sans étape de compilation)
  index.html
  config.js          paramètres Supabase (facultatif)
  js/app.js          écrans et règles métier
  js/store.js        stockage hors-ligne + synchronisation
  js/ui.js           formulaires, dates, exports
  sw.js              fonctionnement hors-ligne
supabase/schema.sql  base de données à créer une fois
```

Le dossier racine reste libre pour le **site public** du rucher.

## Mise en route

### 1. Essayer tout de suite (sans synchro)

```bash
cd app && python3 -m http.server 8000
```

Ouvrir ensuite http://localhost:8000. Les données restent dans le navigateur de cet appareil.

### 2. Activer la synchronisation téléphone ⇄ ordinateur (gratuit)

1. Créer un compte et un projet sur https://supabase.com (offre gratuite).
2. Dans le projet, aller dans **SQL Editor → New query**, coller le contenu de `supabase/schema.sql`, puis cliquer sur **Run**.
3. Aller dans **Authentication → Users → Add user** et créer un compte (e-mail + mot de passe) pour chaque personne qui saisit.
   Dans **Authentication → Providers → Email**, désactiver « Allow new users to sign up » : seules les personnes que vous créez auront accès.
4. Aller dans **Project Settings → API** et copier l'**URL** et la clé **anon public**. Les coller dans `app/config.js`, ou bien dans l'écran Réglages de l'appli.
5. Dans l'appli : **Réglages → Se connecter**.

### 3. Mettre l'appli en ligne

L'appli est un simple dossier de fichiers statiques. Hébergeurs gratuits possibles :
- **Netlify** ou **Cloudflare Pages** : connecter le dépôt GitHub et indiquer `app` comme dossier de publication ;
- **GitHub Pages**.

Sur le téléphone, ouvrir l'adresse puis faire « Ajouter à l'écran d'accueil ». L'appli s'ouvre alors comme une application et fonctionne hors-ligne.

## Sauvegardes

Dans **Réglages → Télécharger une sauvegarde**, on obtient un fichier JSON contenant toutes les données. Une sauvegarde par mois est conseillée.

## Pistes pour la suite

- Étiquettes de pots (n° de lot, DDM, poids) à imprimer
- Photos jointes aux visites
- Calendrier visuel, statistiques de production par rucher et par année
- Site public : présentation, miels disponibles (à partir du stock), points de vente
