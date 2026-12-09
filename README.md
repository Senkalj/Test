# Studio 01

An interactive Three.js television studio. Drag to orbit, scroll or pinch to zoom, and use the camera presets to explore the set. Save PNG captures the current view.

## Publish with GitHub Pages

Place these files at the root of a public GitHub repository. In **Settings → Pages**, select **Deploy from a branch**, choose **main** and **/(root)**, then save. GitHub displays the public website URL after deployment.

## Edit the studio

Edit the Three.js scene in `scene.js` or the interface in `template.html`. Run `npm ci` and `npm run build`, then copy `dist/index.html` to `index.html` to update the Pages site.
