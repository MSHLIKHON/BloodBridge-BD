(() => {
    const paths={home:'M3 10 12 3l9 7v10H15v-7H9v7H3Z',search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',request:'M8 3h8l4 4v14H4V3h4m4 6v8m-4-4h8',community:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-3.87M13 3a4 4 0 0 1 0 8M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',university:'m2 9 10-6 10 6M4 10h16M6 10v8m6-8v8m6-8v8M3 21h18',account:'M20 21a8 8 0 0 0-16 0M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',alerts:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-9 13h6',logout:'M9 4H4v16h5m6-13 5 5-5 5m-7-5h12',sms:'M21 4H3v13h5l4 4v-4h9Z',phone:'M6 3H3v4c0 8 6 14 14 14h4v-4l-5-2-2 2a15 15 0 0 1-7-7l2-2Z',whatsapp:'M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l1.7-5A8.5 8.5 0 1 1 20.5 11.5ZM8 8c.5 4 2.5 6 6.5 7l1.5-2-2-1-1 1-3-3 1-1-1-2Z'};
    const icon=name=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.request}"/></svg>`;
    const routeIcon={public:'home',seeker:'home',donor:'home',details:'request',create:'request',community:'community',account:'account',institutions:'university',alerts:'alerts',history:'phone',hospital:'university',admin:'home'};
    let signedIn=false,identityVersion=0;
    window.addEventListener('bloodbridge:identity',e=>{identityVersion++;signedIn=!!e.detail;const n=app.querySelector('.public-nav');if(n)delete n.dataset.clear;update();});
    window.BloodBridgeContact=d=>{
        if(!d.contact||!/^\+8801[3-9][0-9]{8}$/.test(d.contact.number))return `<div class="direct-contact"><button class="contact-link" disabled title="Donor has not shared contact publicly">${icon('whatsapp')}WhatsApp</button><button class="contact-link" disabled title="Donor has not shared contact publicly">${icon('sms')}SMS</button></div><p class="contact-hint">Contact is private. Use Request blood to connect.</p>`;
        const n=d.contact.number,text=encodeURIComponent('Assalamu alaikum. I need '+d.blood_group+' blood. I found your profile on BloodBridge. Are you available to help?');
        const sms='sms:'+n+(/iPad|iPhone|iPod/.test(navigator.userAgent)?'&':'?')+'body='+text;
        return `<div class="direct-contact">${d.contact.whatsapp?`<a class="contact-link whatsapp-link" href="https://wa.me/${n.slice(1)}?text=${text}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')}WhatsApp</a>`:''}<a class="contact-link sms-link" href="${sms}">${icon('sms')}SMS request</a></div><p class="contact-hint">Opens your messaging app. Review and send yourself.</p>`;
    };
    async function signout(button){button.disabled=true;try{const s=await fetch('../../api/v1/index.php?action=session',{credentials:'same-origin'}).then(r=>r.json());const r=await fetch('../../api/v1/index.php?action=logout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':s.csrf_token},body:'{}'});if(!r.ok)throw Error('Sign out failed. Try again.');location.href='?live=1';}catch(e){toast(e.message);button.disabled=false;}}
    app.addEventListener('click',e=>{const out=e.target.closest('#header-signout,#account-signout');if(out){e.preventDefault();e.stopImmediatePropagation();signout(out);}},true);
    function update(){
        const links=app.querySelector('.account-links');if(links&&['hospital','admin'].includes(role)&&!links.querySelector('[data-go="review"]')){const b=document.createElement('button');b.className='btn';b.dataset.go='review';b.textContent='Prescription review';links.append(b);}
        if(['institutions','account'].includes(screen))app.querySelectorAll('.main .card:not([data-disclosure])').forEach(card=>{
            const title=card.querySelector('h2');if(!title||title.textContent==='Everyone belongs here.')return;
            if(screen==='account'&&!['My institution','Everything in one place','How people can contact me','My university clubs'].includes(title.textContent))return;
            card.dataset.disclosure='1';const details=document.createElement('details');details.name='workspace-sections';details.open=title.textContent==='Manage members'||title.textContent==='My institution';
            const summary=document.createElement('summary');summary.textContent=title.textContent;title.remove();details.append(summary);const content=document.createElement('div');content.className='disclosure-content';while(card.firstChild)content.append(card.firstChild);details.append(content);card.append(details);
        });
        app.querySelectorAll('.nav-icon:not([data-vector])').forEach(n=>{n.dataset.vector='1';n.innerHTML=icon(routeIcon[n.closest('[data-go]')?.dataset.go]||'account');});
        const nav=app.querySelector('.public-nav');
        if(nav&&!nav.dataset.clear){nav.dataset.clear='1';nav.innerHTML=`<button data-go="public" class="menu-link">${icon('home')}<span>Home</span></button><button id="jump-search" class="menu-link">${icon('search')}<span>Find blood</span></button><button data-go="details" class="menu-link">${icon('request')}<span>Requests</span></button><button data-go="community" class="menu-link">${icon('community')}<span>Community</span></button><button data-go="account" class="menu-link">${icon('university')}<span>My university</span></button><div class="auth-actions">${signedIn?`<button data-go="account" class="auth-account" aria-label="My account">${icon('account')}My account</button><button class="auth-out" id="header-signout" aria-label="Sign out">${icon('logout')}</button>`:`<button data-go="login" class="auth-signin">Sign in</button><a href="../../register.php" class="auth-register">Join BloodBridge <span aria-hidden="true">↗</span></a>`}</div>`;}
        if(screen==='login'){
            const select=document.getElementById('role');
            if(select&&!document.getElementById('portal-switch')){
                select.parentElement.hidden=true;select.parentElement.style.setProperty('display','none','important');select.setAttribute('aria-hidden','true');
                const portals=document.createElement('div');portals.id='portal-switch';portals.className='portal-switch';portals.setAttribute('aria-label','Choose your sign-in portal');portals.innerHTML=[['seeker','General','account'],['student','University','university'],['hospital','Hospital','phone']].map(([value,label,i])=>`<button type="button" data-portal="${value}" aria-pressed="${value==='seeker'}">${icon(i)}<span>${label}</span></button>`).join('');
                document.getElementById('login-form').before(portals);
                const hint=app.querySelector('.login-form>p.muted');if(hint)hint.textContent='Choose your community, then sign in with your email.';
                const footer=app.querySelector('.login-form .footer-note');if(footer)footer.textContent='Students and university admins use a verified personal account. Hospital staff use the hospital portal.';
                const admin=document.createElement('button');admin.type='button';admin.className='admin-entry';admin.textContent='Central administration';admin.dataset.portal='seeker';document.getElementById('login-form').after(admin);
            }
        }
        app.querySelectorAll('#account-signout:not([data-clear])').forEach(b=>{b.dataset.clear='1';b.className='btn signout-button';b.innerHTML=icon('logout')+'Sign out';});
    }
    app.addEventListener('click',e=>{
        const p=e.target.closest('[data-portal]');if(p){const select=document.getElementById('role');select.value=p.dataset.portal;app.querySelectorAll('#portal-switch button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.portal===p.dataset.portal)));const h=app.querySelector('.login-form>p.muted');if(h)h.textContent=p.classList.contains('admin-entry')?'Sign in with your central administrator account.':p.dataset.portal==='student'?'University access is verified after sign-in.':p.dataset.portal==='hospital'?'For staff of verified hospitals.':'For everyone who needs blood or wants to donate.';}
        if(p){const join=app.querySelector('.login-form a[href*="register.php"],.login-form a[href*="hospital_apply.php"]');if(join){join.href=p.dataset.portal==='hospital'?'../../hospital_apply.php':'../../register.php?portal='+(p.dataset.portal==='student'?'university':'general');join.textContent=p.dataset.portal==='hospital'?'Apply as hospital staff':p.dataset.portal==='student'?'Register as a university student':'Create a general account';}}
        const out=e.target.closest('#header-signout');if(out)signout(out);
    });
    const previousRender=render;render=function(){previousRender();update();};
    let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;update();});}).observe(app,{childList:true,subtree:true});
    const initialIdentityVersion=identityVersion;
    fetch('../../api/v1/index.php?action=me',{credentials:'same-origin'}).then(r=>{if(identityVersion!==initialIdentityVersion)return;signedIn=r.ok;const nav=app.querySelector('.public-nav');if(nav)delete nav.dataset.clear;update();}).catch(()=>{});update();
})();
