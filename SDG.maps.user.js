// ==UserScript==
// @name         SDG Maps Link Resolver
// @namespace    sdg.location.local
// @version      1.0.0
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
            req=GM.xmlHttpRequest({url:u.origin+u.pathname,method:'GET',timeout:9000,anonymous:true,responseType:'text',onload:done,onerror:fail,ontimeout:fail,onabort:fail});
            if(req&&typeof req.then==='function')req.then(done,fail);
          }catch(err){clearTimeout(timeout);reject(err);}
        });
        const final=resp.responseURL||resp.finalUrl||'';
        if(!validDestination(final))throw Error('Google chưa trả về đường dẫn bản đồ đầy đủ.');
        reply(d.id,{url:final});
      }catch(err){reply(d.id,{error:String(err?.message||'Không mở rộng được link.')});}
      finally{pending=false;}
    }catch{}
  });
})();
