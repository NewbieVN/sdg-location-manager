// ==UserScript==
// @name         SDG Maps Link Resolver
// @namespace    sdg.location.local
// @version      1.0.1
// @description  Resolve Google Maps share URLs for an approved manual location workflow.
// @match        https://*/*
// @updateURL    https://raw.githubusercontent.com/NewbieVN/sdg-location-manager/main/SDG.maps.meta.js
// @downloadURL  https://raw.githubusercontent.com/NewbieVN/sdg-location-manager/main/SDG.maps.user.js
// @run-at       document-start
// @inject-into  content
// @grant        GM.xmlHttpRequest
// @noframes
// ==/UserScript==
(() => {
  'use strict';
  if (window.top !== window || location.protocol !== 'https:') return;
  const REQ='sdg:maps:resolve:v1', RES='sdg:maps:result:v1';
  let pending=false,last=0;
  function reply(id, data){
    document.dispatchEvent(new CustomEvent(RES,{detail:JSON.stringify({id,...data})}));
  }
  function validDestination(value){
    try {
      const u=new URL(value);
      return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
        /^(?:(?:www|maps)\.)?google\.(?:com|com\.vn|vn)$/.test(u.hostname)&&
        (u.pathname==='/maps'||u.pathname.startsWith('/maps/')||u.hostname.startsWith('maps.'));
    }catch{return false;}
  }
  // Only accept explicit Google Maps destinations. Never return arbitrary URLs,
  // third-party destinations, or body contents to the page.
  function candidatesFromResponse(resp,original){
    const candidates=[];
    function add(v){
      if(typeof v!=='string'||!v||v.length>12000)return;
      try{
        const u=new URL(v,original);
        if(validDestination(u.href))candidates.push(u.href);
      }catch{}
    }
    add(resp.responseURL);
    add(resp.finalUrl);
    const headers=String(resp.responseHeaders||'');
    for(const m of headers.matchAll(/^location:\s*(.+)$/gim))add(m[1].trim());
    if(candidates.length)return [...new Set(candidates)];
    const raw=typeof resp.responseText==='string'?resp.responseText:typeof resp.response==='string'?resp.response:'';
    if(raw.length>3000000)return [];
    // Parse passive metadata from the Google response; do not insert HTML into the page.
    if(raw){
      const doc=new DOMParser().parseFromString(raw,'text/html');
      for(const el of doc.querySelectorAll('link[rel="canonical"],meta[property="og:url"],meta[name="twitter:url"]')){
        add(el.getAttribute('href')||el.getAttribute('content')||'');
      }
      for(const el of doc.querySelectorAll('meta[http-equiv]')){
        if(el.getAttribute('http-equiv').toLowerCase()!=='refresh')continue;
        const m=/^\s*\d+(?:\.\d+)?\s*;\s*url\s*=\s*(['"]?)(.*?)\1\s*$/i.exec(el.getAttribute('content')||'');
        if(m)add(m[2]);
      }
      // Link-preview pages may use a single explicit Maps destination.
      if(!candidates.length){
        const links=new Set();
        for(const el of doc.querySelectorAll('a[href]')){
          try{const v=new URL(el.getAttribute('href'),original);if(validDestination(v.href)&&/\/maps\/(?:place|search)\//.test(v.pathname))links.add(v.href);}catch{}
        }
        if(links.size===1)add([...links][0]);
      }
    }
    return [...new Set(candidates)];
  }
  document.addEventListener(REQ,async e=>{
    let d;
    try{
      if(localStorage.getItem('sdg.location.approved.v1')!=='yes')return;
      if(typeof e.detail!=='string'||e.detail.length>4096)return;
      d=JSON.parse(e.detail);
      if(typeof d.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(d.id))return;
      const u=new URL(d.url);
      if(u.protocol!=='https:'||u.username||u.password||u.port||
         !((u.hostname==='maps.app.goo.gl'&&/^\/[A-Za-z0-9_-]{5,100}\/?$/.test(u.pathname))||
         (u.hostname==='goo.gl'&&/^\/maps\/[A-Za-z0-9_-]{5,100}\/?$/.test(u.pathname)))){
        reply(d.id,{error:'Link rút gọn Google Maps không hợp lệ.'});return;
      }
      if(pending||Date.now()-last<800){reply(d.id,{error:'Đang xử lý link khác. Vui lòng thử lại.'});return;}
      pending=true;last=Date.now();
      try{
        const resp=await new Promise((resolve,reject)=>{
          let req,timeout=setTimeout(()=>{try{req?.abort?.();}catch{}reject(Error('Quá thời gian đọc link.'));},10000);
          const done=x=>{clearTimeout(timeout);resolve(x);};
          const fail=()=>{clearTimeout(timeout);reject(Error('Không mở rộng được link Google Maps.'));};
          try{
            req=GM.xmlHttpRequest({url:u.href,method:'GET',timeout:9000,anonymous:true,responseType:'text',onload:done,onerror:fail,ontimeout:fail,onabort:fail});
            if(req&&typeof req.then==='function')req.then(done,fail);
          }catch(err){clearTimeout(timeout);reject(err);}
        });
        const links=candidatesFromResponse(resp,u.href);
        if(links.length!==1){
          let host='không có URL';try{host=new URL(resp.responseURL||resp.finalUrl).hostname;}catch{}
          const status=Number(resp.status)||0;
          throw Error(links.length>1?'Google trả về nhiều địa điểm; hãy mở bản đồ và chọn đúng ghim.':'Chưa đọc được link Google Maps (HTTP '+status+'; '+host+'). Mở link trong Safari và sao chép URL đầy đủ để thử lại.');
        }
        reply(d.id,{url:links[0]});
      }catch(err){reply(d.id,{error:String(err?.message||'Không mở rộng được link.')});}
      finally{pending=false;}
    }catch{}
  });
})();
