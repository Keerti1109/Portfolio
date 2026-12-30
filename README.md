# Kirti’s portfolio arcade

A browser-based claw machine for exploring Kirti Shahapurkar’s four projects, internship, education, technical skills, certifications and profile. Visitors can use the claw or open the project index at any time the machine is idle. The model, artwork, fonts, effects and demo clips are served locally.

## Run locally

Use Node.js 22.12 or newer and npm. The development and production builds were tested with Node.js 22.18. Run the following from the directory containing `package.json`.

```sh
npm install
npx playwright install chromium
npm run dev -- --host 127.0.0.1
```

Open [the arcade](http://127.0.0.1:5186/). The Chromium download is only needed for tests and captures. The assets in `public/` are ready to use. Python is optional for syncing the PDF. FFmpeg is only needed to regenerate the clips.

## Visual audit

Open the [comparison viewer](comparison/audit/index.html) locally to switch between eight Playwright viewports, original and updated renders, side-by-side pairs, controls and differences. The [audit report](comparison/audit/README.md) documents the method, remaining differences and release checks. The older captures in the parent directory describe an earlier build.

## Controls

| Action | How to use it |
| --- | --- |
| Enter | After loading, select **Drop me in** with a click, tap or keyboard. The project list opens automatically if 3D initialization fails. |
| Aim and grab | Move the pointer over a prize and click. On a touchscreen, tap a prize directly or drag to aim, release, then press **Grab**. |
| Keyboard | Arrow keys move the target. Space operates the claw. Tab and Enter activate the interface controls. |
| Browse | **Projects** opens every entry directly. **Random pick** prefers an unseen project. **Shake it** applies impulses to the cubes. |
| Inspect the character | Open **About Kirti** and choose **View profile** in the speech bubble. Drag to turn the model. **Close-up** reframes the face and shoulders, **3D model** restores the full figure, and **Portrait** shows the source illustration. |
| View projects | **Play concept demo** starts a video. Previous, Next and the left and right arrow keys switch entries. The top-left project receipt opens the index. It reads **All projects** after scrolling. |
| Go back | Escape closes a panel or cancels a grab. The claw returns the prize and resets. |
| Contact | Choose **Contact** or scroll down over the machine. Scroll up on the panel or choose **Back to arcade** to return. |
| Audio | Sound starts off. **On** enables effects after user interaction. The setting persists under `kirti-sound` in local storage. |

## Portfolio content

1. [Personal details](src/data/personalInfo.ts) contains Kirti’s biography, location, languages, contact details and profile links. The LinkedIn URL is the visible profile address printed in the résumé. The document’s embedded link opens LinkedIn settings. To update the download, replace the root `KirtiShahapurkar.pdf` and run `python scripts/resume.py`. The public copy includes the contact details from the original.
2. [Portfolio entries](src/data/projects.ts) contains Allocator, Smart Placement, Customer Behavior Analysis, Credit Card Analytics, the CINCHIT internship, education, skills and certifications, and About. Four concept videos illustrate the project descriptions with simulated data. Add optional `github` and `live` URLs when individual destinations are available.
3. The first item in `images` is the cover. Additional images appear below the introduction. The repeating background, video and preview image use `tile`, `video` and `poster`. Use root-relative URLs for files under `public/`. Keep the eight entries in sync with the scene positions in [layout.ts](src/experience/Scene/layout.ts) and the numbered cube prints in `public/textures/`. Keep About last.
4. [art.mjs](scripts/art.mjs) draws the cube labels and illustrations using [prizes.json](src/data/prizes.json). Update the JSON titles and palettes when renaming projects, or supply new WebP artwork directly. Regeneration overwrites the corresponding sample files. Review the name and title expectations in `tests/` after editing the content.

## Character and media

The only image used for Kirti is [animate.png](animate.png). [model.mjs](scripts/model.mjs) builds the poses in image coordinates and embeds the original once in the [self-contained GLB](public/models/kirti.glb). [head.mjs](scripts/head.mjs) shapes the face and hair and fits the lashes and jewelry to the surface. The sides and back are artistic approximations from one front illustration. Changing the illustration requires adjusting the mesh outlines, landmarks and texture coordinates.

The app switches the **Standing** and **Sitting** groups, shares the **Suit** group and turns the **Head** around its own pivot. Each group batches meshes by material. The loader and About use the standing pose. The figure on the green cube sits down. The model has no baked animation clips.

| Optional command | Output |
| --- | --- |
| `node scripts/model.mjs` | Rebuild just the GLB from the root illustration. |
| `npm run assets` | Rebuild the GLB, portrait copy, cube prints, artwork, studio environment, font files and nine synthesized WAV effects. |
| `npm run demos` | Generate four six-second silent VP9 WebM concepts and WebP posters. Set `FFMPEG` to an executable with MJPEG input and libvpx-vp9 support. Windows also checks Playwright’s FFmpeg folder. Other platforms default to the executable on PATH. |
| `python scripts/resume.py` | Copy the supplied résumé to `public/` unchanged with standard Python. |

Archivo and Space Mono are distributed locally via Fontsource. Their OFL licenses are in [public/fonts](public/fonts). The recorded reference material is for visual evaluation only. It is excluded from the application and deployment bundle.

## Implementation

- React, TypeScript, Vite, CSS Modules and Zustand handle the interface, dialog navigation, collection state and accessibility. GSAP coordinates the transitions. Howler plays the effects.
- Three.js, React Three Fiber and Drei render the machine. [Shader code](src/shaders) handles the grid, noise, lens displacement, color separation and pixel dissolve. The Three.js loading manager reports asset progress. The last milestones come from rendered frames.
- [Pointer targeting](src/hooks/useMouse.ts) uses a Rapier ray cast with a proximity allowance. [The grab sequence](src/hooks/usePhysics.ts) checks the live cube position, temporarily attaches a captured prize to the moving claw, then restores its pose and dynamic collisions. The cubes support gravity, friction, impact and sleeping. Decorative balls share an instanced mesh and animate together when shaken.
- The [camera](src/experience/Camera/index.tsx) shows a narrower portion of the same pit in portrait. Keyboard and random selections pan to follow the claw. Select **Projects** for direct access to every entry.
- The [scene](src/experience/Scene/index.tsx) uses lazy imports, a fixed physics step, WebP images, adaptive pixel density and lower settings for constrained hardware. The machine pauses behind project dialogs. Reduced motion limits sway and camera movement and shortens grabs.
- WebGL 2 failure, asset errors, a lost scene context or a 16-second startup timeout switch the application to the HTML project list. The same dialogs and contact actions remain available. Reload to retry 3D.

## Test and review

```sh
npm run test
```

Playwright starts or reuses the local Vite server. To test a production preview, start it first and set `BASE_URL` to its URL in the test shell. The suite covers the two grab paths, keyboard controls, recovery, media, navigation, sound persistence, the illustration and GLB texture, fallback behavior and layout changes. Touch and viewport tests use Chromium emulation. Hardware performance and physical phone behavior still need device-specific checks.

For visual analysis, start the development server and use a separate terminal for the following commands. The full workspace already contains the capture results. The portable source archive omits the large reference images and recordings. Run the analysis first when starting from that archive.

| Command | Purpose |
| --- | --- |
| `npm run analyze` | Capture the [public reference](https://www.madebymargarita.com/) at seven sizes, then record additional menu and case-study sequences. This needs network access and can take several minutes. |
| `npm run compare` | Capture fresh reference home views and local views. Use recorded reference loading frames. Save pairs, differences, interface crops, timings and console errors in `comparison/`. |
| `npm run compare -- --archived` | Compare the local build against the previously measured reference without contacting the remote site. |
| `npm run review` | Capture only the local application, including the loader, claw, About, project, demo, contact and phone views. |

For the current full comparison, start the production preview on port 4189 or set `BASE_URL` to its address. From the project root, run the commands below. These capture the live public site, so allow several minutes and an internet connection. The original pre-edit images in `comparison/audit/before` are historical inputs. Keep those files for a before/after report.

```sh
node scripts/fidelity.mjs reference
node scripts/fidelity-settle.mjs reference 1440x900 390x844 1920x1080
node scripts/fidelity-project.mjs reference
node scripts/fidelity.mjs after
node scripts/fidelity-settle.mjs after 1440x900 390x844 1920x1080
node scripts/fidelity-project.mjs after
node scripts/fidelity-report.mjs
```

Run just the final command to regenerate the viewer and the pixel comparisons from existing captures. The application does not depend on the audit directory.

See [reference measurements](reference/reference-analysis.md), [interactions](reference/interactions.md), [motion notes](reference/animation-analysis.md) and [visual review](comparison/README.md). Repeating a run replaces the corresponding screenshots and JSON. The written reports describe the supplied captures.

## Build and deploy

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4186
```

Open [the production preview](http://127.0.0.1:4186/). To run its tests in a second PowerShell window, use the following commands.

```powershell
$env:BASE_URL = 'http://127.0.0.1:4186'
npm run test
```

Publish only the **contents of `dist/`** at the root of a static HTTPS site. The deployment ZIP has `index.html` at its root. On a build host use `npm ci`, `npm run build` and output directory `dist`. No backend, credentials or environment secrets are required. Serve the GLB, WOFF2, WAV, WebP, WebM and PDF files with appropriate media types. Enable HTTP compression for scripts and CSS and byte-range requests for video. Revalidate HTML and unversioned public files on deployment. The hashed files under `assets/` can be cached long-term.

The current URLs assume a root deployment. For a subdirectory, set Vite’s base and update root-relative assets in the source and HTML before building. Use an HTTP server when previewing so module, model and video requests resolve correctly.
