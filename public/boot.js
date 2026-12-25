document.documentElement.dataset.theme='y2k';

function ck(u){return fetch(u).then(function(r){return r.ok?r.json():(r.status===401?null:undefined)}).catch(function(){return undefined})}
try{var m=localStorage.getItem('clik-mode')||'light';document.documentElement.dataset.mode=(m==='dark'||(m==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches))?'dark':'light'}catch(e){}
window.__me=ck('/api/me');window.__cv=ck('/api/conversations');
