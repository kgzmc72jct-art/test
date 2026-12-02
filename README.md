# Mon carnet de lecture — application de lecture pour iPhone

Application web installable (PWA) : photographiez des passages de vos livres, leur texte est lu automatiquement par l'IA (Claude), et tout est classé par auteur, livre, page et thèmes. Les données sont stockées dans **Supabase** (gratuit) et l'application est hébergée sur **Vercel** (gratuit).

## Où sont les fichiers ?

Depuis Windows, ouvrez l'Explorateur à l'adresse : `\\wsl.localhost\Debian\home\sdba\lecture`

Fichiers : `index.html`, `config.js`, `manifest.webmanifest`, `sw.js`, `supabase-2.118.0.js`, `icon-180.png`, `icon-192.png`, `icon-512.png`, `supabase-setup.sql`, `supabase-mots.sql`, `supabase-livres.sql`, `supabase/functions/lire-texte/index.ts`, `README.md`.

---

## Étape 1 — Créer la base Supabase (≈ 10 min)

1. Créez un compte sur https://supabase.com → **New project**. Choisissez un nom (ex. `lecture`), un mot de passe de base de données (à garder de côté) et la région **Europe (Paris ou Frankfurt)**.
2. Une fois le projet prêt : menu **SQL Editor** → **New query** → collez tout le contenu de `supabase-setup.sql` → **Run**. Cela crée la table, l'espace photos privé et les règles de sécurité.
3. Menu **Authentication → Users** → **Add user → Create new user** : votre e-mail + un mot de passe, et cochez **Auto Confirm User**. C'est le compte avec lequel vous vous connecterez dans l'app.
4. Menu **Authentication → Sign In / Providers** (ou *Settings*) : laissez **« Allow new users to sign up »** désactivé si l'app est pour vous seul(e), ou activez-le pour ouvrir les inscriptions (voir « Plusieurs utilisateurs »).
5. Menu **Project Settings → API** (ou *API Keys*) : copiez
   - l'**URL du projet** (`https://xxxx.supabase.co`)
   - la clé **anon** ou **publishable** (`sb_publishable_…`).

   ⛔ Ne copiez jamais la clé *service_role* / *secret*.
6. Ouvrez `config.js` (avec le Bloc-notes) et remplacez les deux valeurs `VOTRE-…`.

### Ce qu'offre le forfait gratuit (vérifié sur supabase.com/pricing, novembre 2026)
- 1 Go pour les photos → environ **2 000 à 3 000 extraits** (une photo réduite + sa miniature ≈ 300 à 450 Ko).
- 500 Mo de base de données (largement suffisant pour le texte).
- **Le projet est mis en pause après 1 semaine sans utilisation.** Vos données ne sont pas perdues : il suffit de se connecter sur supabase.com et de cliquer sur **Restore project**. Utiliser l'app au moins une fois par semaine évite la pause.
- **Pas de sauvegarde automatique** : utilisez ⚙︎ → *Préparer une sauvegarde* de temps en temps.

## Étape 1 bis — Activer la lecture du texte par l'IA (≈ 10 min)

La lecture des photos est faite par **Claude Sonnet 5.5** (Anthropic), environ **1 centime par photo**.

1. Créez un compte sur https://console.anthropic.com.
2. **Billing** → ajoutez un crédit prépayé (5 $ suffisent pour environ 400 photos). Conseil : dans **Limits**, fixez une limite de dépense mensuelle.
3. **API Keys** → **Create Key** → copiez la clé (`sk-ant-…`). Elle ne s'affiche qu'une fois.
   ⛔ Ne la mettez **jamais** dans `config.js` ni sur GitHub : elle va uniquement dans Supabase (étape 5).
4. Dans Supabase : menu **Edge Functions** → **Deploy a new function** → **Via Editor**.
   - Nom de la fonction : `lire-texte` (exactement).
   - Remplacez le code d'exemple par tout le contenu du fichier `supabase/functions/lire-texte/index.ts`.
   - **Deploy**. Laissez l'option *Verify JWT* activée.
