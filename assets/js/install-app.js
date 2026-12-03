(() => {
    const root=new URL('../../',document.currentScript.src);
    if('serviceWorker' in navigator&&window.isSecureContext){navigator.serviceWorker.register(new URL('sw.js',root),{scope:root.pathname}).catch(()=>{const status=document.querySelector('[data-install-status]');if(status)status.textContent='Offline fallback could not be prepared. You can still use the website online.';});}
    let prompt=null;
    window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event;document.querySelectorAll('[data-install-app]').forEach(button=>button.hidden=false);});
    window.addEventListener('appinstalled',()=>{prompt=null;document.querySelectorAll('[data-install-app]').forEach(button=>button.hidden=true);const status=document.querySelector('[data-install-status]');if(status)status.textContent='BloodBridge was added to your apps.';});
    document.addEventListener('click',async event=>{
        const button=event.target.closest('[data-install-app]');if(!button||!prompt)return;
        const current=prompt;prompt=null;button.hidden=true;await current.prompt();
        const choice=await current.userChoice;const status=document.querySelector('[data-install-status]');if(status)status.textContent=choice.outcome==='accepted'?'Installation requested. Follow your browser’s instructions.':'You can install later from your browser menu.';
    });
    if(matchMedia('(display-mode: standalone)').matches||navigator.standalone===true){const status=document.querySelector('[data-install-status]');if(status)status.textContent='You are already using the installed web app.';}
    if(!window.isSecureContext){const status=document.querySelector('[data-install-status]');if(status)status.textContent='Installation requires HTTPS hosting. Localhost can be used for development.';}
})();
