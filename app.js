/* PAWLUME — application logic: helpers, router, pages, dashboards */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');
const fdate = t => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const code = p => p + '-' + Math.random().toString(36).slice(2, 7).toUpperCase();
const img = n => `https://loremflickr.com/640/${[480, 560, 420, 600][n % 4]}/cat?lock=${n}`;
const pic = (s, a) => `<img src="${s}" alt="${esc(a)}" loading="lazy" onerror="this.outerHTML='<div class=imgfb>🐱</div>'">`;
const STEPS = ['Reported', 'Volunteer Assigned', 'On The Way', 'Rescued', 'Under Treatment', 'Recovered'];
const BADGES = [[0, 'Newcomer', '🐾'], [50, 'Cat Friend', '😺'], [150, 'Rescuer', '🦸'], [300, 'Guardian', '🛡️'], [600, 'Legend', '👑']];
let me = null, curTab = 'ov';

/* ---------- UI helpers ---------- */
function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg;
  $('#toasts').append(t); setTimeout(() => t.remove(), 3600);
}
const openModal = html => { $('#mbody').innerHTML = html; $('#modal').classList.add('open'); };
const closeModal = () => $('#modal').classList.remove('open');
$('#mx').onclick = closeModal;
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

function reveal() {
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: .08 });
  $$('.reveal:not(.in)').forEach(el => io.observe(el));
}
const hero = (t, s) => `<section class="hero-sm"><div class="wrap"><h1>${t}</h1><p>${s}</p></div></section>`;
const empty = m => `<div class="empty">🐾<p>${m}</p></div>`;
const need = () => { if (!me) { toast('Please login or register to continue'); location.hash = '#/auth'; return false; } return true; };

/* ---------- Form builder ---------- */
function field([n, l, t = 'text', o], defs) {
  const req = /optional/i.test(l) ? '' : 'required';
  if (t === 'select') return `<label>${l}<select name="${n}">${o.map(x => `<option>${x}</option>`).join('')}</select></label>`;
  if (t === 'textarea') return `<label>${l}<textarea name="${n}" rows="3" ${req}></textarea></label>`;
  if (t === 'file') return `<label>${l}<input type="file" name="${n}" accept="image/*"></label>`;
  if (t === 'check') return `<label class="chk"><input type="checkbox" name="${n}"> ${l}</label>`;
  return `<label>${l}<input name="${n}" type="${t}" ${req} ${o || ''} value="${esc(defs[n] || '')}"></label>`;
}
const form = (id, fields, btn, defs = {}) => `<form id="${id}" class="form">${fields.map(f => field(f, defs)).join('')}<button class="btn">${btn}</button></form>`;
const shrink = f => new Promise(r => {
  const rd = new FileReader();
  rd.onload = () => { const i = new Image(); i.onload = () => { const s = Math.min(1, 500 / i.width), c = document.createElement('canvas'); c.width = i.width * s; c.height = i.height * s; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); r(c.toDataURL('image/jpeg', .7)); }; i.onerror = () => r(''); i.src = rd.result; };
  rd.readAsDataURL(f);
});
async function vals(f) { const o = {}; for (const [k, v] of new FormData(f)) o[k] = v instanceof File ? (v.size ? await shrink(v) : '') : v; return o; }
function onForm(sel, fn) {
  const f = $(sel); if (!f) return;
  f.addEventListener('submit', async e => {
    e.preventDefault(); const b = $('button', f); b.disabled = true;
    try { await fn(await vals(f), f); } catch (err) { toast(err.message || 'Something went wrong', 'err'); }
    b.disabled = false;
  });
}
const who = () => ({ userId: me?.id || null, userName: me?.name || '' });
const defs = () => ({ name: me?.name, phone: me?.phone, area: me?.area });

/* ---------- Auth ---------- */
async function loadMe() { const id = localStorage.getItem('pl_uid'); me = id ? await DB.get('users', +id) || null : null; renderNav(); }
function renderNav() {
  $('#navAuth').innerHTML = me
    ? `<a class="btn sm ghost" href="#/dashboard">👤 ${esc(me.name.split(' ')[0])}</a><button class="btn sm ghost" data-act="logout">Logout</button>`
    : `<a class="btn sm ghost" href="#/auth">Login / Join</a>`;
}
async function award(uid, pts) { const u = await DB.get('users', uid); if (!u) return; u.points = (u.points || 0) + pts; await DB.put('users', u); if (me && me.id === uid) me = u; }
const badge = p => [...BADGES].reverse().find(b => p >= b[0]);

/* ---------- Shared components ---------- */
const catCard = c => `<article class="card cat reveal"><div class="ph">${pic(c.photo || img(c.n), c.name)}<span class="tag">${c.cid}</span><span class="st ${c.status}">${c.status}</span></div>
<div class="cb"><h3>${esc(c.name)}</h3><p class="muted">${c.gender} · ${esc(c.age)} · ${esc(c.area)}</p><p>${esc(c.bio)}</p>
<div class="chips">${(c.traits || []).map(t => `<span>${esc(t)}</span>`).join('')}${c.vaccinated ? '<span>💉 Vaccinated</span>' : ''}</div>
<div class="row"><button class="btn sm" data-adopt="${c.id}" ${c.status !== 'Available' ? 'disabled' : ''}>Adopt</button><button class="btn sm ghost" data-spon="${c.id}">Sponsor</button></div></div></article>`;

const tracker = r => { const i = STEPS.indexOf(r.status); return `<div class="track">${STEPS.map((s, k) => `<div class="step ${k <= i ? 'done' : ''}"><i>${k <= i ? '✓' : k + 1}</i><span>${s}</span></div>`).join('')}</div><p class="muted c"><b>${r.rid}</b> · ${esc(r.area)} · ${r.assignee ? 'Volunteer: ' + esc(r.assignee) : 'Waiting for a volunteer'}</p>`; };
async function findReport(id) { return (await DB.all('reports')).find(r => r.rid === id.trim().toUpperCase()); }

/* ---------- Pages ---------- */
const SERVICES = [['report','🚑','Emergency rescue','Report an injured or trapped cat and track the rescue live.'],['adopt','🏡','Adopt a cat','Meet cats with unique IDs waiting for forever homes.'],['foster','🧺','Foster care','Give a cat a safe temporary home while it recovers.'],['sponsor','💝','Sponsor a cat','Fund food and care for one cat every month.'],['feeding','🍲','Feeding network','Find feeding points and join community feeders.'],['medical','💉','Medical help','Request treatment, vaccination or sterilisation.'],['volunteer','🙋','Volunteer','Join the rescue team and earn rewards.'],['donate','🎁','Donate','Every rupee becomes meals and medicine.'],['map','📍','Cat map','See colonies, sightings and feeding spots.'],['missing','🔎','Missing cats','Report or find lost cats near you.'],['awareness','📚','Care awareness','Learn how to care for community cats.'],['stories','⭐','Success stories','Happy endings from our rescues.']];

