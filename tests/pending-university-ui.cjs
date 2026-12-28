const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
module.exports=async function(){
 const dom=new JSDOM('<div class="studio"></div><select id="picker"></select><div id="app"><form id="login-form"><input type="email" value="donor@bloodbridge.test"><input value="donor123"><select id="role"><option value="student">Student</option><option value="seeker">General</option></select><button>Sign in</button></form></div>',{url:'http://localhost/?live=1',runScripts:'outside-only'}),w=dom.window;
 let destination=null;const portals=[];
 Object.assign(w,{app:w.document.querySelector('#app'),picker:w.document.querySelector('#picker'),screen:'login',role:'seeker',nav:()=>[],render:()=>{},go:screen=>{destination=screen;}});
 w.fetch=async(url,options={})=>{const action=new URL(url,w.location.href).searchParams.get('action');if(action==='me')return {ok:false,status:401,json:async()=>({error:'Sign in'})};if(action==='login'){const body=JSON.parse(options.body);portals.push(body.portal);if(body.portal==='university')return {ok:false,status:403,json:async()=>({error:'Approval required',code:'university_membership_pending',csrf_token:'after-denial'})};return {ok:true,status:200,json:async()=>({user:{id:3,name:'Fictional student',role:'donor',university_admin:false}})};}return {ok:true,status:200,json:async()=>({csrf_token:'fixture'})};};
 const tick=()=>new Promise(r=>setTimeout(r,0));
 try{
  w.eval(fs.readFileSync(path.join(__dirname,'../design/v2/live-bridge.js'),'utf8'));await tick();w.document.querySelector('#login-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick();
  assert.deepEqual(portals,['university']);assert.equal(destination,null);assert.ok(w.document.querySelector('#membership-status-login'));assert.equal(w.document.querySelector('#role').value,'student');
  w.document.querySelector('#membership-status-login').click();await tick();await tick();
  assert.deepEqual(portals,['university','personal']);assert.equal(destination,'account');assert.equal(w.role,'donor');assert.equal(w.document.querySelector('#membership-status-login'),null);
  return '8 pending-university checks passed: approval denial remains, own-status retry uses personal login and preserves the account role.';
 }finally{w.close();}
};
