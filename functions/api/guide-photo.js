import {isApprovedGuideConnection} from '../../server/guide-connections.js';
import {origin} from '../../server/guides.js';

const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Authorization'};
const error=status=>new Response(null,{status,headers});

export async function onRequestGet({request,env}){
  try{
    if(!await isApprovedGuideConnection(request,env.DB))return error(403);
    const query=new URL(request.url).searchParams;
    const slug=query.get('slug'),name=query.get('name');
    if(!slug||!/^[a-z0-9][a-z0-9-]{0,119}$/.test(slug)||!name||! /^[a-f0-9-]{36}\.webp$/.test(name))return error(404);
    const path='/media/'+name;
    // Only explicit selections still in the public product gallery. No UI fallback images.
    const grant=await env.DB.prepare(`
      SELECT 1 FROM mm_guides g JOIN mm_products p ON p.id=g.product_id
      JOIN json_each(g.images) i
      WHERE g.slug=? AND g.published=1 AND p.published=1 AND p.deleted=0
      AND i.value IN (?,?) AND (i.value=json_extract(p.payload,'$.image')
        OR EXISTS(SELECT 1 FROM json_each(p.payload,'$.gallery') a WHERE a.value=i.value))
      LIMIT 1`).bind(slug,path,origin+path).first();
    if(!grant)return error(404);
    const file=await env.MEDIA.get('product-images/'+name);
    if(!file)return error(404);
    return new Response(file.body,{headers:{...headers,'Content-Type':'image/webp',
      'Content-Disposition':'attachment; filename="'+name+'"'}});
  }catch{
    console.error('guide-photo-read-failed');
    return error(503);
  }
}
