import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {onRequest as auth} from '../functions/api/auth/[[path]].js';
import {onRequest as member} from '../functions/api/member/[[path]].js';
import {seal} from '../server/gmail.js';
import {extractSupplierPrice,quoteFromSources,customerEmailSubject,renderCustomerQuoteEmail} from '../server/customer-quote.js';

test('supplier price extraction requires evidence and preserves VAT uncertainty',()=>{
 assert.deepEqual(extractSupplierPrice('담당자 010-1234-5678 / 사업자번호 736-81-01238').price,null);
 assert.equal(extractSupplierPrice('공급 단가 7,000만원 (부가세 별도)').price,70000000);
 assert.equal(extractSupplierPrice('공급 단가 7,000만원 (부가세 별도)').vat,'exclusive');
 const draft=quoteFromSources({product:{name:'초음파',model:'Q40'},qty:2},[{subject:'회신',body:'부가세 별도입니다.'}],[{name:'견적.xlsx',text:'품명 | 단가 | 70,000,000원'}]);
 assert.equal(draft.supplierUnit,70000000);assert.equal(draft.supplierVatUnit,77000000);assert.equal(draft.customerUnit,115500000);assert.equal(draft.amount,231000000);
 assert.equal(quoteFromSources({product:{name:'초음파',model:'Q40'},qty:1},[{body:'가격 1,000,000원'}]).vatStatus,'unknown');
 const request={profile:{hospital:'테스트 의원'},product:{model:'Q40'}};
 assert.equal(customerEmailSubject(request),'[메디컬마켓] 테스트 의원 Q40 견적서 안내');
 assert.equal(customerEmailSubject(request,{model:'새 모델'}),'[메디컬마켓] 테스트 의원 새 모델 견적서 안내');
 const html=renderCustomerQuoteEmail(request,{itemName:'초음파',model:'Q40',qty:1,total:1000000},'확인 부탁드립니다.');
 assert.match(html,/견적서 PDF를 첨부/);
 assert.match(html,/테스트 의원 담당자님, 안녕하세요.<br>메디컬마켓 · \(주\)피지오컴퍼니입니다/);
 assert.match(html,/<strong>메디컬마켓 · \(주\)피지오컴퍼니<\/strong>/);
});

