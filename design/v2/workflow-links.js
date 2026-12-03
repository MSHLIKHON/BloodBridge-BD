/* Live workflows that still use the existing authorized PHP pages. */
(() => {
    if(new URLSearchParams(location.search).get('live')!=='1')return;
    const pages={
        nearby:['Nearby donors','Search by blood group and area, then use the donor map.','search.php','Open donor search and map'],
        verification:['Hospital verification','Review hospital staff applications using the existing administrator workflow.','admin_hospitals.php','Open hospital verification'],
        reports:['Reports','View actual request, donation, stock and audit records, with date filters and CSV export.','reports.php','Open live reports'],
    };
    const before=render;
    render=function(){
        if(!pages[screen]){before();return;}
        const [title,description,path,label]=pages[screen];
        app.innerHTML=shell(`<div class="eyebrow">Connected workflow</div><h1>${title}</h1><section class="card"><p>${description}</p><p class="muted">This opens the existing page with your current login. Account permissions are checked on the server.</p><a class="btn primary" href="../../${path}">${label}</a></section>`);
        const banner=document.querySelector('body>.notice');
        if(banner)banner.textContent='This workflow uses the existing database-connected page.';
    };
})();
