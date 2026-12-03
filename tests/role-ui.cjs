const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
module.exports=async function(){
    let checks=0;
    for(const mode of ['live=1','']){
        const dom=new JSDOM('<select id="picker"></select><div id="app"></div>',{url:'http://localhost/?'+mode,runScripts:'outside-only'});
        const w=dom.window;
        Object.assign(w,{app:w.document.querySelector('#app'),picker:w.document.querySelector('#picker'),nav:()=>[],shell:s=>s,button:()=>'',render:()=>{},screen:'test',role:'admin'});
        try{
            w.eval(fs.readFileSync(path.join(__dirname,'../design/v2/phase-two.js'),'utf8')+';window.testViews=phaseTwoViews;');
            // Exercise the wrapper without depending on fixture markup.
            w.testViews.review=()=>'';w.testViews.reservations=()=>'';
            for(const screen of ['review','reservations']){
                w.role='admin';w.screen=screen;w.render();
                assert.equal(w.role,mode?'admin':'hospital');checks++;
            }
            w.eval(fs.readFileSync(path.join(__dirname,'../design/v2/phase-three.js'),'utf8')+';window.testThirdViews=thirdViews;');
            w.testThirdViews.health=()=>'';w.testThirdViews.community=()=>'';
            for(const screen of ['health','community']){
                w.role='donor';w.screen=screen;w.render();
                assert.equal(w.role,mode?'donor':'seeker');checks++;
            }
        }finally{w.close();}
    }
    return checks+' role-preservation checks passed across live and design modes.';
};
