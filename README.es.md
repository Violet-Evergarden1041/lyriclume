# LyricLume · 译光

[中文](README.md) · [English](README.en.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Русский](README.ru.md) · [Español](README.es.md) · [Français](README.fr.md) · [العربية](README.ar.md)

<img src="docs/demo.gif" width="620" alt="Demostración de LyricLume">

**Letras de karaoke con resaltado carácter por carácter para Spotify, traducidas a tu idioma.**

El texto original procede de la propia API de letras de Spotify (sin scraping y sin confundir canciones). La traducción está disponible en **中文 · English · 日本語 · 한국어 · Русский · Español · Français · العربية** y sigue por defecto el idioma de la interfaz.

---

## Dónde están los botones

| Ubicación | Botón | Para qué sirve |
|---|---|---|
| ![barra del reproductor](docs/btn-playerbar.png) | `LL` | Abrir la letra a pantalla completa (o `Ctrl+Shift+L`) |
| ![lista de reproducción](docs/btn-playlist.png) | `↑` / `◉` | Ir al inicio de la lista / ir a la canción en reproducción |
| ![panel de letra](docs/btn-overlay.png) | `TR` / `中` | Mostrar u ocultar la traducción / cambiar el idioma |

---

## Características

- **Resaltado por carácter** — la línea se recorre de izquierda a derecha, no cambia de golpe
- **8 idiomas de traducción** — 中文 · English · 日本語 · 한국어 · Русский · Español · Français · العربية; se cambia con el botón bajo la paleta
- **Interruptor de traducción** — botón `TR / 译 / 訳 / 번역 / ПЕР / TRAD` arriba a la derecha; se atenúa cuando el idioma coincide con el original
- **Entrada desde la barra del reproductor** — botón `LL` o `Ctrl+Shift+L`
- **Botones flotantes en listas** — «ir al inicio» y «ir a la canción en reproducción», arriba a la derecha
- **Caché local** — cada canción e idioma se traduce una sola vez

## Instalación

1. Instala [Spotify](https://www.spotify.com/download/windows/) (versión oficial .exe, no la de Microsoft Store), [Node.js](https://nodejs.org/) y [Spicetify](https://spicetify.app/)
2. Descarga el repositorio y ejecuta `install.ps1` (clic derecho → «Ejecutar con PowerShell»)
3. Reinicia Spotify

La instalación manual y los detalles están en [中文 README](README.md) / [English README](README.en.md).

## Uso

| Acción | Descripción |
|---|---|
| Botón `LL` / `Ctrl+Shift+L` | Abrir la letra a pantalla completa |
| Botón `TR` arriba a la derecha | Mostrar / ocultar la traducción |
| Botón de idioma bajo la paleta | Elegir el idioma de traducción |
| Rueda / arrastrar | Desplazar la letra (vuelve a la línea actual a los 4 s) |
| Pasar el ratón por una línea | Aparece `▶ 0'47''` y puedes reproducir desde ahí |

## Problemas conocidos

| Síntoma | Causa / solución |
|---|---|
| Algunas canciones no muestran traducción | Las API gratuitas (Google / Bing / Yandex) limitan por IP. Suele recuperarse en decenas de minutos |
| La traducción es mecánica | Es traducción automática: se pierden imágenes y rima |
| Tras reiniciar, «ir a la canción en reproducción» no funciona en la primera canción | Spotify no conoce la posición hasta que empieza la reproducción. Pulsa Play un segundo (aunque pauses enseguida) |
| La traducción al chino ya no viene de QQ Music / NetEase | El original ahora viene de Spotify; QQ / NetEase solo se usan si Spotify no tiene letra |

## Licencia

[GPL-3.0](LICENSE)
