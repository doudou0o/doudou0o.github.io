import fs from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const file='content/posts/qa-draft-fixture.md';
const build=()=>spawnSync(process.execPath,['scripts/build.mjs'],{encoding:'utf8'});
try{
 await fs.writeFile(file,'---\ntitle: QA_DRAFT_SECRET_SENTINEL\ndate: 2026-11-16\nslug: qa-draft-fixture\ndraft: true\n---\nQA_DRAFT_SECRET_SENTINEL\n',{flag:'wx'});
 assert.equal(build().status,0);
 assert(!(await fs.readFile('dist/search.json','utf8')).includes('QA_DRAFT_SECRET_SENTINEL'));
 assert(!(await fs.readFile('dist/feed.xml','utf8')).includes('QA_DRAFT_SECRET_SENTINEL'));
 await assert.rejects(fs.access('dist/posts/qa-draft-fixture/index.html'));
 await fs.writeFile(file,'---\ntitle: Duplicate slug fixture\ndate: 2026-11-16\nabbrlink: efc41243\n---\nTest\n');
 const duplicate=build();assert.notEqual(duplicate.status,0);assert(duplicate.stderr.includes('Duplicate route'));
 console.log('PASS: draft exclusion from pages/search/feed; duplicate routes fail build.');
}finally{await fs.rm(file,{force:true});const result=build();process.stdout.write(result.stdout);if(result.status!==0){process.stderr.write(result.stderr);process.exitCode=1;}}
