(() => {
    if(new URLSearchParams(location.search).get('live')!=='1')return;
    function install(){
        if(screen!=='health')return;const link=app.querySelector('a[href="../../health_records.php"]');if(!link||app.querySelector('#private-report-upload'))return;
        const section=document.createElement('div');link.replaceWith(section);
        section.innerHTML='<details><summary>নতুন রিপোর্ট যোগ করুন</summary><form id="private-report-upload" class="disclosure-content"><div class="fields"><label>পরীক্ষার নাম<input name="test_name" maxlength="120" required placeholder="যেমন Hemoglobin"></label><label>পরীক্ষার তারিখ<input name="test_date" type="date" required></label><label>ফলাফল<input name="test_value" maxlength="40"></label><label>একক<input name="test_unit" maxlength="30" placeholder="যেমন g/dL"></label><label>ল্যাবের নাম<input name="lab_name" maxlength="160"></label><label>JPG, PNG বা PDF · সর্বোচ্চ ২ MB<input name="document" type="file" accept="image/jpeg,image/png,application/pdf" required></label></div><p class="small muted">Hemoglobin পরীক্ষার ফল ও একক g/dL লিখুন। আপনার অনুমতি পাওয়া হাসপাতাল রিপোর্ট দেখতে পারবে। রক্তদানের জন্য হাসপাতালের যাচাই লাগবে।</p><button class="btn primary">রিপোর্ট জমা দিন</button><p class="upload-status" role="status"></p></form></details>';
        const now=new Date();section.querySelector('[name=test_date]').max=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
    }
    let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;install();});}).observe(app,{subtree:true,childList:true});
    app.addEventListener('submit',async e=>{
        if(e.target.id!=='private-report-upload')return;e.preventDefault();e.stopImmediatePropagation();
        const form=e.target,button=form.querySelector('button'),status=form.querySelector('.upload-status');const file=form.elements.document.files[0];
        if(!file||file.size>2*1024*1024){status.textContent='২ MB পর্যন্ত ফাইল বেছে নিন।';return;}
        button.disabled=true;status.textContent='রিপোর্ট জমা হচ্ছে…';
        try{const session=await fetch('../../api/v1/index.php?action=session',{credentials:'same-origin'}).then(r=>r.json());const response=await fetch('../../api/v1/index.php?action=health_upload',{method:'POST',credentials:'same-origin',headers:{'X-CSRF-Token':session.csrf_token},body:new FormData(form)});const result=await response.json();if(!response.ok)throw Error(result.error||'রিপোর্ট জমা হয়নি। আবার চেষ্টা করুন।');form.reset();if(screen==='health')render();toast('রিপোর্ট জমা হয়েছে।');}
        catch(error){status.textContent=error.message;button.disabled=false;}
    },true);install();
})();
