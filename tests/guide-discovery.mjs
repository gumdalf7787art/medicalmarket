import {searchReport} from '../shared/search-performance.js';
const report=searchReport('페이지,클릭수,노출수\nhttps://medicalmarket.co.kr/guide/test,0,"1,400"\nhttps://example.org/guide/other,90,90\nhttps://medicalmarket.co.kr/guide/b,4,100');
assert.deepEqual([report.count,report.clicks,report.impressions,report.review.length],[2,4,1500,1]);
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {initialize,save} from '../server/guides.js';
import {hubPath} from '../server/guide-discovery.js';
import {onRequestGet as guide} from '../functions/guide/[[slug]].js';
import {onRequestGet as sitemap} from '../functions/sitemap.xml.js';
import {onRequestGet as product} from '../functions/product.js';
import {onRequestGet as api} from '../functions/api/guides/[[slug]].js';
const sqlite=new DatabaseSync(':memory:');
const DB={
  batch:queries=>queries.map(q=>q.all()),
  prepare(sql){
    let args=[];
    const q=sqlite.prepare(sql);
    return {bind(...values){args=values;return this},run:()=>({meta:q.run(...args)}),all:()=>({results:q.all(...args)}),first:()=>q.get(...args)};
  }
};
await initialize(DB);
sqlite.exec('CREATE TABLE mm_products(id TEXT PRIMARY KEY,payload TEXT,published INTEGER,deleted INTEGER)');
const maker='테스트 & A/B';
for(let i=0;i<24;i++){
  const p={id:'p'+i,name:'장비 '+i,model:'TEST-'+i,maker,categoryIds:['101010'],image:'/media/app.webp'};
  sqlite.prepare('INSERT INTO mm_products VALUES(?,?,1,0)').run(p.id,JSON.stringify(p));
  await save(DB,'test-'+i,{productId:p.id,revision:0,title:'테스트 '+i,body:'참고 자료: 설명서 | https://example.org/manual\n\n참고 자료: 공격 | javascript:alert(1)',summary:'요약',published:i!==23});
}
sqlite.exec("UPDATE mm_products SET deleted=1 WHERE id='p22'");
const context=path=>({env:{DB},request:new Request('https://medicalmarket.co.kr'+path),params:{slug:path.split('?')[0].split('/').slice(2)}});
async function doc(path){
  const res=await guide(context(path));
  assert.equal(res.status,200);
  return new JSDOM(await res.text()).window.document;
}
const hub=hubPath('manufacturer',maker);
assert.equal((await doc('/guide/browse/all')).querySelector('.directory:last-child a').getAttribute('href'),hub);
assert.equal((await doc(hub+'?page=2')).querySelectorAll('.card').length,2);
assert.equal((await doc('/guide/category/10?q=TEST')).querySelector('meta[name=robots]').content,'noindex,follow');
assert.equal((await guide(context('/guide/category/99'))).status,404);
const post=await doc('/guide/test-1');
assert.equal(post.querySelectorAll('.next-read a').length,4);
assert.equal(post.querySelectorAll('.ref a').length,1);
assert.equal(post.querySelectorAll('a[href^="javascript:"]').length,0);
assert.doesNotMatch(post.body.innerHTML,/test-(22|23)"/);
const xml=await (await sitemap(context('/sitemap.xml'))).text();
assert.ok(xml.includes(hub)&&xml.includes('<lastmod>'));
assert.doesNotMatch(xml,/test-2[23]</);
assert.equal((await (await api({...context('/api/guides?productId=p1'),params:{slug:[]}})).json()).guides[0].slug,'test-1');
await assert.rejects(save(DB,'other-topic',{revision:0,productId:'p1',title:'다른 글',body:'본문',summary:'요약',published:true},true),/중복/);
const shell=readFileSync('dist/product.html','utf8');
const page=id=>product({...context('/product?id=managed-'+id),next:async()=>new Response(shell,{headers:{'content-type':'text/html'}})});
assert.equal((await page('p22')).status,404);
sqlite.prepare('UPDATE mm_products SET payload=json_set(payload,?,?) WHERE id=?').run('$.name','</script><script>bad()</script>$&','p1');
const detail=new JSDOM(await (await page('p1')).text()).window.document;
assert.equal(detail.querySelectorAll('title').length,1);
assert.match(detail.title,/TEST-1/);
assert.equal(detail.querySelectorAll('script:not([src])').length,1);
assert.equal(JSON.parse(detail.querySelector('script[type="application/ld+json"]').textContent).model,'TEST-1');
assert.equal(detail.querySelector('main li a').href,'/guide/test-1');
assert.ok(!detail.head.innerHTML.includes('pages.dev'));
console.log('Directory, archive visibility, search, related links, citations, sitemap, duplicate guard and product HTML passed');
