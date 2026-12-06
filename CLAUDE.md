# Symbiose

Interface d'un exécuteur de scripts pour Sober (Roblox sous Linux). Lire `README.md` avant de toucher au code : il décrit l'état du projet, ce qui est simulé, et ce qui reste à faire.

## Règles

- La cible est Linux / WebKitGTK. Aucune API propre à Windows.
- Vérifier tout changement d'interface dans la fenêtre native (`npm run tauri dev`), jamais dans un aperçu web.
- Le design suit `docs/references/`. Respecter les échelles en tête de `src/index.css` et ne laisser aucun bord sur un demi-pixel (`useSnap` dans `src/components/ui.tsx`).
- Le backend se branche dans `src/lib/actions.ts` ; ne pas disperser les appels ailleurs.
- Le propriétaire écrit en français ; le texte de l'interface reste en anglais.
- Seules les skills `emilkowalski/skills` et `heydamir/unslop` sont autorisées.
- Avant toute modification visuelle, lire les sections « Skills utilisées pour le frontend » et « Direction artistique » du README.
- Ne pas réintroduire ce qui a été refusé (liste en fin de « Direction artistique »).
