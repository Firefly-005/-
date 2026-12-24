/* ============================================================
   管理员视图 admin.js
   统计卡（状态筛选）/ 搜索 / 本地翻页 / 强制指派 / 强制关闭
   列表接口为 IPage 结构：pageSize=100 一次拉取，筛选与翻页在前端完成
   ============================================================ */

let adminOrders = [];
let adminFilter = 'ALL';
let adminKeyword = '';
let adminPage = 1;

function renderAdmin(){
  $('#app').innerHTML = masthead() +
  '<div class="wrap">'+
    '<div class="page-head"><h2>调度总台</h2><span class="note">全局工单 · 指派与兜底</span>'+
      '<div class="spacer"></div><button class="btn sm" onclick="route()">刷新台账</button></div>'+
    '<div id="view-body"><div class="loading">台账翻阅中…</div></div>'+
  '</div>';
  loadAdmin();
}

/* IPage 结构：取 records */
async function loadAdmin(){
  try{
    const page = await api('/api/admin/orders?pageSize='+LIST_FETCH_SIZE);
    adminOrders = page.records;
    paintAdmin();
  }catch(e){ const b=$('#view-body'); if(b) b.innerHTML = emptyBox('加载失败', esc(e.message)); }
}

function adminFiltered(){
  return adminOrders.filter(o=>{
    if(adminFilter!=='ALL' && o.status!==adminFilter) return false;
    if(adminKeyword){
      const k = adminKeyword.toLowerCase();
      const hay = (no(o.id)+' '+o.id+' '+o.room+' '+o.description+' '+(o.workerId||'')+' '+o.studentId).toLowerCase();
      if(!hay.includes(k)) return false;
    }
    return true;
  });
}

function paintAdmin(){
  const body = $('#view-body');
  if(!body) return;
  const cnt = s => adminOrders.filter(o=>o.status===s).length;
  const stats =
    '<div class="stat-row">'+
      '<div class="stat'+(adminFilter==='ALL'?' sel':'')+'" onclick="setAdminFilter(\'ALL\')"><div class="s-num">'+adminOrders.length+'</div><div class="s-label">全部工单</div></div>'+
      Object.keys(STATUS).map(s=>
        '<div class="stat c-'+s.toLowerCase()+(adminFilter===s?' sel':'')+'" onclick="setAdminFilter(\''+s+'\')">'+
        '<div class="s-num">'+cnt(s)+'</div><div class="s-label">'+STATUS[s].label+'</div></div>').join('')+
    '</div>';
  const tools =
    '<div class="admin-tools">'+
      '<input type="text" id="admin-kw" placeholder="搜索编号 / 宿舍 / 描述 / 人员…" value="'+esc(adminKeyword)+'">'+
      '<span class="total" id="admin-total"></span>'+
    '</div>';
  const list = adminFiltered();
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  if(adminPage > pages) adminPage = pages;
  const slice = list.slice((adminPage-1)*PAGE_SIZE, adminPage*PAGE_SIZE);
  let grid;
  if(!slice.length){
    grid = emptyBox('没有匹配的工单','换个筛选条件或清空搜索词试试');
  }else{
    grid = '<div class="ticket-grid">' + slice.map(o=>{
      let act = '';
      if(o.status==='OPEN')
        act += '<button class="btn sm teal" onclick="assignOrder('+o.id+')">强制指派</button>';
      if(o.status==='ASSIGNED' || o.status==='IN_PROGRESS')
        act += '<button class="btn sm danger" onclick="closeOrder('+o.id+')">强制关闭</button>';
      if(!act) act = '<span style="font-size:11px;color:var(--ink-faint);letter-spacing:1px">流程已归档，无需调度</span>';
      return ticket(o, act);
    }).join('') + '</div>';
  }
  const pager = list.length>PAGE_SIZE ?
    '<div class="pager">'+
      '<button class="btn sm" onclick="adminTurn(-1)"'+(adminPage<=1?' disabled':'')+'>上一页</button>'+
      '<span class="p-info">第 '+adminPage+' / '+pages+' 页</span>'+
      '<button class="btn sm" onclick="adminTurn(1)"'+(adminPage>=pages?' disabled':'')+'>下一页</button>'+
    '</div>' : '';
  body.innerHTML = stats + tools + grid + pager;
  $('#admin-total').textContent = '共 '+list.length+' 张工单';
  const kw = $('#admin-kw');
  kw.addEventListener('input', ()=>{
    adminKeyword = kw.value.trim(); adminPage = 1;
    const pos = kw.selectionStart;
    paintAdmin();
    const nk = $('#admin-kw'); nk.focus(); nk.setSelectionRange(pos,pos);
  });
}
function setAdminFilter(s){ adminFilter = s; adminPage = 1; paintAdmin(); }
function adminTurn(d){ adminPage += d; paintAdmin(); }

/* ---------- 强制指派（仅 OPEN，D7：强关同理只开放有负责人的状态） ---------- */
let assignPick = 201;
function assignOrder(id){
  const o = adminOrders.find(x=>x.id===id) || {id, room:''};
  assignPick = WORKERS[0].id;
  openModal(
    '<h4>强制指派<span class="m-no">'+no(id)+' · '+esc(o.room)+'</span></h4>'+
    '<div class="m-body">仅<b>待接单</b>的工单可指派。选择接单的维修员：</div>'+
    '<div class="worker-pick">'+
      WORKERS.map(w=>
        '<div class="worker-opt'+(w.id===assignPick?' sel':'')+'" id="wo-'+w.id+'" onclick="pickWorker('+w.id+')">'+
        '<b>维修员 '+w.id+'</b><small>'+w.key+'</small></div>').join('')+
    '</div>'+
    '<div class="m-foot"><button class="btn ghost" onclick="closeModal()">取消</button>'+
    '<button class="btn teal" id="a-ok">下达指派</button></div>'
  );
  $('#a-ok').addEventListener('click', async ()=>{
    $('#a-ok').disabled = true;
    try{
      await api('/api/admin/orders/'+id+'/assign', {method:'POST', body:{workerId:assignPick}});
      closeModal(); toast('工单 '+no(id)+' 已指派给维修员 '+assignPick,'ok'); loadAdmin();
    }catch(e){ $('#a-ok').disabled = false; toast(e.message,'err'); loadAdmin(); }   // 409 后刷新
  });
}
function pickWorker(id){
  assignPick = id;
  WORKERS.forEach(w=>{ const el=$('#wo-'+w.id); if(el) el.classList.toggle('sel', w.id===id); });
}

function closeOrder(id){
  const o = adminOrders.find(x=>x.id===id) || {id, room:''};
  openModal(
    '<h4>强制关闭<span class="m-no">'+no(id)+' · '+esc(o.room)+'</span></h4>'+
    '<div class="m-body">强制关闭会把工单直接标记为<b>已完成</b>，仅限「已接单 / 维修中」的工单，操作将记入台账。确定关闭吗？</div>'+
    '<div class="m-foot"><button class="btn ghost" onclick="closeModal()">取消</button>'+
    '<button class="btn danger" id="cl-ok">确定关闭</button></div>'
  );
  $('#cl-ok').addEventListener('click', async ()=>{
    $('#cl-ok').disabled = true;
    try{
      await api('/api/admin/orders/'+id+'/close', {method:'POST'});
      closeModal(); toast('工单 '+no(id)+' 已强制关闭','ok'); loadAdmin();
    }catch(e){ $('#cl-ok').disabled = false; toast(e.message,'err'); loadAdmin(); }   // 409 后刷新
  });
}
