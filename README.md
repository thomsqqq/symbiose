# Symbiose

Interface d'un exécuteur de scripts pour **Sober**, le client Roblox sous Linux.

Ce dépôt contient **uniquement l'interface**. Elle est complète et fonctionne, mais aucun script ne part encore vers Sober : tout ce qui touche à l'exécution est simulé. Ce document sert de passation : où en est le projet, ce qui reste à faire, et les règles à respecter.

État au 6 décembre 2026.

## Où on en est

| Partie | État |
| --- | --- |
| Interface (éditeur, Script Hub, réglages, thèmes) | Faite, vérifiée dans la fenêtre native sous Windows |
| Exécution, attachement, liste des clients, console | **Simulés** dans `src/lib/actions.ts` et `src/lib/store.ts` |
| Fichiers de scripts | Gardés dans le stockage de la webview (`localStorage`), **pas sur le disque** |
| Serveur MCP (réglage « AI connector ») | Interface seule, **rien n'écoute** sur le port |
| Essai sous Linux / WebKitGTK | **Jamais fait** |
| Mise à jour automatique | Abandonnée pour l'instant, à la demande du propriétaire |

Tout a été développé sous Windows (WebView2). La cible est Linux (WebKitGTK). Le premier lancement sous Linux est la prochaine étape, et il faut s'attendre à des écarts.

## Lancer le projet sous Linux

Prérequis : Node 20 ou plus, Rust stable, et les bibliothèques système de Tauri 2.

Debian / Ubuntu :

```sh
sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
```

Arch :

```sh
sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file openssl libappindicator-gtk3 librsvg xdotool
```

Fedora :

```sh
sudo dnf install webkit2gtk4.1-devel openssl-devel curl wget file libappindicator-gtk3-devel librsvg2-devel libxdo-devel
```

Ces listes viennent de la documentation de Tauri 2 ; à revérifier sur https://tauri.app/start/prerequisites/ si un paquet a changé de nom.

Récupérer le projet et le lancer :

```sh
git clone https://github.com/thomsqqq/symbiose.git
cd symbiose
npm install
npm run tauri dev
```

La première compilation Rust prend plusieurs minutes ; les suivantes sont rapides.

Réinstaller ensuite les deux skills du frontend (voir « Skills utilisées pour le frontend ») :

```sh
npx skills@latest add emilkowalski/skills
npx skills@latest add heydamir/unslop
```

Construire les paquets (deb, rpm, AppImage) :

```sh
npm run tauri build
```

Le dépôt ne contient ni `node_modules/`, ni `dist/`, ni `src-tauri/target/` : ils sont recréés par les commandes ci-dessus.

## À vérifier en premier sous Linux

Ces points n'ont jamais tourné sous WebKitGTK :

- **Fenêtre sans cadre** : déplacement par la barre de titre, boutons réduire / agrandir / fermer, redimensionnement par les bords.
- **Fenêtre transparente** (`transparent: true` dans `tauri.conf.json`) : elle sert à l'option « See-through window » du thème Glass. Sans compositeur, le fond doit rester opaque et sombre, pas noir cassé.
- **Thème Glass** : le flou (`backdrop-filter`) est désactivé par défaut car coûteux ; vérifier qu'il s'affiche quand on l'active.
- **Glisser-déposer** : déposer un `.luau` depuis le gestionnaire de fichiers, et déplacer un script entre dossiers. `dragDropEnabled` est à `false` exprès, pour que le glisser-déposer HTML fonctionne.
- **Sélecteur de couleur** (`<input type="color">`) et sélecteur de fichiers.
- **Polices** : Inter et JetBrains Mono sont embarquées, rien ne vient d'un CDN.
- **Notifications** : jamais déclenchées pour de vrai (il faut un événement du backend avec la fenêtre en arrière-plan).
- **Avatars Roblox** : passent par le plugin HTTP de Tauri, limité à `thumbnails.roblox.com`.

## Ce qui reste à faire

Dans l'ordre conseillé :

1. **Lancer sous Linux** et corriger ce qui casse.
2. **Brancher le backend** sur une seule action d'abord (Execute), puis le reste. Tout passe par `src/lib/actions.ts`.
3. **Vrais fichiers** : lire et écrire les scripts dans un dossier du disque au lieu de `localStorage`.
4. **États réels** que l'interface ne gère pas encore : Sober absent, échec d'attachement (et pourquoi), Sober mis à jour et devenu incompatible, client qui plante (appeler `clientCrashed(pid)`).
5. **Serveur MCP** côté Rust, sur le port choisi dans les réglages.
6. **Paquet Flatpak** en plus de deb / rpm / AppImage.

Sober tourne en Flatpak (`org.vinegarhq.Sober`), donc dans un bac à sable : l'accès à son processus et à ses fichiers est le premier point à valider côté backend.

