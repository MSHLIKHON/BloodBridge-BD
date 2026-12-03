// Design-only state. No API calls, uploads or persisted account changes.
const phaseTwoState = { registered: false, verified: false, review: 'Pending', donation: 'Pending', reservation: 'Pending' };
const newScreens = { register: '07 · Registration', otp: '08 · Verify account', hospital: '09 · Hospital overview', review: '10 · Prescription review', screening: '11 · Donation screening', reservations: '12 · Reservations', stock: '13 · Hospital stock' };
for (const [value, text] of Object.entries(newScreens)) {
    const option = document.createElement('option'); option.value = value; option.textContent = text; picker.appendChild(option);
}
const originalNav = nav;
nav = function () {
    return role === 'hospital' ? [['Overview', 'hospital'], ['Requests', 'review'], ['Donations', 'screening'], ['Stock', 'stock'], ['Reservations', 'reservations']] : originalNav();
};
const originalShell = shell;
shell = function (content) {
    return originalShell(content).replace('Seeker workspace · Demo', role === 'hospital' ? 'Hospital workspace · Demo' : 'Seeker workspace · Demo');
};
function registrationScreen() {
    return shell(`<div class="eyebrow">Join BloodBridge</div><h1>Be there when it matters.</h1><p class="muted">One account to find blood and volunteer as a donor.</p><section class="card"><form id="registration-form"><div class="fields"><label>Full name<input name="name" required autocomplete="name" placeholder="Your full name"></label><label>Email address<input name="email" required type="email" autocomplete="email" placeholder="you@example.com"></label><label>Mobile number<input name="phone" required type="tel" pattern="01[3-9][0-9]{8}" placeholder="01XXXXXXXXX"></label><label>Area<select><option>Badda, Dhaka</option><option>Mirpur, Dhaka</option><option>Shahbag, Dhaka</option></select></label><label>Password<input id="new-password" type="password" required minlength="8" autocomplete="new-password"></label><label>Confirm password<input id="confirm-password" type="password" required minlength="8" autocomplete="new-password"></label></div><label class="check"><input type="checkbox" required>I agree to the terms and privacy policy.</label><button class="btn primary">Create demo account</button><p class="footer-note">Preview only. Nothing is saved or sent.</p></form></section>`);
}
function otpScreen() {
    return shell(`<div class="eyebrow">Account verification</div><h1>One last step.</h1><p class="muted">Verify your contact before using your account.</p><section class="card"><div class="notice">Design demo code: <strong>123456</strong>. No email or SMS is sent.</div><form id="otp-form"><label>Six-digit verification code<input name="code" inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{6}" maxlength="6" placeholder="000000"></label><button class="btn primary">Verify demo account</button></form><p class="footer-note">${phaseTwoState.registered ? 'Demo registration completed.' : 'Previewing the verification screen.'}</p></section>`);
}
function hospitalScreen() {
    return shell(`<div class="eyebrow">Hospital workspace</div><section class="hero"><span class="pill">Verified hospital · Sample</span><h1>Care starts with clear coordination.</h1><p>Dhaka Medical College Blood Bank</p><div class="row">${button('Review prescriptions', 'review', true)}${button('Review donations', 'screening')}</div></section><div class="stats"><div class="stat"><strong>${phaseTwoState.review === 'Pending' ? '1' : '0'}</strong><span>Prescriptions to review</span></div><div class="stat"><strong>${phaseTwoState.donation === 'Completed' ? '0' : '1'}</strong><span>Donation appointments</span></div><div class="stat"><strong>${phaseTwoState.reservation === 'Pending' ? '1' : '0'}</strong><span>Reservations to review</span></div></div><div class="grid"><section class="card"><span class="pill urgent">Low stock</span><h2 style="margin-top:16px">O− needs attention.</h2><p class="muted">1 unit available. Minimum target: 3 units.</p>${button('View stock', 'stock', true)}</section><section class="card"><h2>Today’s donation</h2><p>Ayesha · A+ · Sample appointment</p><span class="pill">${phaseTwoState.donation}</span><p class="muted" style="margin-top:16px">Review consent and screening before recording collection.</p>${button('Open appointment', 'screening')}</section></div>`);
}
function reviewScreen() {
    return shell(`<div class="eyebrow">Prescription review</div><h1>A clear review, a safer request.</h1><div class="grid"><section class="card"><div class="row between"><h2>Request BB-0241</h2><span class="pill">${phaseTwoState.review}</span></div><p>A+ · 1 unit · Family · Shahbag</p><div class="notice">Fictional prescription placeholder. Patient documents are visible only to authorized reviewers.</div><button class="btn" data-info="Production opens a private prescription viewer. No patient document is included in this design.">View prescription</button></section><section class="card"><h2>Review decision</h2><form id="review-form"><label>Decision<select name="decision"><option>Reviewed</option><option>Needs correction</option></select></label><label>Review reference / reason<textarea name="note" required maxlength="500" placeholder="Record the evidence checked"></textarea></label><button class="btn primary">Save demo review</button></form></section></div>`);
}
function screeningScreen() {
    const status = phaseTwoState.donation;
    return shell(`<div class="eyebrow">Direct donation</div><h1>Every donation, properly recorded.</h1><section class="card"><div class="row between"><div class="row"><div class="blood">A+</div><div><h2 style="margin:0">Ayesha · Sample donor</h2><span class="muted">Hospital donation appointment</span></div></div><span class="pill">${status}</span></div><p class="small muted" style="margin-top:20px">Consented health declaration and reports are reviewed before on-site assessment.</p><button class="btn" data-info="The production health-record viewer respects hospital access consent.">Review consented records</button></section><section class="card"><h2>${status === 'Completed' ? 'Donation recorded' : 'On-site assessment'}</h2>${status === 'Completed' ? '<div class="notice">Demo donation completed. The A+ stock summary now includes one additional unit.</div>' : `<form id="screening-form"><label>Screening / collection reference<textarea name="note" required maxlength="500"></textarea></label><label class="check"><input name="clinical" type="checkbox" required>I confirm on-site assessment${status === 'Screened' ? ', completed collection and required testing, and release of the unit for inventory' : ''}.</label><button class="btn primary">${status === 'Screened' ? 'Confirm demo donation' : 'Record demo screening'}</button></form>`}</section>`);
}
function reservationsScreen() {
    const status = phaseTwoState.reservation;
    return shell(`<div class="eyebrow">Blood-bank reservations</div><h1>From reservation to collection.</h1><section class="card"><div class="row between"><div class="row"><div class="blood">A+</div><div><h2 style="margin:0">Reservation RSV-081</h2><span class="muted">1 unit · Demo seeker</span></div></div><span class="pill">${status}</span></div><p class="muted" style="margin-top:20px">Approval reserves one unit. Confirming collection reduces total stock once.</p>${status === 'Pending' ? '<button class="btn primary" id="approve-reservation">Approve demo reservation</button>' : status === 'Approved' ? '<form id="collection-form"><div class="notice">Demo collection code: BB-2468</div><label>Collection code<input name="code" required placeholder="Enter the seeker’s code"></label><button class="btn primary">Confirm demo collection</button></form>' : '<div class="notice">Collection recorded in this preview.</div>'}</section>`);
}
function stockScreen() {
    const extra = phaseTwoState.donation === 'Completed' ? 1 : 0;
    const collected = phaseTwoState.reservation === 'Collected' ? 1 : 0;
    const reserved = phaseTwoState.reservation === 'Approved' ? 1 : 0;
    return shell(`<div class="eyebrow">Hospital inventory</div><h1>Know what’s ready.</h1><p class="muted">Dhaka Medical College Blood Bank · Sample inventory</p><div class="notice">O− is below its 3-unit minimum. 1 unit is currently available.</div><div class="grid">${[['A+', 11 + extra - collected, reserved], ['B+', 6, 0], ['O+', 8, 0], ['O−', 1, 0]].map(([g, total, held]) => `<section class="card"><div class="row between"><div class="blood">${g}</div><span class="pill ${g === 'O−' ? 'urgent' : ''}">${g === 'O−' ? 'Low stock' : 'In stock'}</span></div><div class="stats" style="margin-bottom:0"><div class="stat"><strong>${total - held}</strong><span>Available</span></div><div class="stat"><strong>${held}</strong><span>Reserved</span></div><div class="stat"><strong>${total}</strong><span>Total units</span></div></div></section>`).join('')}</div>`);
}
const phaseTwoViews = { register: registrationScreen, otp: otpScreen, hospital: hospitalScreen, review: reviewScreen, screening: screeningScreen, reservations: reservationsScreen, stock: stockScreen };
const originalRender = render;
render = function () {
    if(new URLSearchParams(location.search).get('live')!=='1'){
        if (['hospital', 'review', 'screening', 'reservations', 'stock'].includes(screen)) role = 'hospital';
        if (['register', 'otp'].includes(screen)) role = 'seeker';
    }
    if (phaseTwoViews[screen]) app.innerHTML = phaseTwoViews[screen](); else originalRender();
    if (screen === 'login') {
        const select = document.getElementById('role');
        const option = document.createElement('option'); option.value = 'hospital'; option.textContent = 'Hospital staff'; select.appendChild(option);
        const join = app.querySelector('a[data-info]'); join.removeAttribute('data-info'); join.dataset.go = 'register';
    }
    if (screen === 'public') {
        const nav = app.querySelector('.public-nav');
        const join = document.createElement('button'); join.textContent = 'Register'; join.dataset.go = 'register'; nav.appendChild(join);
    }
};
app.addEventListener('submit', e => {
    const form = e.target; const data = new FormData(form);
    if (form.id === 'registration-form') {
        if (document.getElementById('new-password').value !== document.getElementById('confirm-password').value) { toast('Passwords must match.'); return; }
        phaseTwoState.registered = true; go('otp');
    } else if (form.id === 'otp-form') {
        if (data.get('code') !== '123456') { toast('Use the demo code 123456.'); return; }
        phaseTwoState.verified = true; go('login'); toast('Demo account verified. You can preview sign-in.');
    } else if (form.id === 'review-form') { phaseTwoState.review = data.get('decision'); render(); toast('Demo review saved.'); }
    else if (form.id === 'screening-form') { phaseTwoState.donation = phaseTwoState.donation === 'Pending' ? 'Screened' : 'Completed'; render(); }
    else if (form.id === 'collection-form') {
        if (data.get('code') !== 'BB-2468') { toast('Collection code does not match.'); return; }
        phaseTwoState.reservation = 'Collected'; render();
    }
});
app.addEventListener('click', e => { if (e.target.id === 'approve-reservation') { phaseTwoState.reservation = 'Approved'; render(); } });
render();
