const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const source = fs.readFileSync(require('node:path').join(__dirname, '../design/v2/admin-ui.js'), 'utf8');
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
module.exports = async function () {
    const dom = new JSDOM('<select id="picker"></select><div id="app"><main class="main"></main></div>', {url:'http://localhost/design/v2/?live=1',runScripts:'outside-only'});
    const w = dom.window;
    Object.assign(w, {screen:'admin',picker:w.document.querySelector('#picker'),app:w.document.querySelector('#app'),render:()=>{},button:()=>'',toast:()=>{}});
    w.fetch = async url => {
        const action = new URL(url, w.location.href).searchParams.get('action');
        return {ok:true,json:async()=>action==='admin_overview'?{summary:{active_users:4,hospital_pending:2,university_pending:3,prescriptions_pending:1}}:action==='admin_accounts'?{data:[{id:2,full_name:'<img src=x onerror=alert(1)>',email:'demo@example.test',role:'donor',account_status:'Active'}]}:{csrf_token:'test'}};
    };
    try {
        w.eval(source);w.render();await tick();
        assert.match(w.app.textContent,/One network/);
        assert.match(w.app.textContent,/4/);
        w.screen='users';w.render();await tick();
        assert.equal(w.app.querySelectorAll('img').length,0);
        assert.match(w.app.textContent,/<img src=x/);
        assert.equal(w.app.querySelector('[data-operation="block"]').dataset.adminAccount,'2');
        let release;
        w.fetch=()=>new Promise(resolve=>{release=resolve;});
        w.render();w.screen='public';w.app.innerHTML='<main class="main">Public home</main>';
        release({ok:true,json:async()=>({csrf_token:'test'})});await tick();
        assert.equal(w.app.textContent,'Public home');
        console.log('6 admin interface checks passed.');
    } finally {w.close();}
};
