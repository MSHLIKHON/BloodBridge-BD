/* One footer and one navigation treatment for every phase and live screen. */
(() => {
    const paths={public:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',details:'M5 3h14v18H5Zm4 5h6m-6 4h6m-6 4h4',create:'M12 5v14M5 12h14',alerts:'M6 8a6 6 0 0 1 12 0c0 6 3 7 3 9H3c0-2 3-3 3-9m4 13h4',account:'M4 21a8 8 0 0 1 16 0M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',institutions:'m2 9 10-6 10 6M4 10h16M6 10v8m6-8v8m6-8v8M3 21h18',history:'M3 12a9 9 0 1 0 3-7M3 3v6h6m3-3v6l4 2',stock:'M3 7h18v14H3Zm-1-4h20v4H2Zm7 8h6',reports:'M4 3h16v18H4Zm4 14v-4m4 4V7m4 10v-7'};
    paths.users=paths.account;paths.login=paths.account;paths.chat='M21 4H3v13h5l4 4v-4h9Z';
    const svg=route=>`<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[route]||paths[['seeker','donor','admin'].includes(route)?'public':route==='verification'||route==='hospital'?'institutions':'details']}"/></svg>`;
    const live=new URLSearchParams(location.search).get('live')==='1';
    let identity=null;
    const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
        for(const entry of entries){
            if(entry.target.isConnected)app.classList.toggle('footer-visible',entry.isIntersecting);
        }
    }):null;
    function renderFooter(footer){
        const signedIn=live&&identity;
        const destination=signedIn?identity.role==='admin'?'admin':identity.role==='hospital'?'hospital':
            identity.university_admin?'institutions':identity.role:'login';
        const links=signedIn
            ?`<button data-go="${destination}">আমার কাজ</button><button data-go="chat">সহায়তা ও চ্যাট</button>`
            :`<a href="../../register.php">নিবন্ধন</a><button data-go="login">প্রবেশ করুন</button><button data-go="chat">সহায়তা ও চ্যাট</button>`;
        footer.innerHTML=`<div class="bb-footer-content">
            <button class="bb-footer-brand" data-go="public" aria-label="BloodBridge BD হোম">
                <img class="bb-symbol" src="../../assets/icons/app-192.png" width="40" height="40" alt="">
                <span>Blood<span class="bb-accent">Bridge</span> BD</span>
            </button>
            <nav aria-label="ফুটারের লিংক">
                <button data-footer-search>রক্ত খুঁজুন</button>
                ${links}
                <a href="../../install.php">অ্যাপ ইনস্টল</a>
            </nav>
            <button class="bb-top" data-footer-top>উপরে যান <span aria-hidden="true">↑</span></button>
        </div>
        <div class="bb-footer-base"><span>© ${new Date().getFullYear()} BloodBridge BD</span><span>বাংলাদেশ</span></div>`;
    }
    window.addEventListener('bloodbridge:identity',event=>{
        identity=event.detail;
        const footer=app.querySelector(':scope>.app-footer');
        if(footer)renderFooter(footer);
    });
    app.addEventListener('click',event=>{
        if(event.target.closest('[data-footer-search]')){
            if(screen!=='public')go('public');
            const search=document.getElementById('find-blood');
            search?.scrollIntoView({block:'start'});
            search?.querySelector('select')?.focus({preventScroll:true});
        }
        if(event.target.closest('[data-footer-top]')){
            window.scrollTo(0,0);
            const top=app.querySelector('.top');
            if(top){top.tabIndex=-1;top.focus({preventScroll:true});}
        }
    });
    function normalize(){
        app.querySelectorAll('.public-footer').forEach(node=>node.remove());
        let footer=app.querySelector(':scope>.app-footer');
        if(!footer){
            footer=document.createElement('footer');
            footer.className='app-footer bb-footer';
            footer.lang='bn';
            renderFooter(footer);
            app.append(footer);
            app.classList.remove("footer-visible");
            observer?.disconnect();
            observer?.observe(footer);
        }
        const auth=['login','register','otp'].includes(screen);
        const bars=[...app.querySelectorAll('.bottom')];let bottom=bars.shift();bars.forEach(node=>node.remove());
        if(auth){bottom?.remove();app.classList.remove('has-bottom-navigation');return;}
        if(!bottom){bottom=document.createElement('nav');bottom.className='bottom';app.append(bottom);}
        bottom.setAttribute('aria-label','Main navigation');
        const routes=nav(),signature=JSON.stringify([screen,routes]);
        bottom.style.gridTemplateColumns=`repeat(${routes.length}, minmax(0, 1fr))`;
        if(bottom.dataset.footerSignature!==signature||[...bottom.querySelectorAll('button')].some(b=>b.querySelectorAll('.nav-icon').length!==1)){
            bottom.replaceChildren(...routes.map(([label,route])=>{const b=document.createElement('button');b.type='button';b.dataset.go=route;b.dataset.iconReady='1';b.className=screen===route?'active':'';if(screen===route)b.setAttribute('aria-current','page');b.innerHTML='<span class="nav-icon" data-vector="1" aria-hidden="true">'+svg(route)+'</span>';const text=document.createElement('span');text.className='bottom-label';text.textContent=label;b.append(text);return b;}));
            bottom.dataset.footerSignature=signature;
        }
        if(bottom.parentElement!==app||app.lastElementChild!==bottom)app.append(bottom);
        if(footer.nextElementSibling!==bottom)app.insertBefore(footer,bottom);
        app.classList.add('has-bottom-navigation');
    }
    const before=render;render=function(){before();normalize();};
    // Asynchronous account/approval loaders can replace a complete shell.
    new MutationObserver(normalize).observe(app,{childList:true,subtree:true});
    normalize();
})();
