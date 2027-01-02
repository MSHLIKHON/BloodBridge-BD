// Opt-in live reads/authentication. Other prototype workflows stay labelled demo.
if (new URLSearchParams(location.search).get('live') === '1') {
    (() => {
        let csrf = '', user = null, generation = 0, createOptions = null;
        let requestScope='mine',requestPage=1,openedRequest=null;
        const endpoint = '../../api/v1/index.php';
        const historyOption=document.createElement('option');historyOption.value='history';historyOption.textContent='21 · Donation history';picker.appendChild(historyOption);
        const connectedNav=nav;nav=function(){return [...connectedNav(),['Donation history','history']];};
        const banner = document.createElement('div');
        banner.className = 'notice'; banner.setAttribute('role', 'status');
        banner.textContent = 'Connecting to BloodBridge API…';
        document.querySelector('.studio').after(banner);
        const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
        async function api(action, body, params = {}) {
            const response = await fetch(endpoint + '?' + new URLSearchParams({ action, ...params }), {
                credentials: 'same-origin', method: body ? 'POST' : 'GET',
                headers: body ? (body instanceof FormData ? {'X-CSRF-Token':csrf} : { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }) : {},
                body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
            });
            let json; try { json = await response.json(); } catch { throw Error('API unavailable. Start the PHP server from the project root.'); }
            if (json.csrf_token) csrf = json.csrf_token;
            if(json.qa_preview&&!document.getElementById('qa-preview-notice')){
                const notice=document.createElement('div');notice.id='qa-preview-notice';notice.className='qa-preview-notice';notice.setAttribute('role','note');notice.textContent='QA DEMO · Sample data only · Separate from your main database';banner.before(notice);
            }
            if (!response.ok) { const error = Error(json.error || 'Connection failed.'); error.status = response.status; error.code=json.code||''; throw error; }
            return json;
        }
        function modeNotice() {
            if(['seeker','donor'].includes(screen)){banner.textContent='Your personal workspace · Current account records';return;}
            if(screen==='chat'){banner.textContent='Community group & private support · Messages refresh every 3 seconds.';return;}
            if(!user&&screen==='login'){banner.textContent='Sign in to access your account. Database availability is checked when you submit.';return;}
            if(screen==='public'&&new URLSearchParams(location.search).get('demo')==='1'){banner.textContent='Demo homepage · Fictional donors for design preview · No real contact numbers or database records';return;}
            if(!user&&screen==='public'){banner.textContent='Explore donors across Bangladesh. Sign in to request blood or donate.';return;}
            banner.textContent = (user ? 'Signed in as ' + user.name + '. ' : 'Live connection mode. ') +
                (['login','public','details','create','alerts','history'].includes(screen) ? 'Connected to your live account. Requests, alerts and donation records are saved in the database.' : 'This screen is a fictional design preview; changes here are not saved.');
        }
        function donorMarkup(rows) {
            return '<h2>Available donors · Live database</h2>' + (rows.length ? '<div class="donor-grid">' + rows.map(d =>
                `<article class="card donor-profile"><div class="donor-identity"><div class="portrait">${escape(d.name.slice(0,1))}</div><h3>${escape(d.name)}</h3></div><span class="pill">Available donor</span><div class="blood-medallion"><strong>${escape(d.blood_group)}</strong><span>Blood group</span></div><p class="muted">${escape(d.location)}</p><button class="btn primary" data-go="create">Create blood request</button></article>`).join('') + '</div>' : '<section class="card">No eligible available donors match this search.</section>');
        }
        async function loadCreate() {
            const target=app.querySelector('.main');
            if(!target)return;
            if(!user || !['donor','seeker','hospital'].includes(user.role)){target.innerHTML='<h1>Create a blood request</h1><p>Sign in with a personal or verified hospital account.</p><button class="btn primary" data-go="login">Sign in</button>';return;}
            target.textContent='Preparing your request…';
            try {
                createOptions=await api('options');if(screen!=='create')return;
                const options=values=>values.map(v=>`<option value="${escape(v)}">${escape(v)}</option>`).join('');
                target.innerHTML=`<div class="eyebrow">New blood request</div><h1>Tell us what you need.</h1><p class="muted">Add the blood details, location and prescription. An authorized reviewer checks the prescription before donors can respond.</p>
                <section class="card"><form id="live-create-form">
                  <fieldset class="request-form-section"><legend>1 · Blood needed</legend><div class="fields">
                    <label>Blood group<select name="blood_group">${validGroups().map(g=>`<option ${g===group?'selected':''}>${g}</option>`).join('')}</select></label>
                    <label>Blood source<select name="source_type" id="live-source"><option value="Donor">Donor</option>${user.role==='hospital'?'':'<option value="Blood Bank">Blood Bank</option>'}</select></label>
                    <label>Units<input name="units" id="live-units" type="number" min="1" max="1" value="1" required></label>
                    <label>Urgency<select name="urgency"><option value="Urgent">Urgent</option><option value="Normal">Normal</option><option value="Emergency">Emergency</option></select></label>
                  </div><label id="live-bank-label" hidden>Verified blood bank<select name="hospital_id" id="live-bank" disabled><option value="">Choose a hospital</option>${createOptions.hospitals.map(h=>`<option value="${Number(h.id)}">${escape(h.name)}</option>`).join('')}</select></label></fieldset>
                  <fieldset class="request-form-section"><legend>2 · Where is blood needed?</legend><div class="fields">
                    <label>Division<select name="division" id="live-division" required><option value="">Select division</option>${options(Object.keys(createOptions.locations))}</select></label>
                    <label>District<select name="district" id="live-district" required disabled><option value="">Select division first</option></select></label>
                    <label>Area<select name="upazila" id="live-area" required disabled><option value="">Select district first</option></select></label>
                    <label>Request for<select name="patient_relation">${user.role==='hospital'?'<option value="Other">Patient</option>':'<option value="Self">Self</option><option value="Family">Family</option><option value="Other">Other</option>'}</select></label>
                  </div></fieldset>
                  <fieldset class="request-form-section"><legend>3 · Prescription</legend>
                    <label>Upload JPG, PNG or PDF · maximum 2 MB<input name="prescription" type="file" accept="image/jpeg,image/png,application/pdf" required></label>
                    <label>Note (optional)<textarea name="note" maxlength="500"></textarea></label>
                    <label class="check"><input type="checkbox" name="document_consent" value="1" required>I have permission to share this prescription with authorized reviewers.</label>
                  </fieldset><div class="row"><button class="btn primary">Submit for review</button><button class="btn" type="button" data-go="details">Back to requests</button></div><p id="live-create-error" role="alert"></p>
                </form></section>`;
            }catch(error){if(screen==='create')target.textContent=error.message;}
        }
        function validGroups(){return ['A+','A-','B+','B-','AB+','AB-','O+','O-'];}
        app.addEventListener('change',e=>{
            if(e.target.id==='live-division'){
                const district=document.getElementById('live-district'),area=document.getElementById('live-area');
                district.innerHTML='<option value="">Select district</option>'+Object.keys(createOptions.locations[e.target.value]||{}).map(v=>`<option>${escape(v)}</option>`).join('');district.disabled=!e.target.value;area.innerHTML='<option value="">Select district first</option>';area.disabled=true;
            }
            if(e.target.id==='live-district'){
                const area=document.getElementById('live-area'),division=document.getElementById('live-division').value;
                area.innerHTML='<option value="">Select area</option>'+(createOptions.locations[division]?.[e.target.value]||[]).map(v=>`<option>${escape(v)}</option>`).join('');area.disabled=!e.target.value;
            }
            if(e.target.id==='live-source'){
                const bank=e.target.value==='Blood Bank';document.getElementById('live-bank-label').hidden=!bank;document.getElementById('live-bank').disabled=!bank;document.getElementById('live-bank').required=bank;document.getElementById('live-units').max=bank?'10':'1';if(!bank)document.getElementById('live-units').value='1';
            }
        });
        app.addEventListener('submit',async e=>{
            if(e.target.id!=='live-create-form')return;e.preventDefault();e.stopImmediatePropagation();
            const form=e.target,submit=form.querySelector('button'),error=document.getElementById('live-create-error');
            const file=form.querySelector('input[type=file]').files[0];
            if(!file||file.size>2*1024*1024){error.textContent='Choose a prescription up to 2 MB.';return;}
            submit.disabled=true;error.textContent='';
            try{const result=await api('create',new FormData(form));form.reset();go('details');await openRequest(result.request.id);banner.textContent='Request #'+result.request.id+' saved. Prescription awaiting review.';}
            catch(failure){error.textContent=failure.message;}finally{submit.disabled=false;}
        },true);
        async function loadDirectory() {
            if(window.BloodBridgePublicDirectory)return;
            const current = ++generation, target = document.getElementById('directory'); if (!target) return;
            target.textContent = 'Loading live donors…';
            try {
                if (!user) { target.innerHTML = '<section class="card"><h2>Sign in to view the live donor directory</h2><button class="btn primary" data-go="login">Sign in</button></section>'; return; }
                const result = await api('donors', null, { blood_group: publicGroup || 'A+', area: publicArea });
                if (current === generation && screen === 'public' && !window.BloodBridgePublicDirectory) {
                    target.innerHTML = donorMarkup(result.data);
                    if (!publicGroup) target.insertAdjacentHTML('afterbegin','<p class="muted small">Showing A+ by default. Choose a group to search others.</p>');
                }
            } catch (error) { if (current === generation) target.textContent = error.message; }
        }
        function requestCard(r){
            const relation=!['donor','seeker'].includes(user?.role)?'Request':Number(r.is_mine)?'Your request':Number(r.is_selected)?'Your donation':r.my_response?'Your offer':'Matching request';
            return `<article class="card personal-request-card"><div class="row between"><span class="small muted"><span>${relation}</span> · #${Number(r.id)}</span><span class="pill">${escape(r.status)}</span></div><div class="request-need"><strong>${escape(r.blood_group)}</strong><div>${Number(r.units)} unit(s)<p class="small muted" data-ui-label><span>${escape(r.source_type)}</span> · <span>${escape(r.urgency||'')}</span></p></div></div><p class="small muted">${escape(r.location)}</p><div class="row between"><span class="small">${Number(r.is_mine)?'Prescription: '+escape(r.prescription_status):r.my_response?escape(r.my_response):'Reviewed request'}</span><button class="btn" data-live-request="${Number(r.id)}">View request</button></div></article>`;
        }
        async function loadPersonalHome(){
            const current=++generation,target=app.querySelector('.main');
            try{
                const {overview:d}=await api('personal_overview');
                if(!['seeker','donor'].includes(screen)||current!==generation)return;
                target.innerHTML=`<section class="personal-welcome"><div class="eyebrow">Your BloodBridge</div><h1>Hello, ${escape(user?.name||'there')}.</h1><p class="muted">Find the blood you need. Help when you can.</p></section><div class="personal-paths"><section class="card personal-path need-path"><span class="path-symbol" aria-hidden="true">+</span><div><span class="eyebrow">I need blood</span><h2>Find help, faster.</h2><p class="muted">Search donors and hospital stock by blood group and area.</p></div><a class="btn primary" href="../../search.php">Find blood</a></section><section class="card personal-path give-path"><span class="path-symbol" aria-hidden="true">♡</span><div><span class="eyebrow">I want to donate</span><h2>Be someone's match.</h2><p class="muted">${escape(d.donation_hint)}</p></div>${d.can_offer?'<button class="btn primary" data-open-scope="matching">View matching requests</button>':d.active_donations?'<button class="btn" data-open-scope="donating">View my donation</button>':'<button class="btn" data-go="health">Check donation readiness</button>'}</section></div><div class="personal-summary" aria-label="Your live summary"><div><strong>${Number(d.active_requests)}</strong><span>Active blood requests</span></div><div><strong>${Number(d.active_donations)}</strong><span>Current donations</span></div><div><strong class="readiness-label">${escape(d.donor_status)}</strong><span>Donation readiness</span></div></div><section class="personal-recent"><div class="row between"><h2>Your latest requests</h2><button class="btn" data-open-scope="mine">View all</button></div>${d.recent_requests.length?`<div class="personal-request-grid">${d.recent_requests.map(requestCard).join('')}</div>`:'<section class="card"><p class="muted">No blood requests yet. Start by finding blood above.</p></section>'}</section><p class="small muted">One personal account works for seeking and donating. Hospital screening and donation intervals still apply.</p>`;
            }catch(error){if(current===generation&&['seeker','donor'].includes(screen))target.innerHTML=`<section class="card"><h1>Your workspace is unavailable</h1><p role="alert">${escape(error.message)}</p><button class="btn" data-personal-retry>Try again</button></section>`;}
        }
        async function loadRequests() {
            const current=++generation;
            const target = app.querySelector('.main'); if (!target) return;
            openedRequest=null;
            target.innerHTML = '<h1>Blood requests</h1><p>Loading live records…</p>';
            try {
                const personal=['donor','seeker'].includes(user?.role);
                const result = await api('requests',null,{page:requestPage,...(personal?{scope:requestScope}:{})}); if (screen !== 'details' || current!==generation) return;
                const tabs=[['mine','My requests'],['donating','My donation offers'],['matching','Matching requests']];
                const empty=requestScope==='matching'?'No matching requests right now. Check donation readiness and try another time.':requestScope==='donating'?'You have not offered to donate yet. Reviewed matching requests appear in the Matching requests tab.':'No blood requests yet. Search for blood or create your first request.';
                target.innerHTML=`<div class="row between"><div><div class="eyebrow">Blood support</div><h1>Requests, made clear.</h1></div>${personal?'<button class="btn" data-go="create">New request</button>':''}</div>${personal?`<nav class="request-tabs" aria-label="Request views">${tabs.map(([scope,label])=>`<button type="button" data-request-scope="${scope}" aria-pressed="${requestScope===scope}">${label}</button>`).join('')}</nav>`:''}<div class="personal-request-grid">${result.data.length?result.data.map(requestCard).join(''):`<section class="card"><p class="muted">${personal?empty:'No requests found.'}</p>${personal&&requestScope==='matching'?'<button class="btn" data-go="health">Donation readiness</button>':''}</section>`}</div><nav class="request-pages" aria-label="Request pages"><button class="btn" data-request-page="-1" ${requestPage===1?'disabled':''}>Previous</button><span class="small muted">Page ${requestPage}</span><button class="btn" data-request-page="1" ${result.has_more?'':'disabled'}>Next</button></nav>`;
            } catch (error) { if(current===generation&&screen==='details')target.innerHTML=`<section class="card"><p role="alert">${escape(error.message)}</p><button class="btn" id="live-request-back">Try again</button></section>`; }
        }
        function requestMarkup(r) {
            const labels = { interest:'Offer to donate', confirm:'Confirm I can donate', donated:'I have donated', receipt:'Confirm blood received', withdraw:'Withdraw offer' };
            const bank=r.source_type==='Blood Bank';
            let next='Waiting for the next update.';
            if(r.status==='Completed')next='This request is complete. It stays in My requests.';
            else if(['Expired','Cancelled','Rejected'].includes(r.status))next='This request is closed. Create a new request if blood is still needed.';
            else if(r.actions.includes('receipt'))next='Your donor has reported donation. Confirm receipt only after blood has been received.';
            else if(r.actions.includes('confirm'))next='You have been selected. Confirm whether you can attend before donating.';
            else if(r.actions.includes('donated'))next='Coordinate with the requester and hospital. Report donation only after it happens.';
            else if(r.prescription_status!=='Reviewed')next='The prescription needs authorized review before this request can proceed.';
            else if(bank)next='The assigned hospital manages approval and collection for this blood-bank request.';
            else if(r.actions.includes('select'))next=r.responses.some(d=>d.response==='Interested')?'Review the donor offers below and select one donor.':'Your request is reviewed. Waiting for matching donors to offer help.';
            else if(r.actions.includes('interest'))next='You match this reviewed request. Offer only if you are available to help.';
            else if(r.donor_reported_at)next='Donation has been reported. Waiting for the requester to confirm receipt.';
            else if(r.my_response==='Interested')next='Your offer has been sent. Wait for the requester to select a donor, or withdraw if you are no longer available.';
            else if(r.selected_donor_id)next='A donor is selected. Waiting for the next confirmation.';
            const stages=bank?[['Prescription reviewed',r.prescription_status==='Reviewed'],['Hospital approved',['Accepted','Completed'].includes(r.status)],['Blood received',r.status==='Completed']]:[['Prescription reviewed',r.prescription_status==='Reviewed'],['Donor selected',!!r.selected_donor_id],['Donation reported',!!r.donor_reported_at],['Blood received',r.status==='Completed']];
            return `<div class="row between"><div><div class="eyebrow">Request #${Number(r.id)}</div><h1>${escape(r.blood_group)} · ${Number(r.units)} unit(s)</h1></div><button class="btn" id="live-request-back">Back to requests</button></div><section class="card request-overview"><span class="pill">${escape(r.progress)}</span><p>${escape(r.location)} · ${escape(r.source_type)}</p><ol class="request-progress" aria-label="Request progress">${stages.map(([label,done])=>`<li class="${done?'done':''}"><span aria-hidden="true">${done?'✓':'○'}</span>${label}</li>`).join('')}</ol></section><section class="card request-next"><div class="eyebrow">Your next step</div><h2>${r.status==='Completed'?'All done.':'What happens now?'}</h2><p>${next}</p><div class="row">${['interest','confirm','donated','receipt','withdraw'].filter(a=>r.actions.includes(a)).map(a=>`<button class="btn ${a==='withdraw'?'':'primary'}" data-live-operation="${a}" data-request-id="${Number(r.id)}">${labels[a]||escape(a)}</button>`).join('')}${r.is_owner?`<a class="btn" href="../../request_edit.php?id=${Number(r.id)}">${bank?'Manage bank request':'Documents & request settings'}</a>`:''}</div></section>${bank?'':`<section class="card"><div class="row between"><h2>${r.is_owner?'Donor offers':'Your response'}</h2><span class="small muted">${r.selected_donor_id?'Selected: Donor #'+Number(r.selected_donor_id):'No donor selected yet'}</span></div>${r.responses.length?r.responses.map(d=>`<article class="record"><div class="row between"><div><h3>${escape(d.label)}</h3><span class="pill">${escape(d.response)}</span></div>${r.actions.includes('select')&&d.response==='Interested'?`<button class="btn primary" data-live-operation="select" data-request-id="${Number(r.id)}" data-candidate="${Number(d.donor_id)}">Select this donor</button>`:''}</div></article>`).join(''):'<p class="muted">No donor offers yet.</p>'}</section>`}`;
        }
        async function openRequest(id) {
            const current=++generation;
            openedRequest=id;
            const target = app.querySelector('.main');
            target.textContent = 'Loading request…';
            try { const result = await api('request',null,{id}); if(screen==='details' && current===generation) target.innerHTML=requestMarkup(result.request); }
            catch(error){if(screen==='details'&&current===generation)target.innerHTML='<p role="alert">অনুরোধটি এখন দেখা যাচ্ছে না।</p><button class="btn" id="live-request-back">অনুরোধের তালিকা</button>';}
        }
        app.addEventListener('click', async e => {
            const scope=e.target.closest('[data-open-scope],[data-request-scope]');
            if(scope){requestScope=scope.dataset.openScope||scope.dataset.requestScope;requestPage=1;if(screen!=='details')go('details');else await loadRequests();return;}
            const page=e.target.closest('[data-request-page]');if(page){requestPage=Math.max(1,requestPage+Number(page.dataset.requestPage));await loadRequests();return;}
            if(e.target.closest('[data-personal-retry]')){await loadPersonalHome();return;}
            const request=e.target.closest('[data-live-request]');
            const operation=e.target.closest('[data-live-operation]');
            if(request){if(screen!=='details')go('details');await openRequest(Number(request.dataset.liveRequest));return;}
            if(e.target.id==='live-request-back'){await loadRequests();return;}
            if(!operation)return;
            operation.disabled=true;
            try {
                const result=await api('respond',{id:Number(operation.dataset.requestId),operation:operation.dataset.liveOperation,candidate_id:Number(operation.dataset.candidate||0)});
                if(screen==='details'&&openedRequest===Number(operation.dataset.requestId))app.querySelector('.main').innerHTML=requestMarkup(result.request);
                banner.textContent='Request updated successfully in the database.';
            }catch(error){banner.textContent=error.message;operation.disabled=false;}
        });
        const previewRender = render;
        let unreadOnly=false;
        window.addEventListener('bloodbridge:identity',()=>{unreadOnly=false;});
        function activityLink(link){
            const request=/^request_edit\.php\?id=(\d+)$/.exec(link);
            if(request)return `<button class="btn" data-history-request="${Number(request[1])}">অনুরোধ #${Number(request[1])} দেখুন</button>`;
            const destinations={
                'reservations.php':['reservations','রিজার্ভেশন দেখুন'],
                'donation_history.php':['history','রক্তদানের ইতিহাস'],
                'health_records.php':['health','স্বাস্থ্যতথ্য দেখুন'],
                'requests.php':['details','অনুরোধ দেখুন'],
                'admin_hospitals.php':['verification','হাসপাতাল যাচাই'],
                'design/v2/index.html?live=1':user?.university_admin?['institutions','প্রতিষ্ঠান দেখুন']:['account','অ্যাকাউন্ট দেখুন']
            };
            if(Object.hasOwn(destinations,link)){
                const [route,label]=destinations[link];
                return `<button class="btn" data-go="${route}">${label}</button>`;
            }
            if(link==='direct_donations.php')return '<a class="btn" href="../../direct_donations.php">হাসপাতালে রক্তদান</a>';
            if(link==='donor_profile.php')return '<a class="btn" href="../../donor_profile.php">রক্তদাতার প্রোফাইল</a>';
            return '';
        }
        function notificationText(n){
            const titles={
                'Institution membership updated':'বিশ্ববিদ্যালয়ের সদস্যপদ',
                'Donor response':'রক্তদাতার উত্তর',
                'You were selected':'আপনাকে রক্তদাতা হিসেবে বেছে নেওয়া হয়েছে',
                'Donation completed':'রক্তদান সম্পন্ন',
                'Blood received':'রক্ত পাওয়া গেছে',
                'New matching blood request':'আপনার গ্রুপে নতুন অনুরোধ',
                'Reservation approved':'রিজার্ভেশন অনুমোদিত',
                'Health report reviewed':'হাসপাতাল রিপোর্ট দেখেছে',
                'Donor screening updated':'রক্তদাতার যাচাইয়ের ফল',
                'Request cancelled':'অনুরোধ বাতিল হয়েছে'
            };
            const messages={
                'Your institution membership is now Approved.':'আপনার সদস্যপদ অনুমোদিত হয়েছে।',
                'Your institution membership is now Rejected.':'আপনার সদস্যপদের আবেদন বাতিল হয়েছে।',
                'A report was reviewed by the hospital you authorized.':'আপনার অনুমতি পাওয়া হাসপাতাল রিপোর্টটি পর্যালোচনা করেছে।'
            };
            const message=messages[n.message]||String(n.message)
                .replace(/^Confirm whether you can donate for request #(\d+)\.$/,'অনুরোধ #$1-এ রক্ত দিতে পারবেন কি না জানান।')
                .replace(/^Both sides confirmed request #(\d+)\.$/,'অনুরোধ #$1-এর রক্তদান দুই পক্ষই নিশ্চিত করেছেন।')
                .replace(/^Request #(\d+) is completed\.$/,'অনুরোধ #$1 সম্পন্ন হয়েছে।')
                .replace(/^Collection code: (.+)$/,'রক্ত সংগ্রহের কোড $1');
            return {title:titles[n.title]||n.title,message};
        }
        function notificationList(result){
            const count=Number(result.unread_count)||0;
            const rows=result.data.map(n=>({...n,...notificationText(n)})).map(n=>`<article class="record">
                <div class="row between"><h3 data-ui-label>${escape(n.title)}</h3><span class="pill">${n.read_at?'পড়া হয়েছে':'নতুন'}</span></div>
                <p data-ui-label>${escape(n.message)}</p><p class="small muted">${escape(n.created_at)}</p>
                <div class="row">${activityLink(n.link)}
                ${n.read_at?'':`<button class="btn" data-live-read="${Number(n.id)}">পড়েছি</button>`}</div>
            </article>`).join('');
            return `<h1>নোটিফিকেশন</h1>
                <div class="row">
                    <button class="btn ${unreadOnly?'':'primary'}" data-alert-filter="all" aria-pressed="${!unreadOnly}">সব</button>
                    <button class="btn ${unreadOnly?'primary':''}" data-alert-filter="new" aria-pressed="${unreadOnly}">নতুন · ${count}</button>
                    ${count?'<button class="btn" id="live-read-all">সব পড়েছি</button>':''}
                </div>
                <section class="card">${rows|| (unreadOnly?'সব বার্তা পড়েছেন।':'এখনো কোনো বার্তা নেই।')}</section>`;
        }
        function historyList(rows){
            const entries=rows.map(d=>`<article class="record">
                <div class="row"><div class="blood">${escape(d.blood_group)}</div>
                <div><h3>${escape(d.donation_date)} · ${Number(d.units)} ইউনিট</h3>
                <p class="muted" ${d.hospital_name?'data-user-text':'data-ui-label'}>${escape(d.hospital_name||'রক্তের অনুরোধ থেকে')}</p></div></div>
                ${d.request_id?activityLink('request_edit.php?id='+Number(d.request_id)):''}
            </article>`).join('');
            return `<h1>রক্তদানের ইতিহাস</h1>
                <p>সর্বশেষ ১০০টি নিশ্চিত রক্তদান</p>
                <section class="card">${entries||'<p>এখনো কোনো রক্তদান নিশ্চিত হয়নি।</p>'}</section>
                ${['donor','seeker'].includes(user?.role)?'<button class="btn" data-go="health">রক্তদানের প্রস্তুতি</button>':''}`;
        }
        async function loadActivity(kind){
            const target=app.querySelector('.main');
            if(!target)return;
            banner.textContent=kind==='alerts'?'আপনার বার্তা':'রক্তদানের তথ্য';
            target.textContent='তথ্য আসছে…';
            const current=++generation;
            try{
                const result=kind==='alerts'?await api('notifications',null,{unread:unreadOnly?'1':'0'}):await api('history');
                if(screen!==kind||current!==generation||!target.isConnected)return;
                target.innerHTML=kind==='alerts'?notificationList(result):historyList(result.data);
            }catch(error){
                if(screen!==kind||current!==generation||!target.isConnected)return;
                target.innerHTML=error.status===401?'<button class="btn primary" data-go="login">প্রবেশ করুন</button>':'<p role="alert">তথ্য পাওয়া যায়নি।</p><button class="btn" data-activity-retry>আবার চেষ্টা করুন</button>';
            }
        }
        app.addEventListener('click',async e=>{
            const filter=e.target.closest('[data-alert-filter]');
            if(filter){unreadOnly=filter.dataset.alertFilter==='new';return loadActivity('alerts');}
            if(e.target.closest('[data-activity-retry]'))return loadActivity(screen);
            const history=e.target.closest('[data-history-request]');
            if(history){go('details');await openRequest(Number(history.dataset.historyRequest));return;}
            const read=e.target.closest('[data-live-read],#live-read-all');
            if(!read||read.disabled)return;
            read.disabled=true;
            try{
                await api('read_notifications',read.id?{}:{id:Number(read.dataset.liveRead)});
                if(screen==='alerts'&&read.isConnected)await loadActivity('alerts');
            }catch(error){
                if(read.isConnected)banner.textContent='বার্তা আপডেট হয়নি। আবার চেষ্টা করুন।';
                read.disabled=false;
            }
        });
        render = function () { if(screen==='search'){app.innerHTML=shell('<p>Opening live donor and blood-bank search…</p>');location.href='../../search.php';return;} if(['seeker','donor'].includes(screen)){app.innerHTML=shell('<h1>Your workspace</h1><p>Loading your account…</p>');modeNotice();loadPersonalHome();return;} previewRender(); modeNotice(); if (screen === 'public') loadDirectory(); if (screen === 'details') loadRequests(); if(screen==='create')loadCreate();if(['alerts','history'].includes(screen))loadActivity(screen); };
        app.addEventListener('submit', async e => {
            if (e.target.id !== 'login-form') return;
            e.preventDefault(); e.stopImmediatePropagation();
            const form = e.target, fields = form.querySelectorAll('input');
            const selected = document.getElementById('role').value;
            const submit = form.querySelector('button'); submit.disabled = true;document.getElementById('membership-status-login')?.remove();
            try {
                await api('session');
                const result = await api('login', { email: fields[0].value, password: fields[1].value, portal: selected === 'hospital' ? 'hospital' : ['student','university-admin'].includes(selected)?'university':'personal' });
                user = result.user; role = user.role; window.dispatchEvent(new CustomEvent('bloodbridge:identity',{detail:user})); form.reset(); requestScope='mine';requestPage=1; const ownStatus=form.dataset.membershipStatus==='1';delete form.dataset.membershipStatus;go(user.role==='admin'?'admin':user.role==='hospital'?'hospital':ownStatus?'account':user.university_admin?'institutions':selected==='student'?'account':user.role==='donor'?'donor':'seeker');
            } catch (error) { banner.textContent = error.message;if(error.code==='university_membership_pending'){banner.textContent='বিশ্ববিদ্যালয়ের অনুমোদন এখনো হয়নি। নিজের অ্যাকাউন্টে আবেদনের অবস্থা দেখতে পারবেন।';const statusButton=document.createElement('button');statusButton.type='button';statusButton.className='btn primary';statusButton.id='membership-status-login';statusButton.textContent='আমার আবেদনের অবস্থা দেখুন';form.after(statusButton);} }
            finally { submit.disabled = false; }
        }, true);
        app.addEventListener('click', async e => {
            if(e.target.id==='membership-status-login'){const form=document.getElementById('login-form');document.getElementById('role').value='seeker';app.querySelectorAll('#portal-switch button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.portal==='seeker')));form.dataset.membershipStatus='1';form.requestSubmit();return;}
            const signout = e.target.closest('[data-go="login"]');
            if (!signout || !user || !signout.closest('.side')) return;
            e.preventDefault(); e.stopImmediatePropagation();
            try { await api('logout', {}); user = null;window.dispatchEvent(new CustomEvent('bloodbridge:identity',{detail:null}));go('login'); } catch (error) { banner.textContent = error.message; }
        }, true);
        (async () => {
            try {
                await api('session');
                try { user = (await api('me')).user; } catch (error) { if (error.status !== 401) throw error; }
                if(user){role=user.role;window.dispatchEvent(new CustomEvent('bloodbridge:identity',{detail:user}));}
                if(new URLSearchParams(location.search).get('workspace')==='1'){
                    go(!user?'login':user.role==='admin'?'admin':user.role==='hospital'?'hospital':user.university_admin?'institutions':user.role==='donor'?'donor':'seeker');
                }else render();
            } catch (error) { banner.textContent = error.message; }
        })();
    })();
}
