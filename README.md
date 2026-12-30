# Circadia

A calm site about the body's 24-hour clock, built for a hackathon.

A human body made of particles comes apart and re-forms as a clock. Visitors set their own hours, get a plan for today, and see what a late night, a night shift or a long flight would do to them.

## Run it

There is nothing to install or build. Open `index.html` in a browser.

The page needs WebGL, which current desktop and phone browsers have. Two things need the internet: the font (Google Fonts) and the daylight forecast (Open-Meteo). Without them the page uses a system font and a clear-sky estimate.

## Pages

| Page | What it does |
| --- | --- |
| `#` | The body. Move the slider to see it by day and by night |
| `#clock` | Your clock. Drag the ring to move through the day |
| `#today` | A timed plan: light, coffee, movement, dinner, bed |
| `#what-if` | Simulates two weeks of a new routine, organ by organ |
| `#hours` | Your sleep times, city, evening light and Apple Watch data |
| `#light` `#meals` `#movement` `#sleep` `#recovery` | One page per organ, with charts. Recovery includes guided breathing |

## Files

| File | What it is |
| --- | --- |
| `index.html`, `style.css` | Pages, text and styling |
| `app.js` | The visitor's hours, the views and what each one says |
| `model.js` | The body clock simulation, sunrise and sunset |
| `scene.js` | The particle body, the ring and all the animation |
| `charts.js` | The small 24-hour charts |
| `health.js` | Reads an Apple Health export in the browser |
| `cities.js` | The list of cities |
| `body.js` | The 3D body mesh, stored as text |
| `people.js` | Averages from the MMASH study. Empty until you add them (below) |
| `tools/build_people.py` | Makes `people.js` from the MMASH download |

## Add real data from 22 people

The Meals, Movement and Recovery pages can show averages from [MMASH](https://physionet.org/content/mmash/), a study that recorded 22 healthy people for a day.

1. Download `MMASH.zip` from [PhysioNet](https://physionet.org/content/mmash/).
2. Run `python tools/build_people.py path/to/MMASH.zip`.
3. Reload the page, then commit the new `people.js`.

MMASH is shared under the Open Database License 1.0, so keep the credit line in `people.js`.

## How the clock works

`model.js` runs the model from Forger, Jewett and Kronauer (1999), which turns light into the timing of the brain's clock. It uses the same equations and constants as the Python package [`circadian`](https://arcascope.github.io/circadian). On three test schedules the two agree to within five minutes.

What is measured, modelled or illustrated:

- **Modelled:** when body temperature is lowest, when melatonin starts to rise, and how both shift with light
- **Standard shape:** the curve of body temperature between its low and high points
- **Assumed:** 250 lux indoors by day, half an hour outside after waking, and the evening light the visitor picks
- **Illustrated:** how fast the eyes, heart, gut and muscles catch up with the brain. The order of events follows published research, but the speeds are not measurements

Circadia is not medical advice.

## Privacy

Sleep times and watch averages are kept in the visitor's own browser. The Apple Health file is read on the device and never uploaded. The only thing sent anywhere is the chosen city's location, to Open-Meteo for the daylight forecast.

## Credits

- Body mesh adapted from the [MakeHuman](https://github.com/makehumancommunity/makehuman) base mesh, CC0
- [Weather data by Open-Meteo.com](https://open-meteo.com/), CC BY 4.0
- Research sources are linked on each page
