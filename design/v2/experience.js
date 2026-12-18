/* Institution workspace and five-item navigation. All authorization is server-side. */
(() => {
    const live=new URLSearchParams(location.search).get('live')==='1';
    if(live){window.BloodBridgePublicDirectory=true;document.body.classList.add('connected-experience');}
    let currentUser=null,token='',institutions=[],memberships=[],publicConsent=false,selectedInstitution=0;
    window.addEventListener('bloodbridge:identity',e=>{currentUser=e.detail;selectedInstitution=0;});
    const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const icons={Home:'⌂',Requests:'♡',Create:'+',Alerts:'♧',Account:'◎',Institutions:'▥',Hospitals:'✚',Reports:'▤',Overview:'⌂',Donations:'♡',Stock:'▦'};
    nav=function(){
        const r=currentUser?.role||role;
        return r==='admin'?[['Overview','admin'],['Institutions','institutions'],['Hospitals','verification'],['Reports','reports'],['Account','account']]:r==='hospital'?[['Overview','hospital'],['Requests','details'],['Donations','screening'],['Stock','stock'],['Account','account']]:r==='donor'?[['Home',live&&currentUser?'donor':'public'],['Requests','details'],['Donations','history'],['Alerts','alerts'],['Account','account']]:[['Home',live&&currentUser?'seeker':'public'],['Requests','details'],['Create','create'],['Alerts','alerts'],['Account','account']];
    };
    for(const [id,label]of [['account','22 · Account & university'],['institutions','23 · Institution management']]){const o=document.createElement('option');o.value=id;o.textContent=label;picker.append(o);}
    async function api(action,body,params={}){
        if(new URLSearchParams(location.search).get('demo')==='1'&&!body){
            if(action==='locations')return {data:window.BloodBridgeDemoHome.locations};
            if(action==='institutions')return {data:window.BloodBridgeDemoHome.institutions};
            if(action==='public_directory')return window.BloodBridgeDemoSearch(params);
        }
        const r=await fetch('../../api/v1/index.php?'+new URLSearchParams({action,...params}),{credentials:'same-origin',method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-CSRF-Token':token}:{},body:body?JSON.stringify(body):undefined});const d=await r.json();if(!r.ok)throw Error(d.error||'Unable to complete this action.');if(d.csrf_token)token=d.csrf_token;return d;
    }
    async function identity(){await api('session');currentUser=(await api('me')).user;const notice=document.querySelector('body>.notice');if(notice&&['account','institutions'].includes(screen))notice.textContent='Signed in as '+currentUser.name+' · Live account and university records';return currentUser;}
    function decorate(){
        if(live)app.querySelectorAll('[data-go="register"]').forEach(node=>{const a=document.createElement('a');a.href='../../register.php';a.className=node.className;a.textContent=node.textContent||'Create account';node.replaceWith(a);});
        if(screen==='public'&&!app.querySelector('.bottom')){const bottom=document.createElement('nav');bottom.className='bottom';bottom.setAttribute('aria-label','Main navigation');bottom.innerHTML=nav().map(([n,s])=>`<button data-go="${s}" class="${s===screen?'active':''}">${n}</button>`).join('');app.append(bottom);}
        if(live){const badge=app.querySelector('.top small');if(badge)badge.textContent=currentUser?currentUser.name+' · '+currentUser.role:'BloodBridge community';}
        app.querySelectorAll('.bottom button,.side>button[data-go]').forEach(b=>{if(b.dataset.iconReady||b.querySelector('.nav-icon'))return;b.dataset.iconReady='1';const text=b.textContent.trim();const icon=document.createElement('span');icon.className='nav-icon';icon.setAttribute('aria-hidden','true');icon.textContent=icons[text]||'·';b.prepend(icon);if(b.dataset.go===screen)b.setAttribute('aria-current','page');});
        const publicNav=app.querySelector('.public-nav');if(publicNav&&!publicNav.querySelector('[data-go="account"]')){const b=document.createElement('button');b.dataset.go='account';b.textContent='My university';publicNav.append(b);}
        if(screen==='login'){
            const select=document.getElementById('role');if(select&&!select.querySelector('[value="student"]')){
                select.options[0].textContent='General user / blood seeker';select.options[1].textContent='Blood donor';
                for(const [value,text]of [['student','University student'],['university-admin','University administrator']]){const o=document.createElement('option');o.value=value;o.textContent=text;select.append(o);}
            }
            const heading=app.querySelector('.login-form h1');if(heading)heading.textContent='One account. A community of care.';
            if(live){const hint=app.querySelector('.login-form .footer-note');if(hint)hint.textContent='Use your registered account. University access is assigned after membership verification.';const select=document.getElementById('role');if(select?.parentElement?.firstChild?.nodeType===3)select.parentElement.firstChild.textContent='Account type';}
            const registration=app.querySelector('[data-go="register"]');if(live&&registration){registration.removeAttribute('data-go');registration.href='../../register.php';registration.textContent='Create your account';}
        }
    }
    function workspaceIntro(title){app.innerHTML=shell(`<div class="eyebrow">Your BloodBridge network</div><h1>${title}</h1><div id="institution-content" aria-live="polite">Loading your workspace…</div>`);return document.getElementById('institution-content');}
    async function account(){
        const target=workspaceIntro('Everyone belongs here.');
        try{
            await identity();const [orgs,aff]=await Promise.all([api('institutions'),api('affiliations')]);if(screen!=='account')return;
            institutions=orgs.data;memberships=aff.data;publicConsent=aff.public_listing;
            target.innerHTML=`<section class="card"><div class="row between"><div><h2>${safe(currentUser.name)}</h2><p class="muted">${safe(currentUser.role)} · ${safe(currentUser.blood_group||'Hospital / administration')}</p></div><button class="btn" id="account-signout">Sign out</button></div>${['donor','seeker'].includes(currentUser.role)?`<label class="check"><input type="checkbox" id="public-consent" ${publicConsent?'checked':''}>Show my donor profile on the public homepage</label><p class="small muted">Shares your name, blood group, approximate area and approved institution. Your phone, student reference and health reports remain private.</p>`:''}</section><div class="grid"><section class="card"><h2>My institution</h2>${memberships.length?memberships.map(m=>`<article class="record"><h3>${safe(m.name)}</h3><span class="pill">${safe(m.member_role)} · ${safe(m.status)}</span>${Number(m.has_student_card)?`<p><a class="btn" href="../../student_card.php?membership_id=${Number(m.id)}" target="_blank" rel="noopener">My student ID card</a></p>`:''}${m.member_role==='Administrator'&&m.status==='Approved'?'<button class="btn" data-go="institutions">Manage institution</button>':''}</article>`).join(''):'<p class="muted">You’re a general user. University membership is optional.</p>'}${['donor','seeker'].includes(currentUser.role)?`<form id="join-institution"><label>University / organization<select name="institution_id" required><option value="">Choose an institution</option>${institutions.map(i=>`<option value="${i.id}">${safe(i.name)}</option>`).join('')}</select></label><label>Student / membership reference<input name="reference" required minlength="2" maxlength="120"></label><button class="btn primary" ${institutions.length?'':'disabled'}>Request membership</button><p class="footer-note">A reviewer must verify your membership. This does not grant admin access.</p></form>`:''}</section><section class="card"><h2>Everything in one place</h2><div class="account-links">${[['Donation history','history'],['Health records','health'],['Clubs & campaigns','community'],['Notifications','alerts'],['Nearby donors','nearby'],['Map location sharing','location'],['Institution management','institutions']].map(([n,s])=>button(n,s)).join('')}<a class="btn" href="../../install.php">Install web app</a></div></section></div>`;decorate();
            const approved=memberships.filter(m=>m.status==='Approved'&&m.institution_status==='Active');
            if(['donor','seeker'].includes(currentUser.role)){
                const prefs=(await api('contact_preferences')).preferences;if(screen!=='account')return;
                target.insertAdjacentHTML('beforeend',`<section class="card"><h2>How people can contact me</h2><form id="contact-settings"><label class="check"><input name="contact_public" type="checkbox" ${Number(prefs.contact_public)?'checked':''}>Show my registered mobile number publicly for blood requests</label><label class="check"><input name="whatsapp_enabled" type="checkbox" ${Number(prefs.whatsapp_enabled)?'checked':''}>My registered number uses WhatsApp</label><p class="small muted">Public donor listing must also be enabled. Visitors can open SMS, or WhatsApp when enabled. Messages are sent only by the person composing them.</p><button class="btn primary">Save contact options</button><p class="footer-note">Only enable public contact if you agree to visitors seeing your number.</p></form></section>`);
            }
            if(approved.length)target.insertAdjacentHTML('beforeend',`<section class="card"><h2>My university clubs</h2><div class="row">${approved.map(m=>`<button class="btn" data-university-clubs="${m.institution_id}">${safe(m.name)}</button>`).join('')}</div><div id="university-club-results"></div></section>`);
        }catch(e){target.innerHTML=`<p>${safe(e.message)}</p><button class="btn primary" data-go="login">Sign in</button>`;}
    }
    async function institutionView(){
        const target=workspaceIntro('Your institution, connected.');
        try{
            await identity();const [orgs,aff]=await Promise.all([api(currentUser.role==='admin'?'institution_registry':'institutions'),api('affiliations')]);if(screen!=='institutions')return;
            institutions=orgs.data;memberships=aff.data;
            const permitted=currentUser.role==='admin'?institutions:institutions.filter(i=>memberships.some(m=>Number(m.institution_id)===Number(i.id)&&m.member_role==='Administrator'&&m.status==='Approved'));
            target.innerHTML=`${currentUser.role==='admin'?`<section class="card"><h2>Register a verified institution</h2><form id="create-institution" class="fields"><label>Institution name<input name="name" minlength="3" maxlength="160" required></label><label>Type<select name="kind"><option>University</option><option>Organization</option></select></label><label>Verification reference<input name="reference" maxlength="255" required></label><div class="row"><button class="btn primary">Create institution</button></div></form></section>`:''}<section class="card"><h2>Manage members</h2><label>Institution<select id="institution-select"><option value="">Choose an institution</option>${permitted.map(i=>`<option value="${i.id}" ${Number(i.id)===selectedInstitution?'selected':''}>${safe(i.name)}</option>`).join('')}</select></label>${permitted.length?'':'<p class="muted">No institution admin access assigned. Central admin must verify and assign your account.</p>'}<div id="member-list"></div></section>${currentUser.role==='admin'?`<section class="card"><h2>Assign university administrator</h2><form id="assign-institution-admin"><label>Institution<select name="institution_id" required><option value="">Choose an institution</option>${institutions.map(i=>`<option value="${i.id}">${safe(i.name)}</option>`).join('')}</select></label><label>Existing personal account email<input type="email" name="email" required></label><button class="btn primary">Assign administrator</button><p class="footer-note">This grants institution management access to this account.</p></form></section>`:''}`;
            if(currentUser.role==='admin')target.insertAdjacentHTML('beforeend',`<section class="card"><h2>Institution access control</h2><form id="institution-status"><label>Institution<select name="institution_id" required><option value="">Choose an institution</option>${institutions.map(i=>`<option value="${i.id}">${safe(i.name)} · ${safe(i.status)}</option>`).join('')}</select></label><label>Status<select name="status"><option>Active</option><option>Suspended</option></select></label><label>Reason<input name="note" required maxlength="500"></label><button class="btn">Save institution status</button><p class="footer-note">Suspension disables delegated university administration and public affiliation display.</p></form></section>`);
            if(selectedInstitution&&permitted.some(i=>Number(i.id)===selectedInstitution))await memberList();decorate();
            if(currentUser.role==='admin'){
                const choices=await api('club_choices');if(screen!=='institutions')return;
                target.insertAdjacentHTML('beforeend',`<section class="card"><h2>Connect a university club</h2><form id="link-institution-club"><label>Institution<select name="institution_id" required><option value="">Choose an institution</option>${institutions.filter(i=>i.status==='Active').map(i=>`<option value="${i.id}">${safe(i.name)}</option>`).join('')}</select></label><label>Approved club<select name="club_id" required><option value="">Choose a club</option>${choices.data.map(c=>`<option value="${c.id}">${safe(c.name)}</option>`).join('')}</select></label><button class="btn">Link club</button></form></section>`);
            }
        }catch(e){target.textContent=e.message;}
    }
    async function memberList(){
        const target=document.getElementById('member-list');if(!target)return;target.textContent='Loading members…';
        try{const d=await api('institution_members',null,{institution_id:selectedInstitution});if(screen!=='institutions')return;
            target.innerHTML=d.data.length?d.data.map(m=>`<article class="record"><h3>${safe(m.full_name)}</h3><p class="small muted">${safe(m.member_role)} · ${safe(m.status)} · Reference: ${safe(m.student_reference||'Assigned by central admin')}</p>${Number(m.has_student_card)?`<p><a class="btn" href="../../student_card.php?membership_id=${Number(m.id)}" target="_blank" rel="noopener">View student ID card</a></p>`:''}${m.can_review?`<form class="member-review"><input type="hidden" name="membership_id" value="${m.id}"><label>Decision<select name="decision"><option>Approved</option><option>Rejected</option></select></label><label>Review reason<input name="note" required maxlength="500"></label><button class="btn">Save decision</button></form>`:'<p class="small muted">Administrator access is managed by Main Admin. You cannot review your own membership.</p>'}</article>`).join(''):'<p>No membership requests yet.</p>';
        }catch(e){target.textContent=e.message;}
    }
    let publicQuery=0,publicPage=1;
    async function publicDirectory(reset=true){
        if(reset)publicPage=1;
        const query=++publicQuery;
        const target=document.getElementById('directory'),form=document.getElementById('public-search');if(!target||!form)return;
        const data=new FormData(form);target.textContent='Searching the community…';
        try{
            const response=await api('public_directory',null,{page:publicPage,blood_group:publicGroup,division:data.get('division')||'',district:data.get('district')||'',upazila:data.get('upazila')||'',locality:data.get('locality')||'',institution_id:data.get('institution_id')||'',available:document.getElementById('public-available').checked?'1':'0'});
            if(screen!=='public'||query!==publicQuery)return;
            const status=document.querySelector('#find-blood>.row>.small');if(status)status.textContent='Public donor directory · Live database';
            target.innerHTML=`<div class="directory-heading"><h2>Our donor community</h2><p class="muted">General users & verified institution members · ${response.data.length} ${response.data.length===1?'result':'results'}</p></div><div class="donor-grid">${response.data.map(d=>`<article class="card donor-profile"><div class="donor-identity"><div class="portrait">${safe(d.name.charAt(0))}</div><div><h3>${safe(d.name)}</h3><span class="pill">${safe(d.status)}</span></div></div><div class="blood-medallion"><strong>${safe(d.blood_group)}</strong><span>Blood group</span></div><div class="profile-fact"><span class="fact-icon">▥</span><div><small>Community</small><strong>${d.affiliations.length?d.affiliations.map(i=>safe(i.name)+' · '+safe(i.member_role)).join('<br>'):'General user'}</strong></div></div><div class="profile-fact"><span class="fact-icon">⌖</span><div><small>Approximate area</small><strong>${safe(d.location)}</strong></div></div><button class="btn primary" data-go="create">Request blood</button></article>`).join('')}</div>${response.data.length?'':'<section class="card"><h3>No public donors match this search.</h3><p>Try a different area or group. Donors can enable public listing from Account.</p></section>'}`;
            target.querySelectorAll('.donor-profile').forEach((card,i)=>{if(window.BloodBridgeContact)card.insertAdjacentHTML('beforeend',window.BloodBridgeContact(response.data[i]));});
            target.insertAdjacentHTML('beforeend',`<div class="row between" style="margin-top:24px"><button class="btn" id="public-previous" ${publicPage>1?'':'disabled'}>Previous</button><span class="small muted">Page ${publicPage}</span><button class="btn" id="public-next" ${response.has_more?'':'disabled'}>Next</button></div>`);
        }catch(e){target.textContent=e.message;}
    }
    let directoryLoad=0;
    async function publicFilters(){
        const own=++directoryLoad;const form=document.getElementById('public-search');if(!form)return;
        try{
            const [locations,orgs]=await Promise.all([api('locations'),api('institutions')]);if(screen!=='public'||own!==directoryLoad)return;
            const filters=form.querySelector('.public-filters');const blood=form.querySelector('#public-group');
            filters.innerHTML='';const bloodLabel=document.createElement('label');bloodLabel.textContent='Blood group';bloodLabel.append(blood);filters.append(bloodLabel);
            const make=(name,label,values)=>{const l=document.createElement('label');l.textContent=label;const s=document.createElement('select');s.name=name;s.innerHTML='<option value="">All '+label.toLowerCase()+'</option>'+values.map(v=>`<option>${safe(v)}</option>`).join('');l.append(s);filters.append(l);return s;};
            const div=make('division','Divisions',Object.keys(locations.data)),dist=make('district','Districts',[]),area=make('upazila','Upazilas / areas',[]);
            const fill=(s,values)=>s.innerHTML='<option value="">All areas</option>'+values.map(v=>`<option>${safe(v)}</option>`).join('');
            div.onchange=()=>{fill(dist,Object.keys(locations.data[div.value]||{}));fill(area,[]);};dist.onchange=()=>fill(area,locations.data[div.value]?.[dist.value]||[]);
            const inst=make('institution_id','Institutions',[]);inst.innerHTML='<option value="">General & all institutions</option>'+orgs.data.map(i=>`<option value="${i.id}">${safe(i.name)}</option>`).join('');
            const l=document.createElement('label');l.textContent='Local area / landmark';const input=document.createElement('input');input.name='locality';input.placeholder='Optional area keyword';input.maxLength=100;l.append(input);filters.append(l);
            const button=document.createElement('button');button.className='btn primary';button.textContent='Search donors';filters.append(button);
            const districtOptions=()=>{dist.innerHTML='<option value="">Anywhere in Bangladesh</option>';for(const [division,districts]of Object.entries(locations.data))for(const district of Object.keys(districts)){const o=document.createElement('option');o.value=district;o.textContent=district;o.dataset.division=division;dist.append(o);}};
            districtOptions();dist.parentElement.firstChild.textContent='District / জেলা';
            dist.onchange=()=>{div.value=dist.selectedOptions[0]?.dataset.division||div.value; if(!dist.value)div.value='';fill(area,locations.data[div.value]?.[dist.value]||[]);};
            div.onchange=()=>{const selected=div.value;districtOptions();if(selected)[...dist.options].filter(o=>o.value&&o.dataset.division!==selected).forEach(o=>o.remove());fill(area,[]);};
            const more=document.createElement('details');more.className='more-search';const summary=document.createElement('summary');summary.textContent='More filters / আরও filter';more.append(summary);const extra=document.createElement('div');extra.className='fields';[div,area,inst].forEach(s=>extra.append(s.parentElement));extra.append(l);more.append(extra);filters.append(more);
            await publicDirectory();
        }catch(e){document.getElementById('directory').textContent=e.message;}
    }
    const before=render;
    render=function(){
        if(screen==='account'){account();decorate();return;}
        if(screen==='institutions'){institutionView();decorate();return;}
        before();decorate();if(live&&screen==='public')publicFilters();
    };
    app.addEventListener('submit',async e=>{
        const f=e.target;
        if(f.id==='contact-settings'){e.preventDefault();e.stopImmediatePropagation();const b=f.querySelector('button');b.disabled=true;try{await api('contact_consent',{contact_public:f.elements.contact_public.checked,whatsapp_enabled:f.elements.whatsapp_enabled.checked});toast('Contact preferences saved.');}catch(error){toast(error.message);}finally{b.disabled=false;}return;}
        if(live&&f.id==='public-search'){e.preventDefault();e.stopImmediatePropagation();publicGroup=document.getElementById('public-group').value;await publicDirectory();return;}
        const actions={'join-institution':'institution_join','create-institution':'institution_create','assign-institution-admin':'institution_admin_assign','institution-status':'institution_status','link-institution-club':'institution_club_link'};
        if(!actions[f.id]&&!f.classList.contains('member-review'))return;
        e.preventDefault();e.stopImmediatePropagation();const b=f.querySelector('button');b.disabled=true;
        try{await api(actions[f.id]||'institution_review',Object.fromEntries(new FormData(f)));toast('Saved successfully.');if(screen==='account')await account();else await institutionView();}catch(error){toast(error.message);b.disabled=false;}
    },true);
    app.addEventListener('change',async e=>{
        if(e.target.id==='institution-select'){selectedInstitution=Number(e.target.value);await memberList();}
        if(e.target.id==='public-consent'){const enabled=e.target.checked;e.target.disabled=true;try{await api('directory_consent',{enabled});publicConsent=enabled;toast(enabled?'Your profile is now publicly listed.':'Your profile is no longer publicly listed.');}catch(error){e.target.checked=!enabled;toast(error.message);}finally{e.target.disabled=false;}}
    });
    app.addEventListener('click',async e=>{
        if(e.target.id==='public-next'||e.target.id==='public-previous'){publicPage=Math.max(1,publicPage+(e.target.id==='public-next'?1:-1));await publicDirectory(false);return;}
        const club=e.target.closest('[data-university-clubs]');if(club){try{const d=await api('institution_clubs',null,{institution_id:club.dataset.universityClubs});const target=document.getElementById('university-club-results');if(target)target.innerHTML=d.data.length?d.data.map(c=>`<article class="record"><h3>${safe(c.name)}</h3><a class="btn" href="../../clubs.php?id=${Number(c.id)}">Open club & campaigns</a></article>`).join(''):'<p>No club linked yet. Central admin can connect an approved club.</p>';}catch(error){toast(error.message);}return;}
        if(live&&e.target.closest('[data-blood-filter]')){e.preventDefault();e.stopImmediatePropagation();publicGroup=e.target.closest('[data-blood-filter]').dataset.bloodFilter;const select=document.getElementById('public-group');if(select)select.value=publicGroup;app.querySelectorAll('[data-blood-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.bloodFilter===publicGroup)));await publicDirectory();}
        if(e.target.id==='account-signout'){try{await api('logout',{});location.href='?live=1';}catch(error){toast(error.message);}}
    },true);
    if(live){api('session').then(()=>api('me')).then(d=>{currentUser=d.user;render();}).catch(()=>render());}else render();
})();
