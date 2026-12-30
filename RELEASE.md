# LiquidGlass-Vue 发版手册

用户要求发布或继续发布新版时，按本手册执行，并完成 npm 安装与 GitHub 标签的验证。npm 包为 `@thegw/liquidglass-vue`，公开 registry 为 `https://registry.npmjs.org/`，GitHub 源码仓库为 [TuDouPn/LiquidGlass-Vue](https://github.com/TuDouPn/LiquidGlass-Vue)。官网部署有独立流程。

## 1. 确定要发的版本

在仓库根目录核对当前分支、提交、远端和 npm 账号。

```sh
git status --short --branch
git remote get-url origin
git fetch origin main --tags
npm pkg get name version
version=$(node -p 'require("./package.json").version')
release_tag="v$version"
if [ "$version" = 0.1.0 ]; then release_tag="npm-v$version"; fi
npm whoami --registry=https://registry.npmjs.org/
npm view @thegw/liquidglass-vue versions --json --registry=https://registry.npmjs.org/
```

- **首次发布或继续一次失败的发布**，优先核对 `package.json` 里的版本。如果这个版本在 npm 返回 `E404`，且已有对应的 Git 标签，就使用标签对应的源码。遇到网络错误，先重试查询，确认版本状态后再继续。
- **发布下一个版本**，优先使用用户指定的版本。用户只说「发新版」时，小修复升级 `patch`，新增兼容功能升级 `minor`。涉及不兼容改动时，先与用户确定版本号和迁移说明。
- **目标版本已存在**，先核对这是不是上一次成功发布的结果。如果只是继续上次任务，从验证和补齐 Git 标签开始。如果有新改动，使用下一个版本号。

需要改版本时，先确保发布分支已经包含待发改动，并且本地工作区和远端分支状态明确。用 `npm version` 同步更新 `package.json` 和 `package-lock.json`。下面用补丁版举例。

```sh
npm version patch --no-git-tag-version
git diff -- package.json package-lock.json
git add package.json package-lock.json
git commit -m "Release v$(node -p 'require("./package.json").version')"
```

发布时使用干净的源码提交。新版本的标签为 `v<版本号>`，首个 npm 版本 `0.1.0` 对应 `npm-v0.1.0`。已有该版本的发布标签时，用 `git rev-parse "${release_tag}^{commit}"` 核对提交。如果它与 `HEAD` 不同，在标签对应提交的临时工作目录构建，可以让 npm 包和 GitHub 源码对得上。

## 2. 构建并检查安装包

使用 Node.js 22.12 或更高版本。用同一个终端保留 `version` 和 `release_dir` 变量。

```sh
npm ci
npm run check
npm run build:lib
version=$(node -p 'require("./package.json").version')
release_dir=$(mktemp -d)
archive="$release_dir/thegw-liquidglass-vue-$version.tgz"
npm pack --pack-destination "$release_dir"
tar -tzf "$archive"
```

检查打包清单里有 `dist-lib/liquidglass-vue.js`、`dist-lib/liquidglass-vue.css`、`dist-lib/index.d.ts`、`README.md`、`LICENSE` 和 `LICENSE.upstream`。构建或打包失败时，修复后重新构建检查。

## 3. 发布到 npm

使用有发布权限的 npm 账号，在支持交互的终端发布上一步检查过的安装包。

```sh
npm publish "$archive" --access public --registry=https://registry.npmjs.org/
```

默认用 `latest` 发布稳定版。预发布版使用用户指定的标签，例如 `--tag next`。遇到 `EOTP` 或浏览器验证提示时，让账号持有人完成验证后继续。遇到 `E403` 时，根据 npm 返回的原因检查包权限或账号双重验证设置。[npm 双重验证指引](https://docs.npmjs.com/configuring-two-factor-authentication/)

发布命令报错、超时或断开连接后，先查询该版本。发布可能已经成功，查询结果可以决定该验证还是重试。

首次发布时，如果 npm 提示正在处理，registry 可能先显示 `0.0.0-stage` 占位版本。此时保留已提交的安装包，等待 registry 提供目标版本，再验证安装。

```sh
npm view "@thegw/liquidglass-vue@$version" version dist.integrity --registry=https://registry.npmjs.org/
npm dist-tag ls @thegw/liquidglass-vue --registry=https://registry.npmjs.org/
```

## 4. 验证并同步 GitHub

确认 npm 返回目标版本和预期的 dist-tag 后，用临时项目从公开 registry 安装，并检查组件、样式和类型声明。恢复发布时，如果当前终端没有 `release_dir`，先用 `release_dir=$(mktemp -d)` 创建临时目录。完成后清理本次的临时目录。

```sh
npm install --prefix "$release_dir/verify" "@thegw/liquidglass-vue@$version" --registry=https://registry.npmjs.org/
(
  cd "$release_dir/verify"
  node --input-type=module -e '
    import assert from "node:assert/strict"
    import { existsSync, readFileSync } from "node:fs"
    import { GlassButton } from "@thegw/liquidglass-vue"
    const manifest = JSON.parse(readFileSync("node_modules/@thegw/liquidglass-vue/package.json", "utf8"))
    assert.equal(manifest.version, process.argv[1])
    assert(GlassButton)
    assert(existsSync(new URL(import.meta.resolve("@thegw/liquidglass-vue/style.css"))))
    assert(existsSync("node_modules/@thegw/liquidglass-vue/dist-lib/index.d.ts"))
  ' "$version"
)
```

核对发布标签指向用于构建的提交。已有正确标签时保留它。发布新版本且标签还不存在时，先创建带说明的标签，再推送发布分支和标签。

```sh
release_tag="v$version"
if [ "$version" = 0.1.0 ]; then release_tag="npm-v$version"; fi
git tag -a "$release_tag" -m "LiquidGlass-Vue npm v$version"
git push --atomic origin main "refs/tags/$release_tag"
```

如果 npm 已发布但 Git 推送失败，从同步 GitHub 步骤继续。完成后汇报 npm 版本、GitHub 标签、提交号和验证结果。发布页使用 [npm 包页面](https://www.npmjs.com/package/@thegw/liquidglass-vue)。

## 官网路由

`npm run build` 分别生成中文和英文 HTML。中文首页和按钮文档在 `dist/index.html`、`dist/components/button.html`，英文版在 `dist/en/index.html`、`dist/en/components/button.html`。上传整个 `dist/`，保留子目录结构。

发布前，按现有部署流程将**全部 HTML** 中以 `./` 开头的资源 `src` 和 `href` 改用 `/liquidglass-vue/<提交 SHA 前 12 位>/` 前缀。保留 `<base href="/">` 和以 `/` 开头的站内路由链接。改写后在本地再次运行 `node scripts/verify-static-build.mjs`，核对每页的中英文标题、路径标记和静态资源。

在 OpenResty 中将原来统一重写到 `/index.html` 的页面规则替换为下例。将 `root` 换成本次上传的实际版本目录，与首页同步切换。无论地址末尾是否带 `/`，均优先返回本页 HTML，保留浏览器中的原路径和查询参数。旧别名等没有对应文件的路由继续交给 Vue Router。

```nginx
location = /en { return 301 /en/$is_args$args; }
location = /en/ {
    root /srv/www/liquidglass-vue/<sha12>;
    try_files /en/index.html =404;
    expires -1;
}
location ~ ^(?<page>/(?:en/)?(?:(?:guide|components)(?:/[^/.]+)?|perf|playground))/?$ {
    root /srv/www/liquidglass-vue/<sha12>;
    try_files $page.html /index.html;
    expires -1;
}
location ~ ^/(?:robots\.txt|llms-full\.txt|sitemap\.xml|social/home-(?:zh-CN|en)\.jpg)$ {
    root /srv/www/liquidglass-vue/<sha12>;
    types { text/plain txt; application/xml xml; image/jpeg jpg; }
    charset utf-8;
    try_files $uri =404;
    expires -1;
}
```

保留现有首页、版本化静态资源、`/llms.txt`、`/agent/`、`/skills/liquidglass-vue/` 和 404 规则。若 `/agent/` 限制文件类型，允许 `index.json` 并为 `json` 配置 `application/json`。检查 `/robots.txt`、`/sitemap.xml`、`/llms-full.txt`、`/agent/index.json` 和两张分享图片能从官网的固定路径读取。

切换后检查 `/guide`、`/components/button`、`/perf`、`/playground` 和对应的 `/en/` 页面原始响应，确认 `data-prerender` 等于请求路径，脚本和样式来自本次发布。再用浏览器直接访问并刷新，验证切换语言时保留查询参数和锚点、`/#/guide` 跳转到 `/guide`、`/components/agent-orb` 跳转到 `/components/thinking-orbs`。
