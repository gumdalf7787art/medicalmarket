// Read the pages export locally. Search impressions do not measure indexing coverage.
function fields(line){
  const row=[''];let quoted=false;
  for(let i=0;i<line.length;i++){
    const c=line[i];
    if(c==='"'){
      if(quoted&&line[i+1]==='"'){row[row.length-1]+='"';i++;}
      else quoted=!quoted;
    }else if(c===','&&!quoted)row.push('');
    else row[row.length-1]+=c;
  }
  return row.map(x=>x.trim());
}
export function searchReport(text){
  const [header,...lines]=text.trim().split(/\r?\n/);
  const columns=fields(header);
  const clicks=columns.findIndex(c=>/^(클릭수?|Clicks)$/i.test(c.replace(/\s/g,'')));
  const impressions=columns.findIndex(c=>/^(노출수?|Impressions)$/i.test(c.replace(/\s/g,'')));
  if(clicks<0||impressions<0)throw Error('페이지별 클릭수와 노출수가 있는 CSV를 선택하세요.');
  const items=[];
  for(const line of lines){
    const row=fields(line);
    let url;
    try{url=new URL(row[0]);}catch{continue;}
    if(!['medicalmarket.co.kr','www.medicalmarket.co.kr'].includes(url.host)||!/^https?:$/.test(url.protocol)||url.username||url.password)continue;
    if(!/^\/guide\/[a-z0-9-]+$/.test(url.pathname))continue;
    const values=[clicks,impressions].map(i=>Number(row[i]?.replaceAll(',','')));
    if(values.every(v=>Number.isSafeInteger(v)&&v>=0))items.push({url:url.href,clicks:values[0],impressions:values[1]});
  }
  if(!items.length)throw Error('메디컬마켓 개별 글 주소가 없습니다. 페이지 탭에서 내보낸 CSV를 선택하세요.');
  const sum=key=>items.reduce((s,r)=>s+r[key],0);
  return {count:items.length,clicks:sum('clicks'),impressions:sum('impressions'),
    review:items.filter(r=>r.clicks===0&&r.impressions>0).sort((a,b)=>b.impressions-a.impressions).slice(0,10)};
}
