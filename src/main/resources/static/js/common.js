/* ============================================================
   宿舍报修 · 值班台账 — 公共库 common.js
   常量 / 会话 / fetch 封装 / 图片上传 / 弹窗 / 票据组件 / 顶栏
   所有视图脚本（student/worker/admin）与路由（app）共享本文件
   ============================================================ */

/* ---------- 常量 ---------- */
const CATS = {
  ELECTRICAL:{label:'电路故障', glyph:'电'},
  PLUMBING:  {label:'水路管道', glyph:'水'},
  AC:        {label:'空调设备', glyph:'空'},
  OTHER:     {label:'其他杂项', glyph:'杂'}
};
const STATUS = {
  OPEN:        {label:'待接单', cls:'st-open'},
  ASSIGNED:    {label:'已接单', cls:'st-assigned'},
  IN_PROGRESS: {label:'维修中', cls:'st-progress'},
  DONE:        {label:'已完成', cls:'st-done'},
  CANCELLED:   {label:'已取消', cls:'st-cancelled'}
};
const ACTION_LABEL = {
  CREATE:'提交报修', CLAIM:'抢单成功', START:'开始维修', FINISH:'维修完成',
  CANCEL:'学生取消', REJECT:'驳回退回', AUTO_ASSIGN:'系统派单',
  FORCE_ASSIGN:'管理员指派', FORCE_CLOSE:'管理员关闭'
};
const ROLE_HOME = {STUDENT:'#/student', WORKER:'#/worker', ADMIN:'#/admin'};
const ROLE_META = {
  STUDENT:{glyph:'学', name:'学生', desc:'提交报修 · 跟踪进度'},
  WORKER: {glyph:'修', name:'维修员', desc:'抢单 · 开工 · 完工'},
  ADMIN:  {glyph:'管', name:'管理员', desc:'调度指派 · 强制关闭'}
};
const ACCOUNTS = [
  {key:'student-101', role:'STUDENT', id:101, name:'学生 101'},
  {key:'student-102', role:'STUDENT', id:102, name:'学生 102'},
  {key:'worker-201',  role:'WORKER',  id:201, name:'维修员 201'},
  {key:'worker-202',  role:'WORKER',  id:202, name:'维修员 202'},
  {key:'admin-301',   role:'ADMIN',   id:301, name:'管理员 301'}
];
const WORKERS = ACCOUNTS.filter(a=>a.role==='WORKER');
const PAGE_SIZE = 6;          // 管理员视图每页卡片数（前端本地翻页）
const LIST_FETCH_SIZE = 100;  // 列表一次拉取上限（后端 pageSize 上限即 100）

/* ---------- 会话 ---------- */
let session = null;
try{ session = JSON.parse(localStorage.getItem('repair.session')||'null'); }catch(e){ session = null; }
function saveSession(a){ session = a; localStorage.setItem('repair.session', JSON.stringify(a)); }
function logout(){ session = null; localStorage.removeItem('repair.session'); location.hash = '#/login'; }