## Arborescence

```
symbiose/
├── index.html
├── package.json              dépendances et scripts npm
├── vite.config.ts            port 1420, cible WebKitGTK
├── docs/
│   ├── references/           les 3 captures qui définissent le design (lucid, real, lynx)
│   ├── screenshots/          captures de l'état actuel
│   └── scriptblox-api.md     documentation de l'API utilisée par le Script Hub
├── src/
│   ├── main.tsx
│   ├── App.tsx               coquille : thème, raccourcis globaux, dépôt de fichiers, taille de fenêtre
│   ├── index.css             jetons du design, les 8 thèmes, échelles à respecter (lire l'en-tête)
│   ├── components/
│   │   ├── Titlebar.tsx      logo, navigation, boutons de fenêtre
│   │   ├── Explorer.tsx      arbre des scripts, clic droit, renommage, glisser, redimension
│   │   ├── EditorPane.tsx    onglets, barre d'outils, vue partagée
│   │   ├── CodeEditor.tsx    CodeMirror : thème, recherche, minimap, erreurs soulignées, format
│   │   ├── EditorTools.tsx   historique des versions, file d'exécution, dialogue d'arguments
│   │   ├── Clients.tsx       pastille « attached » et popover des clients
│   │   ├── Console.tsx       sortie virtualisée, filtres, recherche, redimension
│   │   ├── ScriptHubView.tsx catalogue ScriptBlox, détail, favoris, historique
│   │   ├── SettingsView.tsx  thèmes, accent, Glass, exécution, connecteur IA, raccourcis
│   │   └── ui.tsx            composants partagés, `useSnap`, dialogue de confirmation
│   └── lib/
│       ├── store.ts          tout l'état (zustand) et sa sauvegarde
│       ├── actions.ts        LA COUTURE AVEC LE BACKEND : execute, attach, stop, save...
│       ├── data.ts           types et données de démonstration
│       ├── luau.ts           coloration Luau, complétion, extraits, formateur
│       ├── scriptblox.ts     appels à l'API ScriptBlox, cache, favoris et historique
│       ├── avatars.ts        têtes d'avatar Roblox
│       └── shortcuts.ts      raccourcis par défaut et lecture des touches
└── src-tauri/
    ├── tauri.conf.json       fenêtre (sans cadre, sans ombre, transparente), CSP, cibles de paquet
    ├── capabilities/         permissions : fenêtre, HTTP limité, notifications
    ├── Cargo.toml
    └── src/main.rs           coquille Rust sans commande : c'est ici que le backend s'ajoute
```

## Brancher le backend

Toute l'interface appelle les fonctions de `src/lib/actions.ts`. Aujourd'hui elles ne font que modifier l'état local. Pour brancher l'exécuteur, remplacer leur corps par des appels `invoke` vers des commandes Tauri déclarées dans `src-tauri/src/main.rs`.

| Fonction | Ce qu'elle doit faire pour de vrai |
| --- | --- |
| `runSource(name, source, pids?)` | Envoyer `source` aux clients donnés, ou à tous les clients cochés |
| `attach(pid)` | S'attacher à une instance Sober, puis lancer les scripts marqués « Run on attach » |
| `stopAll()` | Arrêter tout ce qui tourne sur les clients cochés |
| `clientCrashed(pid)` | À appeler par le backend quand une instance meurt |
| `save(id)` | Écrire le script sur le disque |

Et dans `src/lib/store.ts` :

