(() => {
    if(new URLSearchParams(location.search).get('live')!=='1')return;
    const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    let hierarchy={},map=null,generation=0;
    const options=(values,label)=>`<option value="">All ${label}</option>`+values.map(v=>`<option>${safe(v)}</option>`).join('');
    async function api(action,params={}){const r=await fetch('../../api/v1/index.php?'+new URLSearchParams({action,...params}),{credentials:'same-origin'});const d=await r.json();if(!r.ok)throw Error(d.error||'Map service unavailable.');return d;}
    function clearMap(){if(map){map.remove();map=null;}}
    async function init(){const target=document.getElementById('nearby-status');try{const d=await api('locations');if(screen!=='nearby'||!target.isConnected)return;hierarchy=d.data;document.querySelector('#nearby-form [name=division]').innerHTML=options(Object.keys(hierarchy),'divisions');document.getElementById('nearby-search').disabled=false;target.textContent='Choose a blood group and area, then search.';}catch(e){if(target.isConnected)target.textContent=e.message;}}
    const before=render;
    render=function(){
        clearMap();generation++;
        if(screen!=='nearby'){before();return;}
        app.innerHTML=shell(`<div class="eyebrow">Bangladesh donor map</div><h1>Find matching donors nearby</h1><p class="muted">Only available donors with recent location-sharing consent appear. Positions are approximate areas, not live or exact locations.</p><section class="card"><form id="nearby-form"><div class="fields"><label>Blood group<select name="blood_group">${['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g=>`<option>${g}</option>`).join('')}</select></label><label>Division<select name="division"><option value="">All divisions</option></select></label><label>District<select name="district" disabled><option value="">All districts</option></select></label><label>Upazila / area<select name="upazila" disabled><option value="">All areas</option></select></label></div><button id="nearby-search" class="btn primary" disabled>Find donors on map</button></form></section><p id="nearby-status" role="status"></p><div id="nearby-map" style="height:440px;border-radius:20px;overflow:hidden" hidden aria-label="Approximate donor areas"></div><div id="nearby-list" class="grid" style="margin-top:24px"></div><p class="muted small">Map tiles are provided by OpenStreetMap and require an internet connection. Results show up to 200 recently shared matching locations.</p>`);
        const banner=document.querySelector('body>.notice');if(banner)banner.textContent='Live matching donor map · Sign-in required.';
        init();
    };
    app.addEventListener('change',e=>{
        const form=e.target.closest('#nearby-form');if(!form)return;const division=form.elements.division.value,district=form.elements.district.value;
        if(e.target.name==='division'){form.elements.district.innerHTML=options(Object.keys(hierarchy[division]||{}),'districts');form.elements.district.disabled=!division;form.elements.upazila.innerHTML=options([],'areas');form.elements.upazila.disabled=true;}
        if(e.target.name==='district'){form.elements.upazila.innerHTML=options(hierarchy[division]?.[district]||[],'areas');form.elements.upazila.disabled=!district;}
    });
    app.addEventListener('submit',async e=>{
        if(e.target.id!=='nearby-form')return;e.preventDefault();e.stopImmediatePropagation();
        const current=++generation,status=document.getElementById('nearby-status'),canvas=document.getElementById('nearby-map'),list=document.getElementById('nearby-list');
        clearMap();canvas.hidden=true;list.replaceChildren();status.textContent='Finding matching donors…';
        try{
            const d=await api('nearby_donors',Object.fromEntries(new FormData(e.target)));
            if(screen!=='nearby'||current!==generation||!status.isConnected)return;
            status.textContent=d.data.length?`${d.data.length} matching donor locations. Select a marker or donor below to open its popup.`:'No matching donors have a recent shared location. Try a wider area.';
            if(!d.data.length)return;
            list.innerHTML=d.data.map(p=>`<article class="card"><h2>${safe(p.label)}</h2><p>${safe(p.blood_group)} · ${safe(p.area)}</p><button class="btn" type="button" data-nearby-point="${safe(p.label)}">Show on map</button></article>`).join('');
            if(!window.L){status.textContent+=' Map library unavailable; donor area results are shown below.';return;}
            canvas.hidden=false;map=L.map(canvas,{maxBounds:[[20,87],[27.2,93.5]],minZoom:6}).setView([23.7,90.3],7);
            const currentMap=map,markers=new Map();
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:16,attribution:'&copy; OpenStreetMap contributors'}).addTo(map).on('tileerror',()=>{if(map===currentMap)status.textContent='Map tiles could not load. Matching donor areas are listed below.';});
            const points=[];
            for(const p of d.data){const point=[Number(p.latitude),Number(p.longitude)];points.push(point);const popup=document.createElement('div');popup.innerHTML=`<strong>${safe(p.label)}</strong><p>${safe(p.blood_group)} · ${safe(p.area)}</p><small>Approximate shared area</small>`;const marker=L.circleMarker(point,{radius:10,color:'#b8103d',fillOpacity:0.8}).addTo(map).bindPopup(popup);markers.set(p.label,marker);}
            map.fitBounds(points,{padding:[30,30],maxZoom:12});
            list.onclick=event=>{const button=event.target.closest('[data-nearby-point]');if(!button||map!==currentMap)return;const marker=markers.get(button.dataset.nearbyPoint);map.setView(marker.getLatLng(),12);marker.openPopup();canvas.scrollIntoView({behavior:'smooth',block:'center'});};
        }catch(error){if(current===generation&&status.isConnected)status.textContent=error.message;}
    },true);
})();