/* ---------- 工具 ---------- */
const $ = sel => document.querySelector(sel);
function esc(s){
  return String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function fmtTime(iso, full){
  if(!iso) return '—';
  const d = new Date(iso);
  if(isNaN(d)) return esc(iso);
  const p = n => String(n).padStart(2,'0');
  const md = p(d.getMonth()+1)+'-'+p(d.getDate());
  const hm = p(d.getHours())+':'+p(d.getMinutes());
  return full ? (d.getFullYear()+'-'+md+' '+hm+':'+p(d.getSeconds())) : (md+' '+hm);
}
function no(id){ return '#' + String(id).padStart(4,'0'); }
function toast(msg, type){
  const box = $('#toast-box');
  const el = document.createElement('div');
  el.className = 'toast ' + (type||'');
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(()=>{ el.classList.add('bye'); setTimeout(()=>el.remove(), 350); }, 3000);
}

/* ---------- API 封装（JSON 业务接口） ---------- */
async function api(path, opts){
  opts = opts || {};
  const headers = {'X-Demo-Key': session ? session.key : ''};
  if(opts.body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try{
    res = await fetch(path, {
      method: opts.method || 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
    });
  }catch(e){
    throw new Error('网络异常，请确认后端已启动');
  }
  let data = null;
  try{ data = await res.json(); }catch(e){}
  if(res.status === 401){ logout(); throw new Error((data&&data.message)||'登录已失效，请重新登录'); }
  if(!res.ok){
    let msg = (data && data.message) || ('请求失败（'+res.status+'）');
    if(data && data.fields){
      const first = Object.values(data.fields)[0];
      if(first) msg += '：' + first;
    }
    throw new Error(msg);
  }
  return data;
}

/* ---------- F5 图片上传 ---------- */
/* 前端预检：格式白名单 + 2MB（服务端仍会再拦一道，前端只是即时反馈） */
function checkImageFile(f){
  if(!/image\/(jpeg|png|webp)/.test(f.type)) return '仅支持 jpg/png/webp 格式';
  if(f.size > 2*1024*1024) return '图片不能超过 2MB';
  return null;
}
/* 上传单张图片，返回 /uploads/... 地址。
   注意：必须用 FormData，且【不能】手动设置 Content-Type——
   浏览器需要自行携带 multipart boundary。 */
async function uploadImage(file){
  const fd = new FormData();
  fd.append('file', file);
  let res;
  try{
    res = await fetch('/api/upload', {
      method:'POST',
      headers:{'X-Demo-Key': session ? session.key : ''},
      body: fd
    });
  }catch(e){
    throw new Error('网络异常，图片上传失败');
  }
  const data = await res.json().catch(()=>null);
  if(res.status === 401){ logout(); throw new Error('登录已失效，请重新登录'); }
  if(!res.ok) throw new Error((data && data.message) || ('上传失败（'+res.status+'）'));
  return data.url;
}
/* 绑定 file input：预检 + 缩略图预览 + 可清除；返回状态对象 {file} 由外部读取 */
function bindFileInput(inputId, nameId, thumbId, state){
  const input = $('#'+inputId);
  if(!input) return;
  input.addEventListener('change', ()=>{
    const f = input.files[0];
    if(!f) return;
    const err = checkImageFile(f);
    if(err){ toast(err,'err'); input.value=''; return; }
    state.file = f;
    $('#'+nameId).textContent = f.name;
    $('#'+thumbId).innerHTML =
      '<span class="thumb-wrap"><img class="thumb" src="'+URL.createObjectURL(f)+'" alt="预览">'+
      '<button type="button" class="thumb-x" id="'+inputId+'-x">×</button></span>';
    $('#'+inputId+'-x').addEventListener('click', ()=>{
      state.file = null;
      input.value = '';
      $('#'+nameId).textContent = '未选择文件';
      $('#'+thumbId).innerHTML = '';
    });
  });
}

/* ---------- 弹窗 ---------- */
function openModal(html){
  $('#modal-root').innerHTML = '<div class="modal-mask" onclick="if(event.target===this)closeModal()"><div class="modal">'+html+'</div></div>';
}
function closeModal(){ $('#modal-root').innerHTML = ''; }
document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeModal(); });

/* 通用备注弹窗：开工 / 完工 / 驳回（可附现场图） */
function noteModal(order, cfg){
  openModal(
    '<h4>'+cfg.title+'<span class="m-no">'+no(order.id)+' · '+esc(order.room)+'</span></h4>'+
    '<div class="m-body">'+cfg.tip+'</div>'+
    '<div class="f-label">'+cfg.label+'<span class="req">*</span><span class="hint">必填，200 字以内</span></div>'+
    '<textarea id="m-note" maxlength="200" placeholder="'+esc(cfg.placeholder)+'"></textarea>'+
    '<div class="counter"><span id="m-cnt">0</span>/200</div>'+
    '<div class="f-err" id="m-err">请填写说明后再提交</div>'+
    '<div class="f-label">现场图片<span class="hint">可选 · jpg/png/webp · ≤2MB</span></div>'+
    '<div class="file-pick">'+
      '<label class="file-label">选择图片<input type="file" id="m-img" accept="image/jpeg,image/png,image/webp"></label>'+
      '<span class="file-name" id="m-fname">未选择文件</span>'+
      '<span id="m-thumb"></span>'+
    '</div>'+
    '<div class="m-foot">'+
      '<button class="btn ghost" onclick="closeModal()">取消</button>'+
      '<button class="btn '+(cfg.btnCls||'primary')+'" id="m-ok">'+cfg.btn+'</button>'+
    '</div>'
  );
  const mState = {file:null};
  const ta = $('#m-note');
  ta.focus();
  ta.addEventListener('input', ()=>{ $('#m-cnt').textContent = ta.value.length; });
  bindFileInput('m-img', 'm-fname', 'm-thumb', mState);
  $('#m-ok').addEventListener('click', async ()=>{
    const note = ta.value.trim();
    if(!note){ $('#m-err').classList.add('show'); return; }
    $('#m-ok').disabled = true;
    try{
      const body = {note};
      if(mState.file){
        toast('图片上传中…');
        body.image = await uploadImage(mState.file);   // 先传图拿 url，再随业务提交
      }
      await api(cfg.path(order.id), {method:'POST', body});
      closeModal();
      toast(cfg.success, 'ok');
      route();
    }catch(e){
      $('#m-ok').disabled = false;
      toast(e.message, 'err');
      route();          // 409 等失败后刷新列表，避免卡片停留在旧状态
    }
  });
}

