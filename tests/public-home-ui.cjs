const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
module.exports=async function(){
 const base=path.join(__dirname,'../design/v2/'),dom=new JSDOM(fs.readFileSync(base+'index.html','utf8'),{url:'http://localhost/?live=1',runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window;let scrolls=0;
 w.HTMLElement.prototype.scrollIntoView=function(){if(this.id==='find-blood')scrolls++;};
 w.fetch=async url=>{const action=new URL(url,w.location.href).searchParams.get('action');if(action==='me')return {ok:false,status:401,json:async()=>({error:'Sign in'})};return {ok:true,json:async()=>action==='session'?{csrf_token:'fixture'}:action==='locations'?{data:{Dhaka:{Dhaka:['Badda']}}}:action==='public_directory'?{data:[],has_more:false}:{data:[]}};};
 const tick=()=>new Promise(r=>setTimeout(r,0));
 try{
  const inline=[...w.document.scripts].find(s=>s.textContent.includes('const app=document.getElementById')).textContent;
  w.eval(inline+'\n'+['experience.js','clear-ui.js','footer-ui.js'].map(f=>fs.readFileSync(base+f,'utf8')).join('\n'));await tick();await tick();await tick();
  assert.equal(w.document.documentElement.lang,'bn');assert.equal(w.document.querySelectorAll('.public-hero button').length,2);
  assert.ok(w.document.querySelector('#home-find-blood'));assert.ok(w.document.querySelector('#home-donate'));assert.equal(w.document.querySelector('.group-chips'),null);
  assert.equal(w.document.querySelectorAll('.bottom button').length,3);assert.match(w.document.querySelector('.bottom').style.gridTemplateColumns,/repeat\(3/);
  assert.equal(w.document.querySelector('.public-nav [data-go=details]'),null);assert.equal(w.document.querySelector('.public-nav [data-go=account]'),null);
  w.document.querySelector('#home-find-blood').click();assert.equal(scrolls,1);assert.equal(w.document.querySelector('#login-form'),null);
  assert.equal(w.document.querySelector('.more-search').open,false);assert.equal(w.document.querySelector('#public-available').checked,true);
  w.document.querySelector('#home-donate').click();await tick();assert.ok(w.document.querySelector('#login-form'));
  return '14 public Home checks passed: two main actions, sign-in-free search, optional filters and three-item guest navigation.';
 }finally{w.close();}
};
