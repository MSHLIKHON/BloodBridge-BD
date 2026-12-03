const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
module.exports=async function(){
 const dom=new JSDOM('<div id="app"><nav class="public-nav"></nav></div>',{url:'http://localhost/?live=1',runScripts:'outside-only'}),w=dom.window;
 let resolveInitial;
 Object.assign(w,{app:w.document.querySelector('#app'),screen:'public',role:'seeker',toast:()=>{},render:()=>{w.app.innerHTML='<nav class="public-nav"></nav>';},requestAnimationFrame:()=>{}});
 w.fetch=()=>new Promise(resolve=>{resolveInitial=resolve;});
 try{
  w.eval(fs.readFileSync(path.join(__dirname,'../design/v2/clear-ui.js'),'utf8'));
  assert.ok(w.app.querySelector('.auth-signin'));
  w.dispatchEvent(new w.CustomEvent('bloodbridge:identity',{detail:{role:'seeker'}}));w.render();
  assert.ok(w.app.querySelector('#header-signout'));
  assert.equal(w.app.querySelectorAll('.auth-account').length,1);
  resolveInitial({ok:false});await new Promise(resolve=>setTimeout(resolve,0));
  assert.ok(w.app.querySelector('#header-signout'));
  w.dispatchEvent(new w.CustomEvent('bloodbridge:identity',{detail:null}));w.render();
  assert.ok(w.app.querySelector('.auth-signin'));
  assert.equal(w.app.querySelector('#header-signout'),null);
  return '6 header identity checks passed, including immediate navigation updates and stale guest-response rejection.';
 }finally{w.close();}
};
