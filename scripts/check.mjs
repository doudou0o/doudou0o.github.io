import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve('dist');
async function walk(dir){const all=[];for(const e of await fs.readdir(dir,{withFileTypes:true})){const f=path.join(dir,e.name);all.push(...(e.isDirectory()?await walk(f):[f]));}return all;}
const report=JSON.parse(await fs.readFile('dist/build-report.json','utf8'));
const errors=[],warnings=[];
for(const file of (await walk(root)).filter(f=>f.endsWith('.html'))){
 const html=await fs.readFile(file,'utf8');if(!html.includes('<!doctype html>'))continue;const rel='/'+path.relative(root,file);
 assert(html.includes('<html lang="zh-CN">'),rel+' missing language');
 assert(html.includes('name="viewport"'),rel+' missing viewport');
 assert(!/\{%|\{\{\s*abbrlink/.test(html),rel+' unresolved Hexo syntax');
 for(const m of html.matchAll(/\b(href|src)=["']([^"']+)["']/g)){
  const [,attr,raw]=m;if(/^(https?:|mailto:|data:|javascript:|#)/.test(raw))continue;
  const u=new URL(raw,'https://local'+rel);let target=path.join(root,decodeURIComponent(u.pathname));
  try{const st=await fs.stat(target);if(st.isDirectory())target=path.join(target,'index.html');await fs.access(target);}catch{const msg=`${rel}: ${attr} ${raw}`;(attr==='src'?warnings:errors).push(msg);}
 }
}
const search=JSON.parse(await fs.readFile('dist/search.json','utf8'));assert.equal(search.length,report.posts);assert.equal(new Set(search.map(p=>p.url)).size,report.posts);
assert(search.some(p=>p.title==='机器学习扫盲'&&p.text.includes('特征')));
const feed=await fs.readFile('dist/feed.xml','utf8');assert.equal((feed.match(/<item>/g)||[]).length,report.posts);
const sitemap=await fs.readFile('dist/sitemap.xml','utf8');for(const p of search)assert(sitemap.includes(p.url));
console.log(`Checked ${report.posts} posts, search, RSS, sitemap and local page links.`);
if(warnings.length)console.log('Missing legacy images (source content needs review):\n'+[...new Set(warnings)].join('\n'));
if(errors.length){console.error([...new Set(errors)].join('\n'));process.exitCode=1;}

const legacyRoutes=JSON.parse(await fs.readFile('content/legacy-routes.json','utf8'));
for(const url of legacyRoutes)await fs.access(path.join(root,decodeURIComponent(url)));
const anchors=JSON.parse(await fs.readFile('content/legacy-anchors.json','utf8'));
for(const [slug,ids] of Object.entries(anchors)){const html=await fs.readFile(path.join(root,`archives/${slug}.html`),'utf8');for(const id of ids)assert(html.includes(`id="${id}"`),`Lost old anchor ${slug}#${id}`);}
console.log(`Preserved ${legacyRoutes.length} legacy page URLs and all article heading anchors.`);
