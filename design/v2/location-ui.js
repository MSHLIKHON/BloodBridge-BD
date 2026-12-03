(() => {
    if(new URLSearchParams(location.search).get('live')!=='1')return;
    let token='';
    async function api(action,body){const r=await fetch('../../api/v1/index.php?'+new URLSearchParams({action}),{credentials:'same-origin',method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-CSRF-Token':token}:{},body:body?JSON.stringify(body):undefined});const d=await r.json();if(d.csrf_token)token=d.csrf_token;if(!r.ok)throw Error(d.error||'Location settings unavailable.');return d;}
    async function load(){const target=document.getElementById('map-location-content');try{
        await api('session');const {data}=await api('map_location');if(screen!=='location'||!target.isConnected)return;
        target.innerHTML='<form id="map-location-form"><p>Choose coordinates for a nearby public landmark or hospital, rather than your home. Only rounded coordinates are saved. Sharing expires from search results after 30 days unless renewed.</p><div class="fields"><label>Latitude<input name="latitude" type="number" step="any" min="20.5" max="26.7" placeholder="23.79"></label><label>Longitude<input name="longitude" type="number" step="any" min="88" max="92.7" placeholder="90.41"></label></div><label class="check"><input name="consent" type="checkbox">I agree to show my approximate area on the donor map when I am eligible and available.</label><p class="muted small">No continuous tracking or device location access. This does not change your screening status.</p><div class="row"><button class="btn primary" type="submit">Save sharing preference</button><button class="btn" type="button" id="revoke-map-location">Stop sharing and clear location</button></div><p id="map-location-message" role="status"></p></form>';
        const form=target.querySelector('form');form.elements.latitude.value=data.latitude??'';form.elements.longitude.value=data.longitude??'';form.elements.consent.checked=data.consent;
        form.querySelector('#map-location-message').textContent=data.consent?'Location sharing is enabled. Only eligible, available donors appear in search.':'Location sharing is off.';
    }catch(e){if(target.isConnected)target.textContent=e.message;}}
    const before=render;render=function(){if(screen!=='location'){before();return;}app.innerHTML=shell('<div class="eyebrow">Your privacy controls</div><h1>Map location sharing</h1><section class="card" id="map-location-content">Loading your settings…</section>');const banner=document.querySelector('body>.notice');if(banner)banner.textContent='Your own location settings · Sharing is optional.';load();};
    async function save(form,revoke){const message=form.querySelector('#map-location-message');const buttons=[...form.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{
        const consent=!revoke&&form.elements.consent.checked;
        await api('map_location_update',{consent,latitude:consent?form.elements.latitude.value:null,longitude:consent?form.elements.longitude.value:null});
        if(form.isConnected)await load();
    }catch(e){if(message.isConnected)message.textContent=e.message;}finally{buttons.forEach(b=>b.disabled=false);}}
    app.addEventListener('submit',e=>{if(e.target.id!=='map-location-form')return;e.preventDefault();e.stopImmediatePropagation();save(e.target,false);},true);
    app.addEventListener('click',e=>{if(e.target.id==='revoke-map-location')save(e.target.closest('form'),true);});
})();
