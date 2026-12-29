(() => {
 if(new URLSearchParams(location.search).get('live')!=='1')return;
 const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let switching=false,readVersion=0;
 let token='',thread=0,community=0,timer=null,generation=0,owner=0,loading=0,pageBefore=0,olderBefore=0;const drafts=new Map();
 function saveDraft(){const form=document.getElementById('chat-compose');if(form&&owner&&form.dataset.thread)drafts.set(owner+':'+form.dataset.thread,form.elements.body.value);}
 function clearDrafts(){drafts.clear();owner=0;}
 async function api(action,body,params={}){
  const r=await fetch('../../api/v1/index.php?'+new URLSearchParams({action,...params}),{credentials:'same-origin',method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-CSRF-Token':token}:{},body:body?JSON.stringify(body):undefined});
  const d=await r.json();if(d.csrf_token)token=d.csrf_token;if(!r.ok){const error=Error(d.error||'Chat unavailable. Please sign in and try again.');error.status=r.status;if(r.status===401)clearDrafts();throw error;}return d;
 }
 async function messages(){
  const target=document.getElementById('chat-messages'),own=generation,selected=thread,cursor=pageBefore,version=++readVersion;if(!thread||!target)return;
  try{
   const d=await api('chat',null,{id:thread,before:cursor});if(version!==readVersion||own!==generation||selected!==thread||cursor!==pageBefore||!target.isConnected)return;
   olderBefore=Number(d.older_before)||0;document.getElementById('chat-older').hidden=!d.has_older;document.getElementById('chat-latest').hidden=!cursor;document.getElementById('chat-history-label').textContent=cursor?'আগের বার্তা':'সাম্প্রতিক বার্তা';
   const connection=document.getElementById('chat-connection');connection.hidden=true;connection.textContent='';
   const review=document.getElementById('chat-review-reports');if(review)review.hidden=!d.can_moderate;
   const kind=target.closest('.messenger')?.dataset.chatKind;
   const signature=JSON.stringify([d.can_moderate,d.data]);
   const bottom=!target.dataset.signature||target.scrollHeight-target.scrollTop-target.clientHeight<80;
   if(target.dataset.signature!==signature&&!target.querySelector('.message-moderation[open]')){
    target.innerHTML=d.data.length?d.data.map(m=>`<article class="message-row ${Number(m.is_self)?'mine':'theirs'}">${Number(m.is_self)?'':`<span class="message-avatar" aria-hidden="true">${safe(m.sender.trim().charAt(0).toUpperCase())}</span>`}<div class="message-stack">${Number(m.is_self)?'':`<strong class="message-sender">${safe(m.sender)}</strong>`}<div class="message-bubble ${Number(m.is_hidden)?'message-removed':''}"><p>${safe(m.body)}</p><time>${safe(m.created_at.slice(11,16))}</time></div>${d.can_moderate?`<details class="message-moderation"><summary>${Number(m.is_hidden)?'ফিরিয়ে আনুন':'বার্তা নিয়ন্ত্রণ'}</summary><form class="chat-moderation-form" data-message="${m.id}" data-hidden="${Number(m.is_hidden)?'0':'1'}"><label>কারণ<input name="reason" minlength="3" maxlength="500" required placeholder="কারণ লিখুন"></label><button type="submit">${Number(m.is_hidden)?'বার্তা ফিরিয়ে আনুন':'বার্তা লুকান'}</button><p role="alert"></p></form></details>`:thread===community&&!Number(m.is_self)&&!Number(m.is_hidden)?`<details class="message-moderation"><summary>অভিযোগ করুন</summary><form class="chat-report-form" data-message="${m.id}"><label>সমস্যা কী?<input name="reason" minlength="3" maxlength="500" required placeholder="ব্যক্তিগত তথ্য ছাড়া কারণ লিখুন"></label><button type="submit">অভিযোগ পাঠান</button><p role="status"></p></form></details>`:''}</div></article>`).join(''):`<div class="chat-empty"><span aria-hidden="true">♡</span><strong>${kind==='support'?'কীভাবে সাহায্য করতে পারি?':kind==='request'?'রক্তের অনুরোধ নিয়ে কথা বলুন':'আলোচনা শুরু করুন'}</strong><p>${kind==='support'?'মূল অ্যাডমিনকে আপনার প্রশ্ন জানান।':kind==='request'?'রক্তদানের সময় ও স্থান নিয়ে কথা বলতে পারেন।':'এখানে সবাই আপনার বার্তা দেখতে পাবেন।'}</p></div>`;
    target.dataset.signature=signature;
    if(bottom)target.scrollTop=target.scrollHeight;
   }
   document.getElementById('chat-compose').hidden=false;
  }catch(e){if(version===readVersion&&own===generation&&selected===thread&&cursor===pageBefore&&target.isConnected){
   const form=document.getElementById('chat-compose'),connection=document.getElementById('chat-connection');
   if(e.status===401||e.status===403){drafts.delete(owner+':'+selected);form.reset();form.hidden=true;delete target.dataset.signature;target.innerHTML='<p>'+safe(e.message)+'</p><button class="btn" data-go="login">আবার প্রবেশ করুন</button>';}
   else{connection.hidden=false;connection.textContent='সংযোগ বিচ্ছিন্ন। আবার চেষ্টা চলছে। আপনার লেখা এখানে আছে।';}
  }}
 }
 async function load(){
  clearInterval(timer);const target=document.getElementById('chat-content'),own=generation,version=++loading;readVersion++;pageBefore=0;olderBefore=0;
  try{
   await api('session');const me=await api('me');if(own!==generation||version!==loading||!target.isConnected)return;
   if(owner!==Number(me.user.id)){drafts.clear();owner=Number(me.user.id);}
   const d=await api('chats');if(own!==generation||version!==loading||!target.isConnected)return;
   community=Number(d.community_id);
   if(!thread){thread=community||Number((await api('chat_open',{kind:'community'})).id);community=thread;}
   if(own!==generation||version!==loading||!target.isConnected)return;
   const group=thread===community;
   const admin=me.user.role==='admin';
   const supportThreads=d.data.filter(item=>!item.request_id);
   const supportButton=admin?'সহায়তার বার্তা':'ব্যক্তিগত সহায়তা';
   const supportOptions=supportThreads.map(item=>`<option value="${Number(item.id)}">${safe(item.owner)}</option>`).join('');
   const requestOptions=d.requests.map(item=>`<option value="${Number(item.id)}">#${Number(item.id)} · ${safe(item.blood_group)}</option>`).join('');
   const selected=d.data.find(t=>Number(t.id)===thread),request=!!selected?.request_id;
   if(!group&&!selected)throw Error('কথোপকথনটি পাওয়া যায়নি। আবার চেষ্টা করুন।');
   const kind=group?'community':request?'request':'support';
   const title=group?'কমিউনিটি':request?'অনুরোধ #'+selected.request_id:admin?'সহায়তা · '+safe(selected?.owner):supportButton;
   const audience=group?'সাইন ইন করা সবাই এই বার্তা দেখবেন।':request?'অনুরোধকারী, নির্বাচিত রক্তদাতা ও মূল অ্যাডমিন দেখবেন।':'শুধু অ্যাকাউন্টের মালিক ও মূল অ্যাডমিন দেখবেন।';
   const inbox=admin?`<div id="support-inbox" hidden><label>কার বার্তা দেখবেন?
       <select id="support-select"><option value="">বেছে নিন</option>${supportOptions}</select></label>
       ${supportOptions?'':'<span>এখনও কোনো সহায়তার বার্তা আসেনি।</span>'}<button type="button" class="btn" data-close-inbox="support-inbox">ফিরে যান</button></div>`:'';
   const requests=requestOptions?`<div id="request-inbox" hidden><label>রক্তের অনুরোধ
       <select id="chat-request"><option value="">বেছে নিন</option>${requestOptions}</select></label><button type="button" class="btn" data-close-inbox="request-inbox">ফিরে যান</button></div>`:'';
   const tabs=`<nav class="chat-destinations" aria-label="কথোপকথনের ধরন">
       <button type="button" id="chat-community" aria-pressed="${group}">${icon('people')}<span>কমিউনিটি<small>সবার জন্য</small></span></button>
       <button type="button" id="chat-support" aria-pressed="${!group&&!request}">${icon('lock')}<span>${supportButton}<small>ব্যক্তিগত</small></span></button>
       ${requestOptions?`<button type="button" id="chat-requests" aria-pressed="${request}">${icon('request')}<span>অনুরোধ<small>নির্দিষ্ট দাতা</small></span></button>`:''}
   </nav>`;
   target.innerHTML=`<section class="messenger messenger-${kind}" data-chat-kind="${kind}" aria-label="BloodBridge messenger"><header class="messenger-header"><button class="chat-icon-button" data-go="${admin?'admin':'public'}" aria-label="ফিরে যান">${icon('back')}</button>${group?'<div class="group-avatar" aria-hidden="true"><span>B</span><span>+</span><span>♡</span></div>':`<div class="support-avatar" aria-hidden="true">${icon(request?'request':'lock')}</div>`}<div class="messenger-title"><h1>${title}</h1></div>
   <details class="chat-menu"><summary aria-label="চ্যাটের তথ্য ও তালিকা">${icon('more')}</summary>
   <div class="chat-menu-panel"><p>ব্যক্তিগত চিকিৎসার কাগজপত্র এখানে পাঠাবেন না।</p>
   <label>কথোপকথন<select id="chat-thread"><option value="">বেছে নিন</option>
   <option value="${community}" ${group?'selected':''}>কমিউনিটি</option>
   ${d.data.map(t=>`<option value="${Number(t.id)}" ${Number(t.id)===thread?'selected':''}>${t.request_id?'অনুরোধ #'+Number(t.request_id):'সহায়তা'} · ${safe(t.owner)}</option>`).join('')}</select></label></div></details></header>
   ${tabs}${inbox}${requests}
   <div class="chat-identity" role="note">${icon(group?'people':request?'request':'lock')}<span>${audience}</span></div>
   <button type="button" id="chat-review-reports" hidden>অভিযোগ দেখুন</button>
   <div class="chat-history" aria-label="আগের বার্তা"><button type="button" id="chat-older" hidden>আগের বার্তা ↑</button><span id="chat-history-label">সাম্প্রতিক বার্তা</span><button type="button" id="chat-latest" hidden>সাম্প্রতিক বার্তায় ফিরুন ↓</button></div><div id="chat-messages" class="messenger-messages" role="log" aria-label="কথোপকথনের বার্তা" aria-live="polite">বার্তা আসছে…</div><p id="chat-connection" class="chat-connection" role="status" hidden></p><form id="chat-compose" data-thread="${thread}" class="messenger-compose" hidden><label class="message-input"><span class="sr-only">আপনার বার্তা</span><textarea name="body" maxlength="2000" rows="1" placeholder="${group?'সবার জন্য লিখুন…':request?'অনুরোধ নিয়ে লিখুন…':'ব্যক্তিগত বার্তা লিখুন…'}" required></textarea></label><button class="chat-send" aria-label="বার্তা পাঠান">${icon('send')}</button><p id="chat-error" role="alert"></p></form></section>`;
   const input=document.querySelector('#chat-compose textarea');input.value=drafts.get(owner+':'+thread)||'';if(input.value){input.style.height=Math.min(input.scrollHeight,120)+'px';}
   await messages();if(own===generation&&version===loading&&target.isConnected)timer=setInterval(()=>{if(screen==='chat'&&!document.hidden)messages();},3000);
  }catch(e){if(own===generation&&version===loading&&target.isConnected)target.innerHTML='<section class=card><p>'+safe(e.message)+'</p>'+(e.status===401||e.status===403?'<button class=btn data-go=login>চ্যাটে প্রবেশ করুন</button>':'<button class=btn id=chat-retry>আবার চেষ্টা করুন</button>')+'</section>';}
 }
 async function reports(){
  const own=generation;try{
   const d=await api('chat_reports');if(own!==generation||screen!=='chat')return;
   let dialog=document.getElementById('chat-report-dialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='chat-report-dialog';dialog.setAttribute('aria-label','Reported community messages');document.getElementById('chat-content').append(dialog);}
   dialog.innerHTML=`<header><h2>অভিযোগের তালিকা</h2><button id="chat-close-reports" type="button" aria-label="অভিযোগের তালিকা বন্ধ করুন">×</button></header><p class="small muted">বার্তা লুকানো ও অভিযোগের নিষ্পত্তি আলাদা কাজ।</p>${d.data.length?d.data.map(r=>`<article class="report-review"><strong>${safe(r.sender)}</strong><p class="reported-body">${safe(r.body)}</p><p><b>অভিযোগ</b> ${safe(r.reason)}</p><small>জানিয়েছেন ${safe(r.reporter)} · ${safe(r.created_at)}</small><details><summary>বার্তা লুকান</summary><form class="chat-moderation-form" data-message="${r.message_id}" data-hidden="1"><label>কেন লুকাচ্ছেন?<input name="reason" minlength="3" maxlength="500" required></label><button>বার্তা লুকান</button><p role="alert"></p></form></details><form class="chat-report-resolve" data-report="${r.id}"><label>সিদ্ধান্ত লিখুন<input name="reason" minlength="3" maxlength="500" required></label><button>অভিযোগের নিষ্পত্তি করুন</button><p role="status"></p></form></article>`).join(''):'<p>কোনো অভিযোগ অপেক্ষায় নেই।</p>'}`;
   if(!dialog.open)dialog.showModal();
  }catch(error){toast(error.message);}
 }
 const icon=name=>{const paths={people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-3.87M13 3a4 4 0 0 1 0 8M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',lock:'M5 10h14v11H5Zm3 0V6a4 4 0 0 1 8 0v4m-4 5v2',request:'M5 3h14v18H5Zm4 5h6m-6 4h6m-6 4h4',back:'m15 18-6-6 6-6',more:'M12 5h.01M12 12h.01M12 19h.01',send:'m5 12 7-7 7 7m-7-7v14'};return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;};
 const fit=()=>document.documentElement.style.setProperty('--chat-height',(window.visualViewport?.height||window.innerHeight)+'px');
 window.visualViewport?.addEventListener('resize',fit);window.addEventListener('resize',fit);fit();
 const before=render;render=function(){switching=false;saveDraft();clearInterval(timer);generation++;thread=0;document.body.classList.toggle('messenger-mode',screen==='chat');before();if(screen==='chat'){document.documentElement.lang='bn';app.innerHTML='<div id="chat-content">কথোপকথন খুলছে…</div>';load();}};
 const entry=document.createElement('button');entry.className='chat-entry';entry.type='button';entry.textContent='চ্যাট';entry.setAttribute('aria-label','চ্যাট খুলুন');entry.onclick=()=>go('chat');document.body.append(entry);
 window.addEventListener('bloodbridge:identity',e=>{if(!e.detail){clearDrafts();const f=document.getElementById('chat-compose');if(f)f.reset();if(screen==='chat')render();}});
 async function open(body){
  if(switching)return;
  switching=true;
  const own=generation;
  try{const d=await api('chat_open',body);if(own!==generation||screen!=='chat')return;saveDraft();thread=Number(d.id);if(body.kind==='community')community=thread;await load();}catch(e){if(own===generation)toast(e.message);}
  finally{if(own===generation)switching=false;}
 }
 function toggleInbox(id){
  const panel=document.getElementById(id);
  if(!panel)return;
  const show=panel.hidden;
  document.querySelectorAll('#support-inbox,#request-inbox').forEach(item=>item.hidden=true);
  panel.hidden=!show;
  if(show)panel.querySelector('select').focus();
 }
 app.addEventListener('click',e=>{const button=e.target.closest('button');if(button?.id==='chat-older'&&olderBefore){pageBefore=olderBefore;delete document.getElementById('chat-messages').dataset.signature;document.getElementById('chat-latest').hidden=false;messages();}if(button?.id==='chat-latest'){pageBefore=0;delete document.getElementById('chat-messages').dataset.signature;messages();}if(button?.id==='chat-retry'){thread=0;load();}if(button?.id==='chat-review-reports')reports();if(button?.id==='chat-close-reports')document.getElementById('chat-report-dialog')?.close();if(button?.dataset.closeInbox)return toggleInbox(button.dataset.closeInbox);
 if(button?.id==='chat-requests')return toggleInbox('request-inbox');
 if(button?.id==='chat-support'&&document.getElementById('support-inbox'))return toggleInbox('support-inbox');
 if(button?.id==='chat-support'&&document.querySelector('.messenger')?.dataset.chatKind!=='support')open({request_id:0});if(button?.id==='chat-community'&&thread===community){document.querySelectorAll('#support-inbox,#request-inbox').forEach(item=>item.hidden=true);return;}if(button?.id==='chat-community'&&thread!==community)open({kind:'community'});});
 app.addEventListener('change',e=>{if(switching)return;if(e.target.id==='support-select'&&e.target.value){saveDraft();thread=Number(e.target.value);load();return;}if(e.target.id==='chat-thread'){saveDraft();readVersion++;thread=Number(e.target.value);if(thread)load();else{document.getElementById('chat-compose').hidden=true;document.getElementById('chat-messages').textContent='উপর থেকে কথোপকথন বেছে নিন।';}}if(e.target.id==='chat-request'&&e.target.value)open({request_id:Number(e.target.value)});});
 app.addEventListener('input',e=>{if(e.target.matches('#chat-compose textarea')){e.target.style.height='auto';e.target.style.height=Math.min(e.target.scrollHeight,120)+'px';saveDraft();}});
 app.addEventListener('keydown',e=>{if(e.target.matches('#chat-compose textarea')&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!e.target.form.querySelector('button').disabled)e.target.form.requestSubmit();}});
 app.addEventListener('submit',async e=>{
  if(e.target.matches('.chat-report-form,.chat-report-resolve')){
   e.preventDefault();e.stopImmediatePropagation();const f=e.target,b=f.querySelector('button'),isReport=f.matches('.chat-report-form'),own=generation;b.disabled=true;
   try{await api(isReport?'chat_report':'chat_report_resolve',{id:Number(isReport?f.dataset.message:f.dataset.report),reason:f.elements.reason.value});if(own!==generation||!f.isConnected)return;if(isReport){f.reset();f.querySelector('[role=status]').textContent='অভিযোগ জমা হয়েছে। অ্যাডমিন দেখবেন।';}else await reports();}
   catch(error){if(f.isConnected)f.querySelector('[role=status]').textContent=error.message;b.disabled=false;}return;
  }
  if(e.target.matches('.chat-moderation-form')){
   e.preventDefault();e.stopImmediatePropagation();const f=e.target,b=f.querySelector('button'),own=generation,selected=thread;b.disabled=true;
   try{await api('chat_moderate',{message_id:Number(f.dataset.message),hidden:f.dataset.hidden==='1',reason:f.elements.reason.value});if(own===generation&&selected===thread){f.closest('details')?.removeAttribute('open');await messages();if(document.getElementById('chat-report-dialog')?.open)await reports();}}
   catch(error){if(f.isConnected)f.querySelector('[role=alert]').textContent=error.message;}finally{b.disabled=false;}return;
  }
  if(e.target.id!=='chat-compose')return;e.preventDefault();e.stopImmediatePropagation();const f=e.target,b=f.querySelector('button'),selected=Number(f.dataset.thread),own=generation,sender=owner;if(switching||selected!==thread){document.getElementById('chat-error').textContent='কথোপকথন বদলাচ্ছে। একটু অপেক্ষা করুন।';return;}b.disabled=true;saveDraft();
  try{const body=f.elements.body.value;await api('chat_send',{thread_id:selected,body});if(drafts.get(sender+':'+selected)===body)drafts.delete(sender+':'+selected);if(own!==generation||selected!==thread||!f.isConnected)return;if(f.elements.body.value===body){f.reset();f.elements.body.style.height='auto';}document.getElementById('chat-error').textContent='';pageBefore=0;delete document.getElementById('chat-messages').dataset.signature;await messages();}
  catch(error){if(own===generation&&selected===thread&&f.isConnected)document.getElementById('chat-error').textContent=error.status?error.message:'বার্তা পাঠানো হয়েছে কি না নিশ্চিত হওয়া যায়নি। আবার পাঠানোর আগে তালিকা দেখুন।';}
  finally{b.disabled=false;}
 },true);
})();