5. Menu **Edge Functions → Secrets** (ou *Manage secrets*) → ajoutez :
   - Nom : `ANTHROPIC_API_KEY`
   - Valeur : la clé copiée à l'étape 3.

Seuls les utilisateurs connectés à votre app peuvent utiliser cette fonction, donc votre crédit.

## Étape 2 — Tester sur l'ordinateur (facultatif)

```bash
cd /home/sdba/lecture && python3 -m http.server 8000
```
Ouvrez http://localhost:8000 dans Edge ou Chrome sous Windows, connectez-vous et ajoutez un extrait.

## Étape 3 — Publier sur Vercel (≈ 10 min)

1. Créez un compte sur https://github.com → **New repository** → nom `lecture` → choisissez **Private** → *Create repository*.
2. **uploading an existing file** → glissez tous les fichiers du dossier → *Commit changes*.
3. Créez un compte sur https://vercel.com avec **« Continue with GitHub »**.
4. **Add New… → Project** → choisissez le dépôt `lecture` → **Import**.
5. *Framework Preset* : **Other**. Ne remplissez ni *Build Command* ni *Output Directory*. → **Deploy**.
6. Vercel vous donne une adresse du type `https://lecture-xxxx.vercel.app`.
7. Sur l'iPhone : ouvrez cette adresse dans **Safari** → **Partager** → **Sur l'écran d'accueil**.

> Le dépôt GitHub contient seulement le code et la clé publique : vos photos et textes sont dans Supabase, protégés par votre mot de passe.

## Utilisation

- **+** : prendre ou choisir une photo. Le texte est **lu automatiquement par l'IA** (quelques secondes), et le numéro de page aussi s'il est visible. Relisez et corrigez si besoin.
- Pour ne garder **qu'un passage** d'une page, soulignez-le ou encadrez-le au crayon avant la photo : seule cette partie sera transcrite.
- Plusieurs photos d'un coup : chaque photo devient un extrait avec son propre texte.
- **✨ Lire le texte** : relance la lecture (aussi pour les extraits déjà enregistrés, via « Modifier »).
- **Thèmes (tags)** : saisis à la main, pour les extraits comme pour les livres ; les thèmes déjà utilisés sont proposés sous le champ (un toucher les ajoute). L'IA n'intervient pas.
- **📋 Coller** : ajoute un texte copié ailleurs (par exemple avec « Texte en direct » de l'app Photos).
- La recherche porte aussi sur le texte des extraits.

### Mots de vocabulaire

- En haut, choisissez l'onglet **🔤 Mots**, puis **+** : notez le mot et la phrase du livre où vous l'avez rencontré (le contexte). Auteur et livre sont pré-remplis avec votre dernière saisie.
- **L'IA écrit la définition et indique la langue** du mot dès que vous quittez le champ de la phrase (définition du sens *dans cette phrase*). Relisez et corrigez si besoin. **✨ Définir** relance la recherche. Coût : bien moins d'un centime par mot.
- Affichage **A → Z** (par lettre), **Par livre**, **Par langue** ou **Récents**. La recherche porte sur le mot, la définition, le contexte, le livre…
- Dans la fiche d'un mot, il est mis en valeur dans sa phrase. **Copier** / **Partager** envoient le mot, sa définition, la phrase et la référence du livre.
- Si le mot est déjà dans votre liste, l'app vous le signale avant de l'ajouter.
- Les mots sont inclus dans la sauvegarde (⚙︎).

## Plusieurs utilisateurs

Chaque personne a sa propre base d'extraits et de mots : elle ne voit que ses données.

**Inscriptions ouvertes** : n'importe qui ayant l'adresse de l'app peut créer son compte (lien « Créer un compte » sur l'écran de connexion). Pour cela, dans Supabase :
1. **Authentication → Sign In / Providers** : activez **« Allow new users to sign up »**.
2. **Confirm email** (même page, rubrique *Email*) :
   - **désactivé** (le plus simple) : le compte est utilisable tout de suite ;
   - **activé** : la personne reçoit un e-mail et doit toucher le lien avant de se connecter. Dans ce cas, allez dans **Authentication → URL Configuration** et mettez l'adresse Vercel de l'app (`https://lecture-xxxx.vercel.app`) dans **Site URL**. ⚠️ Le service d'e-mail gratuit de Supabase n'envoie que quelques e-mails par heure.

