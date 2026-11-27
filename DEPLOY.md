# Deploying the demo to GitHub Pages

This is a checklist to run **after** the public repository exists. Nothing in this repo deploys by itself until you push to GitHub.

The repository root must be this app folder (`package.json`, `LICENSE`, `.github/` at the top level).

## Steps

1. **Create a public GitHub repository** with this folder as its root. The MIT `LICENSE` is already at the root, so do not let GitHub generate another one.
2. **Add the remote and push** (replace `<user>` and `<repo>`):
   ```bash
   git remote add origin https://github.com/<user>/<repo>.git
   git branch -M main
   git push -u origin main
   ```
   The workflow triggers on pushes to `main`, so the default branch must be named `main`.
3. **Enable Pages:** repository **Settings > Pages > Build and deployment > Source = GitHub Actions**. Do this once. If the first workflow run fails at the deploy step because Pages was not enabled yet, enable it and re-run the workflow.
4. **Push triggers the workflow** `.github/workflows/deploy-pages.yml` ("Deploy to GitHub Pages"). It runs `npm ci`, `npm run build`, uploads `dist/` and deploys it. You can also start it manually from the **Actions** tab (`workflow_dispatch`).
5. **Demo URL:** `https://<user>.github.io/<repo>/`

### Why no repo name is hard-coded

`vite.config.ts` sets `base: './'` (relative). The built `index.html` references its assets with relative paths, so the same build works under any project-pages sub-path (`/<repo>/`), at a user-pages root, or from a plain static host. No repository name appears anywhere in the config or code.

Shared links (`?s=...`) are built from the page's current URL, so they also work under the project-pages sub-path.

## Verify

- Actions tab: both the `build` and `deploy` jobs are green.
- Open `https://<user>.github.io/<repo>/` and start a series.
- Check that the index page and an asset both return HTTP 200. Find the asset path in the page source (the hashed `.js` file under `assets/`):
  ```bash
  curl -sI https://<user>.github.io/<repo>/ | head -n 1
  curl -sI https://<user>.github.io/<repo>/assets/<hashed-file>.js | head -n 1
  ```
  Both should print `HTTP/2 200`.
- Use **Copy share link**, open the link in a private window, and confirm the same series loads.

## Roll back

- **Bad release:** revert the offending commit on `main` (`git revert <sha>` and push). The workflow redeploys the previous state.
- **Take the demo offline:** Settings > Pages > unpublish the site (or set Source back to "Deploy from a branch" with no branch selected), and/or disable the workflow in the Actions tab.