test('quote preview data is private; final send registers PDF and sends one mocked Gmail message',async()=>{
 const db=new DatabaseSync(':memory:');
 const DB={prepare(sql){let values=[];return {bind(...args){values=args;return this;},async first(){return db.prepare(sql).get(...values)||null;},async run(){return db.prepare(sql).run(...values);},async all(){return {results:db.prepare(sql).all(...values)};}};},async batch(items){db.exec('BEGIN');try{const out=[];for(const item of items)out.push(await item.run());db.exec('COMMIT');return out;}catch(error){db.exec('ROLLBACK');throw error;}}};
 const objects=new Map();const env={DB,GMAIL_CLIENT_SECRET:'test-secret',PRIVATE_FILES:{async put(key,value){objects.set(key,new Uint8Array(value));},async get(key){const bytes=objects.get(key);return bytes?{body:bytes}:null;},async delete(key){objects.delete(key);}}};
 let seq=0;const invoke=(handler,kind,path,data,cookie='')=>handler({env,params:{path:path.split('?')[0].split('/')},request:new Request('https://example.test/api/'+kind+'/'+path,{method:data===undefined?'GET':'POST',headers:{Origin:'https://example.test',Cookie:cookie,'CF-Connecting-IP':String(++seq)},...(data===undefined?{}:{body:JSON.stringify(data)})})});
 const buyer=await invoke(auth,'auth','signup',{email:'buyer@example.test',name:'고객',password:'Only-for-test-123!',consent:true});const bc=buyer.headers.get('set-cookie').split(';')[0];
 const operator=await invoke(auth,'auth','signup',{email:'operator@example.test',name:'운영자',password:'Only-for-test-123!',consent:true});const oc=operator.headers.get('set-cookie').split(';')[0],opId=(await operator.json()).user.id;
 db.prepare("UPDATE mm_users SET role='admin' WHERE id=?").run(opId);
 db.exec('CREATE TABLE mm_products(id TEXT PRIMARY KEY,payload TEXT,published INTEGER,deleted INTEGER)');db.prepare('INSERT INTO mm_products VALUES (?,?,1,0)').run('p1',JSON.stringify({name:'초음파',model:'Q40',maker:'공급사'}));
 const contact={hospital:'테스트 의원',email:'buyer@example.test',phone:'010-0000-0000',province:'서울특별시',district:'송파구'};
 const created=await invoke(member,'member','requests',{productId:'p1',qty:2,profile:contact,consent:true},bc),id=(await created.json()).id;
 await invoke(member,'member','admin/'+id,{action:'stage',stage:2},oc);
 db.prepare('INSERT INTO mm_supplier_replies VALUES (?,?,?,?,?,?,?,?,?)').run('reply1',id,'thread1','supplier@example.test','단가 회신','공급 단가 100,000원, 부가세 별도',new Date().toISOString(),'[]',new Date().toISOString());
 const draft=await invoke(member,'member','admin/'+id,{action:'draft'},oc);assert.equal(draft.status,200);const suggestion=await draft.json();assert.equal(suggestion.customerUnit,165000);
 const pdf=btoa('%PDF-1.4\n'+'x'.repeat(200));
 assert.equal((await invoke(member,'member','admin/'+id,{action:'publish-send',itemName:'초음파',model:'Q40',qty:2,unit:165000,pdf,reviewed:false},oc)).status,400);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM mm_customer_quotes').get().n,0);
 db.exec('CREATE TABLE mm_gmail_connection(id INTEGER PRIMARY KEY,email TEXT,tokens TEXT,updated_at TEXT)');
 db.prepare('INSERT INTO mm_gmail_connection VALUES (1,?,?,?)').run('sender@example.test',await seal(env,{access_token:'mock-access',refresh_token:'mock-refresh',expires:Date.now()+3600000}),new Date().toISOString());
 const original=globalThis.fetch;let sends=0,raw='';globalThis.fetch=async (url,options)=>{assert.match(String(url),/gmail.googleapis.com\/gmail\/v1\/users\/me\/messages\/send/);sends++;raw=options.body;return new Response(JSON.stringify({id:'gmail-sent-1'}),{status:200,headers:{'Content-Type':'application/json'}});};
 try{
  const sent=await invoke(member,'member','admin/'+id,{action:'publish-send',itemName:'초음파',model:'Q40',qty:2,unit:165000,supplierUnit:100000,supplierVatStatus:'exclusive',terms:'견적추가 사항',emailSubject:'견적 안내',emailMessage:'확인 부탁드립니다.',pdf,reviewed:true},oc);assert.equal(sent.status,200,await sent.text());
  assert.equal(sends,1);const mime=atob(JSON.parse(raw).raw.replaceAll('-','+').replaceAll('_','/')+'='.repeat((4-JSON.parse(raw).raw.length%4)%4));assert.match(mime,/Content-Type: application\/pdf/);assert.match(mime,/buyer@example.test/);assert.match(mime,new RegExp('From: =\\?UTF-8\\?B\\?'+Buffer.from('메디컬마켓').toString('base64')));
  const detail=await invoke(member,'member','requests/'+id,undefined,bc);const result=await detail.json();assert.equal(result.quote.total,330000);assert.equal(result.quote.unitIncludesVat,true);assert.equal(result.request.stage,3);
  const download=await invoke(member,'member','pdf/'+id,undefined,bc);assert.equal(download.status,200);
  const adminPdf=await invoke(member,'member','admin-pdf/'+id,undefined,oc);assert.equal(adminPdf.status,200);assert.match(adminPdf.headers.get('content-disposition'),/^inline;/);assert.equal((await adminPdf.arrayBuffer()).byteLength,atob(pdf).length);
  const adminDownload=await invoke(member,'member','admin-pdf/'+id+'?download=1',undefined,oc);assert.match(adminDownload.headers.get('content-disposition'),/^attachment;/);
  const deniedPdf=await invoke(member,'member','admin-pdf/'+id,undefined,bc);assert.equal(deniedPdf.status,401);
  const again=await invoke(member,'member','admin/'+id,{action:'publish-send'},oc);assert.equal(again.status,200);assert.equal(sends,1);

  env.QUOTE_REQUEST_NOTIFICATION_EMAILS='first@example.test,second@example.test';
  const requestData={productId:'p1',qty:2,profile:contact,consent:true,memo:'설치 일정 확인 부탁드립니다.\n<오전 & 오후>'};
  const received=await invoke(member,'member','requests',requestData,bc);
  assert.equal(received.status,201);
  const notificationId=(await received.json()).id;
  assert.equal(sends,2);
  const notification=Buffer.from(JSON.parse(raw).raw,'base64url').toString('utf8');
  const [headers,encoded]=notification.split('\r\n\r\n');
  assert.match(headers,/To: first@example.test, second@example.test/);
  assert.ok(headers.includes(`From: =?UTF-8?B?${Buffer.from('메디컬마켓').toString('base64')}?= <sender@example.test>`));
  assert.match(headers,/Content-Type: text\/html; charset=UTF-8/);
  const subjectHeader=headers.match(/^Subject: (.+(?:\r\n .+)*)/m)[1];
  const subject=[...subjectHeader.matchAll(/=\?UTF-8\?B\?([^?]+)\?=/g)].map(([,value])=>Buffer.from(value,'base64').toString('utf8')).join('');
  assert.equal(subject,'[메디컬마켓] 고객님으로부터 초음파 견적요청이 들어왔습니다.');
  const message=Buffer.from(encoded,'base64').toString('utf8');
  for(const field of [notificationId,'초음파','Q40','2개',contact.hospital,'서울특별시 송파구',contact.email,contact.phone,'설치 일정 확인 부탁드립니다.<br>&lt;오전 &amp; 오후&gt;'])assert.ok(message.includes(field),field);
  const hasEvent=(id,title)=>db.prepare('SELECT 1 AS found FROM mm_request_events WHERE request_id=? AND title=?').get(id,title)?.found;
  assert.equal(hasEvent(notificationId,'운영자 견적 접수 알림 발송'),1);

  globalThis.fetch=async()=>new Response(null,{status:503});
  const receivedDuringOutage=await invoke(member,'member','requests',requestData,bc);
  assert.equal(receivedDuringOutage.status,201);
  const outageId=(await receivedDuringOutage.json()).id;
  assert.equal(hasEvent(outageId,'견적 요청 접수'),1);
  assert.equal(hasEvent(outageId,'운영자 견적 접수 알림 발송 실패'),1);
 }finally{globalThis.fetch=original;db.close();}
});
