import assert from 'node:assert/strict';
import {guideProductLabel} from '../shared/guide-product-label.js';
import {DatabaseSync} from 'node:sqlite';
import {onRequestGet as show} from '../functions/guide/[[slug]].js';
import {onRequestPut as put,onRequestGet as get} from '../functions/api/guides/[[slug]].js';
import {onRequestGet as sitemap} from '../functions/sitemap.xml.js';
import {requestConnection,connectionStatus,listConnections,manageConnection} from '../server/guide-connections.js';
import {productConnections} from '../server/guide-connections.js';
import {onRequestPost as saveProduct} from '../functions/api/cloud/products.js';
import {onRequestPost as savePhoto} from '../functions/api/cloud/image.js';
import {mac} from '../server/cloud.js';
import {createHash} from 'node:crypto';
const sqlite=new DatabaseSync(':memory:');
const DB={async batch(statements){return statements.map(statement=>/^\s*SELECT/i.test(statement.sql)?statement.all():statement.run());},prepare(sql){let args=[];return {sql,bind(...values){args=values;return this;},first(){return sqlite.prepare(sql).get(...args);},all(){return {results:sqlite.prepare(sql).all(...args)};},run(){return {meta:sqlite.prepare(sql).run(...args)};}};}};
sqlite.exec('CREATE TABLE mm_products(id TEXT PRIMARY KEY,published INTEGER,deleted INTEGER,payload TEXT,revision INTEGER DEFAULT 1,updated_at TEXT)');
sqlite.prepare('INSERT INTO mm_products(id,published,deleted,payload) VALUES(?,1,0,?)').run('p1',JSON.stringify({name:'초음파',model:'V7',image:'assets/test.jpg',gallery:['assets/test.jpg','assets/side.jpg','assets/back.jpg','assets/extra.jpg'],descriptionHtml:'<p><img src="/media/detail.webp"></p>'}));
const env={DB,GUIDE_PUBLISH_TOKEN:'test-only',ADMIN_PASSWORD:'local-test-admin-password'};
const draft={revision:0,published:false,productId:'p1',title:'초음파 안내',summary:'구성 안내',body:'소개 문단\n\n## 구성\n\n<script>test</script>\n\n사용 문단\n\n마무리 문단',images:['assets/test.jpg']};
function ctx(path,slug,options){return {env,params:{slug},request:new Request('https://medicalmarket.co.kr'+path,options)};}
const write=(payload,token='test-only')=>put(ctx('/api/guides/v7',['v7'],{method:'PUT',headers:{Authorization:'Bearer '+token},body:JSON.stringify(payload)}));
const view=()=>show(ctx('/guide/v7',['v7']));
const localToken='mm_guide_'+'a'.repeat(64);
const localHeaders={Authorization:'Bearer '+localToken};
const localStatus=()=>connectionStatus(ctx('/api/guide-connections/status',[],{headers:localHeaders}));
const pairBody=JSON.stringify({token_hash:createHash('sha256').update(localToken).digest('hex'),client:'Windows test'});
const pair=()=>requestConnection(ctx('/api/guide-connections/pair',[],{method:'POST',body:pairBody}));
const requestPair=await pair();
assert.equal(requestPair.status,201);
const {id}=await requestPair.json();
assert.equal((await (await pair()).json()).id,id);
assert.equal((await (await localStatus()).json()).state,'pending');
assert.equal((await write(draft,localToken)).status,403);
const value=`${Date.now()+60000}.nonce`;
const admin={Origin:'https://medicalmarket.co.kr',Cookie:`mm_admin=${value}.${await mac(value,env)}`};
const manage=(action,headers=admin)=>manageConnection(ctx('/api/guide-connections',[],{method:'POST',headers,body:JSON.stringify({id,action})}));
assert.equal((await manage('approve',{Origin:admin.Origin})).status,401);
assert.equal((await manage('approve',{...admin,Origin:'https://example.com'})).status,403);
assert.equal((await manage('approve')).status,200);
sqlite.prepare('UPDATE mm_guide_connections SET expires_at=? WHERE id=?').run(Date.now()-1,id);
assert.equal((await (await localStatus()).json()).state,'active');
assert.equal((await get(ctx('/api/guides?admin=1',[],{headers:localHeaders}))).status,200);
assert.equal((await write({...draft,published:true},localToken)).status,200);
import {onRequestGet as downloadPhoto} from '../functions/api/guide-photo.js';
const filename='2f76a337-0c41-6468-701c-757e1492ea86.webp',photoPath='/media/'+filename;
let storageReads=0;
const download=(headers=localHeaders,name=filename)=>downloadPhoto({
  request:new Request('https://medicalmarket.co.kr/api/guide-photo?slug=v7&name='+encodeURIComponent(name),{headers}),
  env:{DB,MEDIA:{async get(key){storageReads++;assert.equal(key,'product-images/'+filename);return {body:'test'}}}}
});
sqlite.exec('SAVEPOINT photo');
sqlite.prepare("UPDATE mm_products SET payload=json_set(payload,'$.image',?)").run(photoPath);
assert.equal((await download()).status,404);
sqlite.prepare('UPDATE mm_guides SET images=?').run(JSON.stringify([photoPath]));
assert.equal((await download({})).status,403);
assert.equal((await download({Authorization:'Bearer mm_product_'+'a'.repeat(64)})).status,403);
assert.equal((await download(localHeaders,'../'+filename)).status,404);
for(const flag of ['mm_products SET deleted=1','mm_products SET published=0','mm_guides SET published=0']){
  sqlite.exec('SAVEPOINT hidden; UPDATE '+flag);
  assert.equal((await download()).status,404);
  sqlite.exec('ROLLBACK TO hidden; RELEASE hidden');
}
assert.equal(storageReads,0);
const downloaded=await download();
assert.equal(downloaded.status,200);
assert.equal(downloaded.headers.get('content-type'),'image/webp');
assert.match(downloaded.headers.get('cache-control'),/no-store/);
assert.equal(storageReads,1);
sqlite.exec('ROLLBACK TO photo; RELEASE photo');
console.log('Photo visibility, auth, storage isolation passed');
const listedConnections=await (await listConnections(ctx('/api/guide-connections',[],{headers:admin}))).json();
assert.equal(listedConnections.connections[0].id,id);
assert.equal('token_hash' in listedConnections.connections[0],false);
assert.equal((await manage('revoke')).status,200);
assert.equal((await (await localStatus()).json()).state,'revoked');
assert.equal((await download()).status,403);
assert.equal((await write(draft,localToken)).status,403);
sqlite.exec('DELETE FROM mm_guides');
assert.equal((await write(draft,'wrong')).status,403);
assert.equal((await write({...draft,images:['https://invalid.test/test']})).status,400);
assert.equal((await write(draft)).status,200);
assert.equal((await view()).status,404);
assert.equal((await write(draft)).status,409);
assert.equal((await write({...draft,revision:1,published:true})).status,200);
const html=await (await view()).text();
for(const value of ['BlogPosting','&lt;script&gt;','<small>메디컬마켓</small>','href="/product.html?id=managed-p1">초음파 자세히 보러 가기 (견적 요청 가능)</a>','/assets/test.jpg','<h2>구성</h2>'])assert.ok(html.includes(value),value);
const listed=(await (await get(ctx('/api/guides?q=v7',[]))).json()).guides;
assert.equal(listed.length,1);
assert.deepEqual(JSON.parse(listed[0].images),['assets/test.jpg','assets/side.jpg','assets/back.jpg','assets/extra.jpg']);
assert.ok(!html.includes('/media/detail.webp'));
assert.match(html,/<p>소개 문단<\/p><figure><img[^>]+><\/figure><h2>구성<\/h2>/);
assert.match(html,/<p>사용 문단<\/p><figure><img[^>]+><\/figure><p>마무리 문단<\/p>/);
assert.equal((await write({...draft,revision:2,published:true,images:['assets/side.jpg','/media/detail.webp']})).status,400);
assert.equal((await write({...draft,revision:2,published:true,images:['assets/side.jpg','assets/back.jpg']})).status,200);
const chosen=(await (await get(ctx('/api/guides/v7',['v7']))).json()).images;
assert.deepEqual(chosen,['assets/side.jpg','assets/back.jpg']);
assert.ok((await (await sitemap({env})).text()).includes('/guide/v7'));
sqlite.exec('UPDATE mm_products SET deleted=1');
assert.equal((await view()).status,404);
assert.equal((await (await get(ctx('/api/guides',[]))).json()).guides.length,0);
assert.equal(guideProductLabel('legacy-1681439960','등록 상품명'),'병원용 혈압계 BPBIO320_내장');
assert.equal(guideProductLabel('p1','초음파'),'초음파');
console.log('Guide API, visibility, rendering, search and sitemap passed');

