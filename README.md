# NEXT GEN

Plateforme d’entraide communautaire accessible, en français par défaut, avec anglais et arabe (RTL).

## Démarrer en développement

Prérequis : Node.js 20 ou plus récent et npm.

```powershell
npm install
npm run dev
```

Ouvrir l’URL Vite affichée dans le terminal (par défaut `http://localhost:5173`). Le serveur Express/Socket.io démarre en parallèle sur le port `3001`; Vite transmet `/api` et `/socket.io` vers celui-ci.

## Production

```powershell
npm run build
npm start
```

Le serveur Express sert le dossier compilé `dist` lorsqu’il existe. Les nouvelles installations commencent avec un tableau de demandes vide dans `server/data/requests.json`. Seules les demandes publiées via le formulaire sont enregistrées, puis synchronisées en direct et persistées localement dans ce fichier.

## Hébergement du site et de l’API

GitHub Pages héberge uniquement l’interface. Pour publier et synchroniser les demandes, le serveur API doit aussi être déployé. Le fichier `render.yaml` configure ce serveur sur Render.

1. Sur Render, crée un **Blueprint** avec ce dépôt et déploie le service `nextgen-aide-api`.
2. Vérifie que l’URL Render suivie de `/api/health` affiche `{"status":"ok"}`.
3. Dans l’onglet **Actions** du dépôt, relance **Deploy to GitHub Pages**. Le workflow utilise automatiquement `https://nextgen-aide-api.onrender.com`. Si Render attribue une autre URL, définis la variable GitHub Actions `VITE_API_URL` avec cette adresse, sans `/` final, avant de relancer le déploiement.

L’offre gratuite de Render peut mettre l’API en veille après une période d’inactivité. Son système de fichiers n’est pas persistant : les demandes enregistrées dans le fichier JSON peuvent être perdues lors d’un redémarrage ou d’un nouveau déploiement.

## Fonctionnalités

- Demandes d’aide, validation du téléphone, géolocalisation et ajustement du repère sur carte OpenStreetMap.
- Fil d’aide en direct via Socket.io, filtres, itinéraires, appel et WhatsApp.
- Code de confirmation à quatre chiffres, états « besoin d’aide », « volontaire en route » et « aidé », masquage du téléphone après résolution.
- Interface français/anglais/arabe RTL, thèmes clair/sombre/contraste élevé, taille de texte, clavier et saisie vocale si le navigateur la prend en charge.
- Logo fourni utilisé dans l’interface et en favicon. Les illustrations de remplacement s’affichent lorsque les fichiers facultatifs `photo-1.jpg` à `photo-5.jpg` sont absents.

Les cartes utilisent les tuiles OpenStreetMap et le géocodage inverse public de Nominatim. La géolocalisation nécessite une permission du navigateur et un contexte sécurisé (HTTPS ou localhost).
