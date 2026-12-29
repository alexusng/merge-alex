# Merge Me

A fruit merge game with your face on every fruit. Drop fruit, match two of the same to merge them into the next size, and reach the crowned Golden You. Don't let the pile cross the dashed line.

## Faces

Every fruit size has its own face, so merging two of the same face makes the next, different face. A fruit without its own face borrows the nearest smaller one, so one photo is enough to start.

**In the app:** tap 📷, pick a fruit in the top row, take a selfie or choose a photo, drag/zoom to fit the circle, then **Use for this fruit** (it moves on to the next fruit). **Use for all** puts one photo on every fruit. Faces are saved on that device.

**Built in (recommended for iPhone):** in the face screen tap **Download** to save the cropped face as `<fruit number>.jpg`, then put the files in a `faces/` folder:

    faces/1.jpg   Blueberry      faces/7.jpg   Mango
    faces/2.jpg   Cherry         faces/8.jpg   Peach
    faces/3.jpg   Lime           faces/9.jpg   Coconut
    faces/4.jpg   Plum           faces/10.jpg  Pineapple
    faces/5.jpg   Orange         faces/11.jpg  Golden You
    faces/6.jpg   Apple

A single `face.jpg` next to `index.html` is used for any fruit with no face. Photos uploaded on the phone take priority over built-in files.

Home-screen icon with your face:

    python3 make_icons.py faces/11.jpg

## Run locally

    python3 -m http.server 8000      # open http://localhost:8000

## Host for free (GitHub Pages)

1. Create a public repo on github.com (e.g. `merge-me`) and push this folder to it.
2. Repo → Settings → Pages → Source: "Deploy from a branch", branch `main`, folder `/ (root)`.
3. After a minute it's live at `https://<your-username>.github.io/merge-me/`.

Alternative: drag this folder onto https://app.netlify.com/drop.

## Install on your phone

- **iPhone (Safari):** open the URL → Share → **Add to Home Screen**.
- **Android (Chrome):** open the URL → ⋮ → **Add to Home screen** / **Install app**.

It opens full-screen, works offline, and resumes your game where you left off.

After changing files, bump `CACHE` in `sw.js` (e.g. `merge-me-v2`) so phones pick up the update.

## itch.io too (optional)

Zip the folder contents (index.html at the zip root), create a new HTML project on itch.io, upload the zip, and tick "This file will be played in the browser".
