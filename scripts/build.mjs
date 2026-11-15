import fs from 'node:fs/promises';
import path from 'node:path';
import MarkdownIt from 'markdown-it';
import matter from 'gray-matter';
import hljs from 'highlight.js';
import katex from 'katex';
import texmath from 'markdown-it-texmath';
import config from '../site.config.mjs';
const out = path.resolve('dist');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const strip = s => s.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const md = new MarkdownIt({html:true, linkify:true, highlight:(s,l) => l && hljs.getLanguage(l) ? hljs.highlight(s,{language:l}).value : esc(s)}).use(texmath,{engine:katex,delimiters:'dollars',katexOptions:{throwOnError:false,strict:'ignore',trust:false}});
let headings=[], legacyIds=[];
md.renderer.rules.heading_open = (tokens,i) => {
 const title=tokens[i+1].content; const base=legacyIds[headings.length] || title.replace(/<[^>]*>/g,'').trim().replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-|-$/g,'') || 'section'; let id=base;let n=1;while(headings.some(h=>h.id===id))id=`${base}-${n++}`;
 headings.push({title,id,level:Number(tokens[i].tag.slice(1))});return `<${tokens[i].tag} id="${id}">`;
};
function render(source,ids=[]){headings=[];legacyIds=ids;const html=md.render(source);return {html,toc:[...headings]};}
async function exists(p){try{await fs.access(p);return true;}catch{return false;}}
async function write(url,content){const rel=url.endsWith('/')?`${url}index.html`:url;const dest=path.join(out,decodeURIComponent(rel));await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,content);}
const tagsOf = d => [...new Set([...(Array.isArray(d.tags)?d.tags:d.tags?[d.tags]:[]),...(Array.isArray(d.categories)?d.categories:d.categories?[d.categories]:[])])].map(String);
const tagUrl = t => `/tags/${encodeURIComponent(t)}/`;
const comments=JSON.parse(await fs.readFile('content/comments.json','utf8'));
const legacyAnchors=JSON.parse(await fs.readFile('content/legacy-anchors.json','utf8'));
const posts=[]; const routes=new Set();
await fs.rm(out,{recursive:true,force:true}); await fs.mkdir(out,{recursive:true});
await fs.cp('public',out,{recursive:true}); await fs.cp('web',`${out}/assets`,{recursive:true});
await fs.cp('node_modules/katex/dist',`${out}/assets/katex`,{recursive:true});
await fs.copyFile('node_modules/highlight.js/styles/github-dark-dimmed.min.css',`${out}/assets/code.css`);
for(const file of (await fs.readdir('content/posts')).filter(f=>f.endsWith('.md'))){
 const {data:d,content:raw}=matter(await fs.readFile(`content/posts/${file}`,'utf8'));
 if(d.draft===true || d.published===false)continue;
 if(!d.title || !d.date)throw Error(`${file}: title and date are required`);
 const date=d.date instanceof Date?d.date.toISOString().slice(0,10):String(d.date).slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date)))throw Error(`${file}: invalid date`);
 const slug=String(d.abbrlink??d.slug??file.replace(/\.md$/,''));
 if(!/^[\p{L}\p{N}_-]+$/u.test(slug))throw Error(`${file}: invalid slug`);
 const url=d.abbrlink?`/archives/${slug}.html`:`/posts/${encodeURIComponent(slug)}/`;
 if(routes.has(url))throw Error(`Duplicate route ${url}`);routes.add(url);
 const assetDir=`content/posts/${file.slice(0,-3)}`;
 if(await exists(assetDir))await fs.cp(assetDir,`${out}/archives/${slug}`,{recursive:true});
 let source=raw.replace(/^(#{1,6})[\u00a0\u3000]+/gm,'$1 ').replace(/\.\/\{\{\s*abbrlink\s*\}\}\//g,`/archives/${slug}/`).replace(/\{%\s*img\s+(?:full-image\s+)?(\S+)(?:\s+\d+\s+\d+)?\s*%\}/g,(_,url)=>`![插图](${url})`);
 // Local post assets use an explicit stable path, including new directory-style posts.
 source=source.replace(/(\]\(|src=["'])\.\/(?!\{)([^)"']+)/g,`$1/archives/${slug}/$2`);
 const {html,toc}=render(source,legacyAnchors[slug]);const plain=strip(html);
 const excerpt=d.description||strip(render(source.split('<!-- more -->')[0]).html).slice(0,150);
 posts.push({title:String(d.title),date,url,tags:tagsOf(d),html,toc,plain,excerpt,minutes:Math.max(1,Math.ceil(plain.length/450)),comments:d.comments!==false, file});
}
posts.sort((a,b)=>b.date.localeCompare(a.date));
const tags=[...new Set(posts.flatMap(p=>p.tags))].sort();
const tagLinks = p => p.tags.map(t=>`<a class="tag" href="${tagUrl(t)}">${esc(t)}</a>`).join('');
function layout(title,url,body,{description=config.description,article=false,noindex=false}={}){
 const full=title===config.title?title:`${title} · ${config.title}`;
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(full)}</title><meta name="description" content="${esc(description)}">${noindex?'<meta name="robots" content="noindex,follow">':''}<link rel="canonical" href="${config.url}${url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="${article?'article':'website'}"><meta property="og:url" content="${config.url}${url}"><meta name="color-scheme" content="light dark"><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><link rel="alternate" type="application/rss+xml" title="${esc(config.title)}" href="/feed.xml"><link rel="stylesheet" href="/assets/style.css">${article?'<link rel="stylesheet" href="/assets/katex/katex.min.css"><link rel="stylesheet" href="/assets/code.css">':''}<script src="/assets/theme.js"></script><script src="/assets/app.js" defer></script></head><body><a class="skip" href="#main">跳至内容</a><div class="reading-progress" aria-hidden="true"></div><header class="site-header"><a class="brand" href="/" aria-label="豆豆的技术札记首页"><span class="brand-mark">d<span>·</span></span><span>doudou0o<span class="brand-caption"> / 技术札记</span></span></a><nav aria-label="主导航"><a ${url==='/'?'aria-current="page"':''} href="/">文章</a><a ${url.startsWith('/archives/')&&!article?'aria-current="page"':''} href="/archives/">归档</a><a ${url==='/about/'?'aria-current="page"':''} href="/about/">关于</a><a class="search-trigger" href="/search/" aria-label="搜索文章">搜索 <kbd>/</kbd></a><button class="theme-toggle" aria-label="切换深浅色主题" title="切换深浅色主题">◐</button></nav></header><main id="main">${body}</main><footer class="site-footer"><div><a class="footer-brand" href="/">doudou0o<span> / 保持好奇，慢慢积累。</span></a><p>© ${new Date().getUTCFullYear()} Leo · 豆豆0o</p></div><div class="footer-links"><a href="${config.github}">GitHub ↗</a><a href="/feed.xml">RSS ↗</a><a href="mailto:${config.email}">联系 ↗</a></div></footer><dialog id="search-dialog" aria-labelledby="search-label"><div class="search-head"><label id="search-label" for="search-input">搜索札记</label><button id="search-close" aria-label="关闭搜索">Esc</button></div><input type="search" id="search-input" placeholder="搜索标题、标签或正文…" autocomplete="off"><p id="search-status" role="status">输入关键词，搜索所有文章。</p><div id="search-results"></div><p class="search-help">全文搜索 · 所有内容留在你的浏览器中</p></dialog></body></html>`;
}
function row(p,i){return `<article class="post-row"><div class="post-date"><time datetime="${p.date}">${p.date.replaceAll('-','.')}</time></div><div><div class="post-tags">${tagLinks(p)}</div><h2><a href="${p.url}">${esc(p.title)}</a></h2><p>${esc(p.excerpt)}</p><span class="read-time">${p.minutes} 分钟阅读</span></div><a class="row-arrow" href="${p.url}" aria-label="阅读${esc(p.title)}">↗</a></article>`;}
const pages=Math.ceil(posts.length/config.pageSize);
for(let n=1;n<=pages;n++){
 const url=n===1?'/':`/page/${n}/`;
 const hero=n===1?`<section class="home-intro"><div><p class="eyebrow">LEO'S BLOG <span>始于 2016</span></p><h1>把问题想清楚，<br>把想法做出来<span class="accent">。</span></h1><p class="intro-copy">我是 Leo，豆豆0o。<br>在这里记录 AI、软件工程与系统设计，<br class="desktop-break">也记录技术之外，值得留意的生活。</p><a class="text-link" href="/about/">关于我 <span>↗</span></a></div><aside class="intro-aside"><span class="aside-label">持续探索</span><div class="orbit" aria-hidden="true"><span class="orbit-center">d.</span><span class="orbit-dot"></span></div><p>从原理到实践，<br>让知识慢慢连成线。</p></aside></section>`:'';
 await write(url,layout(config.title,url,`${hero}<section class="writing-section"><div class="section-heading"><div><p class="eyebrow">THE NOTEBOOK</p><h${n===1?2:1}>${n===1?'文章与思考':`文章 · 第 ${n} 页`}<span class="count">${posts.length}</span></h${n===1?2:1}></div><a class="text-link" href="/archives/">全部归档 ↗</a></div><div class="topic-filter"><a class="active" href="/">全部文章</a>${tags.map(t=>`<a href="${tagUrl(t)}">${esc(t)}</a>`).join('')}</div>${posts.slice((n-1)*config.pageSize,n*config.pageSize).map((p,i)=>row(p,(n-1)*config.pageSize+i)).join('')}<nav class="pagination" aria-label="文章分页">${Array.from({length:pages},(_,i)=>`<a ${i+1===n?'aria-current="page"':''} href="${i===0?'/':`/page/${i+1}/`}">${String(i+1).padStart(2,'0')}</a>`).join('')}</nav></section>`));
}
function pageHead(eyebrow,title,desc=''){return `<div class="page-heading"><p class="eyebrow">${eyebrow}</p><h1>${esc(title)}</h1>${desc?`<p>${esc(desc)}</p>`:''}</div>`;}
await write('/archives/',layout('文章归档','/archives/',`${pageHead('THE ARCHIVE','一路写下来的事',`${posts.length} 篇文章，按时间收好。`)}<div class="archive-layout">${[...new Set(posts.map(p=>p.date.slice(0,4)))].map(y=>`<section class="year-group"><h2>${y}<span>${posts.filter(p=>p.date.startsWith(y)).length} 篇</span></h2><div>${posts.filter(p=>p.date.startsWith(y)).map(p=>`<a class="archive-row" href="${p.url}"><time>${p.date.slice(5).replace('-',' / ')}</time><span>${esc(p.title)}</span><span>↗</span></a>`).join('')}</div></section>`).join('')}</div>`));
// Preserve historical year/month archives and archive pagination entry points.
for(const period of [...new Set(posts.flatMap(p=>[p.date.slice(0,4),p.date.slice(0,7).replace('-','/')]))]){
 const url=`/archives/${period}/`;const matching=posts.filter(p=>p.date.startsWith(period.replace('/','-')));
 await write(url,layout(`${period} 归档`,url,`${pageHead('THE ARCHIVE',`${period} 的文章`)}${matching.map(row).join('')}`));
}
for(let n=2;n<=pages;n++){const url=`/archives/page/${n}/`;await write(url,layout('文章归档',url,`${pageHead('THE ARCHIVE','文章归档')}<a class="text-link" href="/archives/">查看完整时间归档 ↗</a>${posts.slice((n-1)*config.pageSize,n*config.pageSize).map(row).join('')}`));}
await write('/tags/',layout('标签','/tags/',`${pageHead('TOPICS','从一个话题出发')}<div class="tag-index">${tags.map(t=>`<a href="${tagUrl(t)}"><span>${esc(t)}</span><span>${posts.filter(p=>p.tags.includes(t)).length} 篇 ↗</span></a>`).join('')}</div>`));
for(const tag of tags)await write(tagUrl(tag),layout(tag,tagUrl(tag),`${pageHead('TOPIC',tag,`${posts.filter(p=>p.tags.includes(tag)).length} 篇相关札记`)}<a class="text-link" href="/tags/">← 全部标签</a>${posts.filter(p=>p.tags.includes(tag)).map(row).join('')}`));
for(const [i,p] of posts.entries()){
 const threads=comments.filter(c=>c.title===p.title);const discussion=threads.length?threads.map((c,j)=>`<a class="text-link" href="${c.url}">查看${j?'早期':''}讨论 #${c.url.split('/').pop()} ↗</a>`).join(' '):`<a class="text-link" href="${config.github}/doudou0o.github.io/issues/new?title=${encodeURIComponent(`讨论：${p.title}`)}&body=${encodeURIComponent(config.url+p.url)}">在 GitHub 发起讨论 ↗</a>`;
 const toc=p.toc.filter(t=>t.level<=3);
 const body=`<header class="article-header"><a class="back-link" href="/archives/">← 返回文章归档</a><div class="post-tags">${tagLinks(p)}</div><h1>${esc(p.title)}</h1><p class="article-meta"><time>${p.date}</time><span>${p.minutes} 分钟阅读</span><span>Leo / 豆豆0o</span></p></header><div class="article-layout"><article class="prose">${p.html}<div class="article-tools"><button data-copy-link>复制文章链接</button><a href="#main">回到顶部 ↑</a></div>${p.comments?`<section class="comments"><p class="eyebrow">CONVERSATION</p><h2>接着聊聊</h2><p>想法、补充和不同意见，都欢迎。讨论保存在 GitHub Issues 中。</p>${discussion}</section>`:''}<nav class="post-navigation" aria-label="相邻文章">${posts[i+1]?`<a href="${posts[i+1].url}"><small>← 上一篇</small>${esc(posts[i+1].title)}</a>`:'<span></span>'}${posts[i-1]?`<a href="${posts[i-1].url}"><small>下一篇 →</small>${esc(posts[i-1].title)}</a>`:''}</nav></article><aside class="toc">${toc.length?`<p class="eyebrow">这篇文章</p><nav aria-label="文章目录">${toc.map(t=>`<a class="level-${t.level}" href="#${t.id}">${esc(t.title)}</a>`).join('')}</nav>`:''}<a class="toc-rss" href="/feed.xml">通过 RSS 订阅 ↗</a></aside></div>`;
 await write(p.url,layout(p.title,p.url,body,{article:true,description:p.excerpt}));
}
await write('/about/',layout('关于 Leo','/about/',`${pageHead('BEHIND THE NOTES','你好，我是 Leo。','也可以叫我豆豆0o。')}<div class="about-layout"><article class="prose"><p class="lead">软件工程师、AI 平台负责人。<br>关心技术如何解决问题，也关心系统如何长久运转。</p><h2>我在做什么</h2><p>我的工作围绕 AI Agent、LLM 应用与企业级平台展开，也涉及产品规划、系统架构设计和技术团队管理。</p><p>喜欢从原理出发，走到可以运行、可以维护的实现。比起堆砌工具，更在意正确性、简洁性与可靠性。</p><h2>这里会写什么</h2><p>AI 与自动化实践，软件工程与架构设计，学习中的推导、踩过的坑，以及偶尔的生活记录。</p><p>旧文章保留写作时的样子。其中的技术版本和结论可能已经过时，阅读时请结合发布日期。</p><h2>一起交流</h2><p>可以在文章的 GitHub 讨论中留言，也可以通过邮件联系我。</p><div class="about-links"><a href="${config.github}">GitHub ↗</a><a href="mailto:${config.email}">Email ↗</a><a href="/feed.xml">RSS ↗</a></div></article><aside class="about-aside"><p class="eyebrow">WORKING PRINCIPLES</p><p>Think deeply.<br>Build simply.<br>Act deliberately.</p><span>保持好奇，持续实践。</span><a href="/notes/">旧日记与专题 ↗</a></aside></div>`));
async function walk(dir){let files=[];for(const e of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);files.push(...(e.isDirectory()?await walk(p):[p]));}return files;}
const legacyPages=[];
for(const f of await walk('content/pages')){if(!f.endsWith('.md'))continue;const {data:d,content}=matter(await fs.readFile(f,'utf8'));const rel=f.slice('content/pages'.length).replace(/\.md$/,'.html');const url=rel.endsWith('/index.html')?rel.slice(0,-10):rel;const {html}=render(content);legacyPages.push({title:d.title||path.basename(f),url});await write(url,layout(d.title||'旧笔记',url,`${pageHead('FROM THE NOTEBOOK',d.title||'旧笔记')}<article class="prose legacy-page">${html}</article>`,{article:true,noindex:true}));}
await write('/notes/',layout('日记与专题','/notes/',`${pageHead('SIDE NOTES','日记与专题','旧站的随手记录，保留在原来的地址。')}<div class="tag-index">${legacyPages.map(p=>`<a href="${p.url}">${esc(p.title)}<span>↗</span></a>`).join('')}</div>`,{noindex:true}));
await write('/search/',layout('搜索','/search/',`${pageHead('FIND A NOTE','搜索札记','搜索文章的标题、标签和正文。')}<form id="page-search" role="search"><label class="sr-only" for="page-query">搜索关键词</label><input id="page-query" type="search" placeholder="试试 Python、特征处理、机器学习…"><button type="submit">搜索</button></form><p id="page-status" role="status">输入关键词开始搜索。</p><div id="page-results"></div><noscript>搜索需要 JavaScript。你也可以浏览<a href="/archives/">文章归档</a>。</noscript>`,{noindex:true}));
await write('/404.html',layout('页面未找到','/404.html',`${pageHead('404 / NOT FOUND','这页暂时找不到。','地址可能有误，也可能内容已经搬家。')}<a class="text-link" href="/archives/">去文章归档找找 ↗</a>`,{noindex:true}));
await write('/search.json',JSON.stringify(posts.map(({title,url,tags,plain,date})=>({title,url,tags,text:plain,date}))));
const latest=posts[0]?.date||'2026-11-16';
await write('/feed.xml',`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(config.title)}</title><link>${config.url}</link><description>${esc(config.description)}</description><language>zh-CN</language><atom:link href="${config.url}/feed.xml" rel="self" type="application/rss+xml"/>${posts.map(p=>`<item><title>${esc(p.title)}</title><link>${config.url}${p.url}</link><guid isPermaLink="true">${config.url}${p.url}</guid><pubDate>${new Date(p.date+'T00:00:00+08:00').toUTCString()}</pubDate><description>${esc(p.excerpt)}</description></item>`).join('')}</channel></rss>`);
await write('/atom.xml',await fs.readFile(`${out}/feed.xml`,'utf8'));
const urls=['/','/about/','/archives/','/tags/',...tags.map(tagUrl),...posts.map(p=>p.url)];
await write('/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u=>`<url><loc>${esc(config.url+u)}</loc></url>`).join('')}</urlset>`);
await write('/baidusitemap.xml',await fs.readFile(`${out}/sitemap.xml`,'utf8'));
await write('/robots.txt',`User-agent: *\nAllow: /\nDisallow: /diary/\nDisallow: /leetcode/\nDisallow: /datamining/\nSitemap: ${config.url}/sitemap.xml\n`);
await write('/.nojekyll','');await write('/CNAME','doudou0o.com\n');
await fs.writeFile('dist/build-report.json',JSON.stringify({posts:posts.length,tags:tags.length,legacyPages:legacyPages.length,urls,latest},null,2));
console.log(`Built ${posts.length} articles, ${tags.length} tags, ${legacyPages.length} legacy pages → dist/`);
