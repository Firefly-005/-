/* ============================================================
   学生视图 student.js
   填写报修单（可附现场图） / 我的工单（IPage 分页结构） / 取消
   ============================================================ */

let studentTab = 'submit';
let formCat = 'PLUMBING';
let studentOrders = [];
const slipImg = {file:null};          // 报修单已选图片（F5）

function renderStudent(){
  $('#app').innerHTML = masthead() +
  '<div class="wrap">'+
    '<div class="page-head"><h2>学生报修台</h2><span class="note">填单报修 · 凭票追踪</span></div>'+
    '<div class="tabs">'+
      '<div class="tab'+(studentTab==='submit'?' active':'')+'" onclick="switchStudentTab(\'submit\')">填写报修单</div>'+
      '<div class="tab'+(studentTab==='mine'?' active':'')+'" onclick="switchStudentTab(\'mine\')">我的工单<span class="cnt" id="mine-cnt">…</span></div>'+
    '</div><hr class="tab-rule">'+
    '<div id="view-body"></div>'+
  '</div>';
  if(studentTab==='submit') renderSlip(); else renderMine();
  refreshMineCnt();
}
function switchStudentTab(t){ studentTab = t; renderStudent(); }

/* 页签角标：拉取我的工单总数（IPage 结构） */
async function refreshMineCnt(){
  try{
    const page = await api('/api/orders/mine?pageSize='+LIST_FETCH_SIZE);
    studentOrders = page.records;
    const el = $('#mine-cnt');
    if(el) el.textContent = page.total;
  }catch(e){ toast(e.message,'err'); }
}

/* ---------- 填写报修单 ---------- */
function renderSlip(){
  $('#view-body').innerHTML =
  '<div class="slip">'+
    '<h3>宿舍报修单</h3>'+
    '<div class="slip-sub">如实填写故障情况，提交后进入待接池，由维修员抢单处理</div>'+
    '<div class="f-label">故障类别<span class="req">*</span></div>'+
    '<div class="cat-row">'+
      Object.keys(CATS).map(c=>
        '<div class="cat-chip'+(c===formCat?' sel':'')+'" data-cat="'+c+'" onclick="pickCat(this)">'+
          '<div class="g">'+CATS[c].glyph+'</div><span>'+CATS[c].label+'</span>'+
        '</div>').join('')+
    '</div>'+
    '<div class="f-label">宿舍位置<span class="req">*</span><span class="hint">80 字以内，如：3栋 402</span></div>'+
    '<input type="text" id="f-room" maxlength="80" placeholder="楼栋 + 房间号">'+
    '<div class="f-err" id="e-room">请填写宿舍位置</div>'+
    '<div class="f-label">故障描述<span class="req">*</span><span class="hint">500 字以内，写清现象便于备料</span></div>'+
    '<textarea id="f-desc" maxlength="500" placeholder="例：洗手盆下方水管接口渗水，地面已有积水，请尽快处理"></textarea>'+
    '<div class="counter"><span id="desc-cnt">0</span>/500</div>'+
    '<div class="f-err" id="e-desc">请填写故障描述</div>'+
    '<div class="f-label">现场图片<span class="hint">可选 · jpg/png/webp · ≤2MB，拍下故障现场更利于备料</span></div>'+
    '<div class="file-pick">'+
      '<label class="file-label">选择图片<input type="file" id="f-img" accept="image/jpeg,image/png,image/webp"></label>'+
      '<span class="file-name" id="f-name">未选择文件</span>'+
      '<span id="f-thumb"></span>'+
    '</div>'+
    '<div class="slip-foot">'+
      '<button class="btn primary" id="f-submit">盖章提交报修</button>'+
      '<span class="tip">提交即生成工单编号，可在「我的工单」追踪</span>'+
    '</div>'+
  '</div>';
  $('#f-desc').addEventListener('input', function(){ $('#desc-cnt').textContent = this.value.length; });
  $('#f-submit').addEventListener('click', submitSlip);
  bindFileInput('f-img', 'f-name', 'f-thumb', slipImg);
}

/* 切类别只切样式，不整块重绘（避免丢失已填文字与已选图片） */
function pickCat(el){
  formCat = el.dataset.cat;
  document.querySelectorAll('.cat-row .cat-chip').forEach(c=>c.classList.remove('sel'));
  el.classList.add('sel');
}

