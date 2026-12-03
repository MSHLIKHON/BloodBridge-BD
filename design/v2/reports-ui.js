(() => {
    if(new URLSearchParams(location.search).get('live')!=='1')return;
    const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    let filters={kind:'Requests',from:today.slice(0,7)+'-01',to:today},generation=0;
    async function load(){
        const current=++generation,target=document.getElementById('live-report-results'),download=document.getElementById('live-report-export');
        target.textContent='Loading report…';download.hidden=true;
        try{
            const params=new URLSearchParams({action:'reports',...filters});
            const response=await fetch('../../api/v1/index.php?'+params,{credentials:'same-origin'}),d=await response.json();
            if(!response.ok)throw Error(d.error||'Report unavailable.');
            if(screen!=='reports'||current!==generation||!target.isConnected)return;
            target.innerHTML=`<h2>${safe(d.kind)}</h2><p class="muted">${d.snapshot?'Current snapshot. Dates do not apply to this report.':'Period: '+safe(d.from)+' to '+safe(d.to)} · Latest ${Number(d.limit)} rows maximum.</p>`+(d.data.length?`<div class="report-scroll" tabindex="0" role="region" aria-label="Report results; scroll horizontally for more columns"><table><thead><tr>${Object.keys(d.data[0]).map(k=>`<th scope="col">${safe(k.replaceAll('_',' '))}</th>`).join('')}</tr></thead><tbody>${d.data.map(row=>`<tr>${Object.values(row).map(v=>`<td>${safe(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'<p>No matching records.</p>');
            download.href='../../reports.php?'+new URLSearchParams({...filters,export:'csv'});download.hidden=false;
        }catch(e){if(current===generation&&target.isConnected)target.textContent=e.message;}
    }
    const before=render;
    render=function(){
        if(screen!=='reports'){before();return;}
        app.innerHTML=shell(`<div class="eyebrow">Central administration</div><h1>Reports & audit</h1><p class="muted">Actual database records. CSV export includes up to 5,000 rows.</p><section class="card"><form id="live-report-form"><div class="fields"><label>Report<select name="kind">${['Requests','Donations','Stock','Clubs','Audit'].map(k=>`<option ${k===filters.kind?'selected':''}>${k}</option>`).join('')}</select></label><label>From<input type="date" name="from" value="${safe(filters.from)}" max="${today}" required></label><label>To<input type="date" name="to" value="${safe(filters.to)}" max="${today}" required></label></div><div class="row"><button class="btn primary">View report</button><a class="btn" id="live-report-export" hidden>Download CSV</a></div></form></section><section class="card" id="live-report-results" aria-live="polite" style="margin-top:24px"></section>`);
        const banner=document.querySelector('body>.notice');if(banner)banner.textContent='Live reports · Central administrator access required.';
        load();
    };
    app.addEventListener('submit',e=>{
        if(e.target.id!=='live-report-form')return;e.preventDefault();e.stopImmediatePropagation();
        const values=Object.fromEntries(new FormData(e.target));
        if(values.from>values.to){document.getElementById('live-report-results').textContent='From date must be before or equal to To date.';document.getElementById('live-report-export').hidden=true;return;}
        filters=values;load();
    },true);
})();
