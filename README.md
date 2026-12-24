# Glyphloom

Animated ASCII art studio for Windows 10/11 (64-bit).

Download `Glyphloom.exe` from [Releases](https://github.com/Rainbow23ss/Glyphloom/releases) and run it; nothing needs installing.

![The Glyphloom editor: ready-made scenes on the left, a sunrise made of characters in the middle with its timeline, layers and settings on the right](docs/editor.png)

## Made with Glyphloom

These GIFs come straight from the built-in scenes.

| Sunset | Puppy in the garden | Aquarium |
| :---: | :---: | :---: |
| ![A sun setting over a wavy sea, drawn in characters](docs/sunset.gif) | ![A puppy sitting in the grass, drawn in characters](docs/puppy.gif) | ![Fish and bubbles in an aquarium, drawn in characters](docs/aquarium.gif) |

## Seeing "Windows protected your PC"?

The first time you open Glyphloom, Windows may show a blue warning. Here is how to get past it:

![Step 1: click "More info". Step 2: check that the app is Glyphloom.exe, then click "Run anyway".](docs/windows-warning.png)

**Why does this happen?** Windows can show this for new downloads that have no paid code-signing certificate, so it does not
recognise the publisher. Only continue if you downloaded the file from this repository. The full source code is here if you
would like to check it, or you can [build it yourself](#build) instead.

**Türkçe Windows'ta:** önce **Ek bilgi**, sonra **Yine de çalıştır** düğmesine bas.

## Features

- Interface: English by default, Turkish with the EN/TR switch.
- Themes: six still, four slowly moving (View > Themes, Ctrl+T). The movement can be switched off there.
- Video and GIF: any part up to 240 frames becomes a layer (Create > Video or GIF, or drop the file on the canvas).
- Timeline (T): scene length, when each layer appears, keyframes (K), ready-made entrances and exits, seamless loop.
- Drawing: brush, eraser, shapes (S), fill (F), and moving or copying part of a drawing (M).
- Music: layers can react to bass, voice or treble. The sound is stored inside the artwork file (up to 20 MB).
- Spotify: Create > Spotify (or the "Now playing" scene) follows the Spotify app on this PC: song name, artist, cover and live
  loudness. It uses Windows itself, no account or internet. The sound is only measured, never stored. `GLYPHLOOM_PLAYER` follows another program (testing).
- Pictures: drop anywhere, paste (Ctrl+V), pick or open. The kind is read from the file itself (PNG, JPG, GIF, WebP, BMP, AVIF, SVG,
  ICO, TIFF, and HEIC when Windows can read it), and contrast is set automatically.
- Export: MP4, WebM, GIF, PNG, text, web page; transparent background for WebM, GIF and PNG.
- Saved artworks: `Documents\Glyphloom`. Settings and the working draft: `%LOCALAPPDATA%\Glyphloom`.
- Uses the Microsoft Edge WebView2 Runtime, which ships with Windows 11 and current Windows 10.

## More screenshots

| Themes | Export |
| :---: | :---: |
| ![The theme picker with six still and four slowly moving themes](docs/themes.png) | ![The export window with video, GIF, picture, text and web page](docs/export.png) |

## Build

Needs the .NET 10 SDK. In `src`:

    dotnet publish -c Release -o ../build

`Program.cs` is the window, files and dialogs. `web/` is the interface, embedded into the .exe:
`engine.js` draws, `app.js` is the editor, `i18n.js` holds the Turkish text, `gif.js` writes GIFs,
`media.js` reads videos, GIFs and music.
Fonts (Rubik, JetBrains Mono) are under the SIL Open Font License; see `web/fonts`.
