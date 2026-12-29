(() => {
    if(new URLSearchParams(location.search).get('live')!=='1')return;
    const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const kinds={Requests:'রক্তের অনুরোধ',Donations:'রক্তদান',Stock:'হাসপাতালের মজুত',Clubs:'ক্লাব',Audit:'কাজের ইতিহাস'};
    const columns={
        id:'নম্বর',blood_group:'রক্তের গ্রুপ',units:'ইউনিট',source_type:'উৎস',status:'অবস্থা',
        outcome:'ফলাফল',accepted_by:'নির্বাচিত দাতার আইডি',donor_confirmed_at:'দাতার সম্মতির সময়',
        donor_reported_at:'রক্তদানের তথ্য জমা',prescription_status:'প্রেসক্রিপশন',created_at:'সময়',
        donor_id:'দাতার আইডি',hospital_id:'হাসপাতালের আইডি',request_id:'অনুরোধ নম্বর',
        direct_donation_id:'সরাসরি রক্তদানের নম্বর',donation_date:'রক্তদানের তারিখ',user_id:'ব্যবহারকারীর আইডি',
        action:'কাজ',entity_type:'বিষয়',entity_id:'রেকর্ড নম্বর',details:'বিস্তারিত',
        reserved_units:'সংরক্ষিত',available:'পাওয়া যাবে',low_stock_threshold:'ন্যূনতম মজুত',
        university:'বিশ্ববিদ্যালয়',approved_members:'অনুমোদিত সদস্য',confirmed_donations:'নিশ্চিত রক্তদান'
    };
    const states={Pending:'অপেক্ষায়',Approved:'অনুমোদিত',Rejected:'প্রত্যাখ্যাত',Accepted:'গৃহীত',
        Completed:'সম্পন্ন',Reviewed:'যাচাই হয়েছে',Cancelled:'বাতিল',Received:'রক্ত পাওয়া গেছে',Donor:'রক্তদাতা','Blood Bank':'ব্লাড ব্যাংক'};
    const dateParts=new Intl.DateTimeFormat('en',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    const part=type=>dateParts.find(item=>item.type===type).value;
    const today=[part('year'),part('month'),part('day')].join('-');
    let filters={kind:'Requests',from:today.slice(0,7)+'-01',to:today},generation=0;

    function table(data){
        const keys=Object.keys(data.data[0]);
        const label=key=>key==='name'?(data.kind==='Stock'?'হাসপাতাল':'ক্লাবের নাম'):columns[key]||key;
        const cell=(row,key)=>{
            const value=row[key];
            const display=['status','source_type','prescription_status','outcome'].includes(key)?states[value]||value:value;
            return `<td data-label="${safe(label(key))}">${safe(display??'—')}</td>`;
        };
        return `<div class="report-scroll" tabindex="0" role="region" aria-label="রিপোর্টের ফলাফল">
            <table aria-label="${kinds[data.kind]}"><thead><tr>${keys.map(key=>`<th scope="col">${safe(label(key))}</th>`).join('')}</tr></thead>
            <tbody>${data.data.map(row=>`<tr>${keys.map(key=>cell(row,key)).join('')}</tr>`).join('')}</tbody></table></div>`;
    }

    function prepare(form){
        const snapshot=['Stock','Clubs'].includes(form.elements.kind.value);
        const dates=form.querySelector('fieldset');
        dates.hidden=snapshot;
        dates.disabled=snapshot;
        form.querySelector('.snapshot-note').hidden=!snapshot;
        document.getElementById('live-report-export').hidden=true;
        document.getElementById('live-report-results').textContent='ফলাফল দেখতে “রিপোর্ট দেখুন” চাপুন।';
        generation++;
    }

    async function load(){
        const current=++generation;
        const target=document.getElementById('live-report-results');
        const download=document.getElementById('live-report-export');
        const params=new URLSearchParams(filters);
        target.textContent='রিপোর্ট তৈরি হচ্ছে…';
        download.hidden=true;
        try{
            const response=await fetch('../../api/v1/index.php?action=reports&'+params,{credentials:'same-origin'});
            const data=await response.json();
            if(!response.ok)throw Error(data.error||'রিপোর্ট পাওয়া যায়নি।');
            if(screen!=='reports'||current!==generation||!target.isConnected)return;
            const range=data.snapshot?'বর্তমান তথ্য':safe(data.from)+' থেকে '+safe(data.to);
            target.innerHTML=`<h2>${kinds[data.kind]}</h2><p class="muted">${range} · ${data.data.length}টি রেকর্ড</p>`+
                (data.data.length?table(data):'<p>কোনো তথ্য পাওয়া যায়নি। অন্য সময় বা রিপোর্ট বেছে দেখুন।</p>');
            if(data.data.length){
                params.set('export','csv');
                download.href='../../reports.php?'+params;
                download.hidden=false;
            }
        }catch(error){
            if(current===generation&&target.isConnected)target.textContent='রিপোর্ট পাওয়া যায়নি। আবার “রিপোর্ট দেখুন” চাপুন।';
        }
    }
    const before=render;
    render=function(){
        if(screen!=='reports'){before();return;}
        app.innerHTML=shell(`<h1>রিপোর্ট</h1><section class="card"><form id="live-report-form">
            <label>কোন রিপোর্ট দেখবেন?
                <select name="kind">${Object.entries(kinds).map(([key,label])=>`<option value="${key}" ${key===filters.kind?'selected':''}>${label}</option>`).join('')}</select>
            </label>
            <fieldset class="fields"><label>শুরুর তারিখ<input type="date" name="from" value="${safe(filters.from||today.slice(0,7)+'-01')}" max="${today}" required></label>
                <label>শেষের তারিখ<input type="date" name="to" value="${safe(filters.to||today)}" max="${today}" required></label></fieldset>
            <p class="snapshot-note" hidden>এই রিপোর্টে বর্তমান তথ্য দেখানো হয়।</p>
            <div class="row"><button class="btn primary">রিপোর্ট দেখুন</button>
                <a class="btn" id="live-report-export" hidden>CSV ডাউনলোড করুন</a></div>
            <p class="small muted">পর্দায় সর্বোচ্চ ২০০টি রেকর্ড। CSV ফাইলে সর্বোচ্চ ৫,০০০টি।</p>
        </form></section><section class="card" id="live-report-results" aria-live="polite"></section>`);
        const banner=document.querySelector('body>.notice');
        if(banner)banner.textContent='মূল অ্যাডমিন';
        prepare(document.getElementById('live-report-form'));
        load();
    };
    app.addEventListener('input',event=>{
        if(event.target.form?.id==='live-report-form')prepare(event.target.form);
    });
    app.addEventListener('submit',event=>{
        const form=event.target;
        if(form.id!=='live-report-form')return;
        event.preventDefault();
        event.stopImmediatePropagation();
        prepare(form);
        const values=Object.fromEntries(new FormData(form));
        if(values.from>values.to){
            document.getElementById('live-report-results').textContent='শেষের তারিখ শুরুর তারিখের আগে হতে পারে না।';
            return;
        }
        filters=values;
        load();
    },true);
})();
