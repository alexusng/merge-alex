# Merge Me

A fruit merge game with your face on every fruit. Drop fruit, match two of the same to merge them into the next size, and reach the crowned Golden You. Don't let the pile cross the line.

**Play:** https://alexusng.github.io/merge-alex/

## How it plays

- **11 fruits, 11 faces.** Fruit you haven't made yet show as "?" until you unlock them.
- **Shake (🫨):** earn one every 1,000 points and hold up to 3.
- **Special fruits:** once you've unlocked every fruit, a few drops are special. A rainbow upgrades the fruit it touches, and a bomb clears small fruit nearby.
- **Menu (☰):** continue or start a new game, switch the music on or off, and choose whether faces roll with the fruit or stay upright.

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

To put a face on the home-screen icon (needs Pillow, `pip install pillow`):

    python3 make_icons.py faces/11.jpg

## Deploy

The site is hosted on GitHub Pages: every push to `main` updates it. Setup, once: repo → **Settings → Pages** → Source **Deploy from a branch**, branch `main`, folder `/ (root)`.

When you change game files, bump `CACHE` in `sw.js` (e.g. `merge-me-v21`) so phones drop the old cached copy.
