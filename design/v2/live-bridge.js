// Opt-in live reads/authentication. Other prototype workflows stay labelled demo.
if (new URLSearchParams(location.search).get('live') === '1') {
    (() => {
        let csrf = '', user = null, generation = 0, createOptions = null;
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
            if (!response.ok) { const error = Error(json.error || 'Connection failed.'); error.status = response.status; throw error; }
            return json;
        }
        function modeNotice() {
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
                target.innerHTML=`<div class="eyebrow">Create a verified request</div><h1>Let’s find the help you need.</h1><p class="muted">Your prescription will be reviewed before donors can respond.</p><section class="card"><form id="live-create-form"><div class="fields"><label>Blood group<select name="blood_group">${validGroups().map(g=>`<option ${g===group?'selected':''}>${g}</option>`).join('')}</select></label><label>Blood source<select name="source_type" id="live-source"><option>Donor</option>${user.role==='hospital'?'':'<option>Blood Bank</option>'}</select></label><label>Units<input name="units" id="live-units" type="number" min="1" max="1" value="1" required></label><label>Urgency<select name="urgency"><option>Urgent</option><option>Normal</option><option>Emergency</option></select></label><label>Division<select name="division" id="live-division"><option value="">Select division</option>${options(Object.keys(createOptions.locations))}</select></label><label>District<select name="district" id="live-district" required disabled><option value="">Select division first</option></select></label><label>Area<select name="upazila" id="live-area" required disabled><option value="">Select district first</option></select></label><label>Request for<select name="patient_relation">${user.role==='hospital'?'':'<option>Self</option>'}<option>Family</option><option>Other</option></select></label></div><label id="live-bank-label" hidden>Verified blood bank<select name="hospital_id" id="live-bank" disabled><option value="">Choose a hospital</option>${createOptions.hospitals.map(h=>`<option value="${Number(h.id)}">${escape(h.name)}</option>`).join('')}</select></label><label>Prescription · JPG, PNG or PDF · maximum 2 MB<input name="prescription" type="file" accept="image/jpeg,image/png,application/pdf" required></label><label>Note (optional)<textarea name="note" maxlength="500"></textarea></label><label class="check"><input type="checkbox" name="document_consent" value="1" required>I have permission to share this prescription with authorized reviewers.</label><p class="small muted">Check your information before submitting. This saves a real request and uploads the document privately.</p><div class="row"><button class="btn primary">Submit request for review</button><button class="btn" type="button" data-go="details">Cancel</button></div><p id="live-create-error" role="alert"></p></form></section>`;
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
        async function loadRequests() {
            const current=++generation;
            const target = app.querySelector('.main'); if (!target) return;
            target.innerHTML = '<h1>Blood requests</h1><p>Loading live records…</p>';
            try {
                const result = await api('requests'); if (screen !== 'details' || current!==generation) return;
                target.innerHTML = '<div class="eyebrow">Live database</div><h1>Your blood requests</h1>' + (result.data.length ? result.data.map(r => `<section class="card"><span class="pill">${escape(r.status)}</span><h2>Request #${Number(r.id)} · ${escape(r.blood_group)}</h2><p>${escape(r.source_type)} · ${Number(r.units)} unit(s) · ${escape(r.location)}</p><button class="btn primary" data-live-request="${Number(r.id)}">View details</button></section>`).join('') : '<p>No requests found for this account.</p>');
            } catch (error) { target.textContent = error.message; }
        }
        function requestMarkup(r) {
            const labels = { interest:'I can donate', confirm:'Confirm availability', donated:'Report donation completed', receipt:'Confirm blood received', withdraw:'Withdraw offer' };
            return `<div class="row between"><div><div class="eyebrow">Live request #${r.id}</div><h1>${escape(r.blood_group)} · ${r.units} unit(s)</h1></div><button class="btn" id="live-request-back">All requests</button></div><section class="card"><span class="pill">${escape(r.progress)}</span><p style="margin-top:18px">${escape(r.location)} · ${escape(r.source_type)}</p><p class="muted">Prescription: ${escape(r.prescription_status)}</p><p class="small">Selected donor: ${r.selected_donor_id ? 'Donor #'+r.selected_donor_id : 'Not yet selected'}</p><div class="row">${r.actions.filter(a=>a!=='select').map(a=>`<button class="btn primary" data-live-operation="${a}" data-request-id="${r.id}">${labels[a]}</button>`).join('')}</div><p class="footer-note">These actions update the real request. Report donation or confirm receipt only after it occurred.</p></section><section class="card"><h2>Donor responses</h2>${r.responses.length?r.responses.map(d=>`<article class="record"><div class="row between"><div><h3>${escape(d.label)}</h3><span class="pill">${escape(d.response)}</span></div>${r.actions.includes('select')&&d.response==='Interested'?`<button class="btn primary" data-live-operation="select" data-request-id="${r.id}" data-candidate="${d.donor_id}">Select donor</button>`:''}</div></article>`).join(''):'<p class="muted">No donor responses yet.</p>'}</section><section class="card"><h2>Donation progress</h2><ol class="timeline"><li class="${r.selected_donor_id?'done':''}">Donor selected</li><li class="${r.donor_confirmed_at?'done':''}">Donor confirmed</li><li class="${r.donor_reported_at?'done':''}">Donation reported</li><li class="${r.status==='Completed'?'done':''}">Blood received</li></ol></section>`;
        }
        async function openRequest(id) {
            const current=++generation;
            const target = app.querySelector('.main');
            target.textContent = 'Loading request…';
            try { const result = await api('request',null,{id}); if(screen==='details' && current===generation) target.innerHTML=requestMarkup(result.request); }
            catch(error){target.textContent=error.message;}
        }
        app.addEventListener('click', async e => {
            const request=e.target.closest('[data-live-request]');
            const operation=e.target.closest('[data-live-operation]');
            if(request){await openRequest(Number(request.dataset.liveRequest));return;}
            if(e.target.id==='live-request-back'){await loadRequests();return;}
            if(!operation)return;
            operation.disabled=true;
            try {
                const result=await api('respond',{id:Number(operation.dataset.requestId),operation:operation.dataset.liveOperation,candidate_id:Number(operation.dataset.candidate||0)});
                if(screen==='details')app.querySelector('.main').innerHTML=requestMarkup(result.request);
                banner.textContent='Request updated successfully in the database.';
            }catch(error){banner.textContent=error.message;operation.disabled=false;}
        });
        const previewRender = render;
        async function loadActivity(kind){
            const target=app.querySelector('.main');if(!target)return;
            target.textContent='Loading your records…';const current=++generation;
            try{
                const result=await api(kind==='alerts'?'notifications':'history');if(screen!==kind||current!==generation)return;
                if(kind==='alerts')target.innerHTML='<div class="row between"><h1>Your notifications</h1><button class="btn" id="live-read-all">Mark all read</button></div><section class="card">'+(result.data.length?result.data.map(n=>`<article class="record"><div class="row between"><h3>${escape(n.title)}</h3><span class="pill">${n.read_at?'Read':'New'}</span></div><p>${escape(n.message)}</p><p class="muted small">${escape(n.created_at)}</p>${n.read_at?'':`<button class="btn" data-live-read="${Number(n.id)}">Mark read</button>`}</article>`).join(''):'<p>No notifications yet.</p>')+'</section>';
                else target.innerHTML='<div class="eyebrow">Verified donation records</div><h1>Donation history</h1><section class="card">'+(result.data.length?result.data.map(d=>`<article class="record"><div class="row"><div class="blood">${escape(d.blood_group)}</div><div><h3>${escape(d.donation_date)} · ${Number(d.units)} unit(s)</h3><p class="muted">${escape(d.hospital_name||'Request-based donation')}</p></div></div>${d.request_id?`<button class="btn" data-history-request="${Number(d.request_id)}">View request #${Number(d.request_id)}</button>`:''}</article>`).join(''):'<p>No completed donations found.</p>')+'</section>';
            }catch(error){if(current===generation)target.textContent=error.message;}
        }
        app.addEventListener('click',async e=>{
            const read=e.target.closest('[data-live-read]'),history=e.target.closest('[data-history-request]');
            if(history){go('details');await openRequest(Number(history.dataset.historyRequest));return;}
            if(!read && e.target.id!=='live-read-all')return;
            e.target.disabled=true;
            try{await api('read_notifications',read?{id:Number(read.dataset.liveRead)}:{});await loadActivity('alerts');}catch(error){banner.textContent=error.message;e.target.disabled=false;}
        });
        render = function () { previewRender(); modeNotice(); if (screen === 'public') loadDirectory(); if (screen === 'details') loadRequests(); if(screen==='create')loadCreate();if(['alerts','history'].includes(screen))loadActivity(screen); };
        app.addEventListener('submit', async e => {
            if (e.target.id !== 'login-form') return;
            e.preventDefault(); e.stopImmediatePropagation();
            const form = e.target, fields = form.querySelectorAll('input');
            const selected = document.getElementById('role').value;
            const submit = form.querySelector('button'); submit.disabled = true;
            try {
                await api('session');
                const result = await api('login', { email: fields[0].value, password: fields[1].value, portal: selected === 'hospital' ? 'hospital' : ['student','university-admin'].includes(selected)?'university':'personal' });
                user = result.user; role = user.role; window.dispatchEvent(new CustomEvent('bloodbridge:identity',{detail:user})); form.reset(); go(user.role==='admin'?'admin':user.role==='hospital'?'hospital':user.university_admin?'institutions':selected==='student'?'account':'details');
            } catch (error) { banner.textContent = error.message; }
            finally { submit.disabled = false; }
        }, true);
        app.addEventListener('click', async e => {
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
                    go(!user?'login':user.role==='admin'?'admin':user.role==='hospital'?'hospital':user.university_admin?'institutions':'details');
                }else render();
            } catch (error) { banner.textContent = error.message; }
        })();
    })();
}
