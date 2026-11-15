# 豆豆的技术札记

Leo / 豆豆0o 的轻量博客。Markdown + 小型 Node.js 静态构建器，GitHub Pages 托管。无 Hexo、无前端框架、无后台、无数据库。

## 使用

需要 Node.js 22 或更新版本。

```sh
npm ci
npm run dev
```

打开 http://127.0.0.1:4321 。修改后重新运行 dev，或运行 `npm run build` 后刷新。构建输出为 dist。

```sh
npm run new -- "文章标题"
npm run new -- "未完成的想法" --draft
npm run build
npm run check
```

## 写作

文章位于 content/posts，每篇 Markdown 顶部只需要：

```yaml
---
title: 一篇新札记
date: 2026-11-16
slug: a-new-note
tags: [AI, Engineering]
---
```

`slug` 可省略，默认使用文件名；发布后不要变更。`description` 可自定义摘要，`draft: true` 隐藏草稿。支持表格、代码高亮、LaTeX 公式、HTML、自动目录。图片放同名目录，使用 `![说明](./图片.png)`。附件同样处理。

站点日常信息只在 site.config.mjs 修改，8 个字段；导航与页面结构由模板统一维护。旧文章保留原 abbrlink 和 URL。日记、LeetCode、数据挖掘页面保留原地址并设置 noindex，不进入文章搜索与 RSS。

## 功能

首页分页、标签、时间归档、全文搜索（标题/标签/正文）、RSS、sitemap、SEO、深浅色切换、目录定位、阅读进度、阅读时间、复制代码/链接、上一篇/下一篇、404、打印样式和移动端布局。

评论沿用原 GitHub Issues：在文章底部进入已有讨论，未有线程的新文可以发起 Issue。保留历史评论，但不嵌入旧 Gitalk，也不携带 OAuth secret。评论交互发生在 GitHub。

## 发布

开发与写作统一使用 blog 分支。`.github/workflows/pages.yml` 会安装锁定依赖、构建、检查并发布到 GitHub Pages。首次上线需将仓库 Settings → Pages → Source 改为 GitHub Actions。自定义域名继续使用 doudou0o.com，保留 Enforce HTTPS。

当前 redesign/fieldnotes 是本地待审阅版本，尚未切换线上发布源。master 保留旧站生成文件作为回退。上线时在明确授权后将变更合入 blog 并推送，不需要再维护生成文件分支。

## 目录

- content/posts：文章与同名附件目录
- content/pages：旧日记及专题页面
- content/comments.json：历史讨论链接
- public：静态文件、验证文件和域名
- web：统一样式与少量浏览器脚本
- scripts：构建、预览、新建与检查
- site.config.mjs：站点信息

## 回退与边界

旧 Hexo 源码保留于本地 `backup/hexo-before-redesign` 分支以及完整原仓库备份。新系统没有浏览器后台、账户体系、云端草稿、阅读量统计。日记的 noindex 只控制索引，不是访问权限。

历史正文按原样保留，仅转换旧图片语法并修正三处跨文章 PPT 附件路径。旧文章中的外部图片与外部链接可能随第三方站点变化；本地检查不保证外部服务可用。