**Mot de passe oublié** : sur l'écran de connexion, la personne tape son e-mail puis touche « Mot de passe oublié ? ». Elle reçoit un lien qui ouvre l'app pour choisir un nouveau mot de passe. Pour que le lien ramène bien à l'app : **Authentication → URL Configuration** → **Site URL** = l'adresse Vercel de l'app, et ajoutez-la aussi dans **Redirect URLs**. Un mot de passe peut aussi être changé dans ⚙︎ → **Changer mon mot de passe**.

Pour inviter quelqu'un, envoyez-lui simplement l'adresse de l'app. Au premier lancement, un guide explique comment utiliser l'application (il reste accessible dans ⚙︎ → **Revoir le guide**).

Vous pouvez toujours créer un compte à la main : **Authentication → Users → Add user → Create new user** → e-mail + mot de passe, cochez **Auto Confirm User**.

⚠️ La lecture des photos et les définitions par l'IA sont payées par **votre** crédit Anthropic, et tous les comptes partagent le 1 Go de photos gratuit de Supabase.

### Compte administrateur (voir tous les comptes, en lecture seule)

1. Ouvrez `supabase-admin.sql`, remplacez `votre-email@exemple.fr` (en bas du fichier) par l'e-mail de **votre** compte dans l'app.
2. Supabase → **SQL Editor → New query** → collez tout le fichier → **Run**. La dernière ligne du résultat doit afficher votre e-mail.
3. Dans l'app : **⚙︎** → rubrique **Administrateur** → touchez un compte pour voir ses extraits et ses mots. Un bandeau « 👁 Compte de … (lecture seule) » s'affiche ; **Mon compte** pour revenir.

Vous pouvez consulter et faire une sauvegarde d'un autre compte, mais pas le modifier ni le supprimer. Prévenez vos utilisateurs que vous pouvez lire leurs extraits et leurs notes.

Pour retirer le rôle : `delete from public.admins;` dans le SQL Editor.

## Internet est-il nécessaire ?

