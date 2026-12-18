import categories from './search-categories.js';

export const groups = new Map(categories.filter(c=>c.id.length===2).map(c=>[c.id,c.name]));
export const makerSQL = "trim(coalesce(json_extract(p.payload,'$.maker'),''))";
export const categorySQL = "substr(json_extract(p.payload,'$.categoryIds[0]'),1,2)";
const publicJoin = ' FROM mm_guides g JOIN mm_products p ON p.id=g.product_id WHERE g.published=1 AND p.published=1 AND p.deleted=0';
export function makerName(value){
  const name=String(value||'').trim();
  return name && name.length<=300 && !/^(?:[-.\s]+|미상|확인 필요|미등록|없음|기타|n\/a)$/i.test(name) ? name : '';
}
export function hubPath(kind,value){
  return '/guide/'+kind+'/'+encodeURIComponent(value.replaceAll('~','~~').replaceAll('/','~s'));
}
export function hubFromPath(path){
  const [, ,kind,part,...rest]=path.replace(/\/$/,'').split('/');
  if(!['category','manufacturer'].includes(kind)||!part||rest.length)return null;
  let key;
  try{key=decodeURIComponent(part).replace(/~[~s]/g,x=>x==='~~'?'~':'/');}catch{return null;}
  const label=kind==='category'?groups.get(key):makerName(key);
  return label&&key.length<=300?{kind,key,label,path:hubPath(kind,key)}:null;
}
export function filterHub(hub){
  if(!hub)return '';
  return ' AND '+(hub.kind==='category'?categorySQL:makerSQL)+'=?';
}
export async function directories(db){
  const {results}=await db.prepare('SELECT '+categorySQL+' AS category, '+makerSQL+' AS maker, count(*) AS n'+publicJoin+' GROUP BY category,maker').all();
  const counts={category:new Map(),manufacturer:new Map()};
  for(const row of results){
    for(const [kind,value] of [['category',row.category],['manufacturer',makerName(row.maker)]]){
      if(!value || (kind==='category'&&!groups.has(value)))continue;
      const map=counts[kind];
      map.set(value,(map.get(value)||0)+row.n);
    }
  }
  return Object.entries(counts).flatMap(([kind,map])=>Array.from(map,([key,count])=>({
    kind,count,path:hubPath(kind,key),label:kind==='category'?groups.get(key):key
  })).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label,'ko')));
}
export async function related(db,g){
  const category=groups.has(g.category)?g.category:'',maker=makerName(g.maker);
  const conditions=['g.product_id=?'],args=[g.product_id];
  if(maker){conditions.push(makerSQL+'=?');args.push(maker);}
  if(category){conditions.push(categorySQL+'=?');args.push(category);}
  const order=conditions.map((expr,i)=>'WHEN '+expr+' THEN '+i).join(' ');
  const sql='SELECT g.slug,g.title'+publicJoin+' AND g.slug<>? AND ('+conditions.join(' OR ')+') ORDER BY CASE '+order+' END,g.updated DESC,g.slug LIMIT 4';
  return (await db.prepare(sql).bind(g.slug,...args,...args).all()).results;
}
export async function productGuides(db,id){
  return (await db.prepare('SELECT g.slug,g.title'+publicJoin+' AND g.product_id=? ORDER BY g.updated DESC,g.slug LIMIT 5').bind(id).all()).results;
}
