# Gesture Christmas Tree

[简体中文](README.md) · **English**

`gesture-christmas-tree` is an Agent Skill that turns your photos into a **3D Christmas tree made of light**. Use Codex or Python to build the interactive album, then share it as a single HTML file.

<p align="center">
  <img src="assets/preview/tree.jpg" width="49%" alt="A Christmas tree made of light, wrapped in gold garlands against a starry sky">
  <img src="assets/preview/album.jpg" width="49%" alt="Five illustrated winter postcards orbiting the star after the tree opens">
</p>

Open your hand and the tree bursts into stardust. Photos orbit the star that topped the tree. Point at a photo with your index finger, then pinch your thumb and index finger together to bring it closer. Release to send it back into orbit. Make a fist to bring the tree back.

Hand tracking needs an internet connection and camera permission. You can browse the entire album offline with a mouse, touchscreen, or keyboard.

**Try it first.** [Download the ZIP](https://github.com/Walk-With-Wind/gesture-christmas-tree/archive/refs/heads/main.zip), extract it, and open `assets/template/index.html`. Click the tree to see the five winter postcards pictured above. The controls are in Chinese. To try your own pictures, choose **照片** (Photos) → **添加照片** (Add photos) → **查看相册** (View album).

## Install and use with Codex

You'll need Git, Node.js with `npx`, and Python 3.9 or later. Run this [Skills CLI](https://skills.sh/docs/cli) command in the project where you want to make the album.

```sh
npx skills add Walk-With-Wind/gesture-christmas-tree -a codex
```

The default install location is `.agents/skills/gesture-christmas-tree/` in the current project. Add `-g` to install it for all your projects. In the Codex CLI or IDE extension, type `$` and select `gesture-christmas-tree`. If it doesn't appear, restart Codex. See the [Codex skills guide](https://developers.openai.com/codex/skills/) for details.

Put the photos you want to share in a `photos/` folder in your project and try this prompt.

> Use `$gesture-christmas-tree` to make `gift.html` from the photos in `./photos`. Title it “Our December” and add the caption “Let's watch the snow together again next year.” Use the ice blue palette, paper frames, and up to four photos per group. Keep both hand gestures and touch controls.

Still choosing photos? Ask Codex to make a preview with the built-in illustrations.

## Build with Python

This route only needs Git and Python 3.9+. The script uses the standard library. Run these commands in an empty directory, then open `demo.html` in your browser.

```sh
git clone https://github.com/Walk-With-Wind/gesture-christmas-tree.git
python3 gesture-christmas-tree/scripts/create.py demo.html
```

Create a `photos/` folder next to `demo.html` and put your pictures in it. From the same directory, run the following command to make a shareable `gift.html`.

```sh
python3 gesture-christmas-tree/scripts/create.py gift.html \
  --photos ./photos \
  --title "Our December" --caption "Let's watch the snow together again next year." \
  --palette ice --frame paper --per-page 4
```

**Check your photos before sharing.** `--photos` reads JPG, JPEG, PNG, and WebP files from the top level of the folder in natural filename order (`2.jpg` comes before `10.jpg`). It embeds the original files, including any location metadata. Consider making smaller copies and removing location data first. Photos added through the **照片** button or by drag and drop disappear when you reload the page.

## Explore the album

The controls fade after a few seconds. Move the mouse or tap an empty area to bring them back.

| Action | Controls |
| --- | --- |
| Open or close the album | Tap the tree to open it and the central star to close it. Space also toggles the album. |
| Rotate and zoom | Drag to rotate. Scroll or pinch the screen to zoom. Press `0` to reset the zoom. |
| View a photo | Tap a frame to see the full photo at its original aspect ratio. Swipe to browse and tap outside to put it back. |
| Switch groups | Select **下一组** (Next group) or press `←` / `→`. In close-up view the arrows move between photos. |
| Hide the interface | Press `H` to hide the title, caption, and controls. Press it again or tap an empty area to bring them back. |

### Enable hand gestures

Select **开启手势** (Enable gestures) and allow camera access. The page downloads the MediaPipe runtime and hand model from jsDelivr and Google. Hand tracking runs in the browser. The preview shows only a hand skeleton. Select **关闭手势** (Disable gestures) to stop the camera.

If the camera is unavailable when you open the file directly, run this command in the directory containing `gift.html`, then [open the local album](http://127.0.0.1:8000/gift.html). Use HTTPS if you host the album online.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

## Customize the album

| Option | Effect |
| --- | --- |
| `--palette` | Choose `gold` (default), `ice` for icy blue, or `rose` for pink and violet. |
| `--frame` | Use `glass` (default) or `paper` frames. |
| `--per-page`, `--grouping` | The default limit is six photos per group. With seven photos, `balanced` splits them 4 + 3 and `fixed` splits them 6 + 1. |
| `--dust-density`, `--dust-glow`, `--dust-speed` | Adjust the density, glow, and orbital speed of the stardust. |
| `--frame-scale` | Resize the orbiting frames while keeping each photo's original aspect ratio in close-up view. |
| `--immersive` | Start with the interface hidden for screen recordings. |
| `--no-hands` | Omit the camera module and keep mouse, touch, and keyboard controls. |
| `--template ./my-tree` | Build from a custom template. Start by copying the whole [assets/template](assets/template/) folder to `my-tree` and editing the copy. |
| `--force` | Overwrite the output file. By default the script stops if the file already exists. |

Run `python3 gesture-christmas-tree/scripts/create.py --help` for parameter ranges. To change the animation timing or embed the album in a website, see the [customization guide (Chinese)](references/customize.md).

[Skill instructions (Chinese)](SKILL.md) · [MIT license](LICENSE)
