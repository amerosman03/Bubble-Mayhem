# Bubble Mayhem

Aim, bounce, and pop through a colorful arcade in space. Play 30 handcrafted Classic boards, survive Endless, or chase a high score in a 120-second Time Attack. Every fifth Classic level is a challenge.

## Launch

From the project directory, run `python3 -m http.server 3000` or `npm start` with Python 3 installed. Open `http://localhost:3000` in a modern browser. The source site uses ES modules and should be served over HTTP. No package installation is needed to play.

## Deploy with GitHub Pages

1. In the GitHub repository, open **Settings → Pages → Build and deployment** and select **GitHub Actions** as the source.
2. Merge the game and [Pages workflow](.github/workflows/pages.yml) into `main`. Every push to `main`, including a merged pull request, triggers a tested deployment. Pull requests targeting `main` run the checks without publishing.
3. To redeploy manually, choose **Actions → Test and deploy Bubble Mayhem → Run workflow**, select `main` and run it. Other branches only run the checks.

The workflow installs locked dependencies, runs the engine tests, builds the game and tests it in Chromium and WebKit under `/Bubble-Mayhem/`. It publishes only `dist/` using the built-in GitHub token and the `github-pages` environment. After deployment, it fetches the [public project page](https://amerosman03.github.io/Bubble-Mayhem/) and compares its SHA-256 checksum with the tested `index.html`. The check allows time for the update to propagate and fails if Pages keeps serving an older build or the README.

For a manual static build, use Node.js 24, run `npm ci` and then `npm run build`. Publish `dist/index.html` as `index.html`. It embeds all fonts, artwork, scripts, styles and font licenses. The source uses relative URLs, and the release needs no path configuration.

No backend, account, environment variables, analytics or external runtime services are used. High scores, stars, unlocks, achievements and settings use local storage under `bubble-mayhem.v1`. Saves are specific to the browser and origin. Localhost and the deployed site have separate saves. Private browsing or clearing site data may discard them. If storage is blocked, progress lasts for the session. Use HTTPS or localhost for direct clipboard access. If the browser refuses the clipboard request, the score text can be selected manually.

## Play

Choose **How to Play → Try Tutorial** to practice. The same guide lists all six powers and four obstacles. Tap the trophy on the menu for mode records.

| Action | Pointer or touch | Keyboard |
| --- | --- | --- |
| Aim | Move the mouse or drag | Left / right arrow |
| Shoot | Click or release | Enter or up arrow |
| Swap | Tap Next or the loaded bubble | Space |
| Pause | Pause button | P or Escape |
| Toggle sound | Speaker button | M |

Match three or more, cut clusters loose and keep the lowest bubbles above the pink line. Each shot fills a ceiling segment unless frozen. Ordinary ammo only uses colors still on the board. Power shots come from a shuffled bag, usually once every six to eight bubbles.

Each successful hit earns 10 points, each pop beyond three adds 5, and each falling bubble adds 25. Consecutive successes build a multiplier up to ×5. Banking a successful shot adds another 50%. Finishing a Classic level earns a star. The second and third stars require 35 and 72 points per initial bubble, respectively. Pause to see the next target. Replaying preserves your best score and stars.

## Verify and extend

- `npm test` runs the Node.js test suite, including deterministic playthroughs of every Classic board. The simulated player chooses from real aim angles and swaps. It never edits the live board to clear a level.
- For desktop and touch checks, run `npm ci`. If system Chromium is unavailable, run `npx playwright install chromium` or set `CHROMIUM_PATH` to a compatible executable. With the development server running, run `npm run test:browser`.
- Run `npm run build` followed by `npm run test:pages` to test the production bundle on a temporary local server under the project path. For both browser engines, install them with `npx playwright install --with-deps chromium webkit` and run `TEST_WEBKIT=1 npm run test:pages` in a POSIX shell. Both engines check the first tap on **How to Play** in fresh iPhone SE, 13 and 14 Pro Max profiles, then test the tutorial, touch controls and rotation. Chromium also checks drag and release, cancellation and keyboard play.
- For an iPhone Safari device check, play the tutorial in portrait, rotate while aiming, switch apps during Time Attack, resume and reload after earning a score. Verify the controls stay inside the safe area, audio resumes after a tap, and scores survive the reload.
- Edit `levels.js` for board layouts and `engine.js` for collision, attachment, scoring and progression rules. `renderer.js` draws the game. `scene.js`, `assets/` and `style.css` provide the backdrop and menus. Web Audio generates the effects in `sound.js`.

The artwork and branding were created for Bubble Mayhem. Lilita One and Nunito are bundled locally, and the title uses modified Titan One lettering. Their SIL Open Font License notices are in `assets/`.
