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
- **Chain reactions:** one drop that sets off several merges. The 2nd merge scores double, the 3rd triple, up to ×5, and each rings a higher note. Quick separate drops don't count together. From 4 merges on, your longest chain is kept as a replay: watch it from the menu or the game over screen.
- **Golden You:** the final fruit, with a glow, a living crown and its own celebration. The menu counts every one you have ever made.
- **Golden Supernova:** merge two Golden Yous for 1,000 bonus points and a shockwave that clears the small fruit in the jar. It also earns the last badge in the collection.
- **Music:** written by the game as you play. It starts as a soft tune, gains layers as your fruit grow, tightens when the jar is nearly full, and has its own theme for the Golden You. Merges play notes from the chord you're hearing.
- **Danger:** when the pile stays over the line, a 4 second countdown starts above the jar and any Shake or Undo you have lights up. Get back under in time for a CLOSE CALL!
- **Undo:** take back your last drop, once per game. If you haven't used it, it also works from the game over screen, and it survives closing the app. Undo rewinds scores, counts and records, but anything you unlocked stays unlocked.
- **Results:** the game over screen sums up your game, shows any achievement you unlocked and lets you look at the final pile. **Challenge** sends a link for a friend to beat your score with the same fruit in the same order.
- **Achievements:** six to earn. See them from the fruit collection.
- **Themes:** making a Coconut, a Pineapple, a Golden You, and three Golden Yous in total each unlock a new background and jar. Pick one in the menu.
- **Menu (☰):** continue or start a new game, pick a theme, and switch the art mode between **Real** (photos) and **Cartoon** (drawings).
- **Settings (gear):** sound, music, vibration, full or gentle effects, and whether faces roll with the fruit or stay upright.
- **Keyboard:** ← → (or A D) aim, Space drops, Esc pauses, Enter starts or continues.

Your best score, longest chain, unlocked fruit and current game are saved on the device.

## Install on your phone

- **iPhone (Safari):** open the link → Share → **Add to Home Screen**.
- **Android (Chrome):** open the link → ⋮ → **Add to Home screen** / **Install app**.

It opens full-screen and works offline.

## Run locally

There is no build step.

    python3 -m http.server 8000      # open http://localhost:8000

## Find your way in the code

`index.html` loads the files in `game/` in order. They work as one program and share their names, so a name can only be used once.

| To change | Look in |
|---|---|
| Fruit sizes, physics, points, themes, achievements | `rules.js` |
| What the game remembers while you play | `state.js` |
| How fruit move, meet and merge | `physics.js`, `merging.js`, `powers.js` |
| A game from first drop to results | `play.js`, `results.js`, `collection.js` |
| What it looks like | `faces.js`, `jar.js`, `render.js`, `effects.js`, `hud.js` |
| Saving, undo, chain replays | `saving.js`, `replays.js` |
| Buttons, keys, menus, settings | `input.js`, `menus.js`, `settings.js` |
| Sound effects (the soundtrack is `music.js`) | `sound.js` |
| Start-up and the clock | `boot.js`, `loop.js` |

`art.js` paints the fruit. A new file goes in `index.html` before `boot.js`, and in the list in `sw.js` so it works offline.

## Test

Needs Node 20 or newer and Chrome; nothing to install. Takes about a minute.

    node --test                      # rules, saves, screens, sound, playing offline
    node tests/compare.js            # after a clean-up: does everything still look and sound like the last commit?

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
