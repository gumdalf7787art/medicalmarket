import {directories,groups,hubFromPath,hubPath,makerName,related} from '../../server/guide-discovery.js';
import {list,read,origin,guidePageCount} from '../../server/guides.js';
import {guideBodyBlocks} from '../../shared/guide-body-blocks.js';
import {guideProductLabel} from '../../shared/guide-product-label.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const picture=url=>new URL(url,origin+'/').href;
const style=`*{box-sizing:border-box}body{margin:0;color:#192b42;font:17px/1.8 system-ui,sans-serif}header,main{max-width:920px;margin:auto;padding:24px}header{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #dde3ea}header img{width:138px;display:block}a{color:#174f88}h1{font-size:clamp(28px,5vw,44px);line-height:1.3}h2{font-size:24px}article{max-width:760px;margin:auto}article img{max-width:100%;max-height:540px;object-fit:contain}p{white-space:pre-line}small,time{color:#556675}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:20px;margin-block:24px}.card{border:1px solid #dde3ea;border-radius:12px;padding:18px;text-decoration:none}.card img{width:100%;height:180px;object-fit:contain}input,button,.cta{font:inherit;padding:8px 12px;border:1px solid #bccada;border-radius:6px}.cta,button{background:#174f88;color:white}.cta{display:inline-block;text-decoration:none;margin:20px 0}.guide-product-link{margin:28px 0 20px}.guide-product-link small{display:block;font-weight:700}.guide-product-link .cta{margin:6px 0 0;overflow-wrap:anywhere}nav a{margin-right:18px}`;
const indexStyle=`
.guide-index{background:#f5f5f7;color:#1d1d1f;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Apple SD Gothic Neo",system-ui,sans-serif}
.guide-index header,.guide-index main{max-width:960px;padding-inline:24px}
.guide-index header{min-height:64px;padding-block:12px;border-color:#dedee3}
.guide-index header>a:last-child{font-size:13px;color:#424245;text-decoration:none}
.guide-index main{padding-block:34px 52px}
.guide-index .guide-heading{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:22px}
.guide-index h1{margin:0;font-size:clamp(27px,4vw,36px);letter-spacing:-.045em;line-height:1.2}
.guide-index form{display:flex;gap:7px;align-items:center}
.guide-index input{width:min(100%,220px);min-width:0;padding:7px 11px;border:1px solid #d2d2d7;border-radius:10px;background:#fff;color:inherit;font-size:13px}
.guide-index button{border:0;border-radius:10px;background:#0071e3;padding:8px 12px;font-size:13px;white-space:nowrap;cursor:pointer}
.guide-index a:focus-visible,.guide-index input:focus-visible,.guide-index button:focus-visible{outline:2px solid #0071e3;outline-offset:3px}
.guide-index .cards{grid-template-columns:repeat(4,minmax(0,1fr));align-items:stretch;gap:14px;margin:0}
.guide-index .card{display:flex;flex-direction:column;overflow:hidden;border:1px solid #e2e2e7;border-radius:16px;padding:0;background:#fff;color:inherit;box-shadow:0 2px 5px #00000006;transition:box-shadow .2s,transform .2s}
.guide-index .guide-cover{display:grid;place-items:center;aspect-ratio:2/1;min-width:0;overflow:hidden;background:linear-gradient(140deg,#f4f8fd,#e9eff7)}
.guide-index .guide-cover img{width:100%;height:100%;min-height:0;object-fit:contain;padding:8px;display:block}
.guide-index .guide-model-cover{padding:12px;text-align:center;font-size:clamp(15px,2.2vw,22px);font-weight:700;letter-spacing:-.03em;color:#253b59;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.guide-index .guide-copy{display:flex;flex-direction:column;gap:6px;padding:12px;flex:1}
.guide-index small{font-size:11px;line-height:1.35;font-weight:650;color:#365c86;overflow-wrap:anywhere}
.guide-index h2{margin:0;font-size:15px;line-height:1.4;letter-spacing:-.025em;overflow-wrap:anywhere}
.guide-index .guide-copy p{margin:0;font-size:12px;line-height:1.5;color:#515154;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.guide-index .guide-more{display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:5px;color:#0066cc;font-size:12px;font-weight:600}
.guide-index .guide-empty{margin:0;padding:20px;border-radius:14px;background:#fff;color:#515154}
.guide-index .guide-pages{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px;margin-top:24px}
.guide-index .guide-pages a,.guide-index .guide-pages [aria-current]{display:inline-grid;place-items:center;min-width:40px;min-height:40px;margin:0;padding:0 6px;border-radius:6px;text-decoration:none}
.guide-index .guide-pages a{color:#07589c}.guide-index .guide-pages a:hover{background:#edf4fa}.guide-index .guide-pages [aria-current]{background:#174f88;color:white;font-weight:700}
@media(hover:hover){.guide-index .card:hover{transform:translateY(-2px);box-shadow:0 7px 20px #00000012}}
@media(max-width:760px){.guide-index .cards{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:560px){.guide-index header,.guide-index main{padding-inline:16px}.guide-index main{padding-block:23px 36px}.guide-index .guide-heading{align-items:stretch;flex-direction:column;gap:12px;margin-bottom:16px}.guide-index input{width:auto;flex:1}.guide-index .cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.guide-index .guide-copy{padding:10px}.guide-index h2{font-size:14px}}
@media(prefers-reduced-motion:reduce){.guide-index .card{transition:none}.guide-index .card:hover{transform:none}}
`;
const extraStyle=`
body{overflow-wrap:anywhere;word-break:keep-all}
.guide-index .intro{margin:-6px 0 18px;color:#465c77;font-size:15px}
.trail,.topics{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.trail a,.topics a{margin:0;text-decoration:none;font-size:14px}
.topics{margin-bottom:24px}
.topics a{border:1px solid #d4dfeb;color:#204664;background:white;padding:7px 13px;border-radius:22px}
.topics a:first-child,.topics a:hover{background:#133d6b;color:white;border-color:#133d6b}
.directory{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,215px),1fr));gap:8px}
.directory a,.next-read a{display:flex;justify-content:space-between;align-items:center;text-decoration:none;background:#fff;padding:13px 16px;border-radius:10px;border:1px solid #dae4ef;gap:10px}
.directory small{white-space:nowrap}.directory a:hover,.next-read a:hover{border-color:#2169bd}
.guide-index h2.section-name{font-size:21px;margin-top:30px}
article figure{text-align:center;margin:28px 0}
article h2{margin:36px 0 8px;line-height:1.45}
article .lead{border-left:3px solid #2469be;background:#f3f7fc;padding:16px 20px}
.facts{border-collapse:collapse;width:100%;font-size:16px}
.facts th,.facts td{text-align:left;border-block:1px solid #dce5ed;padding:10px 14px}
.facts th{width:30%;background:#f7f9fc;color:#415d76}
.next-read a{margin-bottom:10px;font-size:16px}
.next-read a::after{content:'→';color:#3470ac}
.ref{font-size:15px;color:#476282}
@media(max-width:560px){article h2{font-size:21px}article{font-size:16px}header,main{padding:16px}.trail a{font-size:13px}}
`;
const root='/guide',directory='/guide/browse/all';
const anchor=(path,label)=>'<a href="'+esc(path)+'">'+esc(label)+'</a>';
function facts(g){
  const items=[['제품명',g.name],['모델명',g.model],['제조·판매사',makerName(g.maker)],['제품군',groups.get(g.category)]];
  return '<table class="facts" aria-label="등록 제품 기본 정보"><tbody>'+items.filter(([,v])=>v).map(([k,v])=>'<tr><th scope="row">'+k+'</th><td>'+esc(v)+'</td></tr>').join('')+'</tbody></table>';
}
function paragraph(text){
  // Only explicit, single-line source references become external links.
  const match=/^참고 자료: ([^\n]{1,160}) \| (https:\/\/[^\s<>"]+)$/.exec(text);
  if(match){
    try{
      const url=new URL(match[2]);
      if(!url.username&&!url.password)return '<p class="ref">참고 자료 · '+anchor(url.href,match[1]+' ('+url.hostname+')')+'</p>';
    }catch{/* Render malformed references as plain text. */}
  }
  return '<p>'+esc(text)+'</p>';
}
function crumbs(items){
  return {'@type':'BreadcrumbList',itemListElement:items.map(([path,name],i)=>({'@type':'ListItem',position:i+1,name,item:origin+path}))};
}
function guideCard(guide){
  const image=JSON.parse(guide.images)[0],model=guide.model||guide.name;
  const cover=image
    ?'<img loading="lazy" decoding="async" src="'+esc(picture(image))+'" alt="">'
    :'<span class="guide-model-cover" aria-hidden="true">'+esc(model)+'</span>';
  return `<a class="card" href="/guide/${esc(guide.slug)}"><div class="guide-cover">${cover}</div><div class="guide-copy">${guide.model?'<small>'+esc(guide.model)+'</small>':''}<h2>${esc(guide.title)}</h2><p>${esc(guide.summary)}</p><span class="guide-more">글 보기 <span aria-hidden="true">→</span></span></div></a>`;
}
function page({title,summary,url,html,data,image,noindex,status=200,index=false}){
  return new Response(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | 메디컬마켓</title><meta name="description" content="${esc(summary)}"><link rel="canonical" href="${esc(url)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(summary)}"><meta property="og:url" content="${esc(url)}"><meta property="og:type" content="${data?.['@type']==='BlogPosting'?'article':'website'}">${image?'<meta property="og:image" content="'+esc(image)+'">':''}${noindex?'<meta name="robots" content="noindex,follow">':''}${data?'<script type="application/ld+json">'+JSON.stringify(data).replace(/</g,'\\u003c')+'</script>':''}<style>${style}${index?indexStyle:''}${extraStyle}</style></head><body${index?' class="guide-index"':''}><header><a href="/"><img src="/assets/brand/medicalmarket-logo.png" alt="메디컬마켓"></a><a href="/guide">제품 안내</a></header><main>${html}</main><script type="module" src="/assets/js/guide-navigation.js?v=20261130"></script></body></html>`,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}
async function renderGuide({request,env,params}){
  const parts=params.slug||[],slug=parts[0],base=origin+'/guide';
  const pathname=new URL(request.url).pathname;
  const hub=hubFromPath(pathname);
  if(pathname.replace(/\/$/,'')===directory){
    const all=await directories(env.DB);
    const section=(kind,title)=>'<h2 class="section-name">'+title+'</h2><ul class="directory">'+all.filter(x=>x.kind===kind).map(x=>'<li><a href="'+esc(x.path)+'">'+esc(x.label)+'<small>'+x.count+'편</small></a></li>').join('')+'</ul>';
    return page({title:'제품군과 제조·판매사별 의료기기 가이드',summary:'등록된 의료장비의 분류와 제조·판매사별로 구매 가이드를 찾아보세요.',url:origin+directory,index:true,html:'<nav class="topics">'+anchor(root,'← 전체 글')+'</nav><h1>가이드 찾아보기</h1>'+section('category','제품군')+section('manufacturer','제조·판매사')});
  }
  if(slug&&!hub){
    const g=parts.length===1&&await read(env.DB,slug);
    if(!g)return page({title:'글을 찾을 수 없습니다',html:'<h1>글을 찾을 수 없습니다</h1><a href="/guide">제품 안내 목록</a>',status:404,noindex:true,url:base});
    const images=JSON.parse(g.images).map(picture),url=base+'/'+slug,org={'@type':'Organization',name:'메디컬마켓',url:origin};
    const maker=makerName(g.maker),category=groups.get(g.category);
    const trail=[[root,'제품 안내 목록']];
    if(category)trail.push([hubPath('category',g.category),category]);
    const links=maker?[...trail,[hubPath('manufacturer',maker),maker]]:trail;
    const more=await related(env.DB,g).catch(error=>{console.warn('guide-related',error);return [];});
    const next=more.length?'<section class="next-read"><h2>함께 읽어볼 제품 안내</h2>'+more.map(r=>anchor(root+'/'+r.slug,r.title)).join('')+'</section>':'';
    const photo=i=>images[i]?'<figure><img src="'+esc(images[i])+'" alt="'+esc(g.name+' '+(g.model||'')+' 사진 '+(i+1))+'"></figure>':'';
    const body=guideBodyBlocks(g.body,images.length).map(block=>{
      if(block.type==='image')return photo(block.index);
      if(block.type==='heading')return '<h2>'+esc(block.text)+'</h2>';
      return paragraph(block.text);
    }).join('');
    return page({title:g.title,summary:g.summary,url,image:images[0],data:{'@context':'https://schema.org','@type':'BlogPosting',headline:g.title,description:g.summary,datePublished:g.first_published,dateModified:g.updated,mainEntityOfPage:url,author:org,publisher:org,image:images,articleSection:category,inLanguage:"ko",about:{"@type":"Product",name:g.name,model:g.model||undefined,url:origin+"/product?id=managed-"+encodeURIComponent(g.product_id)}, isPartOf:{"@type":"WebPage",url,breadcrumb:crumbs([...trail,[root+"/"+slug,g.title]])}},html:`<article><nav class="trail" aria-label="관련 분류">${links.map(([path,label])=>anchor(path,label)).join(" · ")}</nav><h1>${esc(g.title)}</h1><small>메디컬마켓 · <time datetime="${esc(g.updated)}">${esc(g.updated.slice(0,10))}</time></small><p class="lead">${esc(g.summary)}</p>${facts(g)}${body}<div class="guide-product-link"><small>메디컬마켓</small><a class="cta" href="/product.html?id=${encodeURIComponent('managed-'+g.product_id)}">${esc(guideProductLabel(g.product_id,g.name))} 자세히 보러 가기 (견적 요청 가능)</a></div>${next}</article>`});
  }
  const query=new URL(request.url).searchParams,q=(query.get('q')||'').trim().slice(0,100);
  const total=await guidePageCount(env.DB,q,hub);
  if(hub&&!total&&!q)return page({title:'분류를 찾을 수 없습니다',status:404,noindex:true,url:base,html:'<h1>공개된 글이 없습니다</h1>'+anchor(root,'전체 글 보기')});
  const path=hub?.path||root;
  const heading=hub?hub.label+' 제품 가이드':'의료기기 제품 가이드';
  const n=Math.max(1,Math.min(total,parseInt(query.get('page'))||1));
  const rows=await list(env.DB,q,n,false,hub),link=i=>origin+path+'?'+new URLSearchParams({...q&&{q},page:String(i)});
  const cards=rows.slice(0,20).map(guideCard).join('');
  const groupStart=Math.floor((n-1)/10)*10+1;
  const groupEnd=Math.min(total,groupStart+9);
  const numbers=Array.from({length:Math.max(0,groupEnd-groupStart+1)},(_,i)=>groupStart+i);
  const pages=(groupStart>1?'<a aria-label="이전 10페이지" href="'+esc(link(groupStart-1))+'">이전</a>':'')+
    numbers.map(i=>i===n?
      '<span aria-current="page" aria-label="'+i+'페이지">'+i+'</span>':
      '<a aria-label="'+i+'페이지" href="'+esc(link(i))+'">'+i+'</a>').join('')+
    (groupEnd<total?'<a aria-label="다음 10페이지" href="'+esc(link(groupEnd+1))+'">다음</a>':'');
  const title=heading+(n>1?' · '+n+'페이지':hub?'':' | 의료장비 사양·구성·구매 정보');
  const summary=hub?hub.label+' 관련 장비의 모델별 특징, 구성품과 견적 전 확인사항을 살펴보세요.':'재활·물리치료기부터 진단장비까지, 모델별 사양과 구성품, 설치 조건을 견적 전에 확인하세요.';
  const url=n===1?origin+path:link(n);
  const data={'@context':'https://schema.org','@type':'CollectionPage',name:title,url,
    breadcrumb:crumbs([['/','메디컬마켓'],[root,'제품 안내'],...(hub?[[path,hub.label]]:[])]),
    mainEntity:{'@type':'ItemList',itemListElement:rows.slice(0,20).map((r,i)=>({'@type':'ListItem',position:(n-1)*20+i+1,name:r.title,url:base+'/'+r.slug}))}};
  const topics=[anchor(directory,'제품군과 업체별로 찾기')];
  if(hub||q)topics.push(anchor(root,'전체 글 보기'));
  if(hub&&q)topics.push(anchor(path,'이 분류 전체 보기'));
  if(!hub&&!q){
    const ids=[...new Set(rows.slice(0,20).map(r=>r.category).filter(id=>groups.has(id)))];
    for(const id of ids.slice(0,3))topics.push(anchor(hubPath('category',id),groups.get(id)));
  }
  return page({title,summary,url,data,noindex:!!q,index:true,html:`
    <div class="guide-heading"><h1>${esc(heading)}</h1><form action="${esc(path)}" role="search"><input type="search" aria-label="장비명·모델명·업체명" name="q" maxlength="100" placeholder="장비명·모델명·업체명" value="${esc(q)}"><button>검색</button></form></div>
    <p class="intro">${esc(summary)}</p>
    <nav class="topics" aria-label="가이드 탐색">${topics.join('')}</nav>
    ${cards?'<div class="cards">'+cards+'</div>':'<p class="guide-empty">'+(q?'검색 결과가 없습니다.':'등록된 제품 안내 글이 없습니다.')+'</p>'}
    ${pages?'<nav class="guide-pages" aria-label="목록 페이지">'+pages+'</nav>':''}
  `});
}

// Only public, successful HTML is cached. Authenticated API responses are separate.
export async function onRequestGet(context){
  const {request}=context,url=new URL(request.url);
  const keyUrl=new URL(url.origin+url.pathname);
  keyUrl.searchParams.set('q',(url.searchParams.get('q')||'').trim().slice(0,100));
  keyUrl.searchParams.set('page',String(Math.max(1,parseInt(url.searchParams.get('page'))||1)));
  keyUrl.searchParams.set('_guide_cache','discovery-v1');
  const key=new Request(keyUrl),cache=globalThis.caches?.default;
  try{const hit=await cache?.match(key);if(hit)return hit;}catch{/* Cache failure must not break public pages. */}
  try{
    const response=await renderGuide(context);
    if(response.status===200){
      response.headers.set('Cache-Control','public, max-age=0, s-maxage=60');
      if(cache&&context.waitUntil)context.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
    }
    return response;
  }catch(error){
    console.error('guide-render-failed',error);
    const response=page({title:'제품 안내를 불러오는 중입니다',summary:'잠시 후 다시 시도해 주세요.',url:origin+'/guide',status:503,noindex:true,html:'<h1>잠시 연결이 지연되고 있습니다</h1><p>제품 안내를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p><a class="cta" href="'+esc(url.pathname+url.search)+'">다시 시도</a> <a href="/">홈으로</a>'});
    response.headers.set('Retry-After','10');return response;
  }
}