async function home(app) {
  const [cats, reps, users, dons, sts] = await Promise.all(['cats', 'reports', 'users', 'donations', 'stories'].map(s => DB.all(s)));
  const stats = [[reps.length, 'Rescues reported'], [cats.filter(c => c.status === 'Adopted').length, 'Cats adopted'], [users.filter(u => u.role === 'volunteer').length, 'Active volunteers'], [dons.reduce((a, d) => a + d.amount, 0), 'Raised (₹)']];
  app.innerHTML = `
  <section class="hero"><div class="wrap hero-in">
    <div class="hero-t"><span class="pill">🐾 Stray cat welfare, all in one place</span>
      <h1>Every stray deserves a soft landing.</h1>
      <p>PAWLUME connects rescuers, adopters, fosters, vets and donors so no cat in need is left waiting. Report, adopt, feed, sponsor and track every rescue from one place.</p>
      <div class="row"><a class="btn" href="#/report">🚑 Report a cat in need</a><a class="btn ghost" href="#/adopt">Meet adoptable cats</a></div></div>
    <div class="collage"><div class="b b1">${pic(img(11), 'Cat')}</div><div class="b b2">${pic(img(12), 'Kitten')}</div><div class="b b3">${pic(img(13), 'Tabby cat')}</div><span class="float f1">🐾</span><span class="float f2">💗</span></div>
  </div></section>
  <section class="wrap stats">${stats.map(s => `<div class="stat reveal"><b data-n="${s[0]}">0</b><span>${s[1]}</span></div>`).join('')}</section>
  <section class="wrap sec"><h2 class="c">Everything a cat needs, in one place</h2><p class="c muted sub">Twelve services, one gentle platform.</p>
    <div class="grid g4">${SERVICES.map(s => `<a class="card svc reveal" href="#/${s[0]}"><span>${s[1]}</span><h3>${s[2]}</h3><p>${s[3]}</p></a>`).join('')}</div></section>
  <section class="band"><div class="wrap sec"><h2 class="c">How a rescue works</h2><div class="track big">${[['📞','Report','Share location and photo'],['🤝','Assign','A nearby volunteer accepts'],['🚗','Rescue','Cat is reached and secured'],['🏥','Treat','Vet care and foster'],['🏡','Home','Recovery and adoption']].map(x => `<div class="step done reveal"><i>${x[0]}</i><span><b>${x[1]}</b><br>${x[2]}</span></div>`).join('')}</div></div></section>
  <section class="wrap sec"><h2 class="c">Waiting for you</h2><div class="masonry">${cats.filter(c => c.status === 'Available').slice(0, 4).map(catCard).join('')}</div><p class="c"><a class="btn ghost" href="#/adopt">See all cats</a></p></section>
  <section class="band"><div class="wrap sec"><h2 class="c">Success stories</h2><div class="grid g3">${sts.filter(s => s.status === 'Approved').slice(0, 3).map(storyCard).join('')}</div></div></section>
  <section class="wrap sec"><div class="cta reveal"><h2>₹500 feeds a colony for a month 🍲</h2><p>Your donation pays for food, vaccines and emergency surgeries.</p><a class="btn white" href="#/donate">Donate now</a></div></section>`;
  $$('[data-n]').forEach(el => { const t = +el.dataset.n; let v = 0; const st = Math.max(1, Math.ceil(t / 40)); const iv = setInterval(() => { v = Math.min(t, v + st); el.textContent = v.toLocaleString('en-IN'); if (v >= t) clearInterval(iv); }, 25); });
}
const storyCard = s => `<article class="card story reveal"><div class="ph">${pic(s.photo || img(s.n), s.cat)}</div><div class="cb"><span class="tag2">${esc(s.cat)}</span><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p><p class="muted">By ${esc(s.author)}</p></div></article>`;

async function report(app) {
  app.innerHTML = hero('Emergency rescue 🚑', 'Seen a cat in trouble? Tell us where. A volunteer will be alerted immediately.') + `<div class="wrap grid2 sec">
  <div class="card pad"><h3>Report a cat in need</h3>${form('fRep', [['name', 'Your name'], ['phone', 'Phone', 'tel'], ['area', 'Area / locality'], ['address', 'Exact location or landmark'], ['cond', 'Condition', 'select', ['Injured', 'Trapped / stuck', 'Sick or weak', 'Kittens abandoned', 'Hit by vehicle', 'Other']], ['urgency', 'Urgency', 'select', ['Critical – immediate', 'High – within hours', 'Normal']], ['desc', 'What happened?', 'textarea'], ['photo', 'Photo (optional)', 'file']], 'Send rescue alert', defs())}</div>
  <div class="card pad"><h3>Track a rescue</h3><form id="fTrack" class="inline"><input id="tid" placeholder="Enter rescue ID e.g. RSC-K4T9M" required><button class="btn">Track</button></form><div id="tres" class="sp"><p class="muted">Try the demo ID <b>RSC-P2X7Q</b></p></div></div></div>`;
  onForm('#fRep', async v => {
    const rid = code('RSC');
    await DB.add('reports', { ...v, rid, ...who(), status: 'Reported', assignee: '', assigneeId: null, history: [{ s: 'Reported', t: Date.now() }] });
    openModal(`<h3>Rescue alert sent 💗</h3><p>Your rescue ID is <b class="big">${rid}</b>. Save it to track progress.</p>${tracker({ rid, area: v.area, status: 'Reported' })}`);
    $('#fRep').reset();
  });
  $('#fTrack').onsubmit = async e => { e.preventDefault(); const r = await findReport($('#tid').value); $('#tres').innerHTML = r ? tracker(r) : empty('No rescue found with that ID'); };
}

async function adopt(app) {
  const cats = await DB.all('cats');
  app.innerHTML = hero('Adopt a cat 🏡', 'Every cat has a unique PAWLUME ID, health record and a story.') + `<div class="wrap sec"><div class="filters"><input id="q" placeholder="Search by name, ID or area…"><select id="fg"><option value="">Any gender</option><option>Male</option><option>Female</option></select><select id="fa"><option value="">Any age</option><option>Kitten</option><option>Young</option><option>Adult</option><option>Senior</option></select><select id="fs"><option value="">Any status</option><option>Available</option><option>Adopted</option></select></div><div class="masonry" id="list"></div></div>`;
  const draw = () => {
    const q = $('#q').value.toLowerCase(), g = $('#fg').value, a = $('#fa').value, s = $('#fs').value;
    const r = cats.filter(c => (!g || c.gender === g) && (!a || c.ageg === a) && (!s || c.status === s) && (c.name + c.cid + c.area).toLowerCase().includes(q));
    $('#list').innerHTML = r.length ? r.map(catCard).join('') : empty('No cats match your search'); reveal();
  };
  $$('.filters > *').forEach(i => i.addEventListener('input', draw)); draw();
}
async function adoptModal(id) {
  if (!need()) return; const c = await DB.get('cats', id);
  openModal(`<h3>Adopt ${esc(c.name)}</h3><p class="muted">${c.cid}</p>${form('fAd', [['home', 'Home type', 'select', ['Apartment', 'Independent house', 'Farm / large space']], ['exp', 'Experience with cats', 'select', ['First time', 'Some experience', 'Experienced']], ['pets', 'Other pets (optional)'], ['why', 'Why would you like to adopt?', 'textarea']], 'Submit application')}`);
  onForm('#fAd', async v => { await DB.add('adoptions', { ...v, catId: c.id, cid: c.cid, catName: c.name, ...who(), status: 'Pending' }); closeModal(); toast('Application sent! We will contact you soon 🐾'); });
}
async function sponsorModal(id) { location.hash = '#/sponsor'; sessionStorage.setItem('spCat', id); }

