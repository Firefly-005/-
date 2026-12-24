/* ============================================================
   登录与路由 app.js（最后加载、最后启动）
   路由：#/login  #/student  #/worker  #/admin
   ============================================================ */

function renderLogin(){
  $('#app').innerHTML =
  '<div class="login-stage"><div class="login-ticket">'+
    '<div class="login-head">'+
      '<div class="seal">修</div>'+
      '<h1>用户登录</h1>'+
      '<div class="en">DORM REPAIR LEDGER · LOGIN</div>'+
      '<div class="desc">学生在线报修 → 维修员抢单处理 → 管理员调度兜底</div>'+
    '</div>'+
    '<div class="login-form">'+
      '<div class="f-label">账号<span class="req">*</span><span class="hint">课堂凭据，如 student-101</span></div>'+
      '<input type="text" id="l-acct" maxlength="40" placeholder="请输入账号" autocomplete="username">'+
      '<div class="f-label">密码<span class="req">*</span><span class="hint">演示密码 123456</span></div>'+
      '<input type="password" id="l-pwd" maxlength="40" placeholder="请输入密码" autocomplete="current-password">'+
      '<div class="f-err" id="l-err"></div>'+
      '<button class="btn primary" id="l-ok">登 录</button>'+
      '<div class="quick-label">课堂演示 · 一键填入</div>'+
      '<div class="quick-row">'+
        ACCOUNTS.map(a=>
          '<button class="quick-chip" onclick="quickFill(\''+a.key+'\')">'+a.name+'</button>').join('')+
      '</div>'+
    '</div>'+
    '<div class="login-foot">课堂演示环境 · 密码统一 123456（前端校验）<br>登录后凭据经请求头 X-Demo-Key 校验</div>'+
  '</div></div>';
  $('#l-ok').addEventListener('click', doLogin);
  ['#l-acct','#l-pwd'].forEach(s=>{
    $(s).addEventListener('keydown', e=>{ if(e.key==='Enter') doLogin(); });
  });
  $('#l-acct').focus();
}

function quickFill(key){
  $('#l-acct').value = key;
  $('#l-pwd').value = '123456';
  $('#l-err').classList.remove('show');
}

function doLogin(){
  const acct = $('#l-acct').value.trim();
  const pwd = $('#l-pwd').value;
  const err = $('#l-err');
  const a = ACCOUNTS.find(x=>x.key===acct);
  if(!a){ err.textContent = '账号不存在，请检查课堂账号（如 student-101）'; err.classList.add('show'); return; }
  if(pwd !== '123456'){ err.textContent = '密码错误，课堂演示密码为 123456'; err.classList.add('show'); return; }
  err.classList.remove('show');
  saveSession(a);
  toast('登录成功，欢迎 '+a.name, 'ok');
  location.hash = ROLE_HOME[a.role];
}

function route(){
  const hash = location.hash || '#/login';
  if(!session){
    if(hash !== '#/login'){ location.hash = '#/login'; return; }
    renderLogin(); return;
  }
  const home = ROLE_HOME[session.role];
  if(hash==='#/login' || !['#/student','#/worker','#/admin'].includes(hash)){
    location.hash = home; return;
  }
  if(hash !== home){ location.hash = home; return; }   // 角色与页面不匹配 → 强制回本角色首页
  if(hash==='#/student') renderStudent();
  else if(hash==='#/worker') renderWorker();
  else renderAdmin();
}
window.addEventListener('hashchange', ()=>route());
route();
