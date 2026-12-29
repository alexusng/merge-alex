# Merge Me

A fruit merge game with your face on every fruit. Drop fruit, match two of the same to merge them into the next size, and reach the crowned Golden You. Don't let the pile cross the line.

**Play:** https://alexusng.github.io/merge-alex/

## How it plays

- **11 fruits, 11 faces.** Fruit you haven't made yet show as "?" until you unlock them.
- **Swap:** set the current fruit aside for later, or swap it with the one you set aside. One swap per drop.
- **Shake (🫨):** the first comes at 500 points, then one every 1,000. Hold up to 3.
- **Up next:** shows the next two fruit.
- **Fruit evolution (bottom bar):** shows which fruit you have discovered. Tap any of them to open the collection and see its face up close.
- **Bomb:** making a Peach earns one. It clears small fruit inside the circle shown while you aim.
- **Rainbow:** making a Coconut earns one. It upgrades any fruit it touches.
- **Undo:** take back your last drop, once per game.
- **Themes:** making a Coconut, a Pineapple, a Golden You, and three Golden Yous in total each unlock a new background and jar. Pick one in the menu.
- **Menu (☰):** continue or start a new game, pick a theme, and switch the art mode between **Real** (photos) and **Cartoon** (drawings).
- **Settings (gear):** sound, music, vibration, full or gentle effects, and whether faces roll with the fruit or stay upright.
- **Keyboard:** ← → (or A D) aim, Space drops, Esc pauses, Enter starts or continues.

Your best score, unlocked fruit and current game are saved on the device.

## Install on your phone

- **iPhone (Safari):** open the link → Share → **Add to Home Screen**.
- **Android (Chrome):** open the link → ⋮ → **Add to Home screen** / **Install app**.

It opens full-screen and works offline.

## Run locally

There is no build step.

    python3 -m http.server 8000      # open http://localhost:8000

## Change the faces

Faces are square JPGs in `faces/`, one per fruit:

    faces/1.jpg   Blueberry      faces/7.jpg   Mango
    faces/2.jpg   Cherry         faces/8.jpg   Peach
    faces/3.jpg   Lime           faces/9.jpg   Coconut
    faces/4.jpg   Plum           faces/10.jpg  Pineapple
    faces/5.jpg   Orange         faces/11.jpg  Golden You
    faces/6.jpg   Apple

The **Cartoon** drawings are square SVGs in `cartoons/`, numbered the same way.

To put a face on the home-screen icon (needs Pillow, `pip install pillow`):

    python3 make_icons.py faces/11.jpg

## Deploy

The site is hosted on GitHub Pages: every push to `main` updates it. Setup, once: repo → **Settings → Pages** → Source **Deploy from a branch**, branch `main`, folder `/ (root)`.

When you change game files, raise the version in two places: `CACHE` in `sw.js` and the `?v=` numbers in `index.html`. That way browsers never mix old and new files.