async function foster(app) {
  app.innerHTML = hero('Foster care 🧺', 'A few weeks of your time can save a life. We provide food, litter and vet support.') + `<div class="wrap grid2 sec"><div class="card pad"><h3>Why foster?</h3><div class="list"><p>🏠 Cats recover faster in a home than in a shelter.</p><p>🍼 Kittens need bottle feeding and warmth.</p><p>💊 We cover all food and medical costs.</p><p>❤️ You decide the duration, from 2 weeks to until adopted.</p></div></div>
  <div class="card pad"><h3>Offer to foster</h3>${form('fFo', [['name', 'Your name'], ['phone', 'Phone', 'tel'], ['area', 'Area'], ['space', 'Space available', 'select', ['Apartment', 'House', 'Spare room']], ['duration', 'Duration', 'select', ['1–2 weeks', '1 month', '2–3 months', 'Until adopted']], ['cattype', 'Cats you can host', 'select', ['Kittens', 'Injured / recovering', 'Mother with kittens', 'Any']], ['exp', 'Tell us about your home (optional)', 'textarea']], 'Offer to foster', defs())}</div></div>`;
  onForm('#fFo', async v => { if (!need()) return; await DB.add('fosters', { ...v, ...who(), status: 'Pending' }); $('#fFo').reset(); toast('Thank you! Our fostering team will call you 🧺'); });
}

async function sponsor(app) {
  const cats = await DB.all('cats'), pre = sessionStorage.getItem('spCat'); sessionStorage.removeItem('spCat');
  const plans = ['₹500 / month · Food', '₹1,000 / month · Food + vaccines', '₹2,500 / month · Full care'];
  app.innerHTML = hero('Sponsor a cat 💝', 'Choose a cat and cover its care every month. You get updates and photos.') + `<div class="wrap grid2 sec"><div class="card pad"><h3>Monthly plans</h3><div class="list">${plans.map(p => `<p>💗 ${p}</p>`).join('')}</div><p class="muted">Sponsorships are recorded in your donation history with a receipt.</p></div>
  <div class="card pad"><h3>Become a sponsor</h3><form id="fSp" class="form"><label>Choose a cat<select name="cat">${cats.map(c => `<option value="${c.id}" ${c.id == pre ? 'selected' : ''}>${esc(c.name)} (${c.cid})</option>`).join('')}</select></label><label>Plan<select name="plan">${plans.map(p => `<option>${p}</option>`).join('')}</select></label><label>Payment method<select name="method"><option>UPI</option><option>Card</option><option>Net banking</option></select></label><button class="btn">Start sponsoring</button></form></div></div>`;
  $('#fSp').onsubmit = async e => {
    e.preventDefault(); if (!need()) return; const v = await vals(e.target), c = await DB.get('cats', +v.cat);
    const amount = +v.plan.replace(/[₹,]/g, '').split(' ')[0];
    await DB.add('sponsors', { catId: c.id, cid: c.cid, catName: c.name, plan: v.plan, amount, ...who(), status: 'Active' });
    await DB.add('donations', { rid: code('DON'), name: me.name, realName: me.name, amount, purpose: 'Sponsorship: ' + c.name, method: v.method, userId: me.id });
    toast(`You are now sponsoring ${c.name} 💝`);
  };
}

async function feeding(app) {
  const pts = (await DB.all('feeding')).filter(f => f.kind === 'point');
  app.innerHTML = hero('Feeding network 🍲', 'Hundreds of cats are fed daily by neighbours like you. Find a point or join in.') + `<div class="wrap sec"><div class="filters"><input id="q" placeholder="Search feeding points by area…"></div><div class="grid g3" id="fl"></div></div>
  <div class="wrap sec"><div class="card pad narrow"><h3>Join as a community feeder</h3>${form('fFe', [['name', 'Your name'], ['phone', 'Phone', 'tel'], ['area', 'Area you can feed in'], ['slot', 'Time slot', 'select', ['Morning', 'Evening', 'Both']], ['food', 'You can provide', 'select', ['Dry food', 'Wet food', 'Home-cooked meals', 'Water & shelter care']]], 'Join the network', defs())}</div></div>`;
  const draw = () => { const q = $('#q').value.toLowerCase(); const r = pts.filter(p => (p.place + p.area).toLowerCase().includes(q)); $('#fl').innerHTML = r.length ? r.map(p => `<div class="card pad reveal"><span class="tag2">${esc(p.area)}</span><h3>${esc(p.place)}</h3><p>🕖 ${esc(p.time)}<br>🍽️ ${esc(p.food)}</p><p class="muted"><b data-m="${p.id}">${p.meals}</b> meals served</p><button class="btn sm" data-act="fed" data-id="${p.id}">I fed here today (+5 pts)</button></div>`).join('') : empty('No feeding points in that area yet'); reveal(); };
  $('#q').oninput = draw; draw();
  onForm('#fFe', async v => { if (!need()) return; await DB.add('feeding', { ...v, kind: 'feeder', ...who(), status: 'Active' }); $('#fFe').reset(); toast('Welcome to the feeding network 🍲'); });
}

async function medical(app) {
  const clinics = [['Paws & Claws Clinic', 'Bandra', '24×7 emergency'], ['Happy Tails Vet', 'Andheri', 'Surgery & vaccination'], ['Care4Cats Hospital', 'Powai', 'Sterilisation camps'], ['City Pet Hospital', 'Dadar', 'ICU & X-ray']];
  app.innerHTML = hero('Medical assistance 💉', 'Free or subsidised treatment through our partner vets for community cats.') + `<div class="wrap grid2 sec"><div class="card pad"><h3>Request medical help</h3>${form('fMe', [['name', 'Your name'], ['phone', 'Phone', 'tel'], ['catid', 'Cat ID (optional)'], ['issue', 'Type of help', 'select', ['Injury / wound', 'Illness', 'Vaccination', 'Sterilisation / neutering', 'Deworming', 'Other']], ['urgency', 'Urgency', 'select', ['Emergency', 'Within a week', 'Routine']], ['area', 'Area'], ['desc', 'Describe the problem', 'textarea']], 'Request help', defs())}</div>
  <div class="card pad"><h3>Partner clinics</h3><div class="list">${clinics.map(c => `<p>🏥 <b>${c[0]}</b><br><span class="muted">${c[1]} · ${c[2]}</span></p>`).join('')}</div></div></div>`;
  onForm('#fMe', async v => { await DB.add('medical', { ...v, ...who(), status: 'Pending' }); $('#fMe').reset(); toast('Request received. A vet will contact you 💉'); });
}

