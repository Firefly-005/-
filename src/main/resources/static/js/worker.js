/* ============================================================
   维修员视图 worker.js
   待接池 / 我的任务（IPage 分页结构） / 抢单 · 开工 · 完工 · 驳回
   开工/完工/驳回弹窗由 common.js 的 noteModal 提供（可附现场图）
   ============================================================ */

let workerTab = 'pool';
let workerCache = [];
let poolOrders = [], taskOrders = [];
let taskFilter = 'ACTIVE';   // 我的任务页签：ACTIVE=进行中（默认）/ DONE

function renderWorker(){
  $('#app').innerHTML = masthead() +
  '<div class="wrap">'+
    '<div class="page-head"><h2>维修值班台</h2><span class="note">抢单要快 · 记录要全</span>'+
      '<div class="spacer"></div><button class="btn sm" onclick="route()">刷新台账</button></div>'+
    '<div class="tabs">'+
      '<div class="tab'+(workerTab==='pool'?' active':'')+'" onclick="switchWorkerTab(\'pool\')">待接工单池<span class="cnt" id="pool-cnt">…</span></div>'+
      '<div class="tab'+(workerTab==='tasks'?' active':'')+'" onclick="switchWorkerTab(\'tasks\')">我的任务<span class="cnt" id="task-cnt">…</span></div>'+
    '</div><hr class="tab-rule">'+
    '<div id="view-body"><div class="loading">台账翻阅中…</div></div>'+
  '</div>';
  loadWorker();
}
function switchWorkerTab(t){ workerTab = t; renderWorker(); }

/* 两个列表都是 IPage 结构：取 page.records 作为卡片数据 */
async function loadWorker(){
  try{
    const [pool, tasks] = await Promise.all([
      api('/api/orders/available?pageSize='+LIST_FETCH_SIZE),
      api('/api/orders/tasks?pageSize='+LIST_FETCH_SIZE)
    ]);
    poolOrders = pool.records;
    taskOrders = tasks.records;
    workerCache = poolOrders.concat(taskOrders);
    const pc = $('#pool-cnt'), tc = $('#task-cnt');
    if(pc) pc.textContent = pool.total;
    if(tc) tc.textContent = tasks.records.filter(o=>o.status!=='DONE').length;
    paintWorker();
  }catch(e){ const b=$('#view-body'); if(b) b.innerHTML = emptyBox('加载失败', esc(e.message)); }
}

function paintWorker(){
  const body = $('#view-body');
  if(!body) return;
  if(workerTab==='pool'){
    if(!poolOrders.length){ body.innerHTML = emptyBox('待接池已清空','所有报修都有人接手了，喝口茶等下一单'); return; }
    body.innerHTML = '<div class="ticket-grid">' + poolOrders.map(o=>
      ticket(o, '<button class="btn sm teal" onclick="claimOrder('+o.id+')">立即抢单</button>')
    ).join('') + '</div>';
  }else{
    /* 我的任务：页签分流，进行中（默认）与已完成分开，避免历史单堆积 */
    const cnt = k => k==='ACTIVE'
      ? taskOrders.filter(o=>o.status!=='DONE').length
      : taskOrders.filter(o=>o.status===k).length;
    const tabs =
      '<div class="tabs" style="margin-bottom:18px">'+
        [['ACTIVE','进行中'],['DONE','已完成']].map(pair=>
          '<div class="tab'+(taskFilter===pair[0]?' active':'')+'" onclick="setTaskFilter(\''+pair[0]+'\')">'+
          pair[1]+'<span class="cnt">'+cnt(pair[0])+'</span></div>').join('')+
      '</div>';
    const list = taskOrders.filter(o=> taskFilter==='ACTIVE' ? o.status!=='DONE' : o.status===taskFilter);
    if(!list.length){
      body.innerHTML = tabs + emptyBox(
        taskFilter==='ACTIVE' ? '没有进行中的任务' : '还没有已完成的工单',
        taskFilter==='ACTIVE' ? '去「待接工单池」抢一单开工吧' : '完工的工单会归档到这里');
      return;
    }
    body.innerHTML = tabs + '<div class="ticket-grid">' + list.map(o=>{
      let act = '<button class="btn sm" onclick="openHistory('+o.id+')">处理进度</button>';
      if(o.status==='ASSIGNED'){
        act += '<button class="btn sm teal" onclick="startOrder('+o.id+')">开始维修</button>';
        act += '<button class="btn sm danger" onclick="rejectOrder('+o.id+')">驳回</button>';
      }else if(o.status==='IN_PROGRESS'){
        act += '<button class="btn sm primary" onclick="finishOrder('+o.id+')">完成维修</button>';
      }
      return ticket(o, act);
    }).join('') + '</div>';
  }
}
function setTaskFilter(f){ taskFilter = f; paintWorker(); }

let claiming = false;   // 抢单防连点：请求在途时忽略后续点击
async function claimOrder(id){
  if(claiming) return;
  claiming = true;
  try{
    await api('/api/orders/'+id+'/claim', {method:'POST'});
    toast('抢单成功！工单 '+no(id)+' 已归你负责','ok');
    workerTab = 'tasks'; renderWorker();
  }catch(e){ toast(e.message,'err'); loadWorker(); }   // 409：被别人抢了，刷新拿最新
  finally{ claiming = false; }
}

function startOrder(id){
  const o = workerCache.find(x=>x.id===id) || {id, room:''};
  noteModal(o, {
    title:'开始维修', label:'开工说明', btn:'确认开工', btnCls:'teal',
    tip:'确认后工单进入「维修中」。请写明到场检查情况，将记入处理台账。',
    placeholder:'例：已到场检查，定位为水管接口松动，开始处理',
    path:i=>'/api/orders/'+i+'/start', success:'已开工，工单 '+no(id)+' 进入维修中'
  });
}
function finishOrder(id){
  const o = workerCache.find(x=>x.id===id) || {id, room:''};
  noteModal(o, {
    title:'完成维修', label:'完工说明', btn:'盖章完工', btnCls:'primary',
    tip:'确认后工单标记「已完成」，学生可在处理进度中看到完工记录。',
    placeholder:'例：更换接口密封圈并试水 10 分钟，无渗漏，恢复正常',
    path:i=>'/api/orders/'+i+'/finish', success:'完工！工单 '+no(id)+' 已完成'
  });
}
function rejectOrder(id){
  const o = workerCache.find(x=>x.id===id) || {id, room:''};
  noteModal(o, {
    title:'驳回工单', label:'驳回原因', btn:'确认驳回', btnCls:'danger',
    tip:'仅<b>已接单</b>的工单可驳回；驳回后工单退回待接池，由其他维修员接手。',
    placeholder:'例：缺少专用配件，暂无法维修，退回待接池',
    path:i=>'/api/orders/'+i+'/reject', success:'工单 '+no(id)+' 已退回待接池'
  });
}
