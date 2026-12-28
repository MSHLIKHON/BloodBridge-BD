const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
module.exports=async function(){
 const dom=new JSDOM('<div id="app"></div>',{url:'http://localhost/?live=1',runScripts:'outside-only'}),w=dom.window;
 Object.assign(w,{app:w.document.querySelector('#app'),screen:'public',nav:()=>[['Home','public'],['Requests','details'],['Create','create'],['Alerts','alerts'],['Account','account']],render:()=>{w.app.innerHTML='<main><footer class="public-footer">Old footer</footer></main><nav class="bottom"></nav>';}});
 try{
  w.eval(fs.readFileSync(path.join(__dirname,'../design/v2/footer-ui.js'),'utf8'));
  for(const screen of ['public','details','reports','verification','nearby','location','account']){
   w.screen=screen;w.render();
   assert.equal(w.app.querySelectorAll('.app-footer').length,1);
   assert.equal(w.app.querySelectorAll('.public-footer').length,0);
   assert.equal(w.app.querySelectorAll('.bottom').length,1);
   assert.equal(w.app.querySelectorAll('.bottom svg').length,5);
  }
  const experience=fs.readFileSync(path.join(__dirname,'../design/v2/experience.js'),'utf8');
  const decoration=experience.match(/app\.querySelectorAll\('\.bottom button,\.side>button\[data-go\]'\)\.forEach\(b=>\{.*?\}\);/)[0];
  w.eval('var icons={};'+decoration);
  assert.equal(w.app.querySelectorAll('.bottom .nav-icon').length,5);
  assert.ok([...w.app.querySelectorAll('.bottom button')].every(b=>b.dataset.iconReady==='1'));
  w.screen='account';w.render();assert.equal(w.app.querySelector('[aria-current=page]').dataset.go,'account');
  w.screen='login';w.render();assert.equal(w.app.querySelectorAll('.bottom').length,0);
  assert.equal(w.app.querySelectorAll('.app-footer').length,1);
  w.screen='nearby';w.app.innerHTML='<main>Async shell</main><nav class="bottom"></nav><nav class="bottom"></nav>';
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(w.app.querySelectorAll('.bottom').length,1);
  assert.equal(w.app.querySelectorAll('.app-footer').length,1);
  for(const count of [3,4]){w.nav=()=>Array.from({length:count},(_,i)=>['Item '+i,'public']);w.render();assert.match(w.app.querySelector('.bottom').style.gridTemplateColumns,new RegExp('repeat\\('+count));assert.equal(w.app.querySelectorAll('.bottom button').length,count);}
  return '39 footer/navigation assertions passed across seven screens, login and async shell replacement.';
 }finally{w.close();}
};
