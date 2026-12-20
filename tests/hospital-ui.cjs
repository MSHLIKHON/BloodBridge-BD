const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
module.exports=async function(){
 const dom=new JSDOM('<div id="app"><main class="main"></main></div>',{url:'http://localhost/?live=1',runScripts:'outside-only'}),w=dom.window;
 Object.assign(w,{app:w.document.querySelector('#app'),screen:'stock',role:'hospital',render:()=>{w.app.innerHTML='<main class="main">Unrelated page</main>';},button:(label,route,primary=false)=>`<button class="btn ${primary?'primary':''}" data-go="${route}">${label}</button>`,toast:()=>{}});
 let rows=[
  {blood_group:'A+',units:0,reserved_units:0,low_stock_threshold:0},
  {blood_group:'B+',units:4,reserved_units:4,low_stock_threshold:2},
  {blood_group:'O+',units:3,reserved_units:1,low_stock_threshold:3},
  {blood_group:'AB+',units:5,reserved_units:1,low_stock_threshold:3}
 ];
 let stockFails=false,holdPost=null,holdStock=null,checks=0;
 const check=(test)=>{test();checks++;},tick=()=>new Promise(r=>setTimeout(r,0));
 w.fetch=async (url,options)=>{
  const action=new URL(url,w.location.href).searchParams.get('action');
  if(action==='stock_update'&&holdPost)return await holdPost;
  if(action==='stock'&&holdStock)return await holdStock;
  if(action==='stock'&&stockFails)return {ok:false,json:async()=>({error:'Network <img src=x onerror=alert(1)>'})};
  return {ok:true,json:async()=>action==='session'?{csrf_token:'qa'}:action==='me'?{user:{role:'hospital'}}:action==='reservations'?{data:[{id:1,blood_group:'B+',units:1,hospital_name:'QA hospital',status:'Approved'}]}:action==='hospital_dashboard'?{hospital:{name:'QA <Hospital>',location:'Dhaka'},stock:rows,pending_donations:2,pending_reservations:3}:{hospital:{name:'QA hospital'},data:rows}};
 };
 try{
  w.eval(fs.readFileSync(path.join(__dirname,'../design/v2/hospital-ui.js'),'utf8'));w.render();await tick();
  check(()=>assert.deepEqual([...w.document.querySelectorAll('.grid>.card .pill')].map(el=>el.textContent),['Out of stock','Out of stock','Low stock','Available']));
  check(()=>assert.equal(w.document.querySelectorAll('.grid>.card .pill.urgent').length,3));
  check(()=>assert.deepEqual([...w.document.querySelectorAll('.grid>.card .stat:first-child strong')].map(el=>el.textContent),['0','0','2','4']));
  check(()=>assert.deepEqual([...w.document.querySelectorAll('.hospital-summary strong')].map(el=>el.textContent),['6','6','3']));
  w.document.querySelector('[data-stock-filter=attention]').click();await tick();
  check(()=>assert.equal(w.document.querySelectorAll('.hospital-stock-grid>.card').length,3));
  check(()=>assert.equal(w.document.querySelector('[data-stock-filter=attention]').getAttribute('aria-pressed'),'true'));
  let form=w.document.querySelector('.live-stock-update');
  for(const [type,direction]of [['Donation Received','Add'],['Patient Supplied','Remove'],['Expired','Remove']]){
   form.elements.type.value=type;form.elements.type.dispatchEvent(new w.Event('change',{bubbles:true}));
   check(()=>assert.equal(form.elements.operation.value,direction));
   check(()=>assert.equal([...form.elements.operation.options].find(o=>o.value!==direction).disabled,true));
  }
  form.elements.type.value='Correction';form.elements.type.dispatchEvent(new w.Event('change',{bubbles:true}));
  check(()=>assert.ok([...form.elements.operation.options].every(o=>!o.disabled)));
  rows=[{blood_group:'A+',units:4,reserved_units:1,low_stock_threshold:3}];w.render();await tick();
  check(()=>assert.match(w.document.querySelector('.hospital-stock-grid').textContent,/No groups need attention/));
  w.screen='hospital';w.render();await tick();
  check(()=>assert.equal(w.document.querySelectorAll('.hospital-tasks>.hospital-task').length,3));
  check(()=>assert.equal(w.document.querySelector('[data-go=create]').textContent,'Create patient request'));
  check(()=>assert.match(w.document.querySelector('.hospital-tasks').textContent,/2 active appointments/));
  check(()=>assert.match(w.document.querySelector('.hospital-tasks').textContent,/3 awaiting review/));
  check(()=>assert.equal(w.document.querySelector('.main h1').textContent,'QA <Hospital>'));
  check(()=>assert.equal(w.document.querySelector('hospital'),null));
  check(()=>assert.equal(w.document.querySelectorAll('.hospital-stock-overview .blood').length,0));
  w.screen='reservations';w.render();await tick();
  check(()=>assert.equal(w.document.querySelector('[name=collection_code]').required,true));
  w.screen='stock';stockFails=true;w.render();await tick();
  check(()=>assert.match(w.document.querySelector('[role=alert]').textContent,/Network <img/));
  check(()=>assert.equal(w.document.querySelector('.main img'),null));
  stockFails=false;w.document.querySelector('[data-hospital-refresh]').click();await tick();
  check(()=>assert.ok(w.document.querySelector('.hospital-stock-grid')));
  let releasePost;holdPost=new Promise(resolve=>releasePost=resolve);
  form=w.document.querySelector('.live-stock-update');form.elements.units.value='2';form.elements.note.value='Fictional reference';form.dispatchEvent(new w.SubmitEvent('submit',{bubbles:true,cancelable:true}));
  check(()=>assert.equal(form.querySelector('button').disabled,true));
  w.screen='account';w.render();releasePost({ok:true,json:async()=>({success:true})});await tick();
  check(()=>assert.equal(w.document.querySelector('.main').textContent,'Unrelated page'));
  holdPost=null;let releaseStock;holdStock=new Promise(resolve=>releaseStock=resolve);w.screen='stock';w.render();await tick();
  w.screen='account';w.render();releaseStock({ok:true,json:async()=>({hospital:{name:'Late hospital'},data:rows})});await tick();
  check(()=>assert.equal(w.document.querySelector('.main').textContent,'Unrelated page'));
  return `${checks} hospital UI checks passed: task paths, stock attention filters, transaction direction, code requirement, escaped retry and stale-response isolation.`;
 }finally{w.close();}
};