async function volunteer(app) {
  const isV = me && me.role === 'volunteer';
  app.innerHTML = hero('Volunteer with us 🙋', 'Rescue, feed, transport, foster. Earn points, badges and a place on the leaderboard.') + `<div class="wrap grid2 sec"><div class="card pad"><h3>Volunteer perks</h3><div class="list"><p>🚑 +10 points for accepting a rescue</p><p>🦸 +50 points for a completed rescue</p><p>🍲 +5 points for each feeding log</p><p>🏅 Badges: ${BADGES.map(b => b[2] + ' ' + b[1]).join(' · ')}</p></div></div>
  <div class="card pad"><h3>${isV ? 'You are a volunteer 🎉' : 'Register as a volunteer'}</h3>${isV ? `<p>Head to your <a href="#/dashboard">dashboard</a> for rescue tasks and rewards.</p>` : form('fVo', [['phone', 'Phone', 'tel'], ['area', 'Area'], ['skills', 'Skills', 'select', ['Rescue & handling', 'Feeding', 'Transport', 'Fostering', 'Photography & social media', 'Medical / vet help']], ['avail', 'Availability', 'select', ['Weekdays', 'Weekends', 'Evenings', 'Anytime']], ['vehicle', 'Vehicle', 'select', ['None', 'Two-wheeler', 'Car']]], 'Become a volunteer', defs())}</div></div>`;
  onForm('#fVo', async v => { if (!need()) return; Object.assign(me, v, { role: me.role === 'admin' ? 'admin' : 'volunteer', points: (me.points || 0) + 20 }); await DB.put('users', me); renderNav(); toast('Welcome to the team! +20 points 🎉'); location.hash = '#/dashboard'; });
}

async function donate(app) {
  const dons = (await DB.all('donations')).sort((a, b) => b.created - a.created);
  app.innerHTML = hero('Donate 🎁', 'Every rupee goes to food, medicine and rescues. Instant receipt included.') + `<div class="wrap grid2 sec"><div class="card pad"><h3>Make a donation</h3><div class="chips amt">${[250, 500, 1000, 2500, 5000].map(a => `<button type="button" class="chip" data-amt="${a}">${inr(a)}</button>`).join('')}</div>
  ${form('fDo', [['amount', 'Amount (₹)', 'number', 'min="10"'], ['purpose', 'Purpose', 'select', ['General', 'Food', 'Medical care', 'Shelter', 'Emergency rescue']], ['method', 'Payment method', 'select', ['UPI', 'Card', 'Net banking']], ['name', 'Your name'], ['anon', 'Donate anonymously', 'check']], 'Donate securely', defs())}<p class="muted">Demo mode: no real payment is taken.</p></div>
  <div class="card pad"><h3>Donor wall 💗</h3><p class="muted">Total raised: <b>${inr(dons.reduce((a, d) => a + d.amount, 0))}</b></p><div class="list">${dons.slice(0, 8).map(d => `<p>${esc(d.name)} gave <b>${inr(d.amount)}</b><br><span class="muted">${esc(d.purpose)} · ${fdate(d.created)}</span></p>`).join('')}</div></div></div>`;
  $$('[data-amt]').forEach(b => b.onclick = () => { $('#fDo [name=amount]').value = b.dataset.amt; $$('[data-amt]').forEach(x => x.classList.toggle('on', x === b)); });
  onForm('#fDo', async v => {
    const d = { rid: code('DON'), name: v.anon ? 'Anonymous' : v.name, realName: v.name, amount: +v.amount, purpose: v.purpose, method: v.method, userId: me?.id || null };
    await DB.add('donations', d);
    openModal(`<div class="receipt"><h3>Thank you, ${esc(v.name)}! 💗</h3><p>Your donation receipt</p><table class="rt"><tr><td>Receipt</td><td><b>${d.rid}</b></td></tr><tr><td>Amount</td><td><b>${inr(d.amount)}</b></td></tr><tr><td>Purpose</td><td>${esc(d.purpose)}</td></tr><tr><td>Method</td><td>${d.method}</td></tr><tr><td>Date</td><td>${fdate(Date.now())}</td></tr></table><button class="btn" onclick="window.print()">Print receipt</button></div>`);
    donate(app);
  });
}

