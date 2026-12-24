# LiquidGlass-Vue Project Guide

These project-specific instructions apply throughout the repository and supplement the global rules. Follow the user's current explicit instructions first. Communicate in Simplified Chinese by default. Keep code, commands, and technical identifiers in English.

## Getting started

- Run `git status -sb` and `git log -3 --oneline` to check the current branch, uncommitted changes, and recent commits. Preserve the user's work. When asked to pull the latest code, prefer `git pull --ff-only`.
- Use Node.js 22.12 or later and npm. Run `npm ci` on first setup or after the lockfile changes. For local previews, start only the current version by default with `npm run dev -- --host 127.0.0.1`. Verify the actual port and requested page before sharing the link.
- Use [package.json](package.json) as the source of truth for the version, dependencies, build commands, and package entry points. When the user groups several changes into one release, use a single version. Run `npm version <version> --no-git-tag-version` to update both the manifest and lockfile. The website's version badge reads the package version directly.

## Where to make changes

| Task | Start here |
| --- | --- |
| Vue components, public API, and types | [src/components/](src/components/), [index.ts](src/components/index.ts), [vite.lib.config.ts](vite.lib.config.ts) |
| Glass rendering, background snapshots, and transitions | In [src/components/upstream/](src/components/upstream/), see `engine.ts`, `GlassLayer.vue`, `dom-snapshot.ts`, `glass-gather.ts`, and `glass-sweep.ts` |
| Website navigation, routing, localization, and styles | In [src/site/](src/site/), see `App.vue`, `main.ts`, `locale.ts`, and `site.css` |
| Component catalog, interactive examples, and API docs | In `src/site/`, see `catalog.ts`, `catalog-demos.ts`, `component-docs.ts`, and [examples/](src/site/examples/) |
| Changelog and documentation for tools | [component-updates.ts](src/site/component-updates.ts), [ChangelogView.vue](src/site/ChangelogView.vue), [scripts/agent-docs.ts](scripts/agent-docs.ts), [SKILL.md](public/skills/liquidglass-vue/SKILL.md) |

