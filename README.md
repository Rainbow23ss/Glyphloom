<h1 align="center"><img src="docs/logo.png" alt="Glyphloom: weave moving pictures out of plain characters" width="820"></h1>

<p align="center">Make animated ASCII art from scenes, pictures, videos, music and your own drawings.</p>

<p align="center"><a href="https://github.com/Rainbow23ss/Glyphloom/releases/latest"><img src="docs/download.png" alt="Download Glyphloom for Windows 10/11, 64-bit" width="380"></a></p>

<p align="center"><a href="#features">Features</a> · <a href="#screenshots">Screenshots</a> · <a href="#seeing-windows-protected-your-pc">Windows warning?</a> · <a href="#build">Build it yourself</a></p>

![The Glyphloom editor: ready-made scenes on the left, a sunrise made of characters in the middle with its timeline, layers and settings on the right](docs/editor.png)

## Made with Glyphloom

These GIFs come straight from the built-in scenes.

| Sunset | Puppy in the garden | Aquarium |
| :---: | :---: | :---: |
| ![A sun setting over a wavy sea, drawn in characters](docs/sunset.gif) | ![A puppy sitting in the grass, drawn in characters](docs/puppy.gif) | ![Fish and bubbles in an aquarium, drawn in characters](docs/aquarium.gif) |

## Features

**Create**

- Start from 11 ready-made scenes, or build your own from backdrops, objects and text
- Drop, paste or open a picture and it becomes ASCII, with the contrast set for you
- Turn any part of a video or GIF into a layer (up to 240 frames)
- Draw with a brush, shapes and fill, and move or copy parts of a drawing

**Animate**

- Timeline with keyframes, ready-made entrances and exits, and seamless loops
- Adjust motion, colours, characters and speed for each layer

**Music**

- Layers grow, jump, shake or light up with the bass, voice or treble of a song (up to 20 MB)
- Follow the Spotify app on your PC: song name, artist, cover and live reaction to the sound.
  No account connection is needed, and the sound is only measured, never stored

**Export**

- MP4, WebM, GIF, PNG, plain text or a web page
- Transparent background for WebM, GIF and PNG

The interface is in English and Turkish, with 10 themes.

## Screenshots

| Export | Themes |
| :---: | :---: |
| ![The export window with video, GIF, picture, text and web page](docs/export.png) | ![The theme picker with six still and four slowly moving themes](docs/themes.png) |

## Seeing "Windows protected your PC"?

The first time you open Glyphloom, Windows may show a blue warning. Here is how to get past it:

![Step 1: click "More info". Step 2: check that the app is Glyphloom.exe, then click "Run anyway".](docs/windows-warning.png)

**Why does this happen?** Windows can show this for new downloads that have no paid code-signing certificate, so it does not
recognise the publisher. Only continue if you downloaded the file from this repository. The full source code is here if you
would like to check it, or you can [build it yourself](#build) instead.

**Türkçe Windows'ta:** önce **Ek bilgi**, sonra **Yine de çalıştır** düğmesine bas.

## Good to know

- Pictures: PNG, JPG, GIF, WebP, BMP, AVIF, SVG, ICO and TIFF. HEIC works when Windows can read it.
- Your artworks are saved in `Documents\Glyphloom`, settings and the working draft in `%LOCALAPPDATA%\Glyphloom`.
- Glyphloom uses the Microsoft Edge WebView2 Runtime, which ships with Windows 11 and current Windows 10.
- Found a bug or have an idea? [Open an issue](https://github.com/Rainbow23ss/Glyphloom/issues).

## Build

Needs the .NET 10 SDK. In `src`:

    dotnet publish -c Release -o ../build

`Program.cs` is the window, files and dialogs. `web/` is the interface, embedded into the .exe:
`engine.js` draws, `app.js` is the editor, `i18n.js` holds the Turkish text, `gif.js` writes GIFs,
`media.js` reads videos, GIFs and music.
Fonts (Rubik, JetBrains Mono) are under the SIL Open Font License; see `web/fonts`.

Set `GLYPHLOOM_PLAYER` to a program's name to follow that program instead of Spotify (for testing).