async function mapPage(app) {
  const T = { 'Stray colony': '🐈', 'Injured cat': '🩹', 'Feeding point': '🍲', 'Kitten sighting': '🍼' };
  let S = await DB.all('sightings'), ft = 'All';
  app.innerHTML = hero('Cat location map 📍', 'Community-reported colonies, injured cats and feeding spots. Tap the map to add a sighting.') + `<div class="wrap sec"><div class="filters"><input id="q" placeholder="Search area or note…"><div class="chips">${['All', ...Object.keys(T)].map(t => `<button class="chip ${t === 'All' ? 'on' : ''}" data-t="${t}">${t === 'All' ? 'All' : T[t] + ' ' + t}</button>`).join('')}</div></div><div class="mapbox" id="mb"></div><p class="muted c">Illustrative community map · tap an empty spot to add a sighting</p><div class="grid g3" id="ml"></div></div>`;
  const draw = () => {
    const q = $('#q').value.toLowerCase(), r = S.filter(s => (ft === 'All' || s.type === ft) && (s.area + s.note).toLowerCase().includes(q));
    $('#mb').innerHTML = `<span class="sea">Arabian Sea</span>` + r.map(s => `<button class="pin" style="left:${s.x}%;top:${s.y}%" data-pin="${s.id}" title="${esc(s.type)} · ${esc(s.area)}">${T[s.type]}</button>`).join('');
    $('#ml').innerHTML = r.length ? r.map(s => `<div class="card pad"><span class="tag2">${T[s.type]} ${s.type}</span><h3>${esc(s.area)}</h3><p>${esc(s.note)}</p></div>`).join('') : empty('No sightings match');
  };
  $$('.chip[data-t]').forEach(b => b.onclick = () => { ft = b.dataset.t; $$('.chip[data-t]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  $('#q').oninput = draw; draw();
  $('#mb').addEventListener('click', e => {
    const p = e.target.closest('.pin');
    if (p) { const s = S.find(x => x.id == p.dataset.pin); return openModal(`<h3>${T[s.type]} ${s.type}</h3><p><b>${esc(s.area)}</b></p><p>${esc(s.note)}</p>`); }
    const b = $('#mb').getBoundingClientRect(), x = Math.round((e.clientX - b.left) / b.width * 100), y = Math.round((e.clientY - b.top) / b.height * 100);
    openModal(`<h3>Add a sighting 📍</h3>${form('fSi', [['type', 'Type', 'select', Object.keys(T)], ['area', 'Area / locality'], ['note', 'Short note', 'textarea']], 'Drop pin')}`);
    onForm('#fSi', async v => { await DB.add('sightings', { ...v, x, y }); S = await DB.all('sightings'); closeModal(); draw(); toast('Sighting added to the map 📍'); });
  });
}

async function missing(app) {
  app.innerHTML = hero('Missing cats 🔎', 'Lost your cat or spotted one that looks owned? Start here.') + `<div class="wrap grid2 sec"><div class="card pad"><h3>Report a missing cat</h3>${form('fMi', [['catName', 'Cat name'], ['name', 'Your name'], ['phone', 'Contact phone', 'tel'], ['area', 'Last seen area'], ['date', 'Date last seen', 'date'], ['desc', 'Description (colour, collar, marks)', 'textarea'], ['photo', 'Photo (optional)', 'file']], 'Report missing cat', defs())}</div>
  <div class="card pad"><h3>Search reports</h3><div class="filters"><input id="q" placeholder="Search name, area, colour…"><select id="fs"><option value="">All</option><option>Missing</option><option>Found</option></select></div><div id="ml" class="list"></div></div></div>`;
  const draw = async () => {
    const all = (await DB.all('missing')).sort((a, b) => b.created - a.created), q = $('#q').value.toLowerCase(), s = $('#fs').value;
    const r = all.filter(m => (!s || m.status === s) && (m.catName + m.area + m.desc).toLowerCase().includes(q));
    $('#ml').innerHTML = r.length ? r.map(m => `<div class="mrow">${m.photo ? `<img src="${m.photo}" alt="${esc(m.catName)}">` : '<div class="imgfb sm">🐱</div>'}<div><b>${esc(m.catName)}</b> <span class="st ${m.status}">${m.status}</span><br><span class="muted">${esc(m.area)} · ${esc(m.date)} · ☎ ${esc(m.phone)}</span><p>${esc(m.desc)}</p>${m.status === 'Missing' && me && (me.id === m.userId || me.role === 'admin') ? `<button class="btn sm ghost" data-act="found" data-id="${m.id}">Mark as found</button>` : ''}</div></div>`).join('') : empty('No reports found');
  };
  window.redrawMissing = draw; $('#q').oninput = draw; $('#fs').oninput = draw; draw();
  onForm('#fMi', async v => { await DB.add('missing', { ...v, ...who(), status: 'Missing' }); $('#fMi').reset(); toast('Missing report posted. We are on the lookout 🔎'); draw(); });
}

async function awareness(app) {
  const tips = await DB.all('awareness'); let cat = 'All';
  app.innerHTML = hero('Cat care awareness 📚', 'Small habits that keep community cats safe and healthy.') + `<div class="wrap sec"><div class="filters"><input id="q" placeholder="Search tips…"><div class="chips">${['All', ...new Set(tips.map(t => t.cat))].map(c => `<button class="chip ${c === 'All' ? 'on' : ''}" data-c="${c}">${c}</button>`).join('')}</div></div><div class="grid g3" id="tl"></div></div>`;
  const draw = () => { const q = $('#q').value.toLowerCase(), r = tips.filter(t => (cat === 'All' || t.cat === cat) && (t.title + t.body).toLowerCase().includes(q)); $('#tl').innerHTML = r.length ? r.map(t => `<div class="card pad reveal"><span class="big">${t.emoji}</span><span class="tag2">${t.cat}</span><h3>${esc(t.title)}</h3><p>${esc(t.body)}</p></div>`).join('') : empty('No tips found'); reveal(); };
  $$('[data-c]').forEach(b => b.onclick = () => { cat = b.dataset.c; $$('[data-c]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  $('#q').oninput = draw; draw();
}

async function stories(app) {
  const st = (await DB.all('stories')).filter(s => s.status === 'Approved');
  app.innerHTML = hero('Success stories ⭐', 'Proof that small acts of kindness change whole lives.') + `<div class="wrap sec"><div class="masonry">${st.map(storyCard).join('')}</div></div><div class="wrap sec"><div class="card pad narrow"><h3>Share your story</h3><p class="muted">Stories are reviewed by our team before they appear.</p>${form('fSt', [['title', 'Story title'], ['cat', 'Cat name'], ['text', 'Your story', 'textarea'], ['photo', 'Photo (optional)', 'file']], 'Submit story')}</div></div>`;
  reveal();
  onForm('#fSt', async v => { if (!need()) return; await DB.add('stories', { ...v, author: me.name, n: 30, status: 'Pending' }); $('#fSt').reset(); toast('Thank you! Your story is awaiting approval ⭐'); });
}

async function auth(app) {
  app.innerHTML = `<div class="wrap sec"><div class="card pad narrow authbox"><div class="tabs"><button class="on" data-a="in">Login</button><button data-a="up">Register</button></div>
  <div id="ain">${form('fLi', [['email', 'Email', 'email'], ['password', 'Password', 'password']], 'Login')}<p class="muted demo"><b>Demo logins</b><br>Admin: admin@pawlume.org / admin123<br>Volunteer: volunteer@pawlume.org / volunteer123<br>User: user@pawlume.org / user123</p></div>
  <div id="aup" hidden>${form('fRe', [['name', 'Full name'], ['email', 'Email', 'email'], ['phone', 'Phone', 'tel'], ['area', 'Area'], ['password', 'Password (min 6 characters)', 'password', 'minlength="6"'], ['role', 'Join as', 'select', ['user', 'volunteer']]], 'Create account')}</div></div></div>`;
  $$('[data-a]').forEach(b => b.onclick = () => { $$('[data-a]').forEach(x => x.classList.toggle('on', x === b)); $('#ain').hidden = b.dataset.a !== 'in'; $('#aup').hidden = b.dataset.a !== 'up'; });
  const done = async u => { localStorage.setItem('pl_uid', u.id); me = u; renderNav(); curTab = 'ov'; location.hash = '#/dashboard'; };
  onForm('#fLi', async v => { const u = await DB.byEmail(v.email.toLowerCase().trim()); if (!u || u.pass !== await DB.hash(v.password)) throw new Error('Invalid email or password'); toast('Welcome back, ' + u.name.split(' ')[0] + ' 🐾'); await done(u); });
  onForm('#fRe', async v => {
    v.email = v.email.toLowerCase().trim(); if (await DB.byEmail(v.email)) throw new Error('This email is already registered');
    const u = { name: v.name, email: v.email, phone: v.phone, area: v.area, role: v.role, pass: await DB.hash(v.password), points: v.role === 'volunteer' ? 20 : 0 };
    u.id = await DB.add('users', u); toast('Account created. Welcome to PAWLUME 💗'); await done(u);
  });
}

/* ---------- Dashboards ---------- */
const TABS = {
  user: [['ov', '🏠 Overview'], ['act', '📋 My activity'], ['don', '💝 Donations'], ['prof', '⚙️ Profile']],
  volunteer: [['ov', '🏠 Overview'], ['tasks', '🚑 Rescue tasks'], ['rew', '🏅 Rewards'], ['act', '📋 My activity'], ['prof', '⚙️ Profile']],
  admin: [['ov', '🏠 Overview'], ['rescues', '🚑 Rescues'], ['req', '📥 Requests'], ['cats', '🐱 Cats'], ['users', '👥 Users'], ['don', '💝 Donations'], ['stories', '⭐ Stories'], ['data', '🗄️ Database']]
};
const MS = {
  reports: ['Rescue', r => `${r.rid} · ${r.cond} · ${r.area}`], adoptions: ['Adoption', r => `${r.cid} ${r.catName} · ${r.home}`], fosters: ['Foster', r => `${r.space} · ${r.duration} · ${r.cattype}`],
  sponsors: ['Sponsorship', r => `${r.cid} ${r.catName} · ${r.plan}`], medical: ['Medical', r => `${r.issue} · ${r.area}`], missing: ['Missing cat', r => `${r.catName} · ${r.area}`], feeding: ['Feeder', r => `${r.area} · ${r.slot} · ${r.food}`]
};
const STAT = { reports: STEPS, adoptions: ['Pending', 'Approved', 'Rejected'], fosters: ['Pending', 'Approved', 'Rejected'], sponsors: ['Active', 'Paused', 'Ended'], medical: ['Pending', 'In Progress', 'Completed'], missing: ['Missing', 'Found'], feeding: ['Active', 'Paused'], stories: ['Pending', 'Approved'] };
const sel = (store, id, val, opts = STAT[store], field = 'status') => `<select class="stsel" data-store="${store}" data-id="${id}" data-field="${field}">${opts.map(o => `<option ${o === val ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
const tbl = (cols, rows) => rows.length ? `<div class="tw"><table><thead><tr>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => `<td>${c[1](r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : empty('Nothing here yet');
const sc = (n, l, e) => `<div class="stat"><span class="se">${e}</span><b>${n}</b><span>${l}</span></div>`;
const mine = async s => (await DB.all(s)).filter(r => r.userId === me.id && (s !== 'feeding' || r.kind === 'feeder'));

async function dashboard(app) {
  if (!me) { toast('Please login first'); location.hash = '#/auth'; return; }
  const T = TABS[me.role]; if (!T.some(t => t[0] === curTab)) curTab = 'ov';
  app.innerHTML = `<div class="wrap dash sec"><aside class="side card"><div class="av">${esc(me.name[0])}</div><h4>${esc(me.name)}</h4><span class="role ${me.role}">${me.role}</span><nav>${T.map(t => `<button data-tab="${t[0]}">${t[1]}</button>`).join('')}</nav></aside><section id="dp" class="dpanel"></section></div>`;
  window.drawTab = async () => { $$('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === curTab)); const p = $('#dp'); p.innerHTML = '<p class="muted">Loading…</p>'; await PANELS[curTab](p); };
  drawTab();
}

const PANELS = {
  async ov(p) {
    if (me.role === 'admin') {
      const [u, r, c, d, a, f, m] = await Promise.all(['users', 'reports', 'cats', 'donations', 'adoptions', 'fosters', 'medical'].map(s => DB.all(s)));
      const mx = Math.max(1, ...STEPS.map(s => r.filter(x => x.status === s).length));
      p.innerHTML = `<h2>Admin overview</h2><div class="grid g4">${sc(r.length, 'Rescue reports', '🚑')}${sc(r.filter(x => x.status === 'Reported').length, 'Awaiting volunteer', '⏳')}${sc(c.length, 'Cats registered', '🐱')}${sc(u.length, 'Users', '👥')}${sc(inr(d.reduce((x, y) => x + y.amount, 0)), 'Donations', '💝')}${sc(a.filter(x => x.status === 'Pending').length, 'Pending adoptions', '🏡')}${sc(f.filter(x => x.status === 'Pending').length, 'Foster offers', '🧺')}${sc(m.filter(x => x.status === 'Pending').length, 'Medical requests', '💉')}</div>
      <div class="card pad sp"><h3>Rescues by stage</h3>${STEPS.map(s => { const n = r.filter(x => x.status === s).length; return `<div class="bar"><span>${s}</span><i style="width:${n / mx * 100}%"></i><b>${n}</b></div>`; }).join('')}</div>`;
    } else if (me.role === 'volunteer') {
      const [r, f] = await Promise.all([DB.all('reports'), mine('feeding')]), my = r.filter(x => x.assigneeId === me.id), b = badge(me.points || 0);
      p.innerHTML = `<h2>Hello, ${esc(me.name.split(' ')[0])} ${b[2]}</h2><div class="grid g4">${sc(me.points || 0, 'Reward points', '⭐')}${sc(b[1], 'Current badge', b[2])}${sc(my.length, 'Rescues accepted', '🚑')}${sc(r.filter(x => x.status === 'Reported').length, 'Open tasks nearby', '📍')}</div><div class="card pad sp"><h3>Quick actions</h3><div class="row"><button class="btn sm" data-tab="tasks">Find a rescue task</button><a class="btn sm ghost" href="#/feeding">Log a feeding</a></div></div>`;
    } else {
      const [r, a, d] = await Promise.all([mine('reports'), mine('adoptions'), mine('donations')]);
      p.innerHTML = `<h2>Welcome, ${esc(me.name.split(' ')[0])} 🐾</h2><div class="grid g4">${sc(r.length, 'Rescues reported', '🚑')}${sc(a.length, 'Adoption applications', '🏡')}${sc(d.length, 'Donations', '💝')}${sc(inr(d.reduce((x, y) => x + y.amount, 0)), 'Total given', '💗')}</div><div class="card pad sp"><h3>What would you like to do?</h3><div class="row"><a class="btn sm" href="#/report">Report a cat</a><a class="btn sm ghost" href="#/adopt">Adopt</a><a class="btn sm ghost" href="#/donate">Donate</a><a class="btn sm ghost" href="#/volunteer">Become a volunteer</a></div></div>`;
    }
  },
  async act(p) {
    let rows = []; for (const s of Object.keys(MS)) rows.push(...(await mine(s)).map(r => ({ ...r, _s: s })));
    rows.sort((a, b) => b.created - a.created);
    p.innerHTML = `<h2>My activity</h2>${tbl([['Type', r => MS[r._s][0]], ['Details', r => esc(MS[r._s][1](r))], ['Date', r => fdate(r.created)], ['Status', r => `<span class="st ${r.status.split(' ')[0]}">${r.status}</span>${r._s === 'reports' ? ` <button class="btn sm ghost" data-track="${r.rid}">Track</button>` : ''}`]], rows)}`;
  },
  async tasks(p) {
    const r = (await DB.all('reports')).sort((a, b) => b.created - a.created), open = r.filter(x => x.status === 'Reported'), my = r.filter(x => x.assigneeId === me.id);
    p.innerHTML = `<h2>Rescue tasks</h2><h3>Open requests</h3>${tbl([['ID', x => x.rid], ['Condition', x => esc(x.cond)], ['Location', x => esc(x.area + ' · ' + x.address)], ['Urgency', x => esc(x.urgency)], ['', x => `<button class="btn sm" data-act="accept" data-id="${x.id}">Accept (+10)</button>`]], open)}<h3 class="sp">My rescues</h3>${tbl([['ID', x => x.rid], ['Location', x => esc(x.area)], ['Contact', x => esc(x.phone)], ['Update status', x => sel('reports', x.id, x.status, STEPS.slice(1))]], my)}`;
  },
  async rew(p) {
    const vols = (await DB.all('users')).filter(u => u.role === 'volunteer').sort((a, b) => (b.points || 0) - (a.points || 0)), pts = me.points || 0, nx = BADGES.find(b => b[0] > pts);
    p.innerHTML = `<h2>Rewards</h2><div class="card pad"><h3>${pts} points · ${badge(pts)[2]} ${badge(pts)[1]}</h3>${nx ? `<div class="prog"><i style="width:${(pts - badge(pts)[0]) / (nx[0] - badge(pts)[0]) * 100}%"></i></div><p class="muted">${nx[0] - pts} points to ${nx[2]} ${nx[1]}</p>` : '<p>You reached the top badge. Thank you! 👑</p>'}<div class="chips">${BADGES.map(b => `<span class="${pts >= b[0] ? 'on' : 'off'}">${b[2]} ${b[1]} (${b[0]})</span>`).join('')}</div></div><h3 class="sp">Leaderboard</h3>${tbl([['#', (x, i) => ''], ['Volunteer', x => esc(x.name) + (x.id === me.id ? ' (you)' : '')], ['Badge', x => badge(x.points || 0)[2] + ' ' + badge(x.points || 0)[1]], ['Points', x => x.points || 0]].map((c, k) => k ? c : ['#', x => vols.indexOf(x) + 1]), vols)}`;
  },
  async don(p) {
    const all = (await DB.all('donations')).sort((a, b) => b.created - a.created), d = me.role === 'admin' ? all : all.filter(x => x.userId === me.id);
    p.innerHTML = `<h2>${me.role === 'admin' ? 'All donations' : 'My donations'}</h2><div class="grid g4">${sc(inr(d.reduce((a, x) => a + x.amount, 0)), 'Total', '💝')}${sc(d.length, 'Records', '🧾')}</div><div class="row sp">${me.role === 'admin' ? '<button class="btn sm ghost" data-act="csv">Export CSV</button>' : '<a class="btn sm" href="#/donate">Donate again</a>'}</div>${tbl([['Receipt', x => x.rid], ...(me.role === 'admin' ? [['Donor', x => esc(x.realName || x.name)]] : []), ['Amount', x => inr(x.amount)], ['Purpose', x => esc(x.purpose)], ['Method', x => x.method], ['Date', x => fdate(x.created)]], d)}`;
  },
  async prof(p) {
    p.innerHTML = `<h2>My profile</h2><div class="card pad narrow">${form('fPr', [['name', 'Name'], ['phone', 'Phone', 'tel'], ['area', 'Area'], ['password', 'New password (optional)', 'password', 'minlength="6"']], 'Save changes', me)}</div>`;
    onForm('#fPr', async v => { Object.assign(me, { name: v.name, phone: v.phone, area: v.area }); if (v.password) me.pass = await DB.hash(v.password); await DB.put('users', me); renderNav(); toast('Profile updated ✓'); });
  },
  async rescues(p) {
    const [r, u] = await Promise.all([DB.all('reports'), DB.all('users')]), vols = u.filter(x => x.role === 'volunteer');
    p.innerHTML = `<h2>All rescues</h2>${tbl([['ID', x => x.rid], ['Reporter', x => esc(x.name) + '<br><span class="muted">' + esc(x.phone) + '</span>'], ['Case', x => esc(x.cond + ' · ' + x.area + ' · ' + x.urgency)], ['Volunteer', x => `<select class="asg" data-id="${x.id}"><option value="">Unassigned</option>${vols.map(v => `<option value="${v.id}" ${v.id === x.assigneeId ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>`], ['Status', x => sel('reports', x.id, x.status)], ['', x => `<button class="btn sm ghost" data-track="${x.rid}">View</button>`]], r.sort((a, b) => b.created - a.created))}`;
  },
  async req(p) {
    let h = '<h2>Requests</h2>';
    for (const s of ['adoptions', 'fosters', 'sponsors', 'medical', 'missing', 'feeding']) {
      const rows = (await DB.all(s)).filter(r => s !== 'feeding' || r.kind === 'feeder');
      h += `<h3 class="sp">${MS[s][0]} (${rows.length})</h3>` + tbl([['Person', r => esc(r.userName || r.name || '—')], ['Details', r => esc(MS[s][1](r))], ['Date', r => fdate(r.created)], ['Status', r => sel(s, r.id, r.status)]], rows);
    }
    p.innerHTML = h;
  },
  async cats(p) {
    const c = await DB.all('cats');
    p.innerHTML = `<h2>Cats</h2><div class="card pad"><h3>Register a new cat</h3>${form('fCa', [['name', 'Name'], ['gender', 'Gender', 'select', ['Female', 'Male']], ['age', 'Age (e.g. 6 months)'], ['ageg', 'Age group', 'select', ['Kitten', 'Young', 'Adult', 'Senior']], ['area', 'Area found'], ['bio', 'About the cat', 'textarea'], ['traits', 'Traits (comma separated)'], ['vaccinated', 'Vaccinated', 'check'], ['photo', 'Photo (optional)', 'file']], 'Add cat')}</div><div class="sp"></div>${tbl([['ID', x => x.cid], ['Name', x => esc(x.name)], ['Area', x => esc(x.area)], ['Status', x => sel('cats', x.id, x.status, ['Available', 'Adopted', 'In treatment', 'Fostered'])], ['', x => `<button class="btn sm ghost" data-act="del" data-store="cats" data-id="${x.id}">Delete</button>`]], c)}`;
    onForm('#fCa', async v => { v.traits = v.traits.split(',').map(t => t.trim()).filter(Boolean); v.vaccinated = !!v.vaccinated; v.n = Math.floor(Math.random() * 900) + 40; await DB.add('cats', { ...v, cid: code('PAW'), status: 'Available' }); toast('Cat registered with a unique ID 🐱'); drawTab(); });
  },
  async users(p) {
    const u = await DB.all('users');
    p.innerHTML = `<h2>Users</h2>${tbl([['Name', x => esc(x.name)], ['Email', x => esc(x.email)], ['Phone', x => esc(x.phone || '')], ['Points', x => x.points || 0], ['Role', x => sel('users', x.id, x.role, ['user', 'volunteer', 'admin'], 'role')], ['', x => x.id === me.id ? '' : `<button class="btn sm ghost" data-act="del" data-store="users" data-id="${x.id}">Delete</button>`]], u)}`;
  },
  async stories(p) {
    const s = await DB.all('stories');
    p.innerHTML = `<h2>Success stories</h2>${tbl([['Title', x => esc(x.title)], ['Cat', x => esc(x.cat)], ['Author', x => esc(x.author)], ['Status', x => sel('stories', x.id, x.status)], ['', x => `<button class="btn sm ghost" data-act="del" data-store="stories" data-id="${x.id}">Delete</button>`]], s)}`;
  },
  async data(p) {
    const counts = await Promise.all(DB.STORES.map(async s => [s, (await DB.all(s)).length]));
    p.innerHTML = `<h2>Database</h2><p class="muted">Stored in your browser's IndexedDB database <b>pawlume_db</b>.</p><div class="grid g4">${counts.map(c => sc(c[1], c[0], '🗄️')).join('')}</div><div class="row sp"><button class="btn sm" data-act="export">Export JSON backup</button><button class="btn sm ghost" data-act="reset">Reset demo data</button></div>`;
  }
};

/* ---------- Global actions ---------- */
async function setStatus(store, id, val, field = 'status') {
  const r = await DB.get(store, id); r[field] = val;
  if (store === 'reports') {
    (r.history = r.history || []).push({ s: val, t: Date.now() });
    if (val === 'Rescued' && r.assigneeId && !r.rewarded) { r.rewarded = true; await award(r.assigneeId, 50); }
  }
  if (store === 'adoptions' && val === 'Approved') { const c = await DB.get('cats', r.catId); if (c) { c.status = 'Adopted'; await DB.put('cats', c); } }
  await DB.put(store, r);
}
document.addEventListener('change', async e => {
  const s = e.target.closest('.stsel'), a = e.target.closest('.asg');
  if (s) { await setStatus(s.dataset.store, +s.dataset.id, s.value, s.dataset.field); toast('Updated ✓'); if (s.dataset.field === 'role' && +s.dataset.id === me.id) me.role = s.value; drawTab(); }
  if (a) { const r = await DB.get('reports', +a.dataset.id), v = a.value ? await DB.get('users', +a.value) : null; r.assignee = v ? v.name : ''; r.assigneeId = v ? v.id : null; if (v && r.status === 'Reported') { r.status = 'Volunteer Assigned'; r.history.push({ s: r.status, t: Date.now() }); } await DB.put('reports', r); toast('Volunteer assigned ✓'); drawTab(); }
});
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-adopt],[data-spon],[data-tab],[data-act],[data-track],[data-dd],#burger');
  if (!t) { $$('.dd.open').forEach(d => d.classList.remove('open')); return; }
  const d = t.dataset;
  if (t.id === 'burger') return $('#nav').classList.toggle('open');
  if (d.dd !== undefined) { const p = t.parentElement, o = p.classList.contains('open'); $$('.dd.open').forEach(x => x.classList.remove('open')); if (!o) p.classList.add('open'); return; }
  if (d.adopt) return adoptModal(+d.adopt);
  if (d.spon) return sponsorModal(+d.spon);
  if (d.tab) { curTab = d.tab; if (!$('#dp')) location.hash = '#/dashboard'; else drawTab(); return; }
  if (d.track) { const r = await findReport(d.track); return openModal(`<h3>Rescue progress</h3>${tracker(r)}<div class="list sp">${(r.history || []).map(h => `<p>✓ ${h.s} <span class="muted">· ${new Date(h.t).toLocaleString('en-IN')}</span></p>`).join('')}</div>`); }
  const a = d.act;
  if (a === 'logout') { localStorage.removeItem('pl_uid'); me = null; renderNav(); toast('Logged out. See you soon 🐾'); location.hash = '#/home'; }
  if (a === 'accept') { const r = await DB.get('reports', +d.id); r.status = 'Volunteer Assigned'; r.assignee = me.name; r.assigneeId = me.id; r.history.push({ s: r.status, t: Date.now() }); await DB.put('reports', r); await award(me.id, 10); toast('Rescue accepted! +10 points 🚑'); drawTab(); }
  if (a === 'fed') { if (!need()) return; const f = await DB.get('feeding', +d.id); f.meals++; await DB.put('feeding', f); await award(me.id, 5); $(`[data-m="${d.id}"]`).textContent = f.meals; toast('Thank you for feeding! +5 points 🍲'); }
  if (a === 'found') { const m = await DB.get('missing', +d.id); m.status = 'Found'; await DB.put('missing', m); toast('Wonderful news! Marked as found 🎉'); window.redrawMissing(); }
  if (a === 'del' && confirm('Delete this record permanently?')) { await DB.del(d.store, +d.id); toast('Deleted'); drawTab(); }
  if (a === 'csv') { const r = await DB.all('donations'); dl('pawlume-donations.csv', 'text/csv', 'Receipt,Donor,Amount,Purpose,Method,Date\n' + r.map(x => [x.rid, x.realName || x.name, x.amount, x.purpose, x.method, fdate(x.created)].map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')); }
  if (a === 'export') { const o = {}; for (const s of DB.STORES) o[s] = (await DB.all(s)).map(x => { const { pass, ...rest } = x; return rest; }); dl('pawlume-backup.json', 'application/json', JSON.stringify(o, null, 2)); }
  if (a === 'reset' && confirm('This erases everything and restores demo data. Continue?')) { indexedDB.deleteDatabase('pawlume_db'); localStorage.removeItem('pl_uid'); setTimeout(() => location.reload(), 300); }
});
function dl(name, type, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); }

/* ---------- Router ---------- */
const ROUTES = { home, report, adopt, foster, sponsor, feeding, medical, volunteer, donate, map: mapPage, missing, awareness, stories, auth, dashboard };
async function route() {
  const p = location.hash.replace('#/', '').split('/')[0] || 'home', app = $('#app');
  app.innerHTML = ''; $$('.dd.open').forEach(d => d.classList.remove('open')); $('#nav').classList.remove('open');
  await (ROUTES[p] || home)(app); window.scrollTo(0, 0); reveal();
  $$('[data-p]').forEach(a => a.classList.toggle('active', a.dataset.p === p));
}
window.addEventListener('hashchange', route);
window.addEventListener('scroll', () => $('#nav').classList.toggle('scrolled', scrollY > 10));
(async () => { await DB.open(); await DB.seed(); await loadMe(); route(); })();