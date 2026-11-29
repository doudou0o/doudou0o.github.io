# 豆豆0o 的个人博客

Astro + Markdown / HTML，GitHub Pages 托管。视觉按 2026-11-28 更新交接实现：默认水墨远山，保留四张背景，透明阅读区、淡白列表底、暖白文字与浅杏色强调。

右上角图片按钮每次切换到下一张背景，刷新和跨页面保留选择。四张背景统一额外压暗 10%，沙滩落日、临海露台只翻转背景图层。

## 本地使用

推荐 Node.js 24 LTS（最低 22.23.4，与当前 Astro 要求一致）。

```sh
npm ci
npm run dev
```

预览地址：http://127.0.0.1:4880 。这是本轮新实现，不是旧的 4875 预览。

```sh
npm run build
npm run check
npm test
npm run preview
```

浏览器检查（macOS Chrome）：`npm run test:browser`。完整 HTML / 视频 / 读书笔记临时样本检查：`npm run test:media`，需要本地 ffmpeg；测试后会删除样本并重新构建真实内容。

## 写文章

```sh
npm run new -- "文章标题" --slug=stable-slug
npm run new -- "读书笔记" --slug=book-note --category=life --type=reading
npm run new -- "互动页面" --slug=interactive-page --html=full
npm run new -- "图解文章" --slug=diagram --html=fragment
```

新内容默认是草稿。审阅后把 `draft` 改为 `false`，再构建和确认发布。

- Markdown 位于 `content/posts/*.md`。
- HTML 位于 `content/html/<id>/`，其中 `meta.json` 存文章信息，`index.html` 存内容；相邻资源一并管理。
- 标题、日期为必填；新建命令同时生成稳定 ID 和 slug。历史文章保留 abbrlink。
- 分类 `tech`（技术）支持 `article`（文章）、`video`（视频）；`life`（日常）还支持 `reading`（读书笔记）、`game`（游戏）。类型与文章的文件格式独立。
- 标签、摘要、更新日期、系列可选。游戏是内容类型，不自动运行或托管游戏服务。
- Markdown 附件放同名目录，用 `./图片.png` 引用。HTML 资源放在自身目录；完整 HTML 原样发布并在博客阅读页中嵌入，也可独立打开。
- 只扫描 `content/posts/*.md` 和 `content/html/<id>/meta.json` 作为文章入口；附件目录里的 Markdown 可以作为公开下载文件，不会被当作文章。
- 文章附件默认随正文公开；带 `draft: true` 或 `published: false` 的 Markdown、同名附件目录及带此标记的 HTML 子目录不会复制。隐藏文件、`private` / `diary` / `local` 目录和符号链接也不发布。私人日记仍须保存在仓库之外。
- 视频使用 `video: ./clip.mp4`，字幕使用 `captions: ./captions.vtt`，不自动播放。超过 GitHub 文件／仓库限制的视频应使用合适的外部媒体地址。
- 读书笔记可填 `book: { title: 书名, author: 作者, cover: 图库ID }`。
- `cover` 和 `book.cover` 必须引用图库 ID，而非任意图片路径。

## 图库

图库清单：`content/photos/gallery.json`。当前附带的是终稿截图重建的站点插画，已明确标注，不代表 Leo 的个人摄影或旅行经历。

```sh
npm run photo -- add /绝对路径/照片.jpg --id=my-photo --alt=图片描述 --caption=照片说明 --category=日常
npm run photo -- crop my-photo 60 40
npm run photo -- hero my-photo
npm run photo -- home my-photo another-photo
npm run photo -- about my-portrait
```

裁切采用非破坏式焦点坐标（0–100%）。图库原图保存在 `content/photos/assets/`，只有公开条目会复制到构建输出。首页展示和文章封面都从这个图库选择。管理发生在本地，没有公开编辑后台。

## 评论、统计与打赏

- Giscus 文章讨论和独立留言板已经实现，以 `post:<稳定ID>`（留言板为 `page:guestbook`） 匹配；历史 Gitalk Issues 仍有入口。
- 需要仓库启用 Discussions、安装 Giscus App，然后填写 `site.config.mjs` 中的 repoId / categoryId / guestbookCategoryId。未配置时显示真实状态与 GitHub 交流入口。
- 浏览次数预留 HTTPS 计数接口适配，`viewsEndpoint` 为空时不请求、不显示虚假数字。GET `?id=...` 查询，POST 记录一次浏览，返回 `{ "count": 123 }`。服务须支持站点 CORS；前端不放密钥。本地预览不计数，同标签页 session 内只 POST 一次。
- 旧 LeanCloud 历史数据已于 2026-11-29 确认可读取，尚未导出或迁移。用户确认统计后续再接；后续事项见 [next-todo.md](next-todo.md)。
- 打赏使用 `public/donate/` 的现有微信／支付宝收款码，不提交订单或记录付款结果。

## 发布

`blog` 是新站的默认分支、日常开发基线和发布分支；`master` 冻结保留旧 Hexo 站点用于回退。GitHub Actions 只在推送 `blog` 时发布；PR 到 `blog` 构建和检查，不部署。新站已经上线，Pages 已使用 GitHub Actions。

生产发布必须由 Leo 明确授权。域名 `doudou0o.com` 与 HTTPS 保留。剩余事项和已完成的验收见 [next-todo.md](next-todo.md)。

站内搜索、RSS、sitemap、归档均只包含公开内容。构建会保留旧 `.html` 地址与标题锚点，不需要读者更换书签。Astro 负责生成页面，最后一步仅把历史页面放回原地址。

## 私人内容与边界

日记已经从本分支的当前文件树移除，本机保留在仓库之外；不构建、不索引、不发布。旧提交可能仍包含历史日记，本次未改写 Git 历史。不要把日记重新加入仓库。

完整 HTML 是作者自己维护的可信页面，不接收访客上传。HTML 的脚本、外部服务与移动端仍需逐篇审阅。内部检查不保证第三方图片或服务可用。

简书／公众号／小红书分发属于第二期，本期没有接入、发布或预建插件框架。

详细交接见 [docs/implementation.md](docs/implementation.md)，视觉约束见 [docs/visual-reference/manifest.json](docs/visual-reference/manifest.json)。