- `clients` : remplacer la liste de démonstration par les instances Sober réelles. Chaque client a besoin de `pid`, `userId` (pour l'avatar), `displayName`, `username`, `game`, `placeId`.
- `log(level, text, pid?)` : à appeler pour chaque ligne venant d'un client. Un message qui commence par `nom:ligne:` devient cliquable et souligne la ligne dans l'éditeur.
- `detachClient`, `killAllClients` : idem, à relier.

Le réglage `mcpEnabled` / `mcpPort` est lu par personne pour l'instant.

## Fonctionnalités en place

- **Éditeur** : onglets déplaçables, vue partagée, coloration et complétion Luau, extraits, recherche (Ctrl+F), minimap, formatage, erreurs soulignées, historique des versions.
- **Explorer** : dossiers, clic droit (ouvrir, renommer, déplacer, supprimer avec annulation), glisser entre dossiers, redimensionnable et repliable.
- **Exécution** : sur tous les clients cochés ou un seul, file d'exécution, arguments (`local speed = 60 --@arg`), exécution à l'attachement par script, bouton Stop.
- **Console** : liste virtualisée (5 000 lignes max), filtres par niveau et par client, recherche, saut à la ligne d'une erreur, redimensionnable.
- **Script Hub** : ScriptBlox (derniers, tendances, recherche, filtres, tri), détail, favoris, historique.
- **Réglages** : 8 thèmes, couleur d'accent, options Glass, raccourcis configurables, connecteur IA.
- **Session** : scripts, onglets, disposition et taille de fenêtre restaurés au redémarrage.

## Skills utilisées pour le frontend

Seules deux sources de skills sont autorisées sur ce projet. Le propriétaire a fait retirer toutes les autres ; ne pas en installer de nouvelles.

```sh
npx skills@latest add emilkowalski/skills
npx skills@latest add heydamir/unslop
```

Elles s'installent dans `.claude/skills/` du dossier où la commande est lancée.

### unslop (heydamir/unslop)

Sert à éviter tout ce qui donne à une interface un air « généré par IA ». C'est le garde-fou principal du projet. Ce qui en a été appliqué ici :

- **Ordre de travail** : espacement, couleur, icônes, textes, typographie, disposition, détails, visuels, mouvement.
- **Grille de 4 px** pour toutes les marges, tous les espacements et toutes les hauteurs. Même élément, même taille.
- **Une seule rampe de neutres**, trois rôles de texte (principal, secondaire, discret), **un seul accent** utilisé rarement.
- **Chrome silencieux** : pas de dégradés de teinte, pas de lueurs, pas d'ombres colorées, pas de texte en dégradé. En thème sombre, la profondeur vient des paliers de surface et des filets, pas des ombres.
- **Icônes** : un seul jeu (lucide), une taille, un trait, de la couleur du texte. Aucun emoji.
- **Textes** : courts, casse de phrase, sans point final sur les libellés, sans point d'exclamation, sans majuscules espacées. Les données de démonstration sont plausibles.
- **Rayons imbriqués** : le rayon intérieur vaut le rayon extérieur moins l'espace entre les deux.
- **Compteurs et méta-données** en texte discret, pas en pastilles colorées. Raccourcis clavier en petites touches.
- **Bouton principal** en blanc cassé avec texte sombre plutôt qu'en couleur.

Son fichier `references/tokens.md` donne les valeurs de départ (rampes, échelle de texte, rayons, durées).

### Le lot emilkowalski/skills

Une vingtaine de skills sur le détail d'interaction. Celles qui ont réellement servi :

- **emil-design-eng** : la base. Retour de pression sur les boutons (`scale(0.97)`), popovers qui s'ouvrent depuis leur déclencheur (`transform-origin`), jamais d'animation depuis `scale(0)`, jamais `transition: all`, sortie plus rapide que l'entrée, aucune animation sur une action clavier, durées sous 300 ms.
- **pick-ui-library** : le choix des bibliothèques. Base UI pour les primitives accessibles, Sonner pour les toasts, dnd-kit pour le glisser-déposer, Virtuoso pour la virtualisation, zustand pour l'état, clsx pour les classes.
- **gestures** : capture du pointeur pendant un glisser (poignées de la console et de l'Explorer).
- **animation-performance** : n'animer que `transform` et `opacity`.

Les autres (`animate`, `choreograph`, `review-animations`, `break-ui`, `fix-layout-shift`...) sont disponibles pour une passe de finition, mais n'ont pas été déroulées en entier.

## Direction artistique

### Les références

`docs/references/` contient les trois captures fournies par le propriétaire. **Elles font autorité** : il veut ce langage visuel reproduit, pas réinterprété. Ce que chacune a donné :

- **Lucid** (`lucid.png`) : la structure d'ensemble. Panneaux flottants à coins arrondis sur un fond presque noir, navigation segmentée centrée dans la barre de titre, arbre de l'Explorer, console avec horodatage, pastille « attached » et son popover de clients.
- **Real** (`real.png`) : la barre d'outils de l'éditeur (Execute, Clear, Open, Save, Copy en boutons discrets) et la minimap.
- **Lynx** (`lynx.png`) : les onglets de fichiers. Sa neige et son image de fond ont été écartées : c'est de la décoration.

### Caractère

Calme, exact, nocturne. Un outil qu'on garde ouvert des heures : le code et la console portent la couleur, le reste s'efface. Chaque élément doit avoir une fonction ; rien n'est ajouté pour « faire riche ».

### Couleur (thème par défaut)

| Rôle | Valeur |
| --- | --- |
| Fond de fenêtre | `#08080a` |
| Barre de titre | `#0c0c0e` |
| Panneaux | `#0e0e11` |
| Surface relevée (champs, ligne active, survol) | `#17171b` |
| Surface relevée 2 (segment actif) | `#212126` |
| Popovers et menus | `#111114` |
| Filets | blanc à 6 %, 10 % pour les plus marqués |
| Texte principal / secondaire / discret | `#ededef` / `#a4a4ad` / `#74747e` |
| Accent | `#4c8dff` |
| Succès / avertissement / erreur / info | `#45b97c` / `#d6a243` / `#e5595e` / `#7fb0ff` |

L'accent ne sert qu'à quatre choses : le fichier actif, les cases cochées, la sélection de texte, les mots-clés du code. Les couleurs sémantiques ne servent qu'à porter un sens (niveaux de la console, états d'un script).

Les sept autres thèmes (Glass, Purple, Midnight, Emerald, Rose, Amber, Light) ne font que redéfinir ces jetons dans `src/index.css`. Aucun composant ne connaît le thème actif. La couleur d'accent peut être remplacée par l'utilisateur.

### Typographie

- **Inter** (variable) pour l'interface, **JetBrains Mono** (variable) pour le code, les horodatages et les touches. Les deux sont embarquées.
- Deux tailles : **13 px** pour le contenu et les libellés, **12 px** pour le secondaire. 14 px pour le seul nom « Symbiose ».
- Graisses 400, 500 et 600. La hiérarchie vient de la couleur et de la taille, pas du gras.
- Chiffres tabulaires partout où un nombre peut changer.

### Espacement et tailles

- Grille de 4 px. Marge de fenêtre 12, espace entre panneaux 8.
- Barre de titre 48 (plus 1 de bordure). Contrôles de **28 ou 32** de haut. Lignes de **32** (arbre, menus) ou **56** (clients, scripts du Hub, réglages).
- Rayons : **12** panneaux et popovers, **8** contrôles et lignes, **6** éléments imbriqués, **4** cases à cocher.
- Icônes lucide de **14 px**, trait 1,75 ; 12 px pour les chevrons et les croix.
- Un contrôle segmenté fait 32 de haut : conteneur de rayon 8, marge intérieure 2, segments de 28 et de rayon 6.

### Précision

**Aucun bord ne doit tomber sur un demi-pixel**, sinon les filets paraissent flous. Deux pièges connus :

- Un contrôle dont la largeur dépend de son texte a une largeur fractionnaire. Il passe par `useSnap` (`src/components/ui.tsx`), qui l'arrondit à un nombre pair de pixels.
- Une ligne avec bordure basse doit faire 1 px de plus (41 au lieu de 40), sinon son contenu de 39 px centre les boutons de 28 px sur un demi-pixel.

La mesure se fait en parcourant tous les éléments de chaque vue et en cherchant ceux dont la position ou la taille n'est pas entière.

### Mouvement

- Survol : simple changement de couleur ou de surface, 100 à 120 ms.
- Pression : `scale(0.97)`.
- Popovers et menus : fondu et échelle depuis 0,97, 160 ms à l'entrée, 110 ms à la sortie, origine au déclencheur.
- Dialogues : même principe, centrés.
- Une seule courbe : `cubic-bezier(0.23, 1, 0.32, 1)`.
- Rien ne boucle, rien ne rebondit, rien ne bouge au survol. Les actions clavier ne sont jamais animées. `prefers-reduced-motion` est respecté.

### Motifs récurrents

- **Panneau** : `rounded-xl border border-line bg-panel`.
- **Champ de recherche** : hauteur 32, fond relevé, icône loupe, sans bordure ; un filet apparaît au focus.
- **Bouton de barre d'outils** : icône et libellé, sans fond avant le survol (`ToolButton`).
- **Bouton d'icône** : carré de 28, avec infobulle et nom accessible (`IconButton`).
- **Menu** : classes `MENU` et `MENU_ITEM` de `ui.tsx`.
- **Confirmation** : un seul dialogue pour toute l'application, piloté par `store.ask`.
- **État vide** : une phrase discrète, et un bouton seulement s'il y a une action évidente.

### Ce qui a été refusé

À ne pas réintroduire : badge de version, compteur en pied d'Explorer, palette de commandes (Ctrl+K), ombre autour de la fenêtre, filtre « jeu en cours » dans le Script Hub, interface en français, écran de premier lancement. Le propriétaire qualifie de « AI slop » tout élément décoratif ou sans utilité, et le fait retirer.

## Pour l'assistant qui reprend

- Le propriétaire écrit en français ; le texte de l'interface reste en anglais.
- **Toujours vérifier dans la fenêtre native** (`npm run tauri dev`), jamais dans un simple aperçu web.
- Lire les sections « Skills utilisées pour le frontend » et « Direction artistique » avant toute modification visuelle, et réinstaller les deux skills.
- Sous Windows, la vérification se faisait en pilotant la webview par son port de débogage et en capturant la fenêtre. Cette méthode est propre à Windows ; sous Linux il faudra en trouver une autre (inspecteur WebKit, outil de capture d'écran).
- Les contraintes de plateforme priment : pas d'API propre à Windows, tout doit tourner sous WebKitGTK.
