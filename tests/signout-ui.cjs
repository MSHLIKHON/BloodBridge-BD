const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM,VirtualConsole}=require('jsdom');
module.exports=async function(){
 const dom=new JSDOM('<div class="studio"></div><select id="picker"></select><div id="app"></div>',{url:'http://localhost/?live=1',runScripts:'outside-only',virtualConsole:new VirtualConsole()}),w=dom.window;
 let logouts=0;
 Object.assign(w,{app:w.document.querySelector('#app'),picker:w.document.querySelector('#picker'),screen:'other',role:'seeker',nav:()=>[],shell:s=>s,button:()=>'',render:()=>{w.app.innerHTML='<main><button id="account-signout">Sign out</button></main>';},toast:()=>{},requestAnimationFrame:()=>{}});
 w.fetch=async(url)=>{const action=new URL(url,w.location.href).searchParams.get('action');if(action==='logout')logouts++;return {ok:true,json:async()=>action==='session'?{csrf_token:'fixture'}:action==='me'?{user:{id:1,role:'seeker',name:'Fictional QA'}}:{success:true}};};
 const tick=()=>new Promise(r=>setTimeout(r,0));
 try{
  w.eval(fs.readFileSync(path.join(__dirname,'../design/v2/experience.js'),'utf8'));w.eval(fs.readFileSync(path.join(__dirname,'../design/v2/clear-ui.js'),'utf8'));await tick();await tick();
  w.document.querySelector('#account-signout').click();await tick();await tick();
  assert.equal(logouts,1);assert.equal(w.document.querySelector('#account-signout').disabled,true);
  return '2 signout ownership checks passed: one click sends one logout and disables duplicate submission.';
 }finally{w.close();}
};
