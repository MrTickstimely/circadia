# Circadia

A hackathon project built around the body's circadian cycles.

This repo holds the front page. A human body made of particles comes apart and re-forms as a 24-hour clock, which reveals the buttons to the rest of the site.

## Run it

There is nothing to install or build. Open `index.html` in a browser.

The page needs WebGL, which current desktop and phone browsers have. It loads its font, Host Grotesk, from Google Fonts and uses the system font when offline.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The whole page: markup, styles, shaders and script |
| `body.js` | The 3D body mesh, stored as text |

## Change it

These are in the script in `index.html`:

| Name | What it controls |
| --- | --- |
| `PAGES` | The buttons: label, link, hour on the clock, organ and the line of text |
| `NOW` | The line shown for the visitor's current hour |
| `AUTO_OPEN` | Seconds before the body opens by itself. `0` waits for the visitor |
| `OPEN_TIME` | Seconds the particles take to travel from body to clock |
| `COUNT` | Number of particles on phones and on larger screens |
| `FILM` | The six colours used by the body, background and clock |

The button links (`#light`, `#meals` and so on) are placeholders. Point each `href` in `PAGES` at a real page once it exists.

## Controls

| Action | Result |
| --- | --- |
| Open the clock, scroll down, swipe up or `↓` | Body becomes the clock |
| Back to the body, scroll up, swipe down, `↑` or `Esc` | Clock becomes the body |
| `Space` | Switch between the two |

## Work on it together

```bash
git switch -c your-feature
git add .
git commit -m "Describe your change"
git push -u origin your-feature
```

Then open a pull request on GitHub.

## Credits

The body mesh is adapted from the [MakeHuman](https://github.com/makehumancommunity/makehuman) base mesh, released under CC0.
