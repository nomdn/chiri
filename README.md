# 柠檬味IPW 博客

[柠檬味IPW](https://nipw.cn)（Lemon IPW，[GitHub](https://github.com/nomdn/ipw-cn)）的项目博客，记录分布式站点测试平台的开发进展、版本变更与技术文章。

基于 [Astro](https://astro.build) 与 [Chiri](https://github.com/the3ash/astro-chiri) 主题构建。

## 本地开发

```bash
pnpm install
pnpm dev
```

`pnpm dev` 会先刷新链接卡片元数据，再启动开发服务器（默认 `http://localhost:4321`）。

## 内容位置

- `src/content/posts/`：博客文章（Markdown / MDX）
- `src/content/about/about.md`：首页顶部的站点介绍
- `src/content/posts/_assets/`：文章内引用的图片，以 `./_assets/...` 引用
- `src/config.ts`：站点信息、Uptime Kuma 状态卡片地址与显示选项

新建文章可用 `pnpm new <title>`（标题前加 `_` 表示草稿，不进入列表），或直接把文件放进 `src/content/posts/`。

## 构建

```bash
pnpm build
```

静态产物输出到 `dist/`。

## 部署

博客静态站点与 Uptime Kuma 状态反代由单个 Cloudflare Worker 托管：

- **自动部署**：推送到 `main` 后由 `.github/workflows/deploy.yml` 构建并执行 `wrangler deploy`（也可在 GitHub Actions 手动触发）。需在仓库 Secrets 中配置 `CLOUDFLARE_API_TOKEN` 和 `CLOUDFLARE_ACCOUNT_ID`。
- **本地部署**：先 `pnpm exec wrangler login`，再执行 `pnpm worker:deploy`（等价于 `pnpm build && wrangler deploy`）。
- **配置**：`wrangler.toml` 指定 Worker 入口 `worker/index.js`、静态资源目录 `dist/` 与 `UPTIME_KUMA_ORIGIN`。

## 许可证

[MIT](LICENSE)