async function submitSlip(){
  const room = $('#f-room').value.trim();
  const desc = $('#f-desc').value.trim();
  let bad = false;
  $('#e-room').classList.toggle('show', !room); if(!room) bad = true;
  $('#e-desc').classList.toggle('show', !desc); if(!desc) bad = true;
  if(bad) return;
  const btn = $('#f-submit'); btn.disabled = true;
  try{
    const body = {category:formCat, room, description:desc};
    if(slipImg.file){
      toast('图片上传中…');
      body.image = await uploadImage(slipImg.file);   // 先传图拿 url
    }
    const o = await api('/api/orders', {method:'POST', body});
    slipImg.file = null;
    toast('报修成功，工单 '+no(o.id)+' 已进入待接池', 'ok');
    studentTab = 'mine';
    renderStudent();
  }catch(e){ btn.disabled = false; toast(e.message,'err'); }
}

/* ---------- 我的工单 ---------- */
let mineFilter = 'ACTIVE';   // 页签：ACTIVE=进行中（默认）/ DONE / CANCELLED / ALL

function mineMatch(o){
  if(mineFilter==='ALL') return true;
  if(mineFilter==='ACTIVE') return o.status!=='DONE' && o.status!=='CANCELLED';
  return o.status===mineFilter;
}
function setMineFilter(f){ mineFilter = f; paintMine(); }

async function renderMine(){
  $('#view-body').innerHTML = '<div class="loading">台账翻阅中…</div>';
  try{
    const page = await api('/api/orders/mine?pageSize='+LIST_FETCH_SIZE);
    studentOrders = page.records;
    paintMine();
  }catch(e){ $('#view-body').innerHTML = emptyBox('加载失败', esc(e.message)); }
}
function paintMine(){
  const body = $('#view-body');
  if(!body) return;
  const cnt = k => studentOrders.filter(o=>
    k==='ALL' ? true : k==='ACTIVE' ? (o.status!=='DONE' && o.status!=='CANCELLED') : o.status===k).length;
  const tabs =
    '<div class="tabs" style="margin-bottom:18px">'+
      [['ACTIVE','进行中'],['DONE','已完成'],['CANCELLED','已取消'],['ALL','全部']].map(pair=>
        '<div class="tab'+(mineFilter===pair[0]?' active':'')+'" onclick="setMineFilter(\''+pair[0]+'\')">'+
        pair[1]+'<span class="cnt">'+cnt(pair[0])+'</span></div>').join('')+
    '</div>';
  const list = studentOrders.filter(mineMatch);
  if(!list.length){
    body.innerHTML = tabs + emptyBox('该分类下暂无工单',
      mineFilter==='ACTIVE' ? '去「填写报修单」提交第一张工单吧' : '历史工单都收在这里，换个页签看看');
    return;
  }
  body.innerHTML = tabs + '<div class="ticket-grid">' + list.map(o=>{
    let act = '<button class="btn sm" onclick="openHistory('+o.id+')">处理进度</button>';
    if(o.status==='OPEN')
      act += '<button class="btn sm danger" onclick="cancelOrder('+o.id+')">取消报修</button>';
    return ticket(o, act);
  }).join('') + '</div>';
}

function cancelOrder(id){
  const o = studentOrders.find(x=>x.id===id) || {id, room:''};
  openModal(
    '<h4>取消报修<span class="m-no">'+no(id)+' · '+esc(o.room)+'</span></h4>'+
    '<div class="m-body">仅<b>待接单</b>的工单可以取消；若此刻已被维修员抢单，取消将失败并提示状态冲突。确定取消这张报修单吗？</div>'+
    '<div class="m-foot"><button class="btn ghost" onclick="closeModal()">再想想</button>'+
    '<button class="btn danger" id="c-ok">确定取消</button></div>'
  );
  $('#c-ok').addEventListener('click', async ()=>{
    $('#c-ok').disabled = true;
    try{
      await api('/api/orders/'+id+'/cancel', {method:'POST'});
      closeModal(); toast('工单 '+no(id)+' 已取消','ok'); route();
    }catch(e){
      $('#c-ok').disabled = false;
      toast(e.message,'err');
      route();          // 409（已被抢单等）后刷新，让卡片反映真实状态
    }
  });
}
