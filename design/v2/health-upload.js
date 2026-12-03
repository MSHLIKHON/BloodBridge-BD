(() => {
    if(new URLSearchParams(location.search).get('live')!=='1')return;
    function install(){
        if(screen!=='health')return;const link=app.querySelector('a[href="../../health_records.php"]');if(!link||app.querySelector('#private-report-upload'))return;
        link.remove();const section=document.createElement('section');section.className='card';
        section.innerHTML='<details><summary>Upload a private report</summary><form id="private-report-upload" class="disclosure-content"><div class="fields"><label>Test name<input name="test_name" maxlength="120" required placeholder="e.g. Hemoglobin"></label><label>Test date<input name="test_date" type="date" required></label><label>Result<input name="test_value" maxlength="40"></label><label>Unit<input name="test_unit" maxlength="30" placeholder="e.g. g/dL"></label><label>Lab name<input name="lab_name" maxlength="160"></label><label>JPG, PNG or PDF · max 2 MB<input name="document" type="file" accept="image/jpeg,image/png,application/pdf" required></label></div><p class="small muted">This report stays private. Uploading does not certify donation eligibility.</p><button class="btn primary">Upload private report</button><p class="upload-status" role="status"></p></form></details>';
        const now=new Date();section.querySelector('[name=test_date]').max=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');app.querySelector('.main').append(section);
    }
    let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;install();});}).observe(app,{subtree:true,childList:true});
    app.addEventListener('submit',async e=>{
        if(e.target.id!=='private-report-upload')return;e.preventDefault();e.stopImmediatePropagation();
        const form=e.target,button=form.querySelector('button'),status=form.querySelector('.upload-status');const file=form.elements.document.files[0];
        if(!file||file.size>2*1024*1024){status.textContent='Choose a report up to 2 MB.';return;}
        button.disabled=true;status.textContent='Uploading privately…';
        try{const session=await fetch('../../api/v1/index.php?action=session',{credentials:'same-origin'}).then(r=>r.json());const response=await fetch('../../api/v1/index.php?action=health_upload',{method:'POST',credentials:'same-origin',headers:{'X-CSRF-Token':session.csrf_token},body:new FormData(form)});const result=await response.json();if(!response.ok)throw Error(result.error||'Upload failed.');form.reset();if(screen==='health')render();toast('Private health report uploaded.');}
        catch(error){status.textContent=error.message;button.disabled=false;}
    },true);install();
})();
