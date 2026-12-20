const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
module.exports=async function(){
 const dom=new JSDOM('<div class="studio"></div><select id="picker"></select><div id="app"></div>',{url:'http://localhost/?live=1&workspace=1',runScripts:'outside-only'}),w=dom.window;
 Object.assign(w,{app:w.document.querySelector('#app'),picker:w.document.querySelector('#picker'),nav:()=>[],screen:'login',role:'hospital',group:'B+',render:()=>{w.app.innerHTML='<main class="main"></main>';},go:screen=>{w.screen=screen;w.render();}});
 w.fetch=async url=>{const action=new URL(url,w.location.href).searchParams.get('action');return {ok:true,status:200,json:async()=>action==='session'?{csrf_token:'fixture'}:action==='me'?{user:{role:'hospital',name:'Fictional hospital staff'}}:action==='options'?{locations:{Dhaka:{Dhaka:['Badda']}},hospitals:[{id:1,name:'Fictional hospital'}]}:{}};};
 const tick=()=>new Promise(r=>setTimeout(r,0));let count=0;const check=f=>{f();count++;};
 try{
  w.eval(fs.readFileSync(path.join(__dirname,'../design/v2/live-bridge.js'),'utf8'));await tick();await tick();w.go('create');await tick();
  check(()=>assert.equal(w.document.querySelectorAll('.request-form-section').length,3));
  check(()=>assert.deepEqual([...w.document.querySelector('#live-source').options].map(o=>o.value),['Donor']));
  check(()=>assert.equal(w.document.querySelector('[name=patient_relation]').value,'Other'));
  check(()=>assert.equal(w.document.querySelector('[name=patient_relation] option').textContent,'Patient'));
  check(()=>assert.equal(w.document.querySelector('#live-units').max,'1'));
  check(()=>assert.equal(w.document.querySelector('[name=prescription]').required,true));
  check(()=>assert.equal(w.document.querySelector('[name=document_consent]').required,true));
  return `${count} hospital patient-request checks passed: patient relation, donor source, one unit, required prescription and consent.`;
 }finally{w.close();}
};
