# OpenGym3D

OpenGym3D is an open-source library of reusable 3D fitness movements developed by **CortexaFit**. The goal is to grow a shared catalog that developers can use in training apps, coaching tools and exercise demonstrations.

The library currently includes 10 movements. Each has a stable ID and uses the same JavaScript API. You can sample joint positions at any point in a repetition or explore the movement in the [offline viewer](#try-the-viewer).

![A geometric mannequin performing a barbell squat in the 3D viewer](docs/preview.png)

## Movement catalog

| Equipment | Movement | ID |
| --- | --- | --- |
| Barbell | Back squat | `squat` |
| Barbell | Romanian deadlift | `rdl` |
| Barbell | Bent-over row | `row` |
| Dumbbells | Shoulder press | `press` |
| Dumbbells | Biceps curl | `curl` |
| Dumbbells | Lateral raise | `lateral` |
| Dumbbells | Bent-over reverse fly | `fly` |
| Bodyweight | Standing calf raise | `calf` |
| Bodyweight | Alternating knee raises | `march` |
| Bodyweight | Jumping jack | `jack` |

## Use a movement in your app

Run `npm install ../OpenGym3D` from your project, adjusting the path to your local checkout. The npm package includes the movement library and depends only on Three.js. The [offline viewer](#try-the-viewer) is available separately in the repository.

The second argument to `pose()` is the fraction of a movement cycle. At `0.5`, the mannequin is at the bottom of a back squat.

```js
import { angleAt, pose } from 'opengym3d'

const squat = pose('squat', 0.5)
const { hip, knee, ankle } = squat.sides[0]
console.log(angleAt(hip, knee, ankle))
```

Use `exercises` to build a movement picker from the catalog. This example lists the available dumbbell movements.

```js
import { exercises } from 'opengym3d'

const dumbbellMovements = exercises.filter(
  ({ equipment }) => equipment === 'dumbbells',
)
console.log(dumbbellMovements.map(({ name }) => name))
```

Each entry has a stable `id` and an `equipment` key (`barbell`, `dumbbells` or `bodyweight`). Use these keys in application logic. The `name` and `gear` fields are English display labels.

Positions are `THREE.Vector3` values in meters. Positive Y points up and positive Z points forward. Each side has an `s` value of −1 or +1 along the X axis. The `bar` field is `null` for exercises without a barbell. The function `angleAt` returns the interior angle in degrees, with 180° representing a straight limb. It returns `null` when the angle cannot be measured.

## How movement works

The library calculates joint positions from a **phase** between 0 and 1. At normal speed, the viewer plays one cycle in four seconds. For a squat, phases 0, 0.5, and 1 represent the start, the lowest position, and the return to standing. For alternating knee raises, one cycle includes both sides.

The [squat model](src/motion.js) uses a cosine curve to slow the movement near each turning point. It keeps the ankles fixed, moves the knees forward and outward, and calculates the hip position while keeping the thigh and shin lengths constant. The torso tilts to keep the bar over the midfoot. [The pose generator](src/exercises.js) calculates the remaining joint positions and equipment placement. Both display modes use the same coordinates.

These animations illustrate generic movements. The tests check geometric properties and timing. Have a qualified professional review the movements before using them for coaching or individual assessment.

## Try the viewer

Download the repository using **Code → Download ZIP**, extract it, and open [demo/index.html](demo/index.html) in a browser with WebGL 2 support. The built-in exercises and saved motion tracks work offline. Video analysis also needs a pose model, which you can download in advance.

To inspect the bottom of a squat, try the following steps.

1. Select **Back squat** and drag the timeline to **2.0 s**. Playback pauses as you drag.
2. Switch from **Solid** to **Joints** to see the hips, knees and ankles. Drag to rotate the camera. Pinch or scroll to zoom.
3. Compare **Front** and **Side**, then set the speed to **0.5×** or **0.25×** and press Play to watch the ascent.

For keyboard controls, press Tab until the scene has focus. Use the arrow keys to rotate and Space to pause or resume. To open a specific exercise, append its ID to the viewer URL, for example `demo/index.html?exercise=rdl`.

## Convert a squat video to an interactive 3D movement

1. Film one person with a stationary camera. Keep both feet, knees, hips and shoulders visible throughout the squat. A three-quarter view is a good starting point. Stand upright briefly before and after each set. Get consent and keep personal footage out of the repository.
2. In Chrome or Edge, click **Import squat**. For a bodyweight squat, clear **Add a simulated barbell**.
3. Click **Choose video** and select a clip between 1 and 60 seconds long. MP4 with H.264 video works well. Once analysis finishes, use the timeline to inspect each repetition.
4. Pause at the bottom and compare the **Side** view with your clip. Use **Depth** to adjust the hips by up to 12 cm in either direction. Positive values lower the hips. Select **Estimated** to reset the adjustment.
5. Click **Export JSON** before closing or reloading the page. To replay the movement, choose **Import squat** and then **Open JSON**. Playback only needs the saved track.

The depth adjustment fades out as the mannequin returns to standing. The optional integer `depthCm` in the exported track records this visual adjustment. It does not measure the athlete’s squat depth.

### Analyze a video offline

The video stays on your device. By default, the browser downloads [Pose Landmarker Full v1](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task) from Google when you select a video. To work offline, download the model in advance. Open **Offline options**, click **Choose model** and select the `.task` file before choosing your video.

The viewer verifies the model with SHA-256. Video analysis requires WebAssembly SIMD, DecompressionStream and Web Crypto. Open the file locally or serve it over HTTPS or localhost.

### What the viewer estimates

[MediaPipe](demo/detect.js) samples about 15 poses per second. The [tracking code](src/capture.js) filters unreliable landmarks, interpolates short gaps and smooths hip drop, trunk inclination and knee spacing. During playback, centered smoothing uses a wider time window for torso lean and knee spacing than for hip drop to reduce sudden changes near the bottom. The viewer counts complete descent and return cycles and reports how many samples passed visibility checks. High coverage does not establish joint accuracy.

Only squat conversion is supported. The mannequin uses fixed limb lengths, planted feet and symmetric legs. Arm positions and the bar are simulated. A single view cannot reliably recover depth, asymmetry or the bar path. Compare the replay against the footage before using it as an exercise example.

### Replay a saved track

To replay a parsed JSON export at the bottom of the first detected repetition, use the track duration to convert seconds into a normalized phase.

```js
import { validateTrack, repetitions, pose } from 'opengym3d'

export function firstBottom(track) {
  validateTrack(track)
  const [seconds] = repetitions(track)
  if (seconds === undefined) return null
  return pose('squat', seconds / track.duration, false, track)
}
```

### Real video check

A browser test with [Goulart’s squat video on wger](https://wger.de/api/v2/video/145/) ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)) detected all five visible repetitions in the 22-second original. All 332 samples passed the visibility checks. Estimated bottom positions occurred at 3.26, 7.31, 11.37, 15.56 and 20.14 seconds. A 960 × 540 copy at 15 fps gave the same count, with bottom times within 0.04 seconds. The mannequin appeared shallower than the athlete. This is a single-clip consistency check. The repository excludes the footage.

### Manual timing alternative

Mark the start, turning point, and end of the repetition in seconds. In the example below, the athlete starts at 1 second, reaches the bottom at 3 seconds, and stands up at 4 seconds. [phaseAt](src/tracking.js) maps the two-second descent and one-second ascent to the two halves of the animation.

Run this example from the project root after installing the dependencies.

```js
import { sampleSquat } from './examples/video.js'

const marks = { start: 1, turn: 3, end: 4 }
console.log(sampleSquat(3, marks)) // phase 0.5, bar height, and knee angle
```

In a browser app, pass `video.currentTime` as the first argument to [sampleSquat](examples/video.js) on each frame. This synchronizes the mannequin with the video using your timestamps. The joint positions still come from the model.

## Local development

Use Node.js 22 or later with npm. From the project root, run the following commands.

```sh
npm ci
npm run build
npm test
```

The movement library lives in [src/](src/). The [offline viewer](demo/) uses the same public API as other apps. Edit its JavaScript, CSS or [HTML template](demo/template.html), then run `npm run build` to regenerate `demo/index.html`.

## Add a movement

1. Add a stable ID, English name and equipment key to [the catalog](src/exercises.js) and the table above.
2. Implement the movement in `pose()` so it works both in the viewer and in apps that use the library directly.
3. Add a [test](test/) for a defining feature of the movement. For a calf raise, for example, check that the heels rise while the toes stay planted.
4. Inspect the front and side views, equipment contact and the transition from phase 1 back to 0.

Include a mannequin preview and any known limitations in your pull request. Keep personal videos private.

## License

The [MIT License](LICENSE) covers the project code and procedural geometry, including commercial use. Keep the copyright and license notices when redistributing the software. [Three.js](licenses/THIRD-PARTY.txt) is also MIT-licensed. The bundled MediaPipe runtime is distributed under the [Apache License 2.0](licenses/Apache-2.0.txt). The model weights are downloaded separately. The viewer embeds Geist under the SIL Open Font License 1.1. See [third-party notices](licenses/THIRD-PARTY.txt).
