# Until the Fire Dies

Keep a campfire alive through seven nights in a forest that changes with each run. A bright fire scares the creatures away. Once it weakens, they can steal its heat from outside the circle.

[Play in your browser](https://kevintngo.github.io/until-the-fire-dies/) · [Watch the 35-second trailer](https://kevintngo.github.io/until-the-fire-dies/trailer.mp4)

![Until the Fire Dies](site/forest.jpg)

## Play

Use a current browser with WebGL 2. For offline play, save the HTML file or build it with the commands below. All models, textures, sounds, fonts and game logic are embedded. No account, network connection or API key is required to play. On a phone, serve the file from a static web host and open the page in the browser. A file manager preview may disable JavaScript.

A run saves locally about every four seconds and on pause. Use the same browser and address to continue. Local file storage can be unavailable in private browsing or restricted file viewers. Starting a new forest replaces your save after confirmation. Death ends the run.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Walk | W A S D or up and down | Left stick |
| Look | Mouse, drag, or left and right arrows | Swipe outside the controls |
| Sprint | Hold Shift while moving | Push the stick to its edge |
| Gather | Walk over a sparkling bundle | Walk over a sparkling bundle |
| Feed the fire | E | Feed fire |
| Build or wait for dusk | C | Camp |
| Flash the lantern | Space or F | Flash |
| Pause or change settings | P or Escape | Pause icon |

### The first night

On your first run, the guide walks you through feeding the fire, finding wood and stopping the first creature. The clock waits while you learn to gather. Follow the arrow to the sparks, then follow it home. Once you return, night falls in a few seconds. Stay near the fire and listen for heavy footsteps. When the creature pulls embers toward its mouth, flash your lantern or add a log.

The guide speaks in American English and every step has on-screen directions. Turn the voice off under Pause → Settings. Choose Skip tutorial or press G to play on your own.

### Protecting the fire

A dry fire at 70% or higher keeps creatures from draining it. The notch on the fire meter marks that threshold. A fresh log restores up to 29 percentage points, interrupts an active drain and drives nearby creatures back. Away from camp, the lantern gives you a way to escape. It takes 18 seconds to recharge.

Build a rain shelter at camp with two wood before the second night. The first rain arrives 24 seconds into the second day, or immediately if you skip to dusk. Exposed flames sputter, the safe circle shrinks and rain puts the fire out. A storm soaks it even faster. The shelter keeps the fire dry for the rest of the run. You still need fuel. Saves from earlier versions that have reached day two or later get a shelter automatically.

Use three logs for a stone ring that slows fuel consumption, three for a larger wood rack, or four for watch lights that widen the protected circle. The upgrades become permanent for the current run.

Ruins hide supply caches that restore a heart and recharge the lantern. Ordinary wood returns every second dawn.

The game includes lightning, sudden sounds and pursuit. Reduced motion is available under Pause → Settings. It disables lightning flashes, camera bob and impact shake. The lantern and campfire still emit changing light.

## Build from source

Use a current Node.js installation and run these commands in the project directory.

```sh
npm ci
npm run build
npm test
```

The build writes a standalone index.html using src, art, LICENSE and licenses. The main branch holds the editable source. GitHub Pages serves the standalone game, favicon, Apple touch icon and social preview from the gh-pages branch. Rebuild and test before deploying an update to that branch. To self-host, place the contents of site and art/icon.svg alongside index.html. Rename icon.svg to favicon.svg. For a local preview server, run `python3 -m http.server 8080` in this folder and visit [localhost](http://localhost:8080/).

The tests cover the guided first night, gathering wood before rain, shelter construction, weather exposure, creature footfalls, fire defenses, seeded terrain, collisions, resource collection, persistence, upgrades, creature attacks, lantern defense, extinction, seven nights and the embedded volume data. They accelerate the game clock and position the player at supplies for the campaign test.

## Fire and environment

[Hearth.blend](blender/Hearth.blend) contains the gas domain, nine animated sources and the custom log meshes. The browser ray marches a 64-frame loop of the Blender flame field. It samples the field in three dimensions, clips the result against scene depth, and adds small-scale turbulence, refraction, light and ember motion. The game's fuel, feeding and weather alter the effect. The fluid solver runs offline. The large temporary simulation cache is omitted.

The baked geometry and volume are already in art. To regenerate them from the scripts, use Blender 5.2 and Python with NumPy. Run these commands from the project root with Blender on your path. They create a local fire-cache directory and regenerate the included Blender scene and fire assets.

```sh
blender -b --factory-startup --python-exit-code 1 --python blender/pyre.py
blender -b --factory-startup --python-exit-code 1 --python blender/fuel.py
python3 blender/pack.py
npm run build
```

The forest uses instanced geometry, distance-based meshes, normal-mapped rock and bark scans, directional shadows, ground contact shading, depth-based mist and wet surfaces. Fir boughs, reed beds, ferns and standing water vary with elevation and moisture. Creature footfalls follow the distance traveled. Each impact shifts in volume and stereo position as the creature circles the camp. Touch devices use smaller render targets, fewer volume samples and a shorter draw distance for dense vegetation.

See [art credits](licenses/art.txt), [Three.js](licenses/three.txt), [Cormorant](licenses/cormorant.txt) and [DM Sans](licenses/dm-sans.txt) for provenance and license terms.

## License

The game source and build scripts are available under the [MIT License](LICENSE). Bundled third-party materials retain their own licenses. See [art credits](licenses/art.txt) for the scanned and generated assets.
