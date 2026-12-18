import {filterHub,categorySQL,makerSQL} from './guide-discovery.js';
import sanitizeHtml from 'sanitize-html';
import {failure} from './cloud.js';
export const origin='https://medicalmarket.co.kr';
export async function initialize(db){
  await db.prepare(`CREATE TABLE IF NOT EXISTS mm_guides (
    slug TEXT PRIMARY KEY, product_id TEXT NOT NULL, title TEXT NOT NULL,
    summary TEXT NOT NULL, body TEXT NOT NULL, images TEXT NOT NULL,
    published INTEGER NOT NULL, revision INTEGER NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL,
    first_published TEXT)`).run();
  await db.prepare('CREATE INDEX IF NOT EXISTS mm_guides_product_visibility ON mm_guides(product_id,published)').run();
  await db.prepare('CREATE INDEX IF NOT EXISTS mm_guides_public_order ON mm_guides(published,updated DESC,slug)').run();
}
const source=` FROM mm_guides g JOIN mm_products p ON p.id=g.product_id WHERE p.published=1 AND p.deleted=0`;
const imageAddress=url=>typeof url==='string'&&/^(https:\/\/[^\s"<>]+|assets\/[\w./%-]+|\/media\/[\w.-]+)$/.test(url)&&!url.includes('..');
const distinct=urls=>[...new Set(urls.filter(imageAddress))];

export function productGuidePhotos(product){
  const details=[];
  sanitizeHtml(product.descriptionHtml||'',{
    allowedTags:['img'],
    allowedAttributes:{img:['src']},
    exclusiveFilter(frame){
      if(frame.tag==='img')details.push(frame.attribs.src);
      return true;
    }
  });
  const gallery=distinct([product.image,...(product.gallery||[])]);
  const extra=distinct(details).filter(url=>!gallery.includes(url));
  return {gallery,details:extra};
}

function guideWithPhotos(row){
  if(!row)return row;
  const {product_payload,...guide}=row;
  const product=JSON.parse(product_payload);
  const gallery=distinct([product.image,...(product.gallery||[])]);
  const selected=distinct(JSON.parse(guide.images)).filter(url=>gallery.includes(url));
  const photos=selected.length>=2?selected:distinct([...selected,...gallery]);
  return {...guide,images:JSON.stringify(photos.slice(0,4))};
}

const columns=`g.*,${categorySQL} AS category,${makerSQL} AS maker,json_extract(p.payload,'$.name') name,json_extract(p.payload,'$.model') model,json_object('image',json_extract(p.payload,'$.image'),'gallery',json_extract(p.payload,'$.gallery')) product_payload`;
const matching=(admin,q)=>source+(admin?'':' AND g.published=1')+(q?` AND instr(lower(g.title||' '||g.summary||' '||json_extract(p.payload,'$.name')||' '||coalesce(json_extract(p.payload,'$.model'),'')||' '||${makerSQL}),lower(?))>0`:'');
export async function guidePageCount(db,q='',hub=null){
  const row=await db.prepare('SELECT COUNT(*) AS total'+matching(false,q)+filterHub(hub)).bind(...(q?[q]:[]),...(hub?[hub.key]:[])).first();
  return Math.ceil(row.total/20);
}
export async function list(db,q='',page=1,admin=false,hub=null){
  const condition=matching(admin,q)+filterHub(hub);
  return (await db.prepare('SELECT '+columns.replace('g.*','g.slug,g.title,g.summary,g.images,g.published,g.updated')+condition+' ORDER BY g.updated DESC,g.slug LIMIT 21 OFFSET ?').bind(...(q?[q]:[]),...(hub?[hub.key]:[]),(page-1)*20).all()).results.map(guideWithPhotos);
}
export async function read(db,slug,admin=false){
  return guideWithPhotos(await db.prepare('SELECT '+columns+source+' AND g.slug=?'+(admin?'':' AND g.published=1')).bind(slug).first());
}
export async function save(db,slug,input,automated=false){
  if(!/^[a-z0-9][a-z0-9-]{0,119}$/.test(slug))throw failure('글 주소에는 영문 소문자, 숫자, 하이픈을 사용하세요.');
  if(!input||typeof input!=='object')throw failure('글 데이터를 확인하세요.');
  const {productId,images=[],published,revision}=input;
  const fields=['title','summary','body'].map((key,i)=>{
    const s=input[key];if(typeof s!=='string'||!s.trim()||s.length>[200,500,60000][i])throw failure('제목, 요약, 본문 길이를 확인하세요.');return s.trim();
  });
  if(typeof published!=='boolean'||!Number.isSafeInteger(revision)||revision<0||typeof productId!=='string')throw failure('제품 또는 저장 버전을 확인하세요.');
  const product=await db.prepare('SELECT payload FROM mm_products WHERE id=? AND published=1 AND deleted=0').bind(productId).first();
  if(!product)throw failure('공개된 등록 제품을 선택하세요.');
  const p=JSON.parse(product.payload);
  const allowed=new Set(distinct([p.image,...(p.gallery||[])]));
  if(!Array.isArray(images)||images.length>4||images.some(url=>!allowed.has(url)||! /^(https:\/\/|assets\/|\/media\/)/.test(url)))throw failure('선택한 제품의 갤러리에 등록된 사진만 사용할 수 있습니다.');
  const now=new Date().toISOString(),args=[productId,...fields,JSON.stringify([...new Set(images)]),Number(published),now];
  // One atomic write prevents simultaneous first posts from different paired machines.
  const guard=automated?' WHERE NOT EXISTS (SELECT 1 FROM mm_guides WHERE product_id=?)':'';
  const result=revision===0
    ?await db.prepare('INSERT OR IGNORE INTO mm_guides(product_id,title,summary,body,images,published,updated,slug,revision,created,first_published) SELECT ?,?,?,?,?,?,?,?,1,?,?'+guard).bind(...args,slug,now,published?now:null,...(automated?[productId]:[])).run()
    :await db.prepare('UPDATE mm_guides SET product_id=?,title=?,summary=?,body=?,images=?,published=?,updated=?,first_published=coalesce(first_published,?),revision=revision+1 WHERE slug=? AND revision=?').bind(...args,published?now:null,slug,revision).run();
  if(!result.meta.changes)throw failure('이 제품의 기존 글, 주소 중복 또는 버전 충돌이 있습니다. 최신 글을 다시 확인하세요.',409);
  return {slug,revision:revision+1,published,url:origin+'/guide/'+slug};
}