const productToken='mm_product_'+'b'.repeat(64);
const productHeaders={Authorization:'Bearer '+productToken};
const productPayload={id:'new-product',name:'New product',model:'MM-1',maker:'Maker',categoryIds:['20'],gallery:[],image:'',descriptionHtml:'',published:true};
const connectProduct=await productConnections.requestConnection(ctx('/api/product-connections/pair',[],{
  method:'POST',body:JSON.stringify({token_hash:createHash('sha256').update(productToken).digest('hex'),client:'Product test'})
}));
assert.equal(connectProduct.status,201);
const productConnectionId=(await connectProduct.json()).id;
const manageProduct=(action,headers=admin)=>productConnections.manageConnection(ctx('/api/product-connections',[],{
  method:'POST',headers,body:JSON.stringify({id:productConnectionId,action})
}));
const register=(payload,headers=productHeaders)=>saveProduct(ctx('/api/cloud/products',[],{
  method:'POST',headers,body:JSON.stringify(payload)
}));
assert.equal((await register(productPayload)).status,403);
assert.equal((await manageProduct('approve',{Origin:admin.Origin})).status,401);
assert.equal((await manageProduct('approve')).status,200);
assert.equal((await register(productPayload,localHeaders)).status,403);
assert.equal((await write(draft,productToken)).status,403);
assert.equal((await register({...productPayload,revision:1})).status,403);
assert.equal((await register({...productPayload,deleted:true})).status,403);
const photo=Buffer.from('RIFF0000WEBPtest-data');
const objects=new Map();
env.MEDIA={head:async key=>objects.get(key),put:async(key,value,metadata)=>objects.set(key,metadata)};
const photoHash=createHash('sha256').update(photo).digest('hex');
const upload=await savePhoto(ctx('/api/cloud/image',[],{method:'POST',body:photo,headers:{
  ...productHeaders,'Content-Type':'image/webp','X-Image-SHA256':photoHash
}}));
assert.equal(upload.status,200);
const {url}=await upload.json();
assert.equal((await register({...productPayload,image:url,gallery:[url]})).status,200);
assert.equal((await register(productPayload)).status,409);
assert.equal((await manageProduct('revoke')).status,200);
assert.equal((await register({...productPayload,id:'revoked-product'})).status,403);
console.log('Product pairing, scope isolation, image upload, create-only access and revocation passed');
