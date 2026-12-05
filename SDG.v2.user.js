// ==UserScript==
// @name         SDG Location Manager 2 Preview
// @namespace    sdg.location.preview
// @version      2.0.0
// @description  Saved map references without modifying device location.
// @match        https://*/*
// @updateURL    https://raw.githubusercontent.com/NewbieVN/sdg-location-manager/v2-manual-preview/SDG.v2.meta.js
// @downloadURL  https://raw.githubusercontent.com/NewbieVN/sdg-location-manager/v2-manual-preview/SDG.v2.user.js
// @run-at       document-start
// @inject-into  page
// @grant        none
// @noframes
// ==/UserScript==
(() => {
  'use strict';
  if (window.top !== window || location.protocol !== 'https:') return;
  // Per-origin opt-in; no work takes place on an origin until the user explicitly enables it.
  const APPROVAL = 'sdg.location.approved.v2';
  try {
    if (location.hash === '#sdg-location-v2-setup') {
      if (confirm('Bật SDG Location Manager chỉ cho ' + location.origin + '? Chỉ bật trên website được phép sử dụng vị trí khai báo thủ công.')) {
        localStorage.setItem(APPROVAL, 'yes');
      }
      history.replaceState(history.state, '', location.pathname + location.search);
    }
    if (localStorage.getItem(APPROVAL) !== 'yes') return;
  } catch (_) { return; }
  const KEY = 'sdg.location.references.v2';
  const LEGACY = 'sdg.location.manual.v1';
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
  const blank=()=>({enabled:false,selected:null,places:[]});
  function validateBackup(s){
    if(!s||!Array.isArray(s.places)||s.places.length>50)throw Error('Danh sách phải có tối đa 50 địa điểm.');
    const ids=new Set();
    const places=s.places.map(p=>{
      if(!p||typeof p.id!=='string'||!p.id||p.id.length>160||ids.has(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>80||typeof p.address!=='string'||p.address.length>4000||!valid(p.lat,p.lon))throw Error('Dữ liệu địa điểm không hợp lệ.');
      ids.add(p.id);
      return {id:p.id,name:p.name.trim(),address:p.address,lat:p.lat,lon:p.lon,mapsUrl:'https://www.google.com/maps?q='+p.lat+','+p.lon};
    });
    return {places,selected:ids.has(s.selected)?s.selected:null,enabled:false};
  }
  let storageError=false,rerender=()=>{};
  function load(){try{
    const raw=localStorage.getItem(KEY);
    if(raw!==null)return validateBackup(JSON.parse(raw));
    const old=JSON.parse(localStorage.getItem(LEGACY)||'null');
    if(!old)return blank();
    const data=validateBackup(old);
    localStorage.setItem(KEY,JSON.stringify(data));
    return data;
  }catch{storageError=true;return blank();}}
  let state=load();
  const selected=()=>state.places.find(p=>p.id===state.selected);
  const active=()=>Boolean(state.enabled&&selected());
  function persist(){try{localStorage.setItem(KEY,JSON.stringify({...state,enabled:false}));storageError=false;}catch{storageError=true;}rerender();}
  window.addEventListener('storage',e=>{if(e.key===KEY){state=load();rerender();}});
  async function permissionLabel(){try{const p=await navigator.permissions.query({name:'geolocation'});return ({granted:'Đã cấp',denied:'Bị từ chối',prompt:'Cần hỏi'})[p.state]||'Không xác định';}catch{return 'Không xác định trên Safari';}}
  function mount(){
    if(document.getElementById('sdg-location-v2-host'))return;
    const host=document.createElement('div');host.id='sdg-location-v2-host';host.style.cssText='position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;';
    const root=host.attachShadow({mode:'closed'});
    root.innerHTML=`<style>
    :host{all:initial}*{box-sizing:border-box}button,input,a{font:inherit}button{cursor:pointer}button:disabled{opacity:.5}#launch{pointer-events:auto;position:fixed;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 90px);border:1px solid #fff9;border-radius:24px;background:#334155;color:#fff;box-shadow:0 4px 18px #0003;padding:11px 15px;font:600 13px -apple-system,BlinkMacSystemFont,sans-serif}#launch.on{background:#14734c}#veil{pointer-events:auto;position:fixed;inset:0;background:#0006;display:flex;align-items:flex-end;justify-content:center;padding:12px 12px calc(12px + env(safe-area-inset-bottom,0px));font:15px -apple-system,BlinkMacSystemFont,sans-serif;color:#152238}#veil[hidden], [hidden]{display:none!important}#panel{width:min(100%,440px);max-height:85dvh;overflow:auto;background:#fff;border-radius:20px;padding:16px;box-shadow:0 12px 48px #0004}h2{font-size:19px;margin:0}h3{font-size:15px;margin:12px 0 7px}.line{display:flex;gap:8px;align-items:center;justify-content:space-between}.sub{font-size:12px;color:#53647c;line-height:1.45}.status{background:#edf4f8;padding:10px;border-radius:10px;margin:12px 0}.button{border:0;border-radius:10px;background:#2458bf;color:#fff;padding:11px;font-weight:600}.muted{background:#edf1f6;color:#1e304c}.danger{color:#b42318}.wide{width:100%}.mini{font-size:12px;padding:8px}.item{border-bottom:1px solid #e5eaf1;padding:7px 0}.pick{flex:1;text-align:left;border:0;border-radius:8px;padding:9px;background:#f3f6fa;color:#16243b;min-width:0;overflow-wrap:anywhere}.pick.chosen{background:#e5f5ea;border:1px solid #79bd94}.pick small{display:block;color:#53647c;margin-top:3px;font-size:12px}input{width:100%;border:1px solid #cbd5e1;border-radius:9px;padding:10px;background:#fff;color:#152238;font-size:16px}label{display:block;margin:9px 0 5px;font-size:13px;color:#334155}#editor{background:#f7f9fc;border:1px solid #dce5ed;border-radius:12px;padding:12px;margin-top:12px}#results button{display:block;width:100%;text-align:left;margin:5px 0}.coords>div{flex:1;min-width:0}a{color:#2458bf}#notice{font-size:12px;color:#42536d;white-space:pre-wrap;margin:10px 0 0}#toggle{width:22px;height:22px;accent-color:#14734c}.spacer{height:8px}
    </style><button id="launch" type="button">SDG Manual · OFF</button><div id="veil" hidden><section id="panel" role="dialog" aria-modal="true" aria-label="SDG Location Manager"><div class="line"><div><h2>SDG Location Manager</h2><div class="sub">Free Edition · 2.0.0</div></div><button id="close" class="button muted" type="button">Đóng</button></div><div class="status"><div class="line"><strong id="status">Chưa chọn địa điểm</strong><input id="toggle" type="checkbox" aria-label="Đánh dấu địa điểm tham chiếu"></div><div class="sub" id="detail"></div><div class="sub" id="permission">Quyền vị trí: chưa kiểm tra</div><div class="sub">Vị trí tham chiếu — không thay đổi GPS thiết bị.</div><p class="sub"><a id="selectedMap" target="_blank" rel="noopener noreferrer" hidden>Xem địa điểm đã chọn</a></p></div><div class="line"><strong>Địa điểm đã lưu</strong><span id="count" class="sub"></span></div><div class="spacer"></div><input id="filter" type="search" placeholder="Tìm địa điểm"><div id="list"></div><div class="spacer"></div><button id="add" class="button wide" type="button">+ Thêm địa điểm</button><form id="editor" hidden><h3 id="editorTitle"></h3><label for="name">Tên gợi nhớ</label><input id="name" required maxlength="80" placeholder="Văn phòng 01"><label for="address">Link Google Maps</label><input id="address" type="text" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="4000" placeholder="https://maps.app.goo.gl/..." required><div class="spacer"></div><div class="sub">Google Maps → Chia sẻ → Copy. Dán link vào ô trên.</div><div class="spacer"></div><div id="shortcutTools" hidden><a id="openShortcut" class="button wide" style="display:block;text-decoration:none;text-align:center" href="shortcuts://run-shortcut?name=SDG%20Maps&amp;input=clipboard">1. Chuyển link bằng SDG Maps</a><div class="spacer"></div><button id="pasteResult" class="button muted wide" type="button">2. Dán kết quả</button><p class="sub">Sao chép link gốc từ Google Maps trước khi chạy phím tắt. Chạy xong, quay lại Safari và nhấn Dán kết quả. Nếu được hỏi, chọn Allow Paste.</p></div><div id="results" class="sub" role="status"></div><p class="sub"><a id="map" target="_blank" rel="noopener noreferrer" hidden>Xem trên Google Maps</a></p><div class="line"><button id="cancel" class="button muted" type="button">Hủy</button><button id="save" class="button" type="submit" disabled>Lưu địa điểm</button></div></form><div class="spacer"></div><div class="line"><button id="backup" class="button muted" type="button">Sao lưu</button><button id="restore" class="button muted" type="button">Khôi phục</button></div><div id="backupPanel" hidden><label for="backupText">Bản sao lưu JSON (lưu riêng tư)</label><textarea id="backupText" style="width:100%;min-height:100px;font-size:16px"></textarea><div class="line"><button id="copyBackup" class="button muted" type="button">Sao chép</button><button id="applyBackup" class="button muted" type="button">Nhập</button><button id="closeBackup" class="button muted" type="button">Đóng</button></div></div><div class="spacer"></div><button id="done" class="button wide" type="button">Xong · Quay lại website</button><p id="notice" role="status"></p><p class="sub">Bản thử nghiệm chỉ quản lý địa điểm tham chiếu. Không sửa Geolocation API, quyền định vị hoặc dữ liệu chấm công.</p></section></div>`;
    (document.body||document.documentElement).append(host);
    const $=id=>root.getElementById(id);let editing=null,resolved=null,debounce=null;
    const note=t=>$('notice').textContent=t;
    function render(){const p=selected();$('launch').textContent='SDG Địa điểm · '+(active()?'ON':'OFF');$('launch').classList.toggle('on',active());$('toggle').checked=active();$('toggle').disabled=!p;$('status').textContent=p?((active()?'ON · ':'OFF · ')+p.name):'Chưa chọn địa điểm';$('detail').textContent=p?`${(p.mapsUrl?'Google Maps':p.address)} · ${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`:'Thêm một địa điểm để bắt đầu.';$('selectedMap').hidden=!p;if(p)$('selectedMap').href='https://www.google.com/maps?q='+p.lat+','+p.lon;$('count').textContent=state.places.length+'/50';$('add').disabled=state.places.length>=50;const q=$('filter').value.trim().toLocaleLowerCase();$('list').replaceChildren();for(const x of [...state.places].sort((a,b)=>Number(b.id===state.selected)-Number(a.id===state.selected)).filter(x=>(x.name+' '+x.address).toLocaleLowerCase().includes(q))){const row=document.createElement('div');row.className='line item';const pick=document.createElement('button');pick.type='button';pick.className='pick'+(x.id===state.selected?' chosen':'');const title=document.createElement('strong');title.textContent=(x.id===state.selected?'✓ ':'')+x.name;const address=document.createElement('small');address.textContent=x.mapsUrl?'Google Maps · '+x.lat.toFixed(6)+', '+x.lon.toFixed(6):x.address;pick.append(title,address);pick.onclick=()=>{state.selected=x.id;state.enabled=true;persist();note(storageError?'Không lưu được trên trình duyệt.':'Đã chọn và bật.');};const edit=document.createElement('button');edit.type='button';edit.className='button muted mini';edit.textContent='Sửa';edit.onclick=()=>editPlace(x);const del=document.createElement('button');del.type='button';del.className='button muted mini danger';del.textContent='Xóa';del.onclick=()=>{if(!confirm('Xóa '+x.name+'?'))return;state.places=state.places.filter(y=>y.id!==x.id);if(state.selected===x.id){state.selected=null;state.enabled=false;}persist();};row.append(pick,edit,del);$('list').append(row);}if(storageError)note('Safari không cho lưu dữ liệu; cấu hình có thể mất khi tải lại.');}
    rerender=render;
    function map(){const p=resolved;$('save').disabled=!p||!$('name').value.trim();$('map').hidden=!p;if(p)$('map').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.lat+','+p.lon);}
    function resetLink(){clearTimeout(debounce);resolved=null;$('results').replaceChildren();$('shortcutTools').hidden=true;map();}
    function editPlace(p){editing=p?.id||null;resetLink();$('editor').hidden=false;$('editorTitle').textContent=p?'Sửa địa điểm':'Thêm địa điểm';$('name').value=p?.name||'';$('address').value=p?.mapsUrl||'';if(p&&!p.mapsUrl){$('address').required=false;resolved={lat:p.lat,lon:p.lon,url:''};$('results').textContent='Địa điểm cũ: giữ nguyên tọa độ nếu chỉ đổi tên.';}else $('address').required=true;if(p?.mapsUrl){resolved={lat:p.lat,lon:p.lon,url:p.mapsUrl};$('results').textContent='Đã lưu: '+p.lat.toFixed(6)+', '+p.lon.toFixed(6);}map();$('editor').scrollIntoView({block:'nearest'});}
    const close=()=>{$('veil').hidden=true;};$('launch').onclick=async()=>{$('veil').hidden=false;render();$('permission').textContent='Quyền vị trí: '+await permissionLabel();};$('close').onclick=close;$('done').onclick=close;$('veil').onclick=e=>{if(e.target===$('veil'))close();};$('filter').oninput=render;$('add').onclick=()=>editPlace();$('cancel').onclick=()=>{$('editor').hidden=true;editing=null;resetLink();};$('name').oninput=map;$('address').oninput=()=>{resetLink();$('address').required=true;if($('address').value.trim())debounce=setTimeout(resolveLink,300);};
    $('toggle').onchange=()=>{state.enabled=$('toggle').checked&&!!selected();persist();note(state.enabled?'Đã bật.':'Đã tắt.');};
    $('editor').onsubmit=e=>{e.preventDefault();const name=$('name').value.trim();if(!name)return note('Nhập tên gợi nhớ.');if(!editing&&state.places.length>=50)return note('Đã đủ 50 địa điểm.');if(!resolved)return;const {lat,lon,url}=resolved;if(!valid(lat,lon))return note('Không có tọa độ hợp lệ.');const old=state.places.find(x=>x.id===editing);const p={id:editing||(crypto.randomUUID?.()||String(Date.now())+'-'+Math.random()),name,address:url||old?.address||name,lat,lon,...(url?{mapsUrl:url}:{})};state.places=editing?state.places.map(x=>x.id===editing?p:x):[...state.places,p];state.selected=p.id;state.enabled=true;persist();$('editor').hidden=true;editing=null;resetLink();note(storageError?'Không lưu được lâu dài.':'Đã lưu và chọn địa điểm.');};
    function resolveLink(){
      clearTimeout(debounce);
      if($('editor').hidden||!$('address').value.trim())return;
      resolved=null;$('results').replaceChildren();$('shortcutTools').hidden=true;map();
      try{
        const parsed=mapsURL($('address').value.trim()),p=parseMaps(parsed.u.href);
        if(!p){
          $('shortcutTools').hidden=false;
          $('results').textContent='Link chưa có tọa độ. Dùng phím tắt SDG Maps để chuyển link.';
          return;
        }
        resolved={...p,url:parsed.u.href};
        $('results').textContent='Đã đọc tọa độ: '+p.lat.toFixed(6)+', '+p.lon.toFixed(6)+'. Xem trên Google Maps để xác nhận vị trí trước khi lưu.';
        map();
      }catch(e){$('results').textContent=e.message||'Link Google Maps không hợp lệ.';}
    }
    $('openShortcut').addEventListener('click',()=>{
      $('results').textContent='Sau khi SDG Maps chạy xong, trở lại Safari và nhấn Dán kết quả.';
    });
    $('pasteResult').onclick=async()=>{
      try{
        if(!navigator.clipboard?.readText)throw Error('Clipboard unavailable');
        const raw=(await navigator.clipboard.readText()).trim();
        const p=parseMaps(raw);
        if(!p)throw Error('No coordinates in clipboard');
        $('address').value=raw;
        resolveLink();
      }catch{
        $('results').textContent='Chưa đọc được link tọa độ. Nhấn giữ ô Link Google Maps, chọn Paste để dán kết quả của phím tắt.';
        $('address').focus();
        $('address').select();
      }
    };
    $('backup').onclick=()=>{$('backupPanel').hidden=false;$('backupText').value=JSON.stringify({version:2,places:state.places,selected:state.selected},null,2);};
    $('restore').onclick=()=>{$('backupPanel').hidden=false;$('backupText').value='';$('backupText').focus();};
    $('closeBackup').onclick=()=>{$('backupPanel').hidden=true;$('backupText').value='';};
    $('copyBackup').onclick=async()=>{try{await navigator.clipboard.writeText($('backupText').value);note('Đã sao chép.');}catch{$('backupText').focus();$('backupText').select();note('Sao chép thủ công.');}};
    $('applyBackup').onclick=()=>{try{const raw=$('backupText').value;if(raw.length>500000)throw Error('Bản sao lưu quá lớn.');const next=validateBackup(JSON.parse(raw));if(!confirm('Thay danh sách v2 bằng '+next.places.length+' địa điểm?'))return;state=next;persist();$('backupPanel').hidden=true;$('backupText').value='';$('editor').hidden=true;editing=null;resetLink();note(storageError?'Không lưu được.':'Đã khôi phục.');}catch(e){note('Không thể nhập: '+e.message);}};
    render();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();