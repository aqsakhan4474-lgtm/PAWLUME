/* PAWLUME database layer — IndexedDB (a real in-browser database). */
const DB = (() => {
  const STORES = ['users','cats','reports','adoptions','fosters','sponsors','feeding','medical','donations','missing','stories','sightings','awareness'];
  let db;

  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open('pawlume_db', 1);
    r.onupgradeneeded = e => {
      const d = e.target.result;
      STORES.forEach(s => {
        const st = d.createObjectStore(s, { keyPath: 'id', autoIncrement: true });
        if (s === 'users') st.createIndex('email', 'email', { unique: true });
      });
    };
    r.onsuccess = () => { db = r.result; res(); };
    r.onerror = () => rej(r.error);
  });

  const tx = (s, mode, fn) => new Promise((res, rej) => {
    const t = db.transaction(s, mode), q = fn(t.objectStore(s));
    t.oncomplete = () => res(q && q.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });

  const add = (s, o) => tx(s, 'readwrite', st => st.add({ created: Date.now(), ...o }));
  const put = (s, o) => tx(s, 'readwrite', st => st.put(o));
  const all = s => tx(s, 'readonly', st => st.getAll());
  const get = (s, id) => tx(s, 'readonly', st => st.get(id));
  const del = (s, id) => tx(s, 'readwrite', st => st.delete(id));
  const byEmail = e => tx('users', 'readonly', st => st.index('email').get(e));

  async function hash(p) {
    try {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('pawlume:' + p));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    } catch {
      let h = 5381; for (const c of 'pawlume:' + p) h = (h * 33) ^ c.charCodeAt(0);
      return 'f' + (h >>> 0).toString(16);
    }
  }

  async function seed() {
    if ((await all('users')).length) return;
    const day = 864e5, now = Date.now();
    const user = async (name, email, role, pw, points, area, phone) =>
      add('users', { name, email, role, pass: await hash(pw), points, area, phone, created: now - 90 * day });
    const admin = await user('PAWLUME Admin', 'admin@pawlume.org', 'admin', 'admin123', 0, 'Mumbai', '9876543210');
    const vol = await user('Rohan Mehta', 'volunteer@pawlume.org', 'volunteer', 'volunteer123', 160, 'Bandra', '9820011223');
    const usr = await user('Ananya Sharma', 'user@pawlume.org', 'user', 'user123', 0, 'Andheri', '9820099887');
    await user('Priya Nair', 'priya@pawlume.org', 'volunteer', 'priya123', 340, 'Powai', '9820055667');
    await user('Kabir Shah', 'kabir@pawlume.org', 'volunteer', 'kabir123', 90, 'Dadar', '9820033441');

    const cats = [
      ['Mochi','Female','8 months','Kitten','Bandra','Found in a monsoon drain, now a cuddle monster who purrs at everyone.',['Playful','Cuddly'],true],
      ['Biscuit','Male','2 years','Young','Andheri','A golden tabby with a calm heart who loves sunny window ledges.',['Calm','Friendly'],true],
      ['Luna','Female','4 years','Adult','Powai','Shy at first, then your shadow. Ideal for a quiet home.',['Gentle','Quiet'],true],
      ['Simba','Male','1 year','Young','Dadar','Fearless explorer, great with kids and always up for a game.',['Energetic','Kid-friendly'],false],
      ['Pumpkin','Female','3 months','Kitten','Colaba','Tiny orange fluffball rescued with her sister. Looking for a home together.',['Curious','Tiny'],true],
      ['Whiskers','Male','9 years','Senior','Juhu','A wise old gentleman who just wants a warm lap and a quiet evening.',['Mellow','Loving'],true],
      ['Cleo','Female','2 years','Young','Thane','Elegant, chatty and very clever. She opens doors on her own.',['Smart','Chatty'],true],
      ['Oreo','Male','5 months','Kitten','Bandra','Black and white bundle of mischief with a tuxedo and a big personality.',['Mischievous','Social'],false]
    ];
    for (let i = 0; i < cats.length; i++) {
      const c = cats[i];
      await add('cats', { cid: 'PAW-' + String(i + 1).padStart(4, '0'), name: c[0], gender: c[1], age: c[2], ageg: c[3], area: c[4], bio: c[5], traits: c[6], vaccinated: c[7], status: i === 5 ? 'Adopted' : 'Available', n: i + 1 });
    }

    const hist = (...s) => s.map((x, i) => ({ s: x, t: now - (s.length - i) * 3600e3 }));
    const rep = [
      ['RSC-K4T9M','Meera Iyer','9810012345','Bandra West','Near Linking Road signal','Injured','Critical – immediate','Limping kitten with a hurt paw','Recovered'],
      ['RSC-P2X7Q','Arjun Rao','9810023456','Andheri East','Behind Metro station','Trapped / stuck','High – within hours','Cat stuck inside a parked car engine bay','Rescued'],
      ['RSC-L8B3D','Sana Khan','9810034567','Dadar','Shivaji Park gate 3','Sick or weak','Normal','Weak cat with watery eyes','On The Way'],
      ['RSC-W6N1Z','Dev Patel','9810045678','Powai','Hiranandani garden','Kitten abandoned','High – within hours','Three kittens in a cardboard box','Reported']
    ];
    for (const r of rep) {
      const idx = ['Reported','Volunteer Assigned','On The Way','Rescued','Under Treatment','Recovered'].indexOf(r[8]);
      const steps = ['Reported','Volunteer Assigned','On The Way','Rescued','Under Treatment','Recovered'].slice(0, idx + 1);
      await add('reports', { rid: r[0], name: r[1], phone: r[2], area: r[3], address: r[4], cond: r[5], urgency: r[6], desc: r[7], status: r[8], assignee: idx ? 'Rohan Mehta' : '', assigneeId: idx ? vol : null, rewarded: idx >= 3, history: hist(...steps), created: now - (idx + 1) * day });
    }

    const feed = [
      ['Bandra Fort Lane','Bandra','7:00 PM daily','Dry kibble + water',214],
      ['Powai Lake Garden','Powai','6:30 AM & 7 PM','Wet food + milk-free meals',320],
      ['Colaba Market Corner','Colaba','8:00 PM daily','Fish rice + water',158],
      ['Andheri Metro Lane','Andheri','7:30 PM daily','Dry kibble',96],
      ['Dadar Shivaji Park','Dadar','6:00 AM daily','Boiled chicken + rice',187],
      ['Juhu Beach Road','Juhu','7:15 PM daily','Mixed meals',143]
    ];
    for (const f of feed) await add('feeding', { kind: 'point', place: f[0], area: f[1], time: f[2], food: f[3], meals: f[4], status: 'Active' });

    const sights = [
      ['Stray colony','Bandra',22,38,'Colony of 7 cats near the fort steps'],
      ['Feeding point','Bandra',30,30,'Daily feeding by volunteers'],
      ['Injured cat','Andheri',46,22,'Cat with wounded ear spotted'],
      ['Kitten sighting','Powai',70,28,'Litter of 4 kittens in garden'],
      ['Stray colony','Dadar',48,58,'Friendly colony beside the park'],
      ['Feeding point','Colaba',34,84,'Market corner feeding spot'],
      ['Kitten sighting','Juhu',20,18,'Mother cat with 3 kittens'],
      ['Injured cat','Thane',82,52,'Limping tabby near bus depot']
    ];
    for (const s of sights) await add('sightings', { type: s[0], area: s[1], x: s[2], y: s[3], note: s[4] });

    const don = [['Ananya Sharma',1500,'Medical care','UPI'],['Rahul Verma',500,'Food','Card'],['Anonymous',5000,'General','Net banking'],['Neha Kapoor',2000,'Shelter','UPI'],['Vikram Joshi',1000,'Food','UPI']];
    for (let i = 0; i < don.length; i++) await add('donations', { rid: 'DON-' + (10001 + i), name: don[i][0], realName: don[i][0], amount: don[i][1], purpose: don[i][2], method: don[i][3], userId: i === 0 ? usr : null, created: now - i * 2 * day });

    await add('adoptions', { catId: 2, cid: 'PAW-0002', catName: 'Biscuit', userId: usr, userName: 'Ananya Sharma', home: 'Apartment', exp: 'Some experience', why: 'Work from home and have lots of love to give.', status: 'Pending' });

    const stories = [
      ['From drain to dream home','Mochi','Ananya Sharma','Mochi was found shivering in a monsoon drain. Within three weeks of treatment and foster care she found a family who now sends us daily purr videos.',21],
      ['Whiskers found his lap','Whiskers','Team PAWLUME','At nine years old, Whiskers was told he was too old to be adopted. A retired teacher in Juhu proved everyone wrong in just one meeting.',22],
      ['Three kittens, one box','Pumpkin','Dev Patel','A reported cardboard box in Powai turned into three healthy kittens, all vaccinated, all adopted, all very loved.',23]
    ];
    for (const s of stories) await add('stories', { title: s[0], cat: s[1], author: s[2], text: s[3], n: s[4], status: 'Approved' });

    const tips = [
      ['Feeding','🍲','Feed the right food','Cats are carnivores. Offer plain boiled chicken, fish or good-quality kibble. Avoid milk, spicy food, onion and chocolate.'],
      ['Feeding','💧','Always leave fresh water','Clean water matters more than food in summer. Refill bowls twice a day and keep them in shade.'],
      ['Health','💉','Vaccinate and deworm','Rabies and feline vaccines protect the whole colony. Deworm every three months.'],
      ['Health','✂️','Sterilise, do not relocate','Neutering stops endless litters and reduces fights. Cats should be returned to their own territory.'],
      ['Safety','🚗','Check under your car','In monsoon and winter, cats sleep on warm engines. Tap the bonnet before you drive off.'],
      ['Safety','🌧️','Build a simple shelter','A covered cardboard or plastic box with straw keeps cats dry. Avoid blankets that stay wet.'],
      ['Kittens','🍼','Found a kitten?','Wait and watch first. A mother is usually nearby. Only step in if the kitten is cold, hurt or alone for hours.'],
      ['Kittens','🔥','Keep kittens warm','Use a warm water bottle wrapped in cloth. Never feed a cold kitten, warm it first.'],
      ['Behaviour','🐾','Approach slowly','Look away, blink slowly and offer a hand to sniff. Sudden moves frighten a stray.'],
      ['Behaviour','🏠','Adopt, do not shop','Indian street cats are healthy, smart and sweet. Adoption saves a life and makes room for another rescue.']
    ];
    for (const t of tips) await add('awareness', { cat: t[0], emoji: t[1], title: t[2], body: t[3] });
  }

  return { STORES, open, add, put, all, get, del, byEmail, hash, seed };
})();