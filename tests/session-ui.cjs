const assert = require('node:assert/strict');
const fs = require('node:fs');
const {JSDOM} = require('jsdom');
const source = fs.readFileSync(require('node:path').join(__dirname,'../design/v2/live-bridge.js'),'utf8');
module.exports = async function () {
    const cases = [
        [{role:'admin'},'admin'],
        [{role:'hospital'},'hospital'],
        [{role:'seeker',university_admin:true},'institutions'],
        [{role:'donor'},'details'],
        [null,'login'],
    ];
    for(const [user,expected] of cases){
        const dom=new JSDOM('<div class="studio"></div><select id="picker"></select><div id="app"></div>',{url:'http://localhost/design/v2/?live=1&workspace=1',runScripts:'outside-only'});
        const w=dom.window;let destination=null,identity=null;
        Object.assign(w,{picker:w.document.querySelector('#picker'),app:w.document.querySelector('#app'),nav:()=>[],render:()=>{},screen:'login',role:'seeker',go:value=>{destination=value;}});
        w.addEventListener('bloodbridge:identity',e=>{identity=e.detail;});
        w.fetch=async url=>{const action=new URL(url,w.location.href).searchParams.get('action');return {ok:action!=='me'||!!user,status:action==='me'&&!user?401:200,json:async()=>action==='session'?{csrf_token:'test'}:user?{user}:{error:'Sign in'}};};
        try{
            w.eval(source);await new Promise(resolve=>setTimeout(resolve,0));
            assert.equal(destination,expected);
            if(user){assert.equal(w.role,user.role);assert.equal(identity.role,user.role);}
            else assert.equal(identity,null);
        }finally{w.close();}
    }
    return 'Session restoration passed for admin, hospital, university admin, donor and guest.';
};
