(() => {
    if(new URLSearchParams(location.search).get('live')!=='1')return;
    const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    let token='',status='Pending',generation=0;
    const labels={Pending:'যাচাই বাকি',Approved:'অনুমোদিত',Rejected:'অনুমোদন হয়নি'};
    async function api(action,body){
        const r=await fetch('../../api/v1/index.php?'+new URLSearchParams({action,status}),{credentials:'same-origin',method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-CSRF-Token':token}:{},body:body?JSON.stringify(body):undefined});
        const d=await r.json();if(d.csrf_token)token=d.csrf_token;if(!r.ok)throw Error(d.error||'Hospital review unavailable.');return d;
    }
    async function load(){
        const target=app.querySelector('#hospital-review-list'),current=++generation;
        if(!target)return;
        target.textContent='আবেদন আসছে…';
        try{
            await api('session');const d=await api('hospital_applications');
            if(screen!=='verification'||current!==generation||!target.isConnected)return;
            target.innerHTML=d.data.length?d.data.map(a=>`<article class="card"><div class="row between"><h2>${safe(a.full_name)}</h2><span class="pill">${labels[a.status]}</span></div><p><strong>${safe(a.hospital_name)}</strong> · ${a.hospital_status==='Verified'?'যাচাই হয়েছে':'হাসপাতাল যাচাই প্রয়োজন'}</p><p>${safe(a.designation)} · ${safe(a.department)} · কর্মী আইডি ${safe(a.employee_id)}</p><p class="muted">${safe(a.email)} · ${safe(a.phone)}</p><p>${Number(a.email_verified)&&Number(a.phone_verified)?'ফোন ও ইমেইল যাচাই হয়েছে':'ফোন ও ইমেইল যাচাইয়ের পর অ্যাকাউন্ট চালু হবে।'}</p>${a.status==='Pending'?`<form data-hospital-review="${Number(a.id)}"><label>যাচাইয়ের মন্তব্য<textarea name="note" maxlength="500" placeholder="কী যাচাই করেছেন লিখুন"></textarea></label><div class="row"><button class="btn primary" name="decision" value="approve" ${a.hospital_status!=='Verified'?'disabled':''}>অনুমোদন করুন</button><button class="btn" name="decision" value="reject">প্রত্যাখ্যান করুন</button></div><p role="alert" class="review-error"></p></form>`:`<p class="muted">যাচাইয়ের মন্তব্য: ${safe(a.review_note||'None')}</p>`}</article>`).join(''):'<section class="card"><p>এই তালিকায় কোনো আবেদন নেই।</p></section>';
        }catch(e){if(current===generation&&target.isConnected)target.innerHTML=`<p role="alert">${safe(e.message)}</p><button class="btn" data-hospital-retry>আবার চেষ্টা করুন</button>`;}
    }
    const before=render;
    render=function(){
        if(screen!=='verification'){status='Pending';before();return;}
        app.innerHTML=shell(`<div class="eyebrow">মূল অ্যাডমিন</div><h1>হাসপাতালের কর্মী যাচাই</h1><p class="muted">সিদ্ধান্তের আগে হাসপাতাল ও কর্মীর তথ্য মিলিয়ে নিন।</p><label>আবেদনের অবস্থা<select id="hospital-review-filter">${['Pending','Approved','Rejected'].map(s=>`<option value="${s}" ${status===s?'selected':''}>${labels[s]}</option>`).join('')}</select></label><div id="hospital-review-list" class="grid" style="margin-top:24px"></div><p><a class="btn" href="../../admin_hospitals.php">হাসপাতালের তালিকা</a> <a class="btn" href="../../hospital_verification.php">হাসপাতাল যাচাই</a></p>`);
        const banner=document.querySelector('body>.notice');if(banner)banner.textContent='হাসপাতালের আবেদন';
        load();
    };
    app.addEventListener('click',event=>{if(event.target.closest('[data-hospital-retry]'))load();});
    app.addEventListener('change',e=>{if(e.target.id==='hospital-review-filter'){status=e.target.value;load();}});
    app.addEventListener('submit',async e=>{
        const form=e.target.closest('[data-hospital-review]');if(!form)return;
        e.preventDefault();e.stopImmediatePropagation();
        const decision=e.submitter?.value;if(!['approve','reject'].includes(decision))return;
        const buttons=[...form.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
        try{await api('hospital_application_review',{application_id:Number(form.dataset.hospitalReview),decision,note:new FormData(form).get('note')});if(form.isConnected)await load();toast('সিদ্ধান্ত সংরক্ষণ হয়েছে।');}
        catch(error){if(form.isConnected){form.querySelector('.review-error').textContent=error.message;buttons.forEach(b=>b.disabled=false);}}
    },true);
})();