- **Ajouter, modifier, supprimer** un extrait : oui (l'enregistrement se fait dans Supabase).
- **Consulter** les extraits déjà ouverts sur le téléphone : possible hors connexion (copie locale), en lecture seule.
- **Lecture du texte par l'IA** : oui.

## Mettre à jour l'app

> **Décembre 2026 — pays des livres** (un ou plusieurs par livre, classement « Par pays » dans l'onglet Livres) : exécutez **à nouveau** `supabase-livres.sql` dans le SQL Editor (il ajoute le pays des livres, sans rien effacer), puis renvoyez `index.html`, `sw.js`, `README.md` et `supabase-livres.sql` sur GitHub.

> **Décembre 2026 — jeu « Mot manquant »** (compléter une phrase d'un extrait par son dernier mot, parmi 4) : exécutez de nouveau `supabase-jeux.sql` dans le SQL Editor de Supabase (il autorise le nouveau jeu, sans rien effacer), puis renvoyez `index.html`, `sw.js`, `README.md` et `supabase-jeux.sql` sur GitHub.

> **Décembre 2026 — jeu « Quel mot ? »** (retrouver un mot à partir de sa définition) : exécutez de nouveau `supabase-jeux.sql` dans le SQL Editor de Supabase (il autorise le nouveau jeu, sans rien effacer), puis renvoyez `index.html`, `sw.js`, `README.md` et `supabase-jeux.sql` sur GitHub.

> **Novembre 2026 — thèmes des livres, sans IA** : exécutez **à nouveau** `supabase-livres.sql` dans le SQL Editor (il ajoute les thèmes des livres, sans rien effacer), puis renvoyez `index.html`, `sw.js`, `README.md` et `supabase-livres.sql` sur GitHub. Les thèmes des extraits ne sont plus proposés par l'IA.

> **Novembre 2026 — application plus fiable** : renvoyez `index.html`, `sw.js`, `README.md` et le **nouveau fichier `supabase-2.118.0.js`** sur GitHub (les quatre ensemble : sans `supabase-2.118.0.js`, l'app ne démarre plus). Puis redéployez la fonction `lire-texte` (Supabase → Edge Functions → `lire-texte` → *Code* → collez le nouveau `supabase/functions/lire-texte/index.ts` → *Deploy*).
> Ce qui change : l'app n'attend plus indéfiniment une connexion lente (délai maximum, message clair), démarre hors connexion, garde la saisie d'un extrait ou d'un mot si l'iPhone ferme l'app (texte seulement, pas les photos), ne crée plus de doublons quand on réessaie un enregistrement de plusieurs photos, et redemande la connexion quand la session a expiré sans effacer vos données.

> **Novembre 2026 — recto et verso des livres** : exécutez **à nouveau** `supabase-livres.sql` dans le SQL Editor (il ajoute la 4e de couverture, sans rien effacer), puis renvoyez `index.html`, `sw.js`, `README.md` et `supabase-livres.sql` sur GitHub. Dans « Modifier le livre » : 📷 Recto (couverture) et 📷 Verso (4e de couverture).

> **Novembre 2026 — couverture, note et avis des livres** : exécutez **à nouveau** `supabase-livres.sql` dans le SQL Editor (il ajoute la photo de couverture, sans rien effacer), puis renvoyez `index.html`, `sw.js`, `README.md` et `supabase-livres.sql` sur GitHub. Sur la fiche d'un livre : touchez les étoiles pour le noter, « ✍️ Donner mon avis » pour écrire votre avis, et « Modifier le livre » → « 📷 Photo de la couverture ».

> **Novembre 2026 — bibliothèque : écrivains et livres** : dans Supabase → **SQL Editor** → **New query**, collez tout le contenu de `supabase-livres.sql` → **Run** (sans risque, rien n'est effacé). Si vous avez un compte administrateur, exécutez aussi à nouveau `supabase-admin.sql`. Puis renvoyez `index.html`, `sw.js`, `README.md`, `supabase-livres.sql` et `supabase-admin.sql` sur GitHub.
> Au premier lancement, l'app range automatiquement vos extraits et vos mots par écrivain et par livre (« Victor Hugo » et « Hugo, Victor » = même écrivain ; les bios validées sont conservées). Les livres créés ainsi sont marqués **Lu** si la lecture date de plus de 2 mois, sinon **En cours** : corrigez-les dans l'onglet 📚 Livres.
> Nouveau : onglet **📚 Livres** (à lire / en cours / lus, année de parution, note sur 5, avis), fiche de chaque livre et de chaque écrivain (touchez le titre ou l'auteur d'un extrait), correction d'un nom ou d'un titre une seule fois pour tous les extraits et mots, et réunion de deux fiches écrites différemment.

> **Novembre 2026 — extrait sur plusieurs pages** : renvoyez `index.html` et `sw.js` sur GitHub. Puis, de préférence, redéployez la fonction `lire-texte` (Supabase → Edge Functions → `lire-texte` → *Code* → collez le nouveau contenu de `supabase/functions/lire-texte/index.ts` → *Deploy*) : l'IA recolle mieux les phrases coupées entre deux pages et indique « 42-43 ». Utilisation : prenez une photo par page, puis cochez « Ces photos forment un seul extrait ».

> **Novembre 2026 — nouveau look « Sombre & néon »** : renvoyez `index.html`, `sw.js`, `manifest.webmanifest` et les 3 icônes `icon-*.png` sur GitHub. Pour voir la nouvelle icône sur l'iPhone, supprimez l'app de l'écran d'accueil puis réinstallez-la (Safari → Partager → Sur l'écran d'accueil) : vos données ne sont pas touchées.

> **Novembre 2026 — compte administrateur** : exécutez `supabase-admin.sql` (voir « Compte administrateur » ci-dessus), puis renvoyez `index.html`, `sw.js`, `README.md` et `supabase-admin.sql` sur GitHub.

> **Novembre 2026 — définition et langue par l'IA** : exécutez à nouveau `supabase-mots.sql` dans le SQL Editor (il ajoute la colonne « langue », sans rien effacer), redéployez la fonction `lire-texte` avec le nouveau `supabase/functions/lire-texte/index.ts`, puis renvoyez les fichiers sur GitHub.

> **Novembre 2026 — liste de mots** : dans Supabase → **SQL Editor** → **New query**, collez tout le contenu de `supabase-mots.sql` → **Run** (une seule fois ; vos extraits ne sont pas touchés). Puis renvoyez `index.html`, `sw.js`, `README.md`, `supabase-setup.sql` et `supabase-mots.sql` sur GitHub.

> **Novembre 2026 — rapport mensuel** (⚙︎ → 📊 Rapport mensuel) : exécutez de nouveau `supabase-bios.sql` dans le SQL Editor (il ajoute la date d'ajout des bios, sans rien effacer), puis renvoyez `index.html` et `sw.js` sur GitHub.

> **Novembre 2026 — jeu « Quel auteur ? »** : exécutez de nouveau `supabase-jeux.sql` dans le SQL Editor de Supabase (il autorise le nouveau jeu, sans rien effacer), puis renvoyez `index.html` et `sw.js` sur GitHub.

> **Novembre 2026 — score des jeux** : exécutez `supabase-jeux.sql` dans le SQL Editor de Supabase (il crée la table « jeux », sans rien effacer), puis renvoyez `index.html` et `sw.js` sur GitHub. Chaque jeu se joue 5 fois par jour ; +3 points par bonne réponse, −3 par erreur ; le score total est conservé dans Supabase.

> **Novembre 2026 — mot de passe oublié** : dans Supabase, **Authentication → URL Configuration** : Site URL et Redirect URLs = adresse Vercel de l'app. Puis renvoyez `index.html`, `sw.js` et `README.md` sur GitHub.

> **Novembre 2026 — inscriptions ouvertes et guide de bienvenue** : réglez Supabase comme indiqué dans « Plusieurs utilisateurs » (activer les inscriptions), puis renvoyez `index.html`, `sw.js` et `README.md` sur GitHub.

> **Novembre 2026 — validation des bios d'auteurs** : exécutez `supabase-bios.sql` dans le SQL Editor de Supabase (il crée la table « bios », sans rien effacer), puis renvoyez `index.html` et `sw.js` sur GitHub.

> **Novembre 2026 — bio de l'auteur et noms en majuscules** : redéployez la fonction `lire-texte` (Supabase → Edge Functions → `lire-texte` → *Code* → collez le nouveau contenu de `supabase/functions/lire-texte/index.ts` → *Deploy*), puis renvoyez `index.html` et `sw.js` sur GitHub.

> **Novembre 2026 — suggestion de tags** : redéployez la fonction `lire-texte` (Supabase → Edge Functions → `lire-texte` → *Code* → collez le nouveau contenu de `supabase/functions/lire-texte/index.ts` → *Deploy*), puis renvoyez `index.html` et `sw.js` sur GitHub.

Après une modification, changez `VERSION` dans `sw.js` (ex. `extraits-v5`) et renvoyez les fichiers sur GitHub : Vercel republie automatiquement.