- Keep website-only changes in `src/site/` so they leave library defaults intact. When adding a component, check its exports, types, catalog preview, interactive examples, and documentation in both languages. Use `src/site/examples/<slug>.vue` for the main example. The live preview and code panel share that source.
- Update the [Chinese README](README.md) and [English README](README.en.md) when the public API changes. Write changelog entries in both languages, describe what changes for users, and link to relevant examples.
- Starting with the 2026-12-15 swipe list fix, add a separate entry for each component you add or update in [component-updates.ts](src/site/component-updates.ts). Use the catalog slug, date (`YYYY-MM-DD`), and Chinese and English titles and descriptions. This single entry appears on both `/components/<slug>#changelog` and `/guide/changelog`. Keep site-wide news in [ChangelogView.vue](src/site/ChangelogView.vue).
- When reviewing the [upstream React project](https://github.com/bilalgursen/liquid-glass), compare changes with the [original port baseline](https://github.com/bilalgursen/liquid-glass/commit/476bd84cf60d344ce76c76625bfde2ece43bfe4b) and the current Vue implementation. Distinguish merged commits from open pull requests. Port relevant changes selectively, preserving Vue interactions, existing optimizations, copyright notices, and the [upstream license](LICENSE.upstream).
- Prefer `getGlassEngine()` for custom glass effects. Register views after mount and remove views and listeners on unmount. Preserve fallbacks for SSR, unavailable WebGL2, context loss, and reduced motion. If `sweepPage()` returns `false`, the caller must still perform the intended page update exactly once.

## Verification

- Match verification to the change. For documentation only, check links, paths, and commands. For Vue or TypeScript changes, run `npm run check`. A full `npm run build` includes type checking, the website build, static asset verification, and the library build. The website goes to `dist/` and the library to `dist-lib/`.
- Exercise UI changes on the affected pages. As relevant, cover desktop and mobile layouts, light and dark themes, Chinese and English, touch, and keyboard navigation. Run `node perf/kit/check-glass.mjs` for glass rendering, select, and transition regressions.
- For performance changes, follow [perf/README.md](perf/README.md) to compare production builds on the same device with the same interactions. Use a 393 × 780 touch viewport, DPR 2, 6× CPU slowdown, and full GPU speed. Alternate builds for four rounds by default. With the baseline on port 5221 and the candidate on 5222, run the following command and adapt the scenarios to the change.

```sh
npm run perf:ab -- --a http://127.0.0.1:5221 --b http://127.0.0.1:5222 --pages sweep,home-to-catalog --rounds 4 --dpr 2 --out perf/out/ab
```

- Check sample validity, interaction outcomes, WebGL errors, and console errors. Use the medians and verdicts from [stats.mjs](perf/kit/stats.mjs). Report gains, regressions, and changes below the threshold. Identify the emulated environment. For visual comparisons, record frames with `perf:frames` and compare screenshots and canvas hashes with `perf:pixels`.
- `npm run perf` rewrites `perf/budget.json` and `src/site/perf-report.ts`. Run it only when refreshing the baseline and the website's performance page. Keep final reports and per-round data in [perf/results/](perf/results/). Put temporary output in `perf/out/` or a separate temporary directory and clean it up when done.

## Publishing and resuming releases

Publish only what the user has authorized. For a full stable release, follow [RELEASE.md](RELEASE.md) and complete the checks below. Verify the source push, Git tag, GitHub Release, npm package, and website separately. After an interruption, check the actual state of each and resume only the unfinished steps.

1. **Identify the release commit.** Check `origin`, branch protection rules, remote tags, the npm account, and published versions. Follow the repository's pull request requirements. Build from a clean checkout and record the full commit SHA. If a tag already exists, verify its target. Never move a published tag.
2. **Verify npm.** Inspect the `npm pack` file list before publishing. After publication, check the version, `dist.integrity`, and `latest` on the public registry. Install in a new temporary project with an empty npm cache. Verify the installed version, component imports, `@thegw/liquidglass-vue/style.css`, and type declarations. If npm accepts the publication but the tarball still returns 404, keep the archive and retry the lookup and download without publishing again.
3. **Verify GitHub.** Confirm that the remote release tag points to the build SHA. Check the GitHub Releases list separately. If the release is missing, follow the previous release's Chinese notes format. Include user-visible changes, relevant examples, and the install command. Use the following commands for a new stable release. Preserve the existing `Latest` designation when publishing a prerelease or adding a historical release.

   ```sh
   repo=TuDouPn/LiquidGlass-Vue
   version=$(node -p 'require("./package.json").version')
   tag="v$version"
   gh release list --repo "$repo" --limit 10
   # Only create a missing release. Set notes to the path of the reviewed release notes.
   gh release create "$tag" --repo "$repo" --verify-tag --latest \
     --title "LiquidGlass-Vue $tag" --notes-file "${notes:?Set notes to the release notes file path}"
   gh api "repos/$repo/releases/latest" --jq '[.tag_name, .draft, .prerelease, .html_url]'
   ```

4. **Deploy the website.** Build from the same commit. Check the existing OpenResty configuration and asset paths. The current asset prefix is `/liquidglass-vue/<first 12 characters of the commit SHA>/`. Upload to a separate version directory and verify the assets before backing up and switching the site configuration. Test the configuration before a graceful reload. Restore the previous configuration if verification fails. Keep older assets available for pages that are already open.
5. **Verify production.** Check the deployed version, language switching, and asset loading on the [website](https://www.liquidglass-vue.cn/) and [changelog](https://www.liquidglass-vue.cn/guide/changelog). Open and reload `/guide`, `/components/button`, and `/perf` directly. Verify that the old `/#/guide` bookmark resolves to `/guide` and that the apex domain redirects to the HTTPS `www` address while preserving the path and query string. Keep the redirects from both legacy hosts (`shenduzhiyou.com` and `www.shenduzhiyou.com`) working for existing bookmarks.

Report the version, commit SHA, relevant links, verification results, and any unfinished work. Keep credentials, one-time verification links, and private keys out of the repository.
