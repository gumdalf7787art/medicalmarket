import sanitizeHtml from 'sanitize-html';
import {origin} from '../server/guides.js';
import {productGuides} from '../server/guide-discovery.js';

const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const root='<div id="medicalmarket-root">';
function productHTML(shell,p,id,links){
  const url=origin+'/product?id=managed-'+encodeURIComponent(id);
  const name=[p.name,p.model&&!p.name.toLowerCase().includes(p.model.toLowerCase())?p.model:''].filter(Boolean).join(' ');
  const title=name+' | 메디컬마켓';
  const description=[name,p.maker].filter(Boolean).join(' · ')+' 제품 사양, 구성과 사진을 확인하고 견적을 요청하세요.';
  const images=[...new Set([p.image,...(p.gallery||[])])].filter(x=>/^(https:\/\/|\/media\/|assets\/)/.test(x)).slice(0,4).map(x=>new URL(x,origin).href);
  const schema={'@context':'https://schema.org','@type':'Product',name:p.name,model:p.model||undefined,
    url,description,image:images.length?images:undefined,sku:'managed-'+id};
  const meta=[
    ['description',description],['og:title',title],['og:description',description],['og:type','website'],
    ['og:url',url],['og:site_name','메디컬마켓'],['twitter:card',images.length?'summary_large_image':'summary'],
    ['twitter:title',title],['twitter:description',description],
    ...(images.length?[['og:image',images[0]],['twitter:image',images[0]]]:[])
  ].map(([k,v])=>'<meta '+(k.startsWith('og:')?'property':'name')+'="'+k+'" content="'+escape(v)+'">').join('');
  const head='<title>'+escape(title)+'</title><link rel="canonical" href="'+escape(url)+'">'+meta+
    '<script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script>';
  const articles=links.map(r=>'<li><a href="/guide/'+encodeURIComponent(r.slug)+'">'+escape(r.title)+'</a></li>').join('');
  const specifications=sanitizeHtml(p.descriptionHtml||'',{
    allowedTags:['p','ul','ol','li','br','strong','table','tbody','thead','tr','th','td','h2','h3'],
    allowedAttributes:{},nonTextTags:['script','style','textarea','noscript','iframe']
  });
  const body='<main style="max-width:760px;margin:4vh auto;padding:20px"><a href="/">메디컬마켓</a> · <a href="/guide">제품 안내</a><h1>'+escape(name)+'</h1>'+
    (p.maker?'<p>제조·판매사 '+escape(p.maker)+'</p>':'')+
    (images.length?'<img width="320" style="max-width:100%" src="'+escape(images[0])+'" alt="'+escape(name)+'">':'')+
    (specifications.trim()?'<section style="max-width:100%;overflow:auto">'+specifications+'</section>':'')+
    (articles?'<h2>이 제품의 구매 가이드</h2><ul>'+articles+'</ul>':'')+'</main>';
  return shell.replace(/<meta (?:name="(?:description|twitter:[^"]+)"|property="og:[^"]+")[^>]*>/g,'')
    .replace(/<title>.*?<\/title>/,()=>head).replace(root,()=>root+body);
}

export async function onRequestGet({request,env,next}){
  const key=new URL(request.url).searchParams.get('id')||'';
  if(!/^managed-[\w-]{1,100}$/.test(key))return next();
  const id=key.slice(8);
  const asset=await next();
  if(asset.status!==200||!asset.headers.get('content-type')?.includes('text/html'))return asset;
  const shell=await asset.text();
  const headers=new Headers({'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
  try{
    const row=await env.DB.prepare('SELECT payload FROM mm_products WHERE id=? AND published=1 AND deleted=0').bind(id).first();
    if(!row)return new Response('<meta charset="utf-8"><meta name="robots" content="noindex"><h1>제품을 찾을 수 없습니다</h1><a href="/guide">제품 안내 보기</a>',{status:404,headers});
    const links=await productGuides(env.DB,id).catch(()=>[]);
    return new Response(productHTML(shell,JSON.parse(row.payload),id,links),{headers});
  }catch(error){
    console.error('product-render',error);
    headers.set('Retry-After','30');
    return new Response(shell,{status:503,headers});
  }
}
