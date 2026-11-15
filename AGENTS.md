# 豆豆的技术札记

- 默认简体中文，作者 Leo / 豆豆0o。正文保持作者语气，不编造个人经历、项目成果或数据。
- 文章在 `content/posts/*.md`，普通页面在 `content/pages/`，站点信息在 `site.config.mjs`。
- 新文章至少有 title/date，可选 slug/tags/description/draft。新文使用固定 slug；旧文 abbrlink 不可修改，保留 `/archives/<abbrlink>.html`。
- `draft: true` 或 `published: false` 的文章不得出现在网页、RSS、搜索、归档中。
- 图片放在与文章同名目录，Markdown 使用 `./图片.png`，构建时映射到固定资源地址。页面资源放 public。
- 老评论在 content/comments.json 对应的 GitHub Issues，不能重建、删除或丢弃。
- 不引入前端框架、后台、数据库或第三方追踪。搜索只在浏览器本地处理。
- 界面采用低饱和绿、清晰排版，兼容移动端、深色模式、键盘与减少动画设置。
- 完成内容修改后运行 `npm run build && npm run check`；布局/交互修改需浏览器验证。
- 不手动修改 dist，不恢复 Hexo 主题与配置。
- 发布源为 blog。首次上线前将 GitHub Pages Source 切换为 GitHub Actions；保留域名和 HTTPS。
- 推送 blog 会触发生产部署。必须有当前会话的发布授权才推送；开发分支先预览审阅。
- 不提交密钥、OAuth client secret、私人备份、旧 node_modules 或生成的 dist。
