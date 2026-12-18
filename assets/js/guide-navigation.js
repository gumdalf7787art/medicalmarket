// Shared by the React storefront and server-rendered public guides.
export function installGuideNavigation(){
  if(window.__guideNavigationInstalled)return;
  window.__guideNavigationInstalled=true;
  let timer;
  const clear=()=>{clearTimeout(timer);document.getElementById('guide-navigation-status')?.remove();};
  const show=()=>{
    clear();
    const status=document.createElement('div');
    status.id='guide-navigation-status';status.setAttribute('role','status');
    status.style.cssText='position:fixed;top:0;left:0;right:0;z-index:2147483647;padding:12px 20px;background:#174f88;color:#fff;text-align:center;font:16px/1.5 system-ui;box-shadow:0 2px 8px #0002;pointer-events:none';
    status.textContent='제품 안내를 불러오는 중입니다…';
    document.body.append(status);
    timer=setTimeout(()=>{status.textContent='연결이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.';},15000);
  };
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const link=event.target.closest?.('a[href]');
    if(!link||link.hasAttribute('download')||(link.target&&link.target!=='_self'))return;
    const url=new URL(link.href,location.href);
    if(url.origin===location.origin&&/^\/guide(?:\/|$)/.test(url.pathname))show();
  });
  document.addEventListener('submit',event=>{
    if(event.defaultPrevented)return;
    const url=new URL(event.target.action,location.href);
    if(url.origin===location.origin&&/^\/guide(?:\/|$)/.test(url.pathname))show();
  });
  window.addEventListener('pageshow',clear);
}

if(typeof window!=='undefined')installGuideNavigation();
