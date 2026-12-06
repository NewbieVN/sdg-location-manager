// ==UserScript==
// @name         SDG Location Manager Free
// @namespace    sdg.location.local
// @version      2.1.0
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

    // UI and backup helpers; no geolocation or permission changes.
    const normalizeSearch=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d').trim();
    const coordinateKey=p=>p.lat.toFixed(7)+','+p.lon.toFixed(7);
    function mergeBackup(current,raw){
      if(!raw||![1,2].includes(raw.version)||!Array.isArray(raw.places)||raw.places.length>50)throw Error('Bản sao lưu không hợp lệ.');
      const ids=new Set(),newPlaces=[];
      const existingIds=new Set(current.map(p=>p.id)),existingCoords=new Set(current.map(coordinateKey));
      let skipped=0;
      for(const p of raw.places){
        if(!p||typeof p.id!=='string'||!p.id||p.id.length>160||ids.has(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>80||typeof p.address!=='string'||p.address.length>4000||!valid(p.lat,p.lon))throw Error('Bản sao lưu có địa điểm không hợp lệ hoặc trùng ID.');
        ids.add(p.id);
        const key=coordinateKey(p);
        if(existingIds.has(p.id)||existingCoords.has(key)){skipped++;continue;}
        newPlaces.push({id:p.id,name:p.name.trim(),address:p.address,lat:p.lat,lon:p.lon,mapsUrl:'https://www.google.com/maps?q='+p.lat+','+p.lon});
        existingIds.add(p.id);existingCoords.add(key);
      }
      if(current.length+newPlaces.length>50)throw Error('Vượt quá 50 địa điểm. Không có dữ liệu nào được thay đổi.');
      const favorites=Array.isArray(raw.favorites)?raw.favorites.filter(id=>typeof id==='string'&&newPlaces.some(p=>p.id===id)):[];
      return {places:[...current,...newPlaces],added:newPlaces.length,skipped,favorites};
    }

    function parseCSVRows(text,delimiter){
      const rows=[];let row=[],field='',quoted=false,afterQuote=false;
      const endField=()=>{row.push(field);field='';afterQuote=false;};
      const endRow=()=>{endField();if(row.some(x=>x.trim()))rows.push(row);row=[];};
      for(let i=0;i<text.length;i++){
        const c=text[i];
        if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;afterQuote=true;}}else field+=c;continue;}
        if(c===delimiter){endField();continue;}
        if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;endRow();continue;}
        if(afterQuote){if(c===' '||c==='\t')continue;throw Error('Ký tự không hợp lệ sau dấu ngoặc kép.');}
        if(c==='"'){if(field.trim())throw Error('Dấu ngoặc kép không hợp lệ.');field='';quoted=true;continue;}
        field+=c;
      }
      if(quoted)throw Error('Thiếu dấu ngoặc kép đóng.');
      endRow();return rows;
    }
    function parsePlaceCSV(raw){
      const text=String(raw).replace(/^\uFEFF/,'');
      if(text.length>150000)throw Error('File quá lớn.');
      const alias=[['name','ten','ten dia diem','ten goi nho'],['latitude','lat','vi do'],['longitude','lon','lng','kinh do']];
      const headerKey=v=>normalizeSearch(v).replace(/[_-]+/g,' ').replace(/\s+/g,' ');
      let rows,indices;
      for(const delimiter of [',',';','\t']){
        try{
          const candidate=parseCSVRows(text,delimiter);
          const header=(candidate[0]||[]).map(headerKey);
          const ix=alias.map(group=>header.findIndex(h=>group.includes(h)));
          if(header.length===3&&ix.every(i=>i>=0)&&new Set(ix).size===3){rows=candidate;indices=ix;break;}
        }catch{}
      }
      if(!rows)throw Error('File cần đúng 3 cột: Name, Latitude, Longitude (Tên, Vĩ độ, Kinh độ).');
      if(rows.length===1)throw Error('File chưa có địa điểm.');
      if(rows.length>51)throw Error('Một file chỉ được tối đa 50 địa điểm.');
      const coord=v=>{const x=v.trim();return /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(x)?Number(x.replace(',','.')):NaN;};
      return rows.slice(1).map((row,i)=>{
        if(row.length!==3)throw Error('Dòng dữ liệu '+(i+1)+': cần đúng 3 cột.');
        const name=row[indices[0]].trim(),lat=coord(row[indices[1]]),lon=coord(row[indices[2]]);
        if(!name||name.length>80||/[\r\n\u0000-\u001f]/.test(name)||!valid(lat,lon))throw Error('Dòng dữ liệu '+(i+1)+': tên hoặc tọa độ không hợp lệ.');
        return {id:'csv:'+coordinateKey({lat,lon})+':'+i,name,address:name,lat,lon};
      });
    }
    function importPlan(current,rows){
      return mergeBackup(current,{version:2,places:rows});
    }

    function sortPlaces(places,selectedId,favorites,recent){
      return [...places].sort((a,b)=>Number(b.id===selectedId)-Number(a.id===selectedId)||Number(favorites.includes(b.id))-Number(favorites.includes(a.id))||((recent[b.id]||0)-(recent[a.id]||0))||a.name.localeCompare(b.name,'vi'));
    }
    if(document.getElementById('sdg-location-host'))return;
    const host=document.createElement('div');host.id='sdg-location-host';host.style.cssText='position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;';
    const root=host.attachShadow({mode:'closed'});
    root.innerHTML=`<style>
    :host{all:initial}*{box-sizing:border-box}button,input,a{font:inherit}button{cursor:pointer}button:disabled{opacity:.5}#launch{pointer-events:auto;position:fixed;left:6px;top:48%;right:auto;bottom:auto;touch-action:none;user-select:none;-webkit-user-select:none;border:1px solid #fff9;border-radius:24px;background:#334155;color:#fff;box-shadow:0 4px 18px #0003;padding:10px 8px;min-height:44px;min-width:58px;font:600 11px -apple-system,BlinkMacSystemFont,sans-serif}#launch.on{background:#14734c}#veil{pointer-events:auto;position:fixed;inset:0;background:#0006;display:flex;align-items:flex-end;justify-content:center;padding:12px 12px calc(12px + env(safe-area-inset-bottom,0px));font:15px -apple-system,BlinkMacSystemFont,sans-serif;color:#152238}#veil[hidden], [hidden]{display:none!important}#panel{width:min(100%,440px);max-height:85dvh;overflow:auto;background:#fff;border-radius:20px;padding:16px;box-shadow:0 12px 48px #0004}h2{font-size:19px;margin:0}h3{font-size:15px;margin:12px 0 7px}.line{display:flex;gap:8px;align-items:center;justify-content:space-between}.sub{font-size:12px;color:#53647c;line-height:1.45}.status{background:#edf4f8;padding:10px;border-radius:10px;margin:12px 0}.button{border:0;border-radius:10px;background:#2458bf;color:#fff;padding:11px;font-weight:600}.muted{background:#edf1f6;color:#1e304c}.danger{color:#b42318}.wide{width:100%}.mini{font-size:12px;padding:8px}.item{border-bottom:1px solid #e5eaf1;padding:7px 0}.pick{flex:1;text-align:left;border:0;border-radius:8px;padding:9px;background:#f3f6fa;color:#16243b;min-width:0;overflow-wrap:anywhere}.pick.chosen{background:#e5f5ea;border:1px solid #79bd94}.pick small{display:block;color:#53647c;margin-top:3px;font-size:12px}input{width:100%;border:1px solid #cbd5e1;border-radius:9px;padding:10px;background:#fff;color:#152238;font-size:16px}label{display:block;margin:9px 0 5px;font-size:13px;color:#334155}#editor{background:#f7f9fc;border:1px solid #dce5ed;border-radius:12px;padding:12px;margin-top:12px}#results button{display:block;width:100%;text-align:left;margin:5px 0}.coords>div{flex:1;min-width:0}a{color:#2458bf}#notice{font-size:12px;color:#42536d;white-space:pre-wrap;margin:10px 0 0}#toggle{width:22px;height:22px;accent-color:#14734c}.spacer{height:8px}.actions{display:flex;gap:8px;flex-wrap:wrap}.actions>*{flex:1;min-width:88px;text-align:center}.fav{min-width:40px;min-height:40px;font-size:20px;padding:6px}.fav.marked{color:#a16207;background:#fef3c7}.panel-note{font-size:12px;line-height:1.45;color:#53647c}.button:focus-visible,input:focus-visible,a:focus-visible{outline:2px solid #2458bf;outline-offset:2px}#backupText{width:100%;min-height:130px;resize:vertical;border:1px solid #cbd5e1;border-radius:9px;padding:9px;font:14px monospace;color:#152238;background:#fff}#backupPanel{padding:10px;background:#f7f9fc;border-radius:10px;margin:8px 0}#updateLink{text-decoration:none;display:block}.item{gap:5px}.mini{min-height:36px}#csvPanel{background:#f7f9fc;border:1px solid #dce5ed;border-radius:12px;padding:12px;margin:10px 0}#csvPreview{max-height:220px;overflow:auto;padding:0;list-style:none}#csvPreview li{border-bottom:1px solid #dce5ed;padding:7px 0}#csvPreview a{font-size:12px}#csvFile{font-size:13px;padding:8px}#csvStatus{white-space:pre-wrap}
    </style><button id="launch" type="button">SDG Manual · OFF</button><div id="veil" hidden><section id="panel" role="dialog" aria-modal="true" aria-label="SDG Location Manager"><div class="line"><div><h2>SDG Location Manager</h2><div class="sub">Free Edition · 2.1.0 · Kéo nút SDG để đổi vị trí</div></div><button id="close" class="button muted" type="button">Đóng</button></div><div class="status"><div class="line"><strong id="status">Chưa chọn địa điểm</strong><input id="toggle" type="checkbox" aria-label="Bật vị trí đã lưu"></div><div class="sub" id="detail"></div><div class="sub" id="permissionStatus" role="status">Quyền định vị: chưa kiểm tra</div><a id="selectedMap" class="sub" target="_blank" rel="noopener noreferrer" hidden>Xem địa điểm trên Google Maps</a></div><div class="line"><strong>Địa điểm đã lưu</strong><span id="count" class="sub"></span></div><div class="spacer"></div><input id="filter" type="search" placeholder="Tìm địa điểm (có dấu hoặc không dấu)"><div id="list"></div><div class="spacer"></div><div class="actions"><button id="add" class="button" type="button">+ Thêm địa điểm</button><button id="importCsv" class="button muted" type="button">Nhập CSV</button></div><section id="csvPanel" hidden><h3>Nhập danh sách địa điểm</h3><p class="sub">File CSV UTF-8 gồm 3 cột: Name, Latitude, Longitude. Kiểm tra ghim trên bản đồ trước khi nhập. Chỉ thêm địa điểm mới; không tự chọn hoặc bật vị trí.</p><button id="csvTemplate" class="button muted wide" type="button">Tải file CSV mẫu</button><label for="csvFile">Chọn file CSV từ Tệp</label><input id="csvFile" type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values,text/plain"><div id="csvStatus" class="sub" role="status"></div><ul id="csvPreview"></ul><div class="actions"><button id="csvCancel" class="button muted" type="button">Hủy</button><button id="csvApply" class="button" type="button" disabled>Nhập địa điểm</button></div></section><form id="editor" hidden><h3 id="editorTitle"></h3><label for="name">Tên gợi nhớ</label><input id="name" required maxlength="80" placeholder="Văn phòng 01"><div class="line"><label for="address">Link Google Maps</label><button id="pasteLink" class="button muted mini" type="button">Dán link</button></div><input id="address" type="text" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="4000" placeholder="https://maps.app.goo.gl/..." required><div class="spacer"></div><div class="sub">Google Maps → Chia sẻ → Copy. Dán link vào ô trên.</div><div class="spacer"></div><div id="shortcutTools" hidden><a id="openShortcut" class="button wide" style="display:block;text-decoration:none;text-align:center" href="shortcuts://run-shortcut?name=SDG%20Maps&amp;input=clipboard">1. Chuyển link bằng SDG Maps</a><div class="spacer"></div><button id="pasteResult" class="button muted wide" type="button">2. Dán kết quả</button><p class="sub">Sao chép link gốc từ Google Maps trước khi chạy phím tắt. Chạy xong, quay lại Safari và nhấn Dán kết quả. Nếu được hỏi, chọn Allow Paste.</p></div><div id="results" class="sub" role="status"></div><p class="sub"><a id="map" target="_blank" rel="noopener noreferrer" hidden>Xem trên Google Maps</a></p><div class="line"><button id="cancel" class="button muted" type="button">Hủy</button><button id="save" class="button" type="submit" disabled>Lưu địa điểm</button></div></form><div class="spacer"></div><div class="actions"><button id="backup" class="button muted" type="button">Sao lưu</button><button id="restore" class="button muted" type="button">Khôi phục</button><a id="updateLink" class="button muted" href="https://raw.githubusercontent.com/NewbieVN/sdg-location-manager/main/SDG.user.js" target="_blank" rel="noopener noreferrer">Cập nhật</a></div><div id="backupPanel" hidden><p id="backupHint" class="panel-note"></p><textarea id="backupText" aria-label="Dữ liệu sao lưu JSON" spellcheck="false" autocapitalize="off"></textarea><div class="actions"><button id="copyBackup" class="button muted" type="button">Sao chép</button><button id="applyBackup" class="button" type="button">Nhập danh sách</button><button id="closeBackup" class="button muted" type="button">Đóng</button></div></div><div class="spacer"></div><button id="done" class="button wide" type="button">Xong · Quay lại website</button><p id="notice" role="status"></p><p class="sub">Chỉ sử dụng vị trí đã lưu khi bạn thực sự có mặt tại địa điểm và được công ty chấp thuận. Không tự chấm công. Trạng thái quyền định vị thật không bị thay đổi.</p></section></div>`;
    (document.body||document.documentElement).append(host);
    const $=id=>root.getElementById(id);let editing=null,resolved=null,debounce=null,editorEpoch=0,permissionEpoch=0;
    const UI_KEY='sdg.location.ui.v2';
    let ui={favorites:[],recent:Object.create(null),button:null};
    try{const q=JSON.parse(localStorage.getItem(UI_KEY)||'null');if(q){ui.favorites=Array.isArray(q.favorites)?q.favorites.filter(x=>typeof x==='string').slice(0,50):[];for(const [id,t] of Object.entries(q.recent||{}).slice(0,50))if(Number.isFinite(t)&&t>=0)ui.recent[id]=t;if(q.button&&Number.isFinite(q.button.x)&&Number.isFinite(q.button.y))ui.button={x:Math.max(0,Math.min(1,q.button.x)),y:Math.max(0,Math.min(1,q.button.y))};}}catch{}
    const saveUI=()=>{try{localStorage.setItem(UI_KEY,JSON.stringify(ui));return true;}catch{return false;}};
    async function refreshPermission(){const epoch=++permissionEpoch;let label='Không xác định';try{const p=await navigator.permissions.query({name:'geolocation'});label=({granted:'Đã cấp',denied:'Bị từ chối',prompt:'Cần hỏi'})[p.state]||label;}catch{}if(epoch===permissionEpoch)$('permissionStatus').textContent='Quyền định vị: '+label;}

    const note=t=>$('notice').textContent=t;
    function render(){const p=selected();$('launch').textContent='SDG · '+(active()?'ON':'OFF');$('launch').setAttribute('aria-label','SDG GPS '+(active()?'ON':'OFF')+' — mở quản lý địa điểm');$('launch').classList.toggle('on',active());$('toggle').checked=active();$('toggle').disabled=!p;$('status').textContent=p?((active()?'ON · ':'OFF · ')+p.name):'Chưa chọn địa điểm';$('detail').textContent=p?`${(p.mapsUrl?'Google Maps':p.address)} · ${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}${installed?'':' · API không khả dụng'}`:'Thêm một địa điểm để bắt đầu.';$('selectedMap').hidden=!p;if(p)$('selectedMap').href='https://www.google.com/maps?q='+p.lat+','+p.lon;$('count').textContent=state.places.length+'/50';$('add').disabled=state.places.length>=50;const q=normalizeSearch($('filter').value);$('list').replaceChildren();for(const x of sortPlaces(state.places,state.selected,ui.favorites,ui.recent).filter(x=>normalizeSearch(x.name+' '+x.address).includes(q))){const row=document.createElement('div');row.className='line item';const pick=document.createElement('button');pick.type='button';pick.className='pick'+(x.id===state.selected?' chosen':'');const title=document.createElement('strong');title.textContent=(x.id===state.selected?'✓ ':'')+x.name;const address=document.createElement('small');address.textContent=x.mapsUrl?'Google Maps · '+x.lat.toFixed(6)+', '+x.lon.toFixed(6):x.address;pick.append(title,address);pick.onclick=()=>{ui.recent[x.id]=Date.now();saveUI();state.selected=x.id;state.enabled=true;persist();note(storageError?'Không lưu được trên trình duyệt.':'Đã chọn và bật.');};const edit=document.createElement('button');edit.type='button';edit.className='button muted mini';edit.textContent='Sửa';edit.onclick=()=>editPlace(x);const del=document.createElement('button');del.type='button';del.className='button muted mini danger';del.textContent='Xóa';del.onclick=()=>{if(!confirm('Xóa '+x.name+'?'))return;state.places=state.places.filter(y=>y.id!==x.id);ui.favorites=ui.favorites.filter(id=>id!==x.id);delete ui.recent[x.id];saveUI();if(state.selected===x.id){state.selected=null;state.enabled=false;}persist();};const fav=document.createElement('button');fav.type='button';fav.className='button muted fav'+(ui.favorites.includes(x.id)?' marked':'');fav.textContent=ui.favorites.includes(x.id)?'★':'☆';fav.setAttribute('aria-label','Yêu thích '+x.name);fav.setAttribute('aria-pressed',String(ui.favorites.includes(x.id)));fav.onclick=()=>{ui.favorites=ui.favorites.includes(x.id)?ui.favorites.filter(id=>id!==x.id):[...ui.favorites,x.id].slice(0,50);const ok=saveUI();render();if(!ok)note('Không lưu được mục yêu thích.');};row.append(pick,fav,edit,del);$('list').append(row);}if(storageError)note('Safari không cho lưu dữ liệu; cấu hình có thể mất khi tải lại.');}
    rerender=render;
    function map(){const p=resolved;$('save').disabled=!p||!$('name').value.trim();$('map').hidden=!p;if(p)$('map').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.lat+','+p.lon);}
    function resetLink(){editorEpoch++;clearTimeout(debounce);resolved=null;$('results').replaceChildren();$('shortcutTools').hidden=true;map();}
    function editPlace(p){editing=p?.id||null;resetLink();$('editor').hidden=false;$('editorTitle').textContent=p?'Sửa địa điểm':'Thêm địa điểm';$('name').value=p?.name||'';$('address').value=p?.mapsUrl||'';if(p&&!p.mapsUrl){$('address').required=false;resolved={lat:p.lat,lon:p.lon,url:''};$('results').textContent='Địa điểm cũ: giữ nguyên tọa độ nếu chỉ đổi tên.';}else $('address').required=true;if(p?.mapsUrl){resolved={lat:p.lat,lon:p.lon,url:p.mapsUrl};$('results').textContent='Đã lưu: '+p.lat.toFixed(6)+', '+p.lon.toFixed(6);}map();$('editor').scrollIntoView({block:'nearest'});}
    const close=()=>{editorEpoch++;$('veil').hidden=true;};$('launch').onclick=()=>{if(ignoreClick){ignoreClick=false;return;}$('veil').hidden=false;render();refreshPermission();};$('close').onclick=close;$('done').onclick=close;$('veil').onclick=e=>{if(e.target===$('veil'))close();};$('filter').oninput=render;$('add').onclick=()=>editPlace();$('cancel').onclick=()=>{$('editor').hidden=true;editing=null;resetLink();};$('name').oninput=map;$('address').oninput=()=>{resetLink();$('address').required=true;if($('address').value.trim())debounce=setTimeout(resolveLink,300);};
    $('toggle').onchange=()=>{state.enabled=$('toggle').checked&&!!selected();persist();note(state.enabled?'Đã bật.':'Đã tắt.');};
    $('editor').onsubmit=e=>{e.preventDefault();const name=$('name').value.trim();if(!name)return note('Nhập tên gợi nhớ.');if(!editing&&state.places.length>=50)return note('Đã đủ 50 địa điểm.');if(!resolved)return;const {lat,lon,url}=resolved;if(!valid(lat,lon))return note('Không có tọa độ hợp lệ.');const duplicate=state.places.find(x=>x.id!==editing&&coordinateKey(x)===coordinateKey({lat,lon}));if(duplicate&&!confirm('Tọa độ này đã có trong '+duplicate.name+'. Vẫn lưu thêm?'))return;const old=state.places.find(x=>x.id===editing);const p={id:editing||(crypto.randomUUID?.()||String(Date.now())+'-'+Math.random()),name,address:url||old?.address||name,lat,lon,...(url?{mapsUrl:url}:{})};state.places=editing?state.places.map(x=>x.id===editing?p:x):[...state.places,p];state.selected=p.id;state.enabled=true;persist();$('editor').hidden=true;editing=null;resetLink();note(storageError?'Không lưu được lâu dài.':'Đã lưu và chọn địa điểm.');};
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
    $('pasteLink').onclick=async()=>{
      const epoch=editorEpoch;
      try{const raw=(await navigator.clipboard.readText()).trim();if(epoch!==editorEpoch||$('editor').hidden||$('veil').hidden)return;mapsURL(raw);$('address').value=raw;resetLink();$('address').required=true;resolveLink();}catch{if(epoch!==editorEpoch)return;$('results').textContent='Hãy nhấn giữ ô Link Google Maps và chọn Paste.';$('address').focus();}
    };
    $('pasteResult').onclick=async()=>{
      const epoch=editorEpoch;
      try{
        if(!navigator.clipboard?.readText)throw Error('Clipboard unavailable');
        const raw=(await navigator.clipboard.readText()).trim();
        if(epoch!==editorEpoch||$('editor').hidden||$('veil').hidden)return;
        const p=parseMaps(raw);
        if(!p)throw Error('No coordinates in clipboard');
        $('address').value=raw;
        resolveLink();
      }catch{
        if(epoch!==editorEpoch)return;
        $('results').textContent='Chưa đọc được link tọa độ. Nhấn giữ ô Link Google Maps, chọn Paste để dán kết quả của phím tắt.';
        $('address').focus();
        $('address').select();
      }
    };
    $('backup').onclick=()=>{$('backupPanel').hidden=false;$('backupText').readOnly=true;$('backupText').value=JSON.stringify({version:2,places:state.places,favorites:ui.favorites},null,2);$('backupHint').textContent='Sao chép và lưu JSON riêng tư. Không đăng bản sao lưu lên GitHub.';$('copyBackup').hidden=false;$('applyBackup').hidden=true;};
    $('restore').onclick=()=>{$('backupPanel').hidden=false;$('backupText').readOnly=false;$('backupText').value='';$('backupHint').textContent='Dán JSON đã sao lưu. Chỉ thêm địa điểm chưa có, không ghi đè hoặc tự bật vị trí.';$('copyBackup').hidden=true;$('applyBackup').hidden=false;$('backupText').focus();};
    $('closeBackup').onclick=()=>{$('backupPanel').hidden=true;$('backupText').value='';};
    $('copyBackup').onclick=async()=>{try{await navigator.clipboard.writeText($('backupText').value);note('Đã sao chép bản sao lưu.');}catch{$('backupText').focus();$('backupText').select();note('Hãy sao chép thủ công.');}};
    $('applyBackup').onclick=()=>{try{const raw=$('backupText').value;if(raw.length>500000)throw Error('Bản sao lưu quá lớn.');const result=mergeBackup(state.places,JSON.parse(raw));if(!confirm('Thêm '+result.added+' địa điểm, bỏ qua '+result.skipped+' địa điểm đã có?'))return;state.places=result.places;ui.favorites=[...new Set([...ui.favorites,...result.favorites])].slice(0,50);saveUI();persist();$('backupPanel').hidden=true;$('backupText').value='';note(storageError?'Không lưu được dữ liệu trên Safari.':'Đã thêm '+result.added+' địa điểm; bỏ qua '+result.skipped+'.');}catch(e){note('Không thể nhập: '+e.message);}};
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('veil').hidden)refreshPermission();});

    // Reposition the visible launcher, with no modification to page controls.
    const launch=$('launch');
    let drag=null,ignoreClick=false;
    const viewport=()=>({w:Math.max(1,window.innerWidth),h:Math.max(1,window.innerHeight)});
    function setLauncher(x,y,remember=false){
      const {w,h}=viewport(),maxX=Math.max(0,w-launch.offsetWidth-6),maxY=Math.max(0,h-launch.offsetHeight-6);
      x=Math.max(Math.min(6,maxX),Math.min(maxX,x));y=Math.max(Math.min(6,maxY),Math.min(maxY,y));
      launch.style.left=x+'px';launch.style.top=y+'px';launch.style.right='auto';launch.style.bottom='auto';
      if(remember){ui.button={x:maxX?x/maxX:0,y:maxY?y/maxY:0};saveUI();}
    }
    function placeLauncher(){const {w,h}=viewport();const maxX=Math.max(0,w-launch.offsetWidth-6),maxY=Math.max(0,h-launch.offsetHeight-6);setLauncher(ui.button?ui.button.x*maxX:6,ui.button?ui.button.y*maxY:h*.48);}
    launch.addEventListener('pointerdown',e=>{if(e.button!==0)return;ignoreClick=false;const r=launch.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,moved:false};try{launch.setPointerCapture(e.pointerId);}catch{}});
    launch.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<7)return;drag.moved=true;setLauncher(drag.left+dx,drag.top+dy);});
    const finishDrag=e=>{if(!drag||drag.id!==e.pointerId)return;if(drag.moved){ignoreClick=true;const r=launch.getBoundingClientRect();setLauncher(r.left,r.top,true);}drag=null;};
    launch.addEventListener('pointerup',finishDrag);launch.addEventListener('pointercancel',finishDrag);
    window.addEventListener('resize',placeLauncher);
    let csvRows=null,csvEpoch=0;
    function resetCSV(){csvEpoch++;csvRows=null;$('csvFile').value='';$('csvPreview').replaceChildren();$('csvStatus').textContent='';$('csvApply').disabled=true;}
    function closeCSV(){resetCSV();$('csvPanel').hidden=true;}
    $('importCsv').onclick=()=>{resetCSV();$('csvPanel').hidden=false;$('csvPanel').scrollIntoView({block:'nearest'});};
    $('csvCancel').onclick=closeCSV;
    $('csvTemplate').onclick=()=>{
      const blob=new Blob(['\uFEFFName,Latitude,Longitude\r\n'],{type:'text/csv;charset=utf-8'});
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='SDG_Locations_Template.csv';root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    };
    function renderCSVPreview(rows){
      const plan=importPlan(state.places,rows);
      $('csvPreview').replaceChildren();
      const existing=new Set(state.places.map(coordinateKey)),seen=new Set();
      for(const p of rows){
        const k=coordinateKey(p),skip=existing.has(k)||seen.has(k);seen.add(k);
        const li=document.createElement('li'),label=document.createElement('div'),a=document.createElement('a');
        label.textContent=p.name+' · '+p.lat+', '+p.lon+(skip?' · Đã có / trùng':'');
        a.textContent='Kiểm tra trên Google Maps';a.href='https://www.google.com/maps?q='+p.lat+','+p.lon;a.target='_blank';a.rel='noopener noreferrer';li.append(label,a);$('csvPreview').append(li);
      }
      $('csvStatus').textContent='Đọc '+rows.length+' dòng · Thêm '+plan.added+' · Bỏ qua '+plan.skipped+' trùng · Tổng '+plan.places.length+'/50.';
      $('csvApply').disabled=plan.added===0;
      return plan;
    }
    $('csvFile').onchange=async()=>{
      const file=$('csvFile').files?.[0],epoch=++csvEpoch;csvRows=null;$('csvApply').disabled=true;$('csvPreview').replaceChildren();
      if(!file){$('csvStatus').textContent='';return;}
      $('csvStatus').textContent='Đang đọc file…';
      try{
        if(file.size>150000)throw Error('File quá lớn.');
        const rows=parsePlaceCSV(await file.text());
        if(epoch!==csvEpoch)return;
        renderCSVPreview(rows);csvRows=rows;
      }catch(e){if(epoch===csvEpoch)$('csvStatus').textContent='Không thể đọc: '+e.message;}
    };
    $('csvApply').onclick=()=>{
      if(!csvRows)return;
      try{
        const plan=renderCSVPreview(csvRows);if(!plan.added)return;
        if(!confirm('Thêm '+plan.added+' địa điểm đã kiểm tra? Không tự bật vị trí.'))return;
        const previous=state.places;state.places=plan.places;
        try{localStorage.setItem(KEY,JSON.stringify(state));}catch{state.places=previous;throw Error('Safari không lưu được; danh sách chưa thay đổi.');}
        render();closeCSV();note('Đã nhập '+plan.added+' địa điểm, bỏ qua '+plan.skipped+' dòng trùng.');
      }catch(e){$('csvStatus').textContent='Không thể nhập: '+e.message;}
    };

    render();placeLauncher();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();