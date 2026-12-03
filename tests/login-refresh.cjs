const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
module.exports=async function(){
 for(const [selected,role,portal,destination] of [['seeker','seeker','personal','details'],['donor','donor','personal','details'],['student','seeker','university','account'],['hospital','hospital','hospital','hospital']]){
  const dom=new JSDOM('<div class="studio"></div><select id="picker"></select><div id="app"><form id="login-form"><input value="demo@example.test"><input value="fixture-password"><select id="role"><option>'+selected+'</option></select><button>Sign in</button></form></div>',{url:'http://localhost/?live=1',runScripts:'outside-only'}),w=dom.window;
  let nonce=0,signedIn=false,target=null,submitted;
  Object.assign(w,{app:w.document.querySelector('#app'),picker:w.document.querySelector('#picker'),screen:'login',role:'seeker',render:()=>{},nav:()=>[],go:s=>{target=s;}});
  w.fetch=async(url,options={})=>{
   const action=new URL(url,w.location.href).searchParams.get('action');let data={};
   if(action==='session')data={csrf_token:'fresh-'+(++nonce)};
   if(action==='me')return {ok:false,status:401,json:async()=>({error:'Sign in'})};
   if(action==='login'){
    assert.equal(options.headers['X-CSRF-Token'],'fresh-2');
    submitted=JSON.parse(options.body);signedIn=true;data={user:{role,name:'QA account'},csrf_token:'authenticated'};
   }
   return {ok:true,status:200,json:async()=>data};
  };
  try{
   w.eval(fs.readFileSync(path.join(__dirname,'../design/v2/live-bridge.js'),'utf8'));
   await new Promise(r=>setTimeout(r,0));
   w.document.querySelector('#login-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
   await new Promise(r=>setTimeout(r,0));
   assert.equal(signedIn,true);assert.equal(submitted.portal,portal);assert.equal(target,destination);
  }finally{w.close();}
 }
 return '16 login checks passed: fresh session token and correct portal/destination for four account types.';
};
