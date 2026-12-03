(() => {
    if(new URLSearchParams(location.search).get('live')!=='1')return;
    const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    let token='',status='Pending',generation=0;
    async function api(action,body){
        const r=await fetch('../../api/v1/index.php?'+new URLSearchParams({action,status}),{credentials:'same-origin',method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-CSRF-Token':token}:{},body:body?JSON.stringify(body):undefined});
        const d=await r.json();if(d.csrf_token)token=d.csrf_token;if(!r.ok)throw Error(d.error||'Hospital review unavailable.');return d;
    }
    async function load(){
        const target=app.querySelector('#hospital-review-list'),current=++generation;
        target.textContent='Loading applications…';
        try{
            await api('session');const d=await api('hospital_applications');
            if(screen!=='verification'||current!==generation||!target.isConnected)return;
            target.innerHTML=d.data.length?d.data.map(a=>`<article class="card"><div class="row between"><h2>${safe(a.full_name)}</h2><span class="pill">${safe(a.status)}</span></div><p><strong>${safe(a.hospital_name)}</strong> · ${safe(a.hospital_status)}</p><p>${safe(a.designation)} · ${safe(a.department)} · Employee ID: ${safe(a.employee_id)}</p><p class="muted">${safe(a.email)} · ${safe(a.phone)}</p><p>${Number(a.email_verified)&&Number(a.phone_verified)?'Contact verification completed':'Contact verification pending — approval will not activate this account yet.'}</p>${a.status==='Pending'?`<form data-hospital-review="${Number(a.id)}"><label>Review note<textarea name="note" maxlength="500" placeholder="Record the information checked"></textarea></label><div class="row"><button class="btn primary" name="decision" value="approve" ${a.hospital_status!=='Verified'?'disabled':''}>Approve staff</button><button class="btn" name="decision" value="reject">Reject</button></div><p role="alert" class="review-error"></p></form>`:`<p class="muted">Review note: ${safe(a.review_note||'None')}</p>`}</article>`).join(''):'<section class="card"><p>No '+safe(status.toLowerCase())+' applications.</p></section>';
        }catch(e){if(current===generation&&target.isConnected)target.textContent=e.message;}
    }
    const before=render;
    render=function(){
        if(screen!=='verification'){before();return;}
        app.innerHTML=shell(`<div class="eyebrow">Central administration</div><h1>Hospital staff verification</h1><p class="muted">Check the hospital and employee information before deciding.</p><label>Application status<select id="hospital-review-filter">${['Pending','Approved','Rejected'].map(s=>`<option ${status===s?'selected':''}>${s}</option>`).join('')}</select></label><div id="hospital-review-list" class="grid" style="margin-top:24px"></div><p><a class="btn" href="../../admin_hospitals.php">Manage registered hospitals</a> <a class="btn" href="../../hospital_verification.php">Hospital verification references</a></p>`);
        const banner=document.querySelector('body>.notice');if(banner)banner.textContent='Live hospital application review · Decisions are saved to the database.';
        load();
    };
    app.addEventListener('change',e=>{if(e.target.id==='hospital-review-filter'){status=e.target.value;load();}});
    app.addEventListener('submit',async e=>{
        const form=e.target.closest('[data-hospital-review]');if(!form)return;
        e.preventDefault();e.stopImmediatePropagation();
        const decision=e.submitter?.value;if(!['approve','reject'].includes(decision))return;
        const buttons=[...form.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
        try{await api('hospital_application_review',{application_id:Number(form.dataset.hospitalReview),decision,note:new FormData(form).get('note')});await load();toast('Application '+(decision==='approve'?'approved':'rejected')+'.');}
        catch(error){if(form.isConnected){form.querySelector('.review-error').textContent=error.message;buttons.forEach(b=>b.disabled=false);}}
    },true);
})();
