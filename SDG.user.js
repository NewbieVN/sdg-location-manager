// ==UserScript==
// @name         SDG Location Manager Free
// @namespace    sdg.location.local
// @version      1.4.0
// @description  Saved manual locations for an approved workplace workflow.
// @match        https://*/*
// @updateURL    https://raw.githubusercontent.com/NewbieVN/sdg-location-manager/main/SDG.meta.js
// @downloadURL  https://raw.githubusercontent.com/NewbieVN/sdg-location-manager/main/SDG.user.js
// @run-at       document-start
// @inject-into  page
// @grant        none
// @noframes
// ==/UserScript==
(() => {
  'use strict';
  if (window.top !== window || location.protocol !== 'https:') return;
  // Per-origin opt-in; no work takes place on an origin until the user explicitly enables it.
  const APPROVAL = 'sdg.location.approved.v1';
  try {
    if (location.hash === '#sdg-location-setup') {
      if (confirm('Bật SDG Location Manager chỉ cho ' + location.origin + '? Chỉ bật trên website được phép sử dụng vị trí khai báo thủ công.')) {
        localStorage.setItem(APPROVAL, 'yes');
      }
      history.replaceState(history.state, '', location.pathname + location.search);
    }
    if (localStorage.getItem(APPROVAL) !== 'yes') return;
  } catch (_) { return; }
  const KEY = 'sdg.location.manual.v1';
  const valid = (lat,lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat)<=90 && Math.abs(lon)<=180;
  function mapsURL(input) {
    const m=String(input).trim().match(/https:\/\/[^\s<>"']+/i);
    if(!m)throw Error('Dán đường dẫn Google Maps hợp lệ.');
    const u=new URL(m[0]),h=u.hostname.toLowerCase();
    const short=h==='maps.app.goo.gl'||(h==='goo.gl'&&u.pathname.startsWith('/maps/'));
    const full=/^(?:(?:www|maps)\.)?google\.(?:com|com\.vn|vn)$/.test(h)&&(u.pathname.startsWith('/maps/')||u.pathname==='/maps'||h.startsWith('maps.'));
    if(u.username||u.password||u.port||(!short&&!full))throw Error('Chỉ hỗ trợ link Google Maps.');
    return {u,short};
  }
  function parseMaps(input) {
    const {u,short}=mapsURL(input);
    if(short)return null;
    if(/\/maps\/dir(?:\/|$)/.test(u.pathname))throw Error('Hãy chia sẻ một địa điểm, không phải tuyến đường.');
    const num='([+-]?\\d+(?:\\.\\d+)?)', pair=new RegExp('^\\s*'+num+'\\s*,\\s*'+num+'\\s*$');
    const read=m=>m&&valid(Number(m[1]),Number(m[2]))?{lat:Number(m[1]),lon:Number(m[2])}:null;
    for(const key of ['query','q']){const p=read(pair.exec(u.searchParams.get(key)||''));if(p)return p;}
    let path=u.pathname;try{path=decodeURIComponent(path);}catch{}
    const pins=[...(path+' '+(u.searchParams.get('data')||'')).matchAll(new RegExp('!3d'+num+'!4d'+num,'g'))].map(read).filter(Boolean);
    if(pins.length&&pins.every(p=>p.lat===pins[0].lat&&p.lon===pins[0].lon))return pins[0];
    return null;
  }
  const blank = () => ({enabled:false, selected:null, places:[]});
  function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(!s||!Array.isArray(s.places))return blank();const places=s.places.filter(p=>typeof p.id==='string'&&typeof p.name==='string'&&typeof p.address==='string'&&valid(p.lat,p.lon)).slice(0,50);const selected=places.some(p=>p.id===s.selected)?s.selected:null;return {places,selected,enabled:!!(selected&&s.enabled)};}catch{return blank();}}
  let state=load(), storageError=false, rerender=()=>{};
  const selected=()=>state.places.find(p=>p.id===state.selected);
  const active=()=>Boolean(state.enabled&&selected());
  const point=()=>{const p=selected();return {coords:{latitude:p.lat,longitude:p.lon,accuracy:100,altitude:null,altitudeAccuracy:null,heading:null,speed:null},timestamp:Date.now()};};
  const watches=new Map();let counter=1000000000;
  const geo=navigator.geolocation;
  let installed=false;
  let original;
  if(geo){original={get:geo.getCurrentPosition.bind(geo),watch:geo.watchPosition.bind(geo),clear:geo.clearWatch.bind(geo)};}
  const defer=fn=>setTimeout(fn,0);
  function deliver(w){if(!watches.has(w.id))return;if(active()){if(w.native!==null){original.clear(w.native);w.native=null;}defer(()=>{if(watches.has(w.id)&&active())w.ok(point());});}else if(w.native===null){w.native=original.watch(w.ok,w.err,w.opts);}}
  function updateWatchers(){if(installed)for(const w of watches.values())deliver(w);}
  function persist(){try{localStorage.setItem(KEY,JSON.stringify(state));storageError=false;}catch{storageError=true;}updateWatchers();rerender();}
  window.addEventListener('storage',e=>{if(e.key===KEY){state=load();updateWatchers();rerender();}});
  if(geo){try{
    const set=(key,value)=>Object.defineProperty(geo,key,{value,writable:true,configurable:true});
    set('getCurrentPosition',function(ok,err,opts){if(typeof ok!=='function')throw new TypeError('Callback required');if(active())defer(()=>active()?ok(point()):original.get(ok,err,opts));else original.get(ok,err,opts);});
    set('watchPosition',function(ok,err,opts){if(typeof ok!=='function')throw new TypeError('Callback required');const id=counter++,w={id,ok,err,opts,native:null};watches.set(id,w);deliver(w);return id;});
    set('clearWatch',function(id){const w=watches.get(id);if(w){if(w.native!==null)original.clear(w.native);watches.delete(id);}else original.clear(id);});
    installed=true;
  }catch(e){console.warn('SDG: geolocation unavailable',e);}}
  // Does not change the OS or browser's actual permission status. If the site requires
  // granted system permission before requesting a position, the approved manual workflow
  // must be enabled by its administrator.
  function mount(){
    if(document.getElementById('sdg-location-host'))return;
    const host=document.createElement('div');host.id='sdg-location-host';host.style.cssText='position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;';
    const root=host.attachShadow({mode:'closed'});
    root.innerHTML=`<style>
    :host{all:initial}*{box-sizing:border-box}button,input,a{font:inherit}button{cursor:pointer}button:disabled{opacity:.5}#launch{pointer-events:auto;position:fixed;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 90px);border:1px solid #fff9;border-radius:24px;background:#334155;color:#fff;box-shadow:0 4px 18px #0003;padding:11px 15px;font:600 13px -apple-system,BlinkMacSystemFont,sans-serif}#launch.on{background:#14734c}#veil{pointer-events:auto;position:fixed;inset:0;background:#0006;display:flex;align-items:flex-end;justify-content:center;padding:12px 12px calc(12px + env(safe-area-inset-bottom,0px));font:15px -apple-system,BlinkMacSystemFont,sans-serif;color:#152238}#veil[hidden], [hidden]{display:none!important}#panel{width:min(100%,440px);max-height:85dvh;overflow:auto;background:#fff;border-radius:20px;padding:16px;box-shadow:0 12px 48px #0004}h2{font-size:19px;margin:0}h3{font-size:15px;margin:12px 0 7px}.line{display:flex;gap:8px;align-items:center;justify-content:space-between}.sub{font-size:12px;color:#53647c;line-height:1.45}.status{background:#edf4f8;padding:10px;border-radius:10px;margin:12px 0}.button{border:0;border-radius:10px;background:#2458bf;color:#fff;padding:11px;font-weight:600}.muted{background:#edf1f6;color:#1e304c}.danger{color:#b42318}.wide{width:100%}.mini{font-size:12px;padding:8px}.item{border-bottom:1px solid #e5eaf1;padding:7px 0}.pick{flex:1;text-align:left;border:0;border-radius:8px;padding:9px;background:#f3f6fa;color:#16243b;min-width:0;overflow-wrap:anywhere}.pick.chosen{background:#e5f5ea;border:1px solid #79bd94}.pick small{display:block;color:#53647c;margin-top:3px;font-size:12px}input{width:100%;border:1px solid #cbd5e1;border-radius:9px;padding:10px;background:#fff;color:#152238;font-size:16px}label{display:block;margin:9px 0 5px;font-size:13px;color:#334155}#editor{background:#f7f9fc;border:1px solid #dce5ed;border-radius:12px;padding:12px;margin-top:12px}#results button{display:block;width:100%;text-align:left;margin:5px 0}.coords>div{flex:1;min-width:0}a{color:#2458bf}#notice{font-size:12px;color:#42536d;white-space:pre-wrap;margin:10px 0 0}#toggle{width:22px;height:22px;accent-color:#14734c}.spacer{height:8px}
    </style><button id="launch" type="button">SDG Manual · OFF</button><div id="veil" hidden><section id="panel" role="dialog" aria-modal="true" aria-label="SDG Location Manager"><div class="line"><div><h2>SDG Location Manager</h2><div class="sub">Free Edition · 1.4.0</div></div><button id="close" class="button muted" type="button">Đóng</button></div><div class="status"><div class="line"><strong id="status">Chưa chọn địa điểm</strong><input id="toggle" type="checkbox" aria-label="Bật vị trí đã lưu"></div><div class="sub" id="detail"></div></div><div class="line"><strong>Địa điểm đã lưu</strong><span id="count" class="sub"></span></div><div class="spacer"></div><input id="filter" type="search" placeholder="Tìm địa điểm"><div id="list"></div><div class="spacer"></div><button id="add" class="button wide" type="button">+ Thêm địa điểm</button><form id="editor" hidden><h3 id="editorTitle"></h3><label for="name">Tên gợi nhớ</label><input id="name" required maxlength="80" placeholder="Văn phòng 01"><label for="address">Link Google Maps</label><input id="address" type="text" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="4000" placeholder="https://maps.app.goo.gl/..." required><div class="spacer"></div><div class="sub">Google Maps → Chia sẻ → Sao chép đường liên kết.</div><div class="spacer"></div><button id="search" class="button muted wide" type="button" hidden>Thử lại</button><div id="results" class="sub" role="status"></div><p class="sub"><a id="map" target="_blank" rel="noopener noreferrer" hidden>Xem trên Google Maps</a></p><div class="line"><button id="cancel" class="button muted" type="button">Hủy</button><button id="save" class="button" type="submit" disabled>Lưu địa điểm</button></div></form><div class="spacer"></div><button id="done" class="button wide" type="button">Xong · Quay lại website</button><p id="notice" role="status"></p><p class="sub">Chỉ sử dụng vị trí đã lưu khi bạn thực sự có mặt tại địa điểm và được công ty chấp thuận. Không tự chấm công. Trạng thái quyền định vị thật không bị thay đổi.</p></section></div>`;
    (document.body||document.documentElement).append(host);
    const $=id=>root.getElementById(id);let editing=null,busy=false,resolved=null,requestId=0,debounce=null,queued=false;
    const note=t=>$('notice').textContent=t;
    function render(){const p=selected();$('launch').textContent='SDG GPS · '+(active()?'ON':'OFF');$('launch').classList.toggle('on',active());$('toggle').checked=active();$('toggle').disabled=!p;$('status').textContent=p?((active()?'ON · ':'OFF · ')+p.name):'Chưa chọn địa điểm';$('detail').textContent=p?`${(p.mapsUrl?'Google Maps':p.address)} · ${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}${installed?'':' · API không khả dụng'}`:'Thêm một địa điểm để bắt đầu.';$('count').textContent=state.places.length+'/50';$('add').disabled=state.places.length>=50;const q=$('filter').value.trim().toLocaleLowerCase();$('list').replaceChildren();for(const x of state.places.filter(x=>(x.name+' '+x.address).toLocaleLowerCase().includes(q))){const row=document.createElement('div');row.className='line item';const pick=document.createElement('button');pick.type='button';pick.className='pick'+(x.id===state.selected?' chosen':'');const title=document.createElement('strong');title.textContent=(x.id===state.selected?'✓ ':'')+x.name;const address=document.createElement('small');address.textContent=x.mapsUrl?'Google Maps · '+x.lat.toFixed(6)+', '+x.lon.toFixed(6):x.address;pick.append(title,address);pick.onclick=()=>{state.selected=x.id;state.enabled=true;persist();note(storageError?'Không lưu được trên trình duyệt.':'Đã chọn và bật.');};const edit=document.createElement('button');edit.type='button';edit.className='button muted mini';edit.textContent='Sửa';edit.onclick=()=>editPlace(x);const del=document.createElement('button');del.type='button';del.className='button muted mini danger';del.textContent='Xóa';del.onclick=()=>{if(!confirm('Xóa '+x.name+'?'))return;state.places=state.places.filter(y=>y.id!==x.id);if(state.selected===x.id){state.selected=null;state.enabled=false;}persist();};row.append(pick,edit,del);$('list').append(row);}if(storageError)note('Safari không cho lưu dữ liệu; cấu hình có thể mất khi tải lại.');}
    rerender=render;
    function map(){const p=resolved;$('save').disabled=!p||!$('name').value.trim();$('map').hidden=!p;if(p)$('map').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.lat+','+p.lon);}
    function resetLink(){requestId++;clearTimeout(debounce);queued=false;resolved=null;$('results').replaceChildren();$('search').hidden=true;map();}
    function editPlace(p){editing=p?.id||null;resetLink();$('editor').hidden=false;$('editorTitle').textContent=p?'Sửa địa điểm':'Thêm địa điểm';$('name').value=p?.name||'';$('address').value=p?.mapsUrl||'';if(p&&!p.mapsUrl){$('address').required=false;resolved={lat:p.lat,lon:p.lon,url:''};$('results').textContent='Địa điểm cũ: giữ nguyên tọa độ nếu chỉ đổi tên.';}else $('address').required=true;if(p?.mapsUrl){resolved={lat:p.lat,lon:p.lon,url:p.mapsUrl};$('results').textContent='Đã lưu: '+p.lat.toFixed(6)+', '+p.lon.toFixed(6);}map();$('editor').scrollIntoView({block:'nearest'});}
    const close=()=>{$('veil').hidden=true;};$('launch').onclick=()=>{$('veil').hidden=false;render();};$('close').onclick=close;$('done').onclick=close;$('veil').onclick=e=>{if(e.target===$('veil'))close();};$('filter').oninput=render;$('add').onclick=()=>editPlace();$('cancel').onclick=()=>{$('editor').hidden=true;editing=null;resetLink();};$('name').oninput=map;$('address').oninput=()=>{resetLink();$('address').required=true;if($('address').value.trim())debounce=setTimeout(resolveLink,450);};
    $('toggle').onchange=()=>{state.enabled=$('toggle').checked&&!!selected();persist();note(state.enabled?'Đã bật.':'Đã tắt.');};
    $('editor').onsubmit=e=>{e.preventDefault();const name=$('name').value.trim();if(!name)return note('Nhập tên gợi nhớ.');if(!editing&&state.places.length>=50)return note('Đã đủ 50 địa điểm.');if(!resolved)return;const {lat,lon,url}=resolved;if(!valid(lat,lon))return note('Không có tọa độ hợp lệ.');const old=state.places.find(x=>x.id===editing);const p={id:editing||(crypto.randomUUID?.()||String(Date.now())+'-'+Math.random()),name,address:url||old?.address||name,lat,lon,...(url?{mapsUrl:url}:{})};state.places=editing?state.places.map(x=>x.id===editing?p:x):[...state.places,p];state.selected=p.id;state.enabled=true;persist();$('editor').hidden=true;editing=null;resetLink();note(storageError?'Không lưu được lâu dài.':'Đã lưu và chọn địa điểm.');};
    function expandWithHelper(url){
      return new Promise((resolve,reject)=>{
        const token=crypto.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2);
        const eventName='sdg:maps:result:v1';
        const finish=(error,value)=>{clearTimeout(timer);document.removeEventListener(eventName,onResult);error?reject(Error(error)):resolve(value);};
        const onResult=e=>{try{const d=JSON.parse(e.detail);if(d.id!==token)return;finish(d.error||(!d.url?'Không nhận được link đầy đủ.':null),d.url);}catch{}};
        const timer=setTimeout(()=>finish('Không nhận được phản hồi từ SDG Maps Link Resolver. Kiểm tra script phụ đã được cài và bật.'),12000);
        document.addEventListener(eventName,onResult);
        document.dispatchEvent(new CustomEvent('sdg:maps:resolve:v1',{detail:JSON.stringify({id:token,url})}));
      });
    }
    function showLinkError(message,short,original){
      $('results').textContent=message;
      $('search').hidden=false;
      if(short){
        const a=document.createElement('a');a.href='https://raw.githubusercontent.com/NewbieVN/sdg-location-manager/main/SDG.maps.user.js';a.target='_blank';a.rel='noopener noreferrer';a.textContent='Cài hoặc kiểm tra SDG Maps Link Resolver';a.style.display='block';a.style.marginTop='8px';$('results').append(a);
      }
      if(original){const a=document.createElement('a');a.href=original;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Mở link Google Maps để kiểm tra';a.style.display='block';a.style.marginTop='8px';$('results').append(a);}
    }
    async function resolveLink(){
      clearTimeout(debounce);
      if(busy){queued=true;return;}
      if($('editor').hidden||!$('address').value.trim())return;
      const raw=$('address').value.trim(),id=++requestId;
      $('results').replaceChildren();resolved=null;$('search').hidden=true;map();
      let parsed;
      try{parsed=mapsURL(raw);}catch(e){showLinkError(e.message,false);return;}
      busy=true;
      try{
        let p=parseMaps(parsed.u.href);
        if(!p&&parsed.short){
          $('results').textContent='Đang đọc đường dẫn Google Maps…';
          const full=await expandWithHelper(parsed.u.href);
          p=parseMaps(full);
        }
        if(id!==requestId)return;
        if(!p){showLinkError('Đường dẫn chưa chứa tọa độ ghim rõ ràng. Hãy kiểm tra địa điểm trên Google Maps và chia sẻ lại.',parsed.short,parsed.u.href);return;}
        resolved={...p,url:parsed.u.href};$('results').textContent='Đã đọc tọa độ: '+p.lat.toFixed(6)+', '+p.lon.toFixed(6)+'. Kiểm tra vị trí trước khi lưu.';map();
      }catch(e){if(id===requestId)showLinkError(e.message||'Không đọc được link.',parsed.short,parsed.u.href);}
      finally{busy=false;if(queued){queued=false;debounce=setTimeout(resolveLink,900);}}
    }
    $('search').onclick=resolveLink;
    render();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();