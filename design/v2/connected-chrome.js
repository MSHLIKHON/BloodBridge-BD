/* Custom live views also use the authenticated identity in the shared header. */
(() => {
    if(new URLSearchParams(location.search).get('live')!=='1')return;
    let identity=null;
    window.addEventListener('bloodbridge:identity',event=>{identity=event.detail;});
    const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const previous=shell;
    shell=function(content){
        const label=identity?safe(identity.name)+' · '+safe(identity.role):'BloodBridge community';
        return previous(content).replace(/<small>[^<]*workspace · Demo<\/small>/,'<small>'+label+'</small>');
    };
})();
