const $ = id => document.getElementById(id);
const DB='ss-player', STORE='rom';
const idb = () => new Promise((res,rej)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const idbGet = async k => { const db=await idb(); return new Promise((res,rej)=>{const q=db.transaction(STORE).objectStore(STORE).get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)}) };
const idbPut = async (k,v) => { const db=await idb(); return new Promise((res,rej)=>{const t=db.transaction(STORE,'readwrite');t.objectStore(STORE).put(v,k);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)}) };

const core = 'desmume';
let rom = null;

function showHome(hasRom){
  $('play').style.display = hasRom ? '' : 'none';
  $('change').style.display = hasRom ? '' : 'none';
  $('pick').style.display = hasRom ? 'none' : '';
  $('desc').textContent = hasRom
    ? 'ROM이 이 기기에 저장되어 있어요. 플레이를 눌러 시작하세요.'
    : '처음 한 번만 폰에 있는 ROM(.nds) 파일을 선택해 주세요. 이 기기의 브라우저에만 저장되고 어디로도 업로드되지 않아요.';
}
async function init(){
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch(e){}
  try { const r = await idbGet('rom'); rom = r && r.blob ? r : null; } catch(e){ rom = null; }
  showHome(!!rom);
}
async function onFile(f){
  if(!f) return;
  $('status').textContent = '저장 중…';
  rom = { blob: f, name: 'pokemon-soulsilver' };   // 세이브 키 고정: ROM 파일명이 바뀌어도 세이브 유지
  try { await idbPut('rom', rom); $('status').textContent = ''; }
  catch(e){ $('status').textContent = '저장 공간 부족: 이번 접속에서만 사용할 수 있어요.'; }
  showHome(true);
}
$('pick').onclick = $('change').onclick = () => { $('file').value=''; $('file').click(); };
$('file').onchange = e => onFile(e.target.files[0]);

// ---------- 진행 상황/오류를 화면에 표시 ----------
const dbg = $('dbg'); const lines = []; let started = false;
function logLine(t, err){ lines.push((err?'<span class="err">':'')+String(t).replace(/</g,'&lt;')+(err?'</span>':'')); render(); }
function render(extra){ dbg.style.display='block'; dbg.innerHTML = lines.slice(-12).join('\n') + (extra||''); }
window.addEventListener('error', e => { const m=String(e.message||(e.target&&e.target.src)||'알 수 없음'); if(!started && !/Failed to fetch|Wake Lock/i.test(m)) logLine('오류: '+m, true); }, true);
window.addEventListener('unhandledrejection', e => { const m=String(e.reason&&e.reason.message||e.reason); if(!started && !/Failed to fetch|NetworkError|Load failed/i.test(m)) logLine('오류: '+m, true); });
['error','warn'].forEach(k=>{ const o=console[k]; console[k]=function(){ try{ const m=[].slice.call(arguments).join(' '); if(!started && !/Translation|minified|Wake Lock|cdn\.emulatorjs|version/i.test(m)) logLine(k+': '+m.slice(0,160), k==='error'); }catch(e){}; o.apply(console,arguments); }; });
window.EJS_onGameStart = () => { started = true; setTimeout(()=>{ dbg.style.display='none'; }, 1500); };

// ---------- 분리된 에셋 파일 사용 ----------
// 코어 파일은 assets/ 폴더에서 가져오며 브라우저 HTTP 캐시를 활용합니다.

function start(){
  if(!rom) return;
  $('home').style.display = 'none';
  logLine('1/3 에뮬레이터 준비 중…');
  let url;
  try{ url = URL.createObjectURL(rom.blob); }catch(e){ logLine('ROM 읽기 실패: '+e.message, true); render('\n<button onclick="location.reload()">돌아가기</button>'); return; }
  logLine('2/3 ROM 준비 완료 ('+Math.round(rom.blob.size/1048576)+'MB)');
  window.EJS_paths = {
    'emulator.min.js': 'assets/emulator.min.js',
    'emulator.min.css': 'assets/emulator.min.css',
    'ko-KO': 'assets/ko-KO'
  };
  window.EJS_player = '#game';
  window.EJS_core = core;
  window.EJS_gameUrl = url;
  window.EJS_gameName = rom.name;
  window.EJS_pathtodata = 'assets/';
  window.EJS_startOnLoaded = true;
  window.EJS_language = 'ko-KO';
  window.EJS_threads = false;
  window.EJS_cacheConfig = { enabled: true, cacheMaxSizeMB: 1024, cacheMaxAgeMins: 7200 };
  window.EJS_Buttons = { netplay: false };
  logLine('3/3 에뮬레이터 시작 중… (처음엔 30초 이상 걸릴 수 있어요)');
  const s = document.createElement('script');
  s.src = 'assets/loader.js';
  s.onerror = () => logLine('엔진 로딩 실패', true);
  document.body.appendChild(s);
  setTimeout(()=>{ if(!started){
    const info = 'UA: '+navigator.userAgent+'\nROM: '+Math.round(rom.blob.size/1048576)+'MB · 메모리: '+(navigator.deviceMemory||'?')+'GB';
    render('\n\n<b>40초가 지나도 시작되지 않았어요.</b> 위 빨간 줄이 있으면 그 내용을, 없으면 아래 정보를 알려주세요.\n'+info+'\n<button onclick="location.reload()">처음으로</button>');
  }}, 40000);
}
$('play').onclick = start;
init();
