# Thailand route animation

Plan routes on a map of Thailand, play them as an animation, and save the result as a video.

![Two routes on a map of Thailand, with a sign showing the route count and total distance](docs/screenshot.png)

## Start

Open `index.html` in Chrome and press **Make a route**, or open `app.html` to go straight to the app. It works on computers and phones. There is nothing to install or build, but you need an internet connection for the map, search and roads.

Saving video needs a browser with WebCodecs. The app has been tested in Chrome only.

## Use

1. Search for a place under **Add a stop in Thailand**, or click the map. **Load an example** shows a finished trip.
2. Click a route or stop name to rename it.
3. Choose plane, car, train, boat or walk between stops. Car follows real roads; the others are drawn as curves.
4. Press **Play**. Routes play from the top of the list down, and the total distance shows at the end.
5. Press **Save video** and choose wide, tall or square. Keep the tab visible until the MP4 downloads.

You can also:

- add as many routes and stops as you like
- change a route's color, duplicate it or delete it
- drag the dots handle to reorder routes and stops
- drag a stop on the map to move it
- choose a speed, from Slow to Fastest

Routes are saved in your browser, on your computer only.

## Files

| File | Purpose |
| --- | --- |
| `index.html`, `landing/` | Cover page |
| `app.html`, `style.css` | The app's page and layout |
| `base.css` | Colors, font and buttons shared by both pages |
| `app.js` | Panel, map, search, roads, playback and video export |
| `engine.js` | Route shapes, camera and timing, with no browser code |
| `draw.js` | Draws routes, vehicles and names, for both the page and the video |
| `thailand.js` | Border of Thailand |
| `vendor/` | Bundled libraries and font |

Run the engine tests with Node.js:

```
node --test
```

## Online services

| Service | Used for | What it receives |
| --- | --- | --- |
| [OpenFreeMap](https://openfreemap.org) | Map | The map area you view |
| [Photon](https://photon.komoot.io) | Place search and names | Search text and the spots you click or move stops to |
| [OSRM demo server](https://project-osrm.org) | Roads for car | Coordinates of car stops |

The OSRM demo server is meant for light use. Host your own OSRM server before sharing the app with many people, and change the address in `fetchRoad` in `app.js`.

## Credits

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, © [OpenMapTiles](https://openmaptiles.org). Keep the credit line visible in videos you share.

Built with [MapLibre GL JS](https://maplibre.org) (BSD-3-Clause), [Mediabunny](https://mediabunny.dev) (MPL-2.0), [Lucide](https://lucide.dev) icons (ISC) and the [Overpass](https://overpassfont.org) font (OFL).
