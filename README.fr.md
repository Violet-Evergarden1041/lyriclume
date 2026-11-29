# LyricLume · 译光

[中文](README.md) · [English](README.en.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Русский](README.ru.md) · [Español](README.es.md) · [Français](README.fr.md) · [العربية](README.ar.md)

<img src="docs/demo.gif" width="620" alt="Démonstration de LyricLume">

**Des paroles karaoké caractère par caractère pour Spotify, traduites dans votre langue.**

Le texte original provient de l'API de paroles de Spotify (aucun scraping, aucune confusion de morceau). La traduction est disponible en **中文 · English · 日本語 · 한국어 · Русский · Español · Français · العربية** et suit par défaut la langue de l'interface.

---

## Où sont les boutons

| Emplacement | Bouton | À quoi ça sert |
|---|---|---|
| ![barre du lecteur](docs/btn-playerbar.png) | `LL` | Ouvrir les paroles en plein écran (ou `Ctrl+Shift+L`) |
| ![playlist](docs/btn-playlist.png) | `↑` / `◉` | Retour en haut de la liste / aller au morceau en cours |
| ![panneau des paroles](docs/btn-overlay.png) | `TRAD` / `中` | Afficher ou masquer la traduction / changer de langue |

---

## Fonctionnalités

- **Surbrillance caractère par caractère** — la ligne est balayée de gauche à droite, sans changement brutal
- **8 langues de traduction** — 中文 · English · 日本語 · 한국어 · Русский · Español · Français · العربية, modifiable via le bouton sous la palette
- **Bouton de traduction** — `TRAD / 译 / 訳 / 번역 / ПЕР / TR` en haut à droite ; il devient gris lorsque la langue cible est celle de l'original
- **Accès depuis la barre du lecteur** — bouton `LL` ou `Ctrl+Shift+L`
- **Boutons flottants dans les playlists** — « retour en haut » et « aller au morceau en cours », en haut à droite
- **Cache local** — chaque morceau et chaque langue ne sont traduits qu'une fois

## Installation

1. Installez [Spotify](https://www.spotify.com/download/windows/) (version .exe officielle, pas celle du Microsoft Store), [Node.js](https://nodejs.org/) et [Spicetify](https://spicetify.app/)
2. Téléchargez le dépôt puis exécutez `install.ps1` (clic droit → « Exécuter avec PowerShell »)
3. Redémarrez Spotify

L'installation manuelle et les détails sont dans le [中文 README](README.md) / [English README](README.en.md).

## Utilisation

| Action | Description |
|---|---|
| Bouton `LL` / `Ctrl+Shift+L` | Ouvrir les paroles en plein écran |
| Bouton `TRAD` en haut à droite | Afficher / masquer la traduction |
| Bouton de langue sous la palette | Choisir la langue de traduction |
| Molette / glisser | Faire défiler les paroles (retour à la ligne courante après 4 s) |
| Survol d'une ligne | `▶ 0'47''` apparaît : lecture à partir de là |

## Problèmes connus

| Symptôme | Cause / solution |
|---|---|
| Certains morceaux n'ont pas de traduction | Les API gratuites (Google / Bing / Yandex) limitent par IP. Généralement rétabli en quelques dizaines de minutes |
| Traduction mécanique | Traduction automatique : images et rimes sont souvent perdues |
| Après un redémarrage, « aller au morceau en cours » ne fonctionne pas sur le premier morceau | Spotify ne connaît pas la position tant que la lecture n'a pas commencé. Lancez la lecture une seconde (même en pause immédiatement) |
| La traduction chinoise ne vient plus de QQ Music / NetEase | L'original vient maintenant de Spotify ; QQ / NetEase ne servent que si Spotify n'a pas les paroles |

## Licence

[GPL-3.0](LICENSE)
