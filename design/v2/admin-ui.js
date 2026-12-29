(() => {
    if(new URLSearchParams(location.search).get('live')!=='1')return;
    const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    let token='',search='',page=1,revision=0;
    const option=document.createElement('option');
    option.value='users';
    option.textContent='Central admin · Accounts';
    picker.append(option);

    async function api(action,body,params={}){
        const response=await fetch('../../api/v1/index.php?'+new URLSearchParams({action,...params}),{
            credentials:'same-origin',method:body?'POST':'GET',
            headers:body?{'Content-Type':'application/json','X-CSRF-Token':token}:{},
            body:body?JSON.stringify(body):undefined
        });
        const data=await response.json();
        if(data.csrf_token)token=data.csrf_token;
        if(!response.ok)throw Error(data.error||'আবার চেষ্টা করুন।');
        return data;
    }

    const statusNames={Active:'সক্রিয়',Blocked:'বন্ধ',Pending:'যাচাই চলছে',Rejected:'অনুমোদন হয়নি'};
    const roleNames={admin:'মূল অ্যাডমিন',hospital:'হাসপাতাল',seeker:'রক্তগ্রহীতা',donor:'রক্তদাতা'};
    function accountRow(user){
        const id=Number(user.id);
        const verified=Number(user.email_verified)&&Number(user.phone_verified);
        const control=(operation,label)=>`<button class="btn" data-admin-account="${id}" data-operation="${operation}">${label}</button>`;
        let action='';
        if(user.is_self)action='আপনার অ্যাকাউন্ট';
        else if(user.account_status==='Active')action=control('block','অ্যাকাউন্ট বন্ধ করুন');
        else if(!verified)action='ইমেইল ও ফোন যাচাই প্রয়োজন।';
        else if(user.role==='hospital'&&user.account_status!=='Blocked')action=button('কর্মীর আবেদন দেখুন','verification');
        else action=control('activate','সক্রিয় করুন');
        return `<article class="record admin-user">
            <div class="row between"><h3>${safe(user.full_name)}</h3><span class="pill">${safe(statusNames[user.account_status])}</span></div>
            <p class="muted">${safe(user.email)} · ${safe(roleNames[user.role])}</p>
            <div class="row">${action}${user.locked_until?control('unlock','লগইনের বাধা সরান'):''}</div>
        </article>`;
    }

    async function accounts(){
        const target=document.getElementById('admin-account-results');
        if(!target)return;
        const current=++revision;
        target.textContent='খোঁজা হচ্ছে…';
        try{
            const data=await api('admin_accounts',null,{search,page});
            if(current!==revision||!target.isConnected)return;
            if(!data.data.length&&page>1){page--;return accounts();}
            target.innerHTML=(data.data.map(accountRow).join('')||'<p>কাউকে পাওয়া যায়নি। অন্য নাম বা ইমেইল দিয়ে খুঁজুন।</p>')+
                (page>1||data.has_more?`<div class="request-pages">
                    <button class="btn" data-account-page="-1" ${page===1?'disabled':''}>আগের</button>
                    <span>পৃষ্ঠা ${page}</span>
                    <button class="btn" data-account-page="1" ${data.has_more?'':'disabled'}>পরের</button>
                </div>`:'');
        }catch(error){
            if(current===revision&&target.isConnected)target.textContent=error.message;
        }
    }

    function overview(data){
        const summary=data.summary;
        const task=(route,label,count,detail)=>`<section class="card admin-task">
            <button data-go="${route}" class="admin-task-link">
                <span>${label}</span><strong>${Number(count)}</strong>
            </button>${detail}
        </section>`;
        const institutions=(data.pending_institutions||[]).map(item=>`
            <button class="admin-institution" data-admin-institution="${Number(item.id)}">
                <span>${safe(item.name)}${item.status==='Suspended'?' · স্থগিত':''}</span>
                <strong>${Number(item.pending)}</strong>
            </button>`).join('');
        const hospital=data.hospital_applications?.[0];
        return `<div class="row between"><h1>অ্যাডমিন প্যানেল</h1>
            <button class="btn" data-admin-refresh>হালনাগাদ করুন</button></div>
            <h2>যাচাই বাকি</h2>
            <div class="admin-tasks">
                ${task('verification','হাসপাতালের কর্মী',summary.hospital_pending,hospital?`<p>${safe(hospital.full_name)} · ${safe(hospital.hospital_name)}</p>`:'')}
                ${task('institutions','প্রতিষ্ঠানের সদস্য',summary.university_pending,institutions)}
                ${task('review','প্রেসক্রিপশন',summary.prescriptions_pending,'')}
            </div>
            <section class="card admin-tools">
                <button class="btn" data-go="users">সক্রিয় অ্যাকাউন্ট · ${Number(summary.active_users)}</button>
                ${button('রিপোর্ট দেখুন','reports')}
                ${button('কমিউনিটি ও সহায়তা','chat')}
            </section>`;
    }

    async function load(){
        const target=app.querySelector('.main'),view=screen;
        if(!target)return;
        target.textContent='তথ্য আসছে…';
        const banner=document.querySelector('body>.notice');
        if(banner)banner.textContent='মূল অ্যাডমিন';
        try{
            await api('session');
            if(view!==screen||!target.isConnected)return;
            if(view==='users'){
                target.innerHTML=`<h1>অ্যাকাউন্ট খুঁজুন</h1>
                    <form id="admin-account-search" class="row">
                        <input name="search" type="search" maxlength="120" placeholder="নাম বা ইমেইল" aria-label="নাম বা ইমেইল" value="${safe(search)}">
                        <button class="btn primary">খুঁজুন</button>
                    </form>
                    <section class="card" id="admin-account-results" aria-live="polite"></section>`;
                await accounts();
                return;
            }
            const data=await api('admin_overview');
            if(view===screen&&target.isConnected)target.innerHTML=overview(data);
        }catch(error){
            if(view===screen&&target.isConnected)target.innerHTML=`<p role="alert">${safe(error.message)}</p><button class="btn" data-admin-refresh>আবার চেষ্টা করুন</button>`;
        }
    }
    window.addEventListener('bloodbridge:identity',()=>{
        search='';
        page=1;
        revision++;
    });
    const before=render;
    render=function(){
        before();
        if(['admin','users'].includes(screen))load();
    };
    app.addEventListener('submit',event=>{
        if(event.target.id!=='admin-account-search')return;
        event.preventDefault();
        event.stopImmediatePropagation();
        search=event.target.elements.search.value.trim();
        page=1;
        accounts();
    },true);
    app.addEventListener('click',async event=>{
        if(event.target.closest('[data-admin-refresh]'))return load();
        const pager=event.target.closest('[data-account-page]');
        if(pager&&!pager.disabled){
            page+=Number(pager.dataset.accountPage);
            return accounts();
        }
        const control=event.target.closest('[data-admin-account]');
        if(!control||control.disabled)return;
        const operation=control.dataset.operation;
        const name=control.closest('article').querySelector('h3').textContent;
        if(operation!=='unlock'&&!confirm(name+' — '+control.textContent+'?'))return;
        control.disabled=true;
        try{
            await api('admin_account_update',{id:Number(control.dataset.adminAccount),operation});
            if(screen==='users')await accounts();
            toast('পরিবর্তন সংরক্ষণ হয়েছে।');
        }catch(error){
            toast(error.message);
            control.disabled=false;
        }
    });
})();