/* 处理历史弹窗（含现场图片） */
async function historyModal(order){
  openModal('<h4>处理进度<span class="m-no">'+no(order.id)+' · '+esc(order.room)+'</span></h4><div class="loading">台账翻查中…</div>');
  try{
    const events = await api('/api/orders/'+order.id+'/history');
    let body;
    if(!events.length){
      body = '<div class="m-body">暂无处理记录。</div>';
    }else{
      body = '<ul class="timeline">' + events.map(ev=>{
        const cls = ev.action==='FINISH'||ev.action==='FORCE_CLOSE' ? 'ev-done' : (ev.action==='CANCEL'?'ev-cancel':'');
        const actor = ev.actorId===0 ? '系统定时任务'
                    : ev.actorId>=300 ? '管理员 '+ev.actorId
                    : ev.actorId>=200 ? '维修员 '+ev.actorId : '学生 '+ev.actorId;
        const img = ev.image
          ? '<a class="tl-img-link" href="'+esc(ev.image)+'" target="_blank" rel="noopener">'+
            '<img class="tl-img" src="'+esc(ev.image)+'" alt="现场图片"></a>'
          : '';
        return '<li class="'+cls+'">'+
          '<div class="tl-head"><span class="tl-action">'+esc(ACTION_LABEL[ev.action]||ev.action)+'</span>'+
          '<span class="tl-time">'+fmtTime(ev.createdAt,true)+'</span></div>'+
          '<div class="tl-meta">'+actor+' · 操作后状态：'+esc((STATUS[ev.status]||{}).label||ev.status)+'</div>'+
          (ev.note ? '<div class="tl-note">'+esc(ev.note)+'</div>' : '')+
          img+
        '</li>';
      }).join('') + '</ul>';
    }
    openModal('<h4>处理进度<span class="m-no">'+no(order.id)+' · '+esc(order.room)+'</span></h4>'+body+
      '<div class="m-foot"><button class="btn" onclick="closeModal()">合上台账</button></div>');
  }catch(e){ closeModal(); toast(e.message,'err'); }
}

/* 从任一缓存里找工单并打开历史（studentOrders / workerCache 由各视图维护） */
function openHistory(id){
  const o = (typeof studentOrders!=='undefined' && studentOrders.find(x=>x.id===id))
         || (typeof workerCache !=='undefined' && workerCache.find(x=>x.id===id))
         || {id, room:''};
  historyModal(o);
}

/* ---------- 票据卡片 ---------- */
function pipeline(status){
  if(status==='CANCELLED') return '<div class="pipe-cancel">流程终止 · 工单已取消</div>';
  const steps = ['提交','接单','维修','完成'];
  const level = {OPEN:1, ASSIGNED:2, IN_PROGRESS:3, DONE:4}[status] || 0;
  return '<div class="pipeline">' + steps.map((s,i)=>
    (i>0?'<div class="pipe-link"></div>':'')+
    '<div class="pipe-step'+(i<level?' on':'')+'"><span class="pipe-dot"></span>'+s+'</div>'
  ).join('') + '</div>';
}
function ticket(o, actions){
  const cat = CATS[o.category] || {label:o.category, glyph:'杂'};
  const st = STATUS[o.status] || {label:o.status, cls:''};
  return '<div class="ticket">'+
    '<div class="t-top">'+
      '<div class="cat-glyph">'+cat.glyph+'</div>'+
      '<div><div class="t-no">'+no(o.id)+'</div><div class="t-cat">'+esc(cat.label)+'</div></div>'+
      '<div class="spacer"></div>'+
      '<div class="stamp '+st.cls+'">'+st.label+'</div>'+
    '</div>'+
    '<div class="t-room">'+esc(o.room)+'</div>'+
    '<div class="t-desc">'+esc(o.description)+'</div>'+
    pipeline(o.status)+
    '<div class="t-meta">'+
      '<span>报修人 '+o.studentId+'</span>'+
      (o.workerId!=null ? '<span>维修员 '+o.workerId+'</span>' : '<span>待指派</span>')+
      '<span>提交 '+fmtTime(o.createdAt)+'</span>'+
      '<span>更新 '+fmtTime(o.updatedAt)+'</span>'+
    '</div>'+
    (actions ? '<div class="t-actions">'+actions+'</div>' : '')+
    '<div class="barcode"></div>'+
  '</div>';
}
function emptyBox(big, small){
  return '<div class="empty"><div class="big">'+big+'</div><p>'+small+'</p></div>';
}

/* ---------- 顶栏 ---------- */
function masthead(){
  const d = new Date();
  const week = ['日','一','二','三','四','五','六'][d.getDay()];
  const rm = ROLE_META[session.role];
  return '<header class="masthead">'+
    '<div class="seal">修</div>'+
    '<div><h1>宿舍报修 · 值班台账</h1><div class="sub">DORM REPAIR LEDGER</div></div>'+
    '<div class="spacer"></div>'+
    '<div class="mast-date">'+d.getFullYear()+' 年 '+(d.getMonth()+1)+' 月 '+d.getDate()+' 日<br>星期'+week+' · 值班中</div>'+
    '<div class="user-chip"><span class="role-tag">'+rm.glyph+'</span>'+
      '<span class="who">'+esc(session.name)+'<small>'+esc(session.key)+'</small></span></div>'+
    '<button class="btn-exit" onclick="logout()">退出登录</button>'+
  '</header>';
}
