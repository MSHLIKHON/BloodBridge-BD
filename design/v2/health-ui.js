(() => {
    if(new URLSearchParams(location.search).get('live')!=='1')return;
    const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let token='';
    async function api(action,body){const r=await fetch('../../api/v1/index.php?'+new URLSearchParams({action}),{credentials:'same-origin',method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-CSRF-Token':token}:{},body:body?JSON.stringify(body):undefined});const d=await r.json();if(d.csrf_token)token=d.csrf_token;if(!r.ok)throw Error(d.error||'Health service unavailable.');return d;}
    let revision=0;
    function readiness(profile){
        if(!Number(profile.donor_enabled))return 'রক্ত দিতে চাই বেছে নিয়ে রক্তের গ্রুপ সংরক্ষণ করুন।';
        if(!Number(profile.is_available))return 'রক্ত দিতে প্রস্তুত থাকলে নিজের প্রোফাইলে তা জানান।';
        const messages={
            Pending:'হাসপাতালে যাচাই বাকি। রক্তদাতার প্রোফাইল পূরণ করে হাসপাতালের সঙ্গে যোগাযোগ করুন।',
            Eligible:'হাসপাতালের যাচাই সম্পন্ন হয়েছে। আপনার গ্রুপের অনুরোধ দেখতে পারেন।',
            'Temporarily Unavailable':profile.next_date?'অপেক্ষার সময় শেষ হবে '+safe(profile.next_date)+' তারিখে।':'রক্তদানের বিরতি চলছে।',
            'Permanently Ineligible':'বর্তমান যাচাই অনুযায়ী রক্তদান করা যাবে না। হাসপাতালের সঙ্গে যোগাযোগ করুন।'
        };
        return messages[profile.donor_status]||'রক্তদানের অবস্থা জানতে হাসপাতালের সঙ্গে যোগাযোগ করুন।';
    }
    function healthPage(data){
        const profile=data.profile;
        const shared=new Set(data.shares.map(h=>Number(h.id)));
        const choices=data.hospitals.filter(h=>!shared.has(Number(h.id)));
        return `<h1>রক্তদানের প্রস্তুতি</h1>
        <section class="card health-status">
            <h2>এখন কী করবেন?</h2><p>${readiness(profile)}</p>
            <div class="row">
                ${profile.donor_status==='Eligible'?'<button class="btn" data-open-scope="matching">মিলে যাওয়া অনুরোধ</button>':''}
                <a class="btn" href="../../donor_profile.php">রক্তদাতার প্রোফাইল</a>
                <button class="btn" data-go="history">রক্তদানের ইতিহাস</button>
            </div>
        </section>
        <section class="card">
            <h2>রক্তদানের পছন্দ</h2>
            <form id="live-health-preferences">
                <label>রক্তের গ্রুপ<select name="blood_group">
                    <option value="">বেছে নিন</option>
                    ${['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g=>`<option ${g===profile.blood_group?'selected':''}>${g}</option>`).join('')}
                </select></label>
                <label class="check"><input type="checkbox" name="donor_enabled" ${Number(profile.donor_enabled)?'checked':''}>আমি রক্ত দিতে চাই</label>
                <label class="check"><input type="checkbox" name="reminders_enabled" ${Number(profile.reminders_enabled)?'checked':''}>আবার রক্ত দেওয়ার সময় হলে মনে করিয়ে দিন</label>
                <p class="small muted">গ্রুপ বদলালে হাসপাতালের নতুন যাচাই লাগবে।</p>
                <button class="btn primary">সংরক্ষণ করুন</button><p role="alert" class="form-error"></p>
            </form>
        </section>
        <section class="card">
            <details><summary>কোন হাসপাতাল আমার রিপোর্ট দেখতে পারে? · ${shared.size}</summary>
                <div class="disclosure-content">
                ${data.shares.map(h=>`<article class="record"><div class="row between"><span>${safe(h.name)}</span><button class="btn" data-revoke-health="${Number(h.id)}">অনুমতি সরান</button></div></article>`).join('')||'<p>এখন কোনো হাসপাতালকে অনুমতি দেওয়া নেই।</p>'}
                ${choices.length?`<form id="live-health-grant">
                    <label>হাসপাতাল<select name="hospital_id" required><option value="">বেছে নিন</option>
                    ${choices.map(h=>`<option value="${Number(h.id)}">${safe(h.name)}</option>`).join('')}</select></label>
                    <label class="check"><input type="checkbox" name="consent" required>যাচাইয়ের জন্য এই হাসপাতালকে আমার স্বাস্থ্যতথ্য দেখার অনুমতি দিচ্ছি।</label>
                    <button class="btn primary">অনুমতি দিন</button><p role="alert" class="form-error"></p>
                </form>`:''}
                <p class="footer-note">অনুমতি সরালে হাসপাতাল আর এখানে তথ্য দেখতে পারবে না। আগে ডাউনলোড করা কপি থেকে যাবে।</p>
                </div>
            </details>
        </section>
        <section class="card"><h2>আমার রিপোর্ট</h2>
            ${data.documents.map(doc=>`<article class="record"><h3>${safe(doc.test_name)}</h3>
                <p>${safe(doc.test_value)} ${safe(doc.test_unit)} · ${safe(doc.test_date)} · ${safe(doc.status)}</p>
                <a class="btn" href="../../document.php?id=${Number(doc.id)}">রিপোর্ট ডাউনলোড করুন</a></article>`).join('')||'<p>এখনও কোনো রিপোর্ট জমা দেননি।</p>'}
            <a class="btn" href="../../health_records.php">রিপোর্ট যোগ করুন</a>
        </section>`;
    }
    async function load(){
        const target=app.querySelector('.main'),current=++revision;
        if(!target)return;
        target.textContent='তথ্য আসছে…';
        try{
            await api('session');
            const data=await api('health');
            if(screen!=='health'||!target.isConnected||current!==revision)return;
            target.innerHTML=healthPage(data);
            const banner=document.querySelector('body>.notice');
            if(banner)banner.textContent='আপনার ব্যক্তিগত স্বাস্থ্যতথ্য';
        }catch(error){
            if(current===revision&&target.isConnected)target.innerHTML='<p role="alert">তথ্য পাওয়া যায়নি।</p><button class="btn" data-health-retry>আবার চেষ্টা করুন</button>';
        }
    }
    const before=render;
    render=function(){
        before();
        if(screen==='health'){document.documentElement.lang='bn';load();}
    };
    async function save(control,body,message){
        if(control.disabled)return;
        control.disabled=true;
        try{
            await api('health_update',body);
            if(screen==='health'&&control.isConnected)await load();
            toast(message);
        }catch(error){
            const field=control.form?.querySelector('.form-error');
            if(error.message==='Resolve your active donation commitment first.')error.message='চলমান রক্তদানের কাজ শেষ করে আবার চেষ্টা করুন।';
            if(field)field.textContent=error.message;
            else toast(error.message);
        }finally{control.disabled=false;}
    }
    app.addEventListener('submit',event=>{
        const form=event.target;
        if(!['live-health-preferences','live-health-grant'].includes(form.id))return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const fields=form.elements;
        if(form.id==='live-health-grant'){
            return save(form.querySelector('button'),{operation:'grant',hospital_id:Number(fields.hospital_id.value),consent:fields.consent.checked},'অনুমতি দেওয়া হয়েছে।');
        }
        if(fields.donor_enabled.checked&&!fields.blood_group.value){
            form.querySelector('.form-error').textContent='রক্তের গ্রুপ বেছে নিন।';
            fields.blood_group.focus();
            return;
        }
        save(form.querySelector('button'),{operation:'preferences',blood_group:fields.blood_group.value,
            donor_enabled:fields.donor_enabled.checked,reminders_enabled:fields.reminders_enabled.checked},'পছন্দ সংরক্ষণ হয়েছে।');
    },true);
    app.addEventListener('click',event=>{
        if(event.target.closest('[data-health-retry]'))return load();
        const control=event.target.closest('[data-revoke-health]');
        if(control)save(control,{operation:'revoke',hospital_id:Number(control.dataset.revokeHealth)},'অনুমতি সরানো হয়েছে।');
    });
})();
