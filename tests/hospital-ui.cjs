const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
module.exports=async function(){
 const dom=new JSDOM('<div id="app"><main class="main"></main></div>',{url:'http://localhost/?live=1',runScripts:'outside-only'}),w=dom.window;
 Object.assign(w,{app:w.document.querySelector('#app'),screen:'stock',render:()=>{w.app.innerHTML='<main class="main"></main>';},button:()=>'',toast:()=>{}});
 const rows=[
  {blood_group:'A+',units:0,reserved_units:0,low_stock_threshold:0},
  {blood_group:'B+',units:4,reserved_units:4,low_stock_threshold:2},
  {blood_group:'O+',units:3,reserved_units:1,low_stock_threshold:3},
  {blood_group:'AB+',units:5,reserved_units:1,low_stock_threshold:3}
 ];
 w.fetch=async url=>{const action=new URL(url,w.location.href).searchParams.get('action');return {ok:true,json:async()=>action==='session'?{csrf_token:'qa'}:action==='me'?{user:{role:'hospital'}}:action==='reservations'?{data:[{id:1,blood_group:'B+',units:1,hospital_name:'QA hospital',status:'Approved'}]}:{hospital:{name:'QA hospital'},data:rows}};};
 try{
  w.eval(fs.readFileSync(path.join(__dirname,'../design/v2/hospital-ui.js'),'utf8'));w.render();await new Promise(r=>setTimeout(r,0));
  const statuses=[...w.document.querySelectorAll('.grid>.card .pill')].map(el=>el.textContent);
  assert.deepEqual(statuses,['Out of stock','Out of stock','Low stock','Available']);
  assert.equal(w.document.querySelectorAll('.grid>.card .pill.urgent').length,3);
  assert.deepEqual([...w.document.querySelectorAll('.grid>.card .stat:first-child strong')].map(el=>el.textContent),['0','0','2','4']);
  w.screen='reservations';w.render();await new Promise(r=>setTimeout(r,0));
  assert.equal(w.document.querySelector('[name=collection_code]').required,true);
  return '4 hospital UI checks passed: zero/all-reserved stock, low/available states and required collection code.';
 }finally{w.close();}
};
