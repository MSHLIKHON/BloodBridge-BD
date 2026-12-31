/* Institution workspace and five-item navigation. All authorization is server-side. */
(() => {
    const live=new URLSearchParams(location.search).get('live')==='1';
    if(live){window.BloodBridgePublicDirectory=true;document.body.classList.add('connected-experience');}
    let currentUser=null,token='',institutions=[],memberships=[],publicConsent=false,selectedInstitution=0;
    let workspaceRevision=0,memberRevision=0,clubRevision=0,identityRevision=0,memberStatus='Pending',memberPage=1;
    window.addEventListener('bloodbridge:identity',e=>{identityRevision++;workspaceRevision++;memberRevision++;clubRevision++;currentUser=e.detail;selectedInstitution=0;memberStatus='Pending';memberPage=1;});
    const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const icons={Home:'⌂',Requests:'♡',Create:'+',Alerts:'♧',Account:'◎',Institutions:'▥',Hospitals:'✚',Reports:'▤',Overview:'⌂',Donations:'♡',Stock:'▦'};
    nav=function(){
        const r=currentUser?.role||role;
        if(screen==='public')return currentUser?[['হোম','public'],['আমার কাজ',r==='admin'?'admin':r==='hospital'?'hospital':currentUser.university_admin?'institutions':r==='donor'?'donor':'seeker'],['কমিউনিটি','chat'],['অ্যাকাউন্ট','account']]:[['হোম','public'],['কমিউনিটি','chat'],['প্রবেশ করুন','login']];
        if(live&&['health','history','alerts'].includes(screen)&&['donor','seeker'].includes(r)){
            const home=currentUser?.university_admin?'institutions':r;
            return [['হোম',home],['অনুরোধ','details'],[r==='donor'?'ইতিহাস':'রক্ত চাই',r==='donor'?'history':'create'],['নোটিফিকেশন','alerts'],['অ্যাকাউন্ট','account']];
        }
        return r==='admin'?[['সারাংশ','admin'],['অ্যাকাউন্ট','users'],['প্রতিষ্ঠান','institutions'],['হাসপাতাল','verification'],['আমার তথ্য','account']]:r==='hospital'?[['Overview','hospital'],['Requests','details'],['Donations','screening'],['Stock','stock'],['Account','account']]:currentUser?.university_admin?[['Overview','institutions'],['Requests','details'],['Community','community'],['নোটিফিকেশন','alerts'],['Account','account']]:r==='donor'?[['Home',live&&currentUser?'donor':'public'],['Requests','details'],['ইতিহাস','history'],['নোটিফিকেশন','alerts'],['Account','account']]:[['Home',live&&currentUser?'seeker':'public'],['Requests','details'],['Create','create'],['নোটিফিকেশন','alerts'],['Account','account']];
    };
    for(const [id,label]of [['account','22 · Account & university'],['institutions','23 · Institution management']]){const o=document.createElement('option');o.value=id;o.textContent=label;picker.append(o);}
    async function api(action,body,params={}){
        if(new URLSearchParams(location.search).get('demo')==='1'&&!body){
            if(action==='locations')return {data:window.BloodBridgeDemoHome.locations};
            if(action==='institutions')return {data:window.BloodBridgeDemoHome.institutions};
            if(action==='public_directory')return window.BloodBridgeDemoSearch(params);
        }
        const r=await fetch('../../api/v1/index.php?'+new URLSearchParams({action,...params}),{credentials:'same-origin',method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-CSRF-Token':token}:{},body:body?JSON.stringify(body):undefined});const d=await r.json();if(!r.ok){const error=Error(d.error||'Unable to complete this action.');error.status=r.status;throw error;}if(d.csrf_token)token=d.csrf_token;return d;
    }
    async function identity(){const own=identityRevision;await api('session');const d=await api('me');if(own!==identityRevision)throw Error('Account changed. Open this screen again.');currentUser=d.user;const notice=document.querySelector('body>.notice');if(notice&&['account','institutions'].includes(screen))notice.textContent='Signed in as '+currentUser.name+' · Live account and university records';return currentUser;}

    function decorate(){
        if(live)app.querySelectorAll('[data-go="register"]').forEach(node=>{const a=document.createElement('a');a.href='../../register.php';a.className=node.className;a.textContent=node.textContent||'Create account';node.replaceWith(a);});
        if(screen==='public'&&!app.querySelector('.bottom')){const bottom=document.createElement('nav');bottom.className='bottom';bottom.setAttribute('aria-label','Main navigation');bottom.innerHTML=nav().map(([n,s])=>`<button data-go="${s}" class="${s===screen?'active':''}">${n}</button>`).join('');app.append(bottom);}
        if(live){const badge=app.querySelector('.top small');if(badge)badge.textContent=currentUser?currentUser.name+' · '+currentUser.role:'BloodBridge community';}
        app.querySelectorAll('.bottom button,.side>button[data-go]').forEach(b=>{if(b.dataset.iconReady||b.querySelector('.nav-icon'))return;b.dataset.iconReady='1';const text=b.textContent.trim();const icon=document.createElement('span');icon.className='nav-icon';icon.setAttribute('aria-hidden','true');icon.textContent=icons[text]||'·';b.prepend(icon);if(b.dataset.go===screen)b.setAttribute('aria-current','page');});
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
    function workspaceIntro(title){app.innerHTML=shell(`<div class="eyebrow">Your BloodBridge network</div><h1>${title}</h1><div id="institution-content" aria-live="polite">তথ্য আসছে…</div>`);return document.getElementById('institution-content');}
    const workspaceCurrent=(view,version,target)=>screen===view&&version===workspaceRevision&&target.isConnected;
    const stateLabel=status=>({Pending:'যাচাই চলছে',Approved:'অনুমোদিত',Rejected:'অনুমোদন হয়নি'}[status]||status);
    function membershipCard(m){
        const active=m.institution_status==='Active',approved=m.status==='Approved'&&active;
        const hint=!active?'প্রতিষ্ঠানের কার্যক্রম আপাতত বন্ধ। বিশ্ববিদ্যালয়ের দায়িত্বপ্রাপ্ত ব্যক্তির সঙ্গে যোগাযোগ করুন।':m.status==='Pending'?'আবেদন জমা হয়েছে। বিশ্ববিদ্যালয়ের দায়িত্বপ্রাপ্ত ব্যক্তি আপনার তথ্য যাচাই করবেন।':m.status==='Rejected'?'নিচের কারণ দেখুন। তথ্য সংশোধনের জন্য বিশ্ববিদ্যালয়ের দায়িত্বপ্রাপ্ত ব্যক্তির সঙ্গে যোগাযোগ করুন।':m.member_role==='Administrator'?'এই বিশ্ববিদ্যালয়ের সদস্যদের আবেদন যাচাই করতে পারবেন।':'সদস্যপদ চালু আছে। নিচে বিশ্ববিদ্যালয়ের club ও campaign দেখুন।';
        return `<article class="record university-membership"><div class="row between"><h3>${safe(m.name)}</h3><span class="pill">${!active?'কার্যক্রম বন্ধ':safe(stateLabel(m.status))}</span></div><p class="small muted">${safe(m.member_role)}${m.student_reference?' · ID: '+safe(m.student_reference):''}</p><p>${hint}</p>${m.review_note?`<p class="membership-review-note"><strong>যাচাইকারীর মন্তব্য:</strong> ${safe(m.review_note)}</p>`:''}<div class="row">${Number(m.has_student_card)?`<a class="btn" href="../../student_card.php?membership_id=${Number(m.id)}" target="_blank" rel="noopener">আমার ID card</a>`:''}${approved&&m.member_role==='Administrator'?'<button class="btn primary" data-go="institutions">সদস্যদের আবেদন দেখুন</button>':''}${approved?`<button class="btn" data-university-clubs="${Number(m.institution_id)}">Club ও campaign</button>`:''}</div></article>`;
    }
    function accountLinks(){
        const personal=['donor','seeker'].includes(currentUser.role);
        const links=personal?[['রক্তদানের ইতিহাস','history'],['রক্তদানের প্রস্তুতি','health'],['Club ও campaign','community'],['নোটিফিকেশন','alerts'],['কাছের রক্তদাতা','nearby'],['Location sharing','location']]:currentUser.role==='hospital'?[['Donor appointments','screening'],['Blood reservations','reservations'],['Blood stock','stock'],['Prescription review','review'],['নোটিফিকেশন','alerts']]:[['নোটিফিকেশন','alerts'],['রিপোর্ট','reports'],['কমিউনিটি ও সহায়তা','chat']];
        return links.map(([n,s])=>button(n,s)).join('');
    }
    async function account(){
        const own=++workspaceRevision,target=workspaceIntro('আমার অ্যাকাউন্ট');
        try{
            await identity();if(!workspaceCurrent('account',own,target))return;
            const [orgs,aff]=await Promise.all([api('institutions'),api('affiliations')]);if(!workspaceCurrent('account',own,target))return;
            institutions=orgs.data;memberships=aff.data;publicConsent=aff.public_listing;
            const personal=['donor','seeker'].includes(currentUser.role),joinable=institutions.filter(i=>!memberships.some(m=>Number(m.institution_id)===Number(i.id)));
            target.innerHTML=`<section class="card" data-disclosure="1"><div class="row between"><div><h2>${safe(currentUser.name)}</h2><p class="muted">${safe(currentUser.blood_group||'')} · ${safe(currentUser.role)}</p></div><button class="btn" id="account-signout">Sign out</button></div></section>${personal?`<section class="card university-memberships" data-disclosure="1"><h2>আমার বিশ্ববিদ্যালয় / প্রতিষ্ঠান</h2>${memberships.length?memberships.map(membershipCard).join(''):'<p>আপনি সাধারণ ব্যবহারকারী। রক্ত চাইতে বা দিতে বিশ্ববিদ্যালয়ের সদস্য হওয়া লাগবে না।</p>'}${joinable.length?`<details class="university-join"><summary>নতুন বিশ্ববিদ্যালয় / প্রতিষ্ঠানে যোগ দিন</summary><form id="join-institution" class="disclosure-content"><label>প্রতিষ্ঠান<select name="institution_id" required><option value="">বেছে নিন</option>${joinable.map(i=>`<option value="${Number(i.id)}">${safe(i.name)}</option>`).join('')}</select></label><label>Student ID / membership reference<input name="reference" required minlength="2" maxlength="120"></label><button class="btn primary">আবেদন জমা দিন</button><p class="small muted">সদস্যপদ যাচাইয়ের পরে চালু হবে। এই আবেদন admin access দেয় না।</p><p class="workspace-error" role="alert"></p></form></details>`:''}</section>`:''}<section class="card"><h2>Everything in one place</h2><div class="account-links">${accountLinks()}<a class="btn" href="../../install.php">Install web app</a></div></section>`;decorate();
            const approved=memberships.filter(m=>m.status==='Approved'&&m.institution_status==='Active');
            if(personal){
                target.insertAdjacentHTML('beforeend',`<section class="card" data-disclosure="1"><details><summary>আমার তথ্য কে দেখবেন?</summary><div class="disclosure-content"><label class="check"><input type="checkbox" id="public-consent" ${publicConsent?'checked':''}>Home-এ আমার donor profile দেখান</label><p class="small muted">নাম, রক্তের group, এলাকা ও অনুমোদিত প্রতিষ্ঠান দেখা যাবে। Student ID, ID card ও health report প্রকাশ করা হবে না। ফোন নম্বরের জন্য নিচে আলাদা অনুমতি দিন।</p><div id="contact-options"><p>Contact options আসছে…</p></div></div></details></section>`);
                try{const prefs=(await api('contact_preferences')).preferences;if(!workspaceCurrent('account',own,target))return;
                    target.querySelector('#contact-options').innerHTML=`<form id="contact-settings"><label class="check"><input name="contact_public" type="checkbox" ${Number(prefs.contact_public)?'checked':''}>রক্তের অনুরোধের জন্য আমার মোবাইল নম্বর প্রকাশ করুন</label><label class="check"><input name="whatsapp_enabled" type="checkbox" ${Number(prefs.whatsapp_enabled)?'checked':''}>এই নম্বরে WhatsApp আছে</label><p class="small muted">নম্বর দেখাতে Home-এর donor profile-ও চালু থাকতে হবে।</p><button class="btn primary">পছন্দ সংরক্ষণ করুন</button><p class="workspace-error" role="alert"></p></form>`;
                }catch(error){if(workspaceCurrent('account',own,target))target.querySelector('#contact-options').innerHTML=`<p role="alert">${safe(error.message)}</p><button class="btn" type="button" data-workspace-retry="account">আবার চেষ্টা করুন</button>`;}
            }
            if(!workspaceCurrent('account',own,target))return;
            if(approved.length){target.insertAdjacentHTML('beforeend',`<section class="card" data-disclosure="1"><h2>বিশ্ববিদ্যালয়ের club ও campaign</h2><div class="row">${approved.map(m=>`<button class="btn" data-university-clubs="${Number(m.institution_id)}">${safe(m.name)}</button>`).join('')}</div><div id="university-club-results" aria-live="polite"></div></section>`);if(approved.length===1)await universityClubs(Number(approved[0].institution_id));}
        }catch(e){if(workspaceCurrent('account',own,target))target.innerHTML=`<section class="card"><p role="alert">${safe(e.message)}</p><button class="btn" type="button" data-workspace-retry="account">আবার চেষ্টা করুন</button><button class="btn" data-go="login">Sign in</button></section>`;}
    }
    const adminSection=(title,content)=>`<section class="card" data-disclosure="1"><details><summary>${title}</summary><div class="disclosure-content">${content}</div></details></section>`;
    async function institutionView(){
        const own=++workspaceRevision,target=workspaceIntro('প্রতিষ্ঠানের সদস্য যাচাই');
        try{
            await identity();if(!workspaceCurrent('institutions',own,target))return;
            const [orgs,aff]=await Promise.all([api(currentUser.role==='admin'?'institution_registry':'institutions'),api('affiliations')]);if(!workspaceCurrent('institutions',own,target))return;
            institutions=orgs.data;memberships=aff.data;
            const permitted=currentUser.role==='admin'?institutions:institutions.filter(i=>memberships.some(m=>Number(m.institution_id)===Number(i.id)&&m.member_role==='Administrator'&&m.status==='Approved'&&m.institution_status==='Active'));
            if(!permitted.some(i=>Number(i.id)===selectedInstitution))selectedInstitution=permitted.length===1?Number(permitted[0].id):0;
            target.innerHTML=`<p class="muted">প্রতিষ্ঠান বেছে নিন → আবেদন ও ID card দেখুন → কারণ লিখে সিদ্ধান্ত দিন।</p><section class="card university-review-desk" data-disclosure="1"><h2>সদস্যদের আবেদন</h2><label>প্রতিষ্ঠান<select id="institution-select"><option value="">বেছে নিন</option>${permitted.map(i=>`<option value="${Number(i.id)}" ${Number(i.id)===selectedInstitution?'selected':''}>${safe(i.name)}</option>`).join('')}</select></label>${permitted.length?'':'<p>এই অ্যাকাউন্টে institution admin access নেই। Main Admin-এর অনুমোদন প্রয়োজন।</p>'}<div id="member-list" aria-live="polite"></div></section>`;
            if(currentUser.role==='admin'){
                const options=institutions.map(i=>`<option value="${Number(i.id)}">${safe(i.name)}</option>`).join('');
                target.insertAdjacentHTML('beforeend',adminSection('Register an institution',`<form id="create-institution" class="fields"><label>Institution name<input name="name" minlength="3" maxlength="160" required></label><label>Type<select name="kind"><option>University</option><option>Organization</option></select></label><label>Verification reference<input name="reference" maxlength="255" required></label><button class="btn primary">Create institution</button><p class="workspace-error" role="alert"></p></form>`)+adminSection('Assign university administrator',`<form id="assign-institution-admin"><label>Institution<select name="institution_id" required><option value="">Choose an institution</option>${options}</select></label><label>Existing personal account email<input type="email" name="email" required></label><button class="btn primary">Assign administrator</button><p class="small muted">This grants management access for this institution.</p><p class="workspace-error" role="alert"></p></form>`)+adminSection('Institution access control',`<form id="institution-status"><label>Institution<select name="institution_id" required><option value="">Choose an institution</option>${institutions.map(i=>`<option value="${Number(i.id)}">${safe(i.name)} · ${safe(i.status)}</option>`).join('')}</select></label><label>Status<select name="status"><option>Active</option><option>Suspended</option></select></label><label>Reason<input name="note" required maxlength="500"></label><button class="btn">Save institution status</button><p class="small muted">Suspension disables delegated university administration and public affiliation display.</p><p class="workspace-error" role="alert"></p></form>`));
            }
            if(selectedInstitution)await memberList();else target.querySelector('#member-list').textContent=permitted.length?'সদস্যদের আবেদন দেখতে প্রতিষ্ঠান বেছে নিন।':'';
            if(!workspaceCurrent('institutions',own,target))return;decorate();
            if(currentUser.role==='admin'){
                const choices=await api('club_choices');if(!workspaceCurrent('institutions',own,target))return;
                target.insertAdjacentHTML('beforeend',adminSection('Connect a university club',`<form id="link-institution-club"><label>Institution<select name="institution_id" required><option value="">Choose an institution</option>${institutions.filter(i=>i.status==='Active').map(i=>`<option value="${Number(i.id)}">${safe(i.name)}</option>`).join('')}</select></label><label>Approved club<select name="club_id" required><option value="">Choose a club</option>${choices.data.map(c=>`<option value="${Number(c.id)}">${safe(c.name)}</option>`).join('')}</select></label><button class="btn">Link club</button><p class="workspace-error" role="alert"></p></form>`));
            }
        }catch(e){if(workspaceCurrent('institutions',own,target))target.innerHTML=`<p role="alert">${safe(e.message)}</p><button class="btn" type="button" data-workspace-retry="institutions">আবার চেষ্টা করুন</button>`;}
    }
    async function memberList(){
        const target=document.getElementById('member-list'),institution=selectedInstitution,own=++memberRevision,workspace=workspaceRevision;if(!target)return;
        const current=()=>screen==='institutions'&&own===memberRevision&&workspace===workspaceRevision&&institution===selectedInstitution&&target.isConnected;
        if(!institution){target.textContent='প্রতিষ্ঠান বেছে নিন।';return;}target.textContent='আবেদন আসছে…';
        try{const d=await api('institution_members',null,{institution_id:institution,status:memberStatus,page:memberPage});if(!current())return;
            const counts=d.counts;
            target.innerHTML=`<div class="university-counts" aria-label="Membership summary"><div><strong>${Number(counts.Pending)}</strong><span>যাচাই বাকি</span></div><div><strong>${Number(counts.Approved)}</strong><span>অনুমোদিত</span></div><div><strong>${Number(counts.Rejected)}</strong><span>অনুমোদন হয়নি</span></div></div><div class="request-tabs university-tabs" role="group" aria-label="Membership view">${[['Pending','যাচাই বাকি'],['Approved','অনুমোদিত'],['Rejected','অনুমোদন হয়নি'],['all','সব']].map(([value,label])=>`<button type="button" data-member-status="${value}" aria-pressed="${memberStatus===value}">${label}</button>`).join('')}</div>${d.data.length?d.data.map(m=>`<article class="record university-member"><div class="row between"><h3>${safe(m.full_name)}</h3><span class="pill">${safe(stateLabel(m.status))}</span></div><p class="small muted">${safe(m.member_role)} · ID: ${safe(m.student_reference||'Main Admin assigned')}</p>${m.can_review?`<details><summary>আবেদন যাচাই করুন</summary><div class="disclosure-content">${Number(m.has_student_card)?`<a class="btn" href="../../student_card.php?membership_id=${Number(m.id)}" target="_blank" rel="noopener">Student ID card দেখুন</a>`:'<p class="small muted">এই সদস্যের ID card জমা নেই। অনুমোদনের আগে পরিচয় যাচাই করুন।</p>'}<form class="member-review"><input type="hidden" name="membership_id" value="${Number(m.id)}"><label>সিদ্ধান্ত<select name="decision" required><option value="">বেছে নিন</option><option value="Approved">অনুমোদন করুন</option><option value="Rejected">অনুমোদন না করুন</option></select></label><label>কারণ / যাচাইয়ের তথ্য<textarea name="note" required maxlength="500"></textarea></label><button class="btn primary">সিদ্ধান্ত সংরক্ষণ করুন</button><p class="workspace-error" role="alert"></p></form></div></details>`:'<p class="small muted">নিজের সদস্যপদ যাচাই করা যাবে না। University admin access শুধু Main Admin পরিবর্তন করেন।</p>'}</article>`).join(''):'<p class="university-empty">এই তালিকায় কোনো আবেদন নেই। অন্য filter বেছে দেখতে পারেন।</p>'}<div class="request-pages"><button class="btn" type="button" data-member-page="-1" ${memberPage<=1?'disabled':''}>আগের</button><span>পৃষ্ঠা ${Number(d.page)}</span><button class="btn" type="button" data-member-page="1" ${!d.has_more?'disabled':''}>পরের</button></div>`;
        }catch(e){if(current())target.innerHTML=`<p role="alert">${safe(e.message)}</p><button class="btn" type="button" data-member-retry>আবার চেষ্টা করুন</button>`;}
    }
    async function universityClubs(institution){
        const target=document.getElementById('university-club-results'),own=++clubRevision,workspace=workspaceRevision;if(!target)return;
        const current=()=>screen==='account'&&own===clubRevision&&workspace===workspaceRevision&&target.isConnected;
        target.textContent='Club আসছে…';
        try{const d=await api('institution_clubs',null,{institution_id:institution});if(!current())return;
            target.innerHTML=d.data.length?d.data.map(c=>`<article class="record"><h3>${safe(c.name)}</h3><a class="btn primary" href="../../clubs.php?id=${Number(c.id)}">Club ও campaign দেখুন</a></article>`).join(''):'<p>এই প্রতিষ্ঠানের club এখনো যুক্ত হয়নি। Main Admin অনুমোদিত club যুক্ত করতে পারবেন।</p>';
        }catch(e){if(current())target.innerHTML=`<p role="alert">${safe(e.message)}</p><button class="btn" type="button" data-university-clubs="${Number(institution)}">আবার চেষ্টা করুন</button>`;}
    }
    let publicQuery=0,publicPage=1;
    async function publicDirectory(reset=true){
        if(reset)publicPage=1;
        const query=++publicQuery;
        const target=document.getElementById('directory'),form=document.getElementById('public-search');if(!target||!form)return;
        const data=new FormData(form);target.textContent='রক্তদাতা খোঁজা হচ্ছে…';
        try{
            const response=await api('public_directory',null,{page:publicPage,blood_group:publicGroup,division:data.get('division')||'',district:data.get('district')||'',upazila:data.get('upazila')||'',locality:data.get('locality')||'',institution_id:data.get('institution_id')||'',available:document.getElementById('public-available').checked?'1':'0'});
            if(screen!=='public'||query!==publicQuery)return;
            const status=document.querySelector('#find-blood>.row>.small');if(status)status.textContent='সবার জন্য রক্তদাতার তালিকা';
            target.innerHTML=`<div class="directory-heading"><h2>আমাদের রক্তদাতা</h2><p class="muted">সাধারণ ব্যবহারকারী ও প্রতিষ্ঠানের সদস্য · ${response.data.length} ${response.data.length===1?'result':'results'}</p></div><div class="donor-grid">${response.data.map(d=>`<article class="card donor-profile"><div class="donor-identity"><div class="portrait">${safe(d.name.charAt(0))}</div><div><h3>${safe(d.name)}</h3><span class="pill">${safe(d.status)}</span></div></div><div class="blood-medallion"><strong>${safe(d.blood_group)}</strong><span>রক্তের group</span></div><div class="profile-fact"><span class="fact-icon">▥</span><div><small>পরিচয়</small><strong>${d.affiliations.length?d.affiliations.map(i=>safe(i.name)+' · '+safe(i.member_role)).join('<br>'):'সাধারণ ব্যবহারকারী'}</strong></div></div><div class="profile-fact"><span class="fact-icon">⌖</span><div><small>এলাকা</small><strong>${safe(d.location)}</strong></div></div><button class="btn primary" data-go="create">রক্তের অনুরোধ করুন</button></article>`).join('')}</div>${response.data.length?'':'<section class="card"><h3>এই খোঁজে কোনো রক্তদাতা পাওয়া যায়নি।</h3><p>অন্য এলাকা বা রক্তের group দিয়ে খুঁজুন।</p></section>'}`;
            target.querySelectorAll('.donor-profile').forEach((card,i)=>{if(window.BloodBridgeContact)card.insertAdjacentHTML('beforeend',window.BloodBridgeContact(response.data[i]));});
            target.insertAdjacentHTML('beforeend',`<div class="row between" style="margin-top:24px"><button class="btn" id="public-previous" ${publicPage>1?'':'disabled'}>আগের</button><span class="small muted">পৃষ্ঠা ${publicPage}</span><button class="btn" id="public-next" ${response.has_more?'':'disabled'}>পরের</button></div>`);
        }catch(e){target.textContent=e.message;}
    }
    let directoryLoad=0;
    async function publicFilters(){
        const own=++directoryLoad;const form=document.getElementById('public-search');if(!form)return;
        try{
            const [locations,orgs]=await Promise.all([api('locations'),api('institutions')]);if(screen!=='public'||own!==directoryLoad)return;
            const filters=form.querySelector('.public-filters');const blood=form.querySelector('#public-group');
            filters.innerHTML='';const bloodLabel=document.createElement('label');bloodLabel.textContent='রক্তের group';bloodLabel.append(blood);filters.append(bloodLabel);
            const make=(name,label,values)=>{const l=document.createElement('label');l.textContent=label;const s=document.createElement('select');s.name=name;s.innerHTML='<option value="">All '+label.toLowerCase()+'</option>'+values.map(v=>`<option>${safe(v)}</option>`).join('');l.append(s);filters.append(l);return s;};
            const div=make('division','বিভাগ',Object.keys(locations.data)),dist=make('district','জেলা',[]),area=make('upazila','উপজেলা / এলাকা',[]);
            const fill=(s,values)=>s.innerHTML='<option value="">সব এলাকা</option>'+values.map(v=>`<option>${safe(v)}</option>`).join('');
            div.onchange=()=>{fill(dist,Object.keys(locations.data[div.value]||{}));fill(area,[]);};dist.onchange=()=>fill(area,locations.data[div.value]?.[dist.value]||[]);
            const inst=make('institution_id','প্রতিষ্ঠান',[]);inst.innerHTML='<option value="">সব প্রতিষ্ঠান</option>'+orgs.data.map(i=>`<option value="${i.id}">${safe(i.name)}</option>`).join('');
            const l=document.createElement('label');l.textContent='মহল্লা / পরিচিত জায়গা';const input=document.createElement('input');input.name='locality';input.placeholder='প্রয়োজনে এলাকার নাম লিখুন';input.maxLength=100;l.append(input);filters.append(l);
            const button=document.createElement('button');button.className='btn primary';button.textContent='রক্তদাতা খুঁজুন';filters.append(button);
            const districtOptions=()=>{dist.innerHTML='<option value="">সারা বাংলাদেশ</option>';for(const [division,districts]of Object.entries(locations.data))for(const district of Object.keys(districts)){const o=document.createElement('option');o.value=district;o.textContent=district;o.dataset.division=division;dist.append(o);}};
            districtOptions();dist.parentElement.firstChild.textContent='জেলা';
            dist.onchange=()=>{div.value=dist.selectedOptions[0]?.dataset.division||div.value; if(!dist.value)div.value='';fill(area,locations.data[div.value]?.[dist.value]||[]);};
            div.onchange=()=>{const selected=div.value;districtOptions();if(selected)[...dist.options].filter(o=>o.value&&o.dataset.division!==selected).forEach(o=>o.remove());fill(area,[]);};
            const more=document.createElement('details');more.className='more-search';const summary=document.createElement('summary');summary.textContent='আরও নির্দিষ্ট করে খুঁজুন';more.append(summary);const extra=document.createElement('div');extra.className='fields';[div,area,inst].forEach(s=>extra.append(s.parentElement));extra.append(l);more.append(extra);filters.append(more);
            await publicDirectory();
        }catch(e){document.getElementById('directory').textContent=e.message;}
    }
    const before=render;
    render=function(){
        document.documentElement.lang=['public','account','institutions','admin','users','verification'].includes(screen)?'bn':'en';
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
        e.preventDefault();e.stopImmediatePropagation();const b=f.querySelector('button'),view=screen,version=workspaceRevision,error=f.querySelector('.workspace-error');b.disabled=true;if(error)error.textContent='';
        try{await api(actions[f.id]||'institution_review',Object.fromEntries(new FormData(f)));toast('সংরক্ষণ হয়েছে।');if(screen!==view||version!==workspaceRevision||!f.isConnected)return;if(f.classList.contains('member-review'))await memberList();else if(view==='account')await account();else if(view==='institutions')await institutionView();}catch(failure){if(f.isConnected&&error)error.textContent=failure.message;else toast(failure.message);b.disabled=false;}
    },true);
    app.addEventListener('change',async e=>{
        if(e.target.id==='institution-select'){selectedInstitution=Number(e.target.value);memberStatus='Pending';memberPage=1;await memberList();}
        if(e.target.id==='public-consent'){const enabled=e.target.checked;e.target.disabled=true;try{await api('directory_consent',{enabled});publicConsent=enabled;toast(enabled?'Your profile is now publicly listed.':'Your profile is no longer publicly listed.');}catch(error){e.target.checked=!enabled;toast(error.message);}finally{e.target.disabled=false;}}
    });
    app.addEventListener('click',async e=>{
        if(e.target.id==='public-next'||e.target.id==='public-previous'){publicPage=Math.max(1,publicPage+(e.target.id==='public-next'?1:-1));await publicDirectory(false);return;}
        if(e.target.id==='home-donate'){go(currentUser&&['donor','seeker'].includes(currentUser.role)?'health':'login');return;}
        const queue=e.target.closest('[data-admin-institution]');
        if(queue&&currentUser?.role==='admin'){
            selectedInstitution=Number(queue.dataset.adminInstitution);
            memberStatus='Pending';
            memberPage=1;
            go('institutions');
            return;
        }
        const retry=e.target.closest('[data-workspace-retry]');if(retry){if(retry.dataset.workspaceRetry==='account')await account();else await institutionView();return;}
        const status=e.target.closest('[data-member-status]');if(status&&screen==='institutions'){memberStatus=status.dataset.memberStatus;memberPage=1;await memberList();return;}
        const page=e.target.closest('[data-member-page]');if(page&&screen==='institutions'&&!page.disabled){memberPage=Math.max(1,memberPage+Number(page.dataset.memberPage));await memberList();return;}
        if(e.target.closest('[data-member-retry]')){await memberList();return;}
        const club=e.target.closest('[data-university-clubs]');if(club){await universityClubs(Number(club.dataset.universityClubs));return;}
        if(live&&e.target.closest('[data-blood-filter]')){e.preventDefault();e.stopImmediatePropagation();publicGroup=e.target.closest('[data-blood-filter]').dataset.bloodFilter;const select=document.getElementById('public-group');if(select)select.value=publicGroup;app.querySelectorAll('[data-blood-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.bloodFilter===publicGroup)));await publicDirectory();}
    },true);
    if(live){const initialIdentity=identityRevision;api('session').then(()=>api('me')).then(d=>{if(initialIdentity!==identityRevision)return;currentUser=d.user;render();}).catch(()=>{if(initialIdentity===identityRevision)render();});}else render();
})();
