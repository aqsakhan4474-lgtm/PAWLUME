/* PAWLUME Paw-Bot — rule-based assistant with live rescue lookup */
(() => {
  const KB = [
    [/rescue|injur|hurt|emergency|stuck|accident/i, 'If a cat is hurt, please report it right away with the location and a photo. A volunteer will be alerted. 🚑', '#/report', 'Report a rescue'],
    [/adopt/i, 'Every adoptable cat has a unique PAW ID. Browse, filter and send an application in two minutes. 🏡', '#/adopt', 'Browse cats'],
    [/foster/i, 'Fostering gives a cat a safe home while it recovers. We pay for food and vet care. 🧺', '#/foster', 'Offer to foster'],
    [/sponsor/i, 'Sponsor a cat from ₹500 a month to cover its food and care. 💝', '#/sponsor', 'Sponsor a cat'],
    [/feed|food|hungry/i, 'Find a feeding point near you or join the community feeding network. Do not feed milk. Water and boiled chicken or fish are best. 🍲', '#/feeding', 'Feeding network'],
    [/medic|vet|vaccin|steril|neuter|sick/i, 'We partner with vets for treatment, vaccination and sterilisation. 💉', '#/medical', 'Request medical help'],
    [/volunteer|reward|point|badge/i, 'Volunteers earn points for rescues and feeding, plus badges from Newcomer to Legend. 🏅', '#/volunteer', 'Join as volunteer'],
    [/donat|money|pay|contribute/i, 'Donations start at ₹10 and come with an instant receipt. 🎁', '#/donate', 'Donate'],
    [/map|location|where|near/i, 'The cat map shows colonies, injured cats and feeding spots. You can add sightings too. 📍', '#/map', 'Open map'],
    [/missing|lost/i, 'You can report a missing cat or search found reports. 🔎', '#/missing', 'Missing cats'],
    [/tip|care|awareness|kitten|learn/i, 'Our awareness library covers feeding, health, safety and kittens. 📚', '#/awareness', 'Read care tips'],
    [/stor|success/i, 'Read our happy endings, or share your own. ⭐', '#/stories', 'Success stories'],
    [/login|register|sign|account|password/i, 'Create a free account to track activity, or log in to your dashboard. 👤', '#/auth', 'Login / Register'],
    [/hello|hi\b|hey|namaste/i, 'Hello! I am Paw-Bot 🐱. Ask me about rescues, adoption, donations or volunteering.']
  ];
  const chips = [['Report a cat', 'I need to report an injured cat'], ['Adopt', 'How do I adopt?'], ['Donate', 'How can I donate?'], ['Volunteer', 'Tell me about volunteering'], ['Track rescue', 'How do I track a rescue?']];

  const root = document.createElement('div');
  root.id = 'chat';
  root.innerHTML = `<button class="chat-fab" id="cf" aria-label="Open chat">🐱</button>
  <div class="chat-box" id="cb"><div class="chat-h"><span>🐾 Paw-Bot <small>online</small></span><button id="cx" aria-label="Close chat">×</button></div>
  <div class="chat-m" id="cm"></div><div class="chat-c" id="cc">${chips.map(c => `<button data-q="${c[1]}">${c[0]}</button>`).join('')}</div>
  <form class="chat-f" id="cfm"><input id="ci" placeholder="Type your question…" autocomplete="off"><button>➤</button></form></div>`;
  document.body.append(root);
  const $c = s => root.querySelector(s), m = $c('#cm');
  const say = (html, who) => { const d = document.createElement('div'); d.className = 'msg ' + who; d.innerHTML = html; m.append(d); m.scrollTop = m.scrollHeight; return d; };

  async function answer(q) {
    const id = (q.match(/RSC-[A-Z0-9]{5}/i) || [])[0];
    if (id) {
      const r = (await DB.all('reports')).find(x => x.rid === id.toUpperCase());
      return r ? `Rescue <b>${r.rid}</b> in ${r.area} is currently <b>${r.status}</b>${r.assignee ? ' with volunteer ' + r.assignee : ''}. 💗` : 'I could not find that rescue ID. Please check it and try again.';
    }
    if (/track/i.test(q)) return 'Send me your rescue ID (like RSC-K4T9M) and I will look it up. You can also use the tracker on the <a href="#/report">rescue page</a>.';
    const k = KB.find(x => x[0].test(q));
    return k ? k[1] + (k[2] ? `<br><a class="cl" href="${k[2]}">${k[3]} →</a>` : '') : 'I am still learning 🐱. Try asking about rescue, adoption, fostering, donations, volunteering, feeding or medical help.';
  }
  async function ask(q) {
    say(q.replace(/</g, '&lt;'), 'me');
    const t = say('<span class="dots"><i></i><i></i><i></i></span>', 'bot');
    const a = await answer(q); setTimeout(() => { t.innerHTML = a; m.scrollTop = m.scrollHeight; }, 600);
  }
  $c('#cf').onclick = () => { $c('#cb').classList.toggle('open'); if (!m.children.length) say('Hi! I am <b>Paw-Bot</b> 🐱 How can I help the cats today?', 'bot'); };
  $c('#cx').onclick = () => $c('#cb').classList.remove('open');
  $c('#cc').onclick = e => { const b = e.target.closest('[data-q]'); if (b) ask(b.dataset.q); };
  $c('#cfm').onsubmit = e => { e.preventDefault(); const i = $c('#ci'); if (i.value.trim()) { ask(i.value.trim()); i.value = ''; } };
  m.addEventListener('click', e => { if (e.target.closest('a')) $c('#cb').classList.remove('open'); });
})();