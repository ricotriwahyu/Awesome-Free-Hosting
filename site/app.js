'use strict';
const $ = selector => document.querySelector(selector);
const root = $('#directory'), query = $('#query'), cards = $('#cards');
const symbols = {
  save:'M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1z',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  sort:'M3 6h18M3 12h13M3 18h8',
  tune:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
  download:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  'All listings':'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  Hosting:'M3 4h18v6H3zM3 14h18v6H3zM6 7h1m-1 10h1',
  Domains:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18z',
  'DNS & email':'M3 5h18v14H3zM3 6l9 7 9-7',
  'Data & storage':'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
};
function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="${symbols[name]}"/></svg>`;
}
document.querySelectorAll('[data-icon]').forEach(i => i.innerHTML = icon(i.dataset.icon));
function node(tag, text, cls='') {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  el.className = cls;
  return el;
}
function button(text, action, cls='') {
  const b = node('button',text,cls); b.onclick = action; return b;
}
function link(label, url, cls='') {
  const a = node('a',label,cls); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a;
}
const store = 'hostatlas:saved';
const suffixes = [
  ['is-a.dev','is-a.dev','Developer review'],['JS.ORG','js.org','JavaScript projects'],
  ['is-a-good.dev','is-a-good.dev','Community review'],['DNSExit Free Names','run.place','Shared domain'],
  ['Duck DNS','duckdns.org','Dynamic DNS'],['EU.org','eu.org','Manual review'],
  ['Cloudflare Pages','pages.dev','Hosted site'],['Vercel Hobby','vercel.app','Hosted site'],
  ['Netlify Free','netlify.app','Hosted site'],['PP.UA','pp.ua','Annual confirmation'],
  ['Namecheap for Students','me','Student · first year'],['.TECH for Students','tech','Student · first year'],
];
function suggestNames() {
  const name=$('#label').value.trim().toLowerCase(), target=$('#suggestions');
  target.replaceChildren();
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(name)) {
    target.append(node('p','Use 1–63 letters (a–z), digits or hyphens. Start and end with a letter or digit.'));return;
  }
  for (const [provider,suffix,type] of suffixes) {
    const r=items.find(entry=>entry.name===provider); if (!r) continue;
    const address=name+'.'+suffix;
    const box=node('div'), info=node('div');
    const copy=button('Copy',async()=>{
      try {await navigator.clipboard.writeText(address);copy.textContent='Copied';} catch {window.prompt('Copy address',address);}
    });
    info.append(link(address+' ↗',r.url),node('small',type));box.append(info,copy);target.append(box);
  }
}
$('#label').oninput=suggestNames;
let saved = new Set();
try { saved = new Set(JSON.parse(localStorage.getItem(store) || '[]')); } catch {}
const selections = new Set(), pageSize = 18;
let items = [], visible = [], group = '', category = '', onlySaved = false, limit = pageSize;
const toggles = {ongoing:'Ongoing free plan',cardless:'No credit card',custom:'Custom domain support',bundles:'Include paid bundles'};
const selects = ['offer','health','sort'];
const access = {Ongoing:'Ongoing',Student:'Student offer',Promotion:'Promotion',Trial:'Limited trial',Bundle:'Paid bundle',Conditional:'Eligibility rules'};
const statuses = {up:'Reachable',missing:'Missing',unknown:'Unconfirmed'};
const hints = {
  Domains:'Registrations have eligibility or term limits. Subdomains are controlled by their parent owner. Paid bundles are hidden unless selected.',
  'DNS & email':'DNS hosting and mail forwarding usually need an existing name. Neither renews your domain.',
  'Data & storage':'Free quotas may be shared across projects. Check bandwidth and overage charges separately.',
  'VPS & cloud':'Free virtual machines can require payment verification. Check region, disk and IP charges before provisioning.',
  Registrations:'No unrestricted, permanently free .com registration is verified. Check eligibility and renewal requirements in Details.',
  'Paid bundles':'These offers require a paid hosting purchase. They are not free standalone domain registrations.',
  'Dynamic DNS':'These services point hostnames to changing IP addresses. They do not provide the server itself.',
};
function stateOf(r) {
  if (r.status >= 200 && r.status < 300) return 'up';
  return [404,410].includes(r.status) ? 'missing' : 'unknown';
}
function groupButton(label, isTab) {
  const b = button(label, () => {
    if (isTab) { group = b.value; category = ''; }
    else category = b.value;
    if (category === 'Paid bundles') { $('#bundles').checked = true; $('#ongoing').checked = false; $('#offer').value = ''; }
    if (group && group !== 'Hosting') $('#custom').checked = false;
    render();
  });
  b.value = ['All listings','All categories'].includes(label) ? '' : label;
  if (isTab) b.insertAdjacentHTML('afterbegin',icon(label));
  b.append(node('span')); return b;
}
function readState() {
  const p = new URLSearchParams(location.search);
  query.value = p.get('q') || '';
  group = items.some(r=>r.group===p.get('group')) ? p.get('group') : '';
  category = items.some(r=>r.category===p.get('category') && (!group || group===r.group)) ? p.get('category') : '';
  for (const key of Object.keys(toggles)) $('#'+key).checked = p.get(key)==='1';
  for (const key of selects) {
    const el = $('#'+key); el.selectedIndex = 0;
    if ([...el.options].some(o=>o.value===p.get(key))) el.value = p.get(key);
  }
  if (category==='Paid bundles' || $('#offer').value==='Bundle') $('#bundles').checked = true;
  onlySaved = p.get('saved') === '1';
}
function sync() {
  const p = new URLSearchParams();
  if (group) p.set('group',group);
  if (category) p.set('category',category);
  if (query.value.trim()) p.set('q',query.value.trim());
  if (onlySaved) p.set('saved','1');
  for (const key of Object.keys(toggles)) if ($('#'+key).checked) p.set(key,'1');
  for (const key of selects) if ($('#'+key).selectedIndex>0) p.set(key,$('#'+key).value);
  history.replaceState(null,'',location.pathname + (p.size?'?'+p:'') + location.hash);
}
function clearFilters() {
  category = group = query.value = ''; onlySaved = false;
  for (const key of Object.keys(toggles)) $('#'+key).checked = false;
  for (const key of selects) $('#'+key).selectedIndex = 0;
}
function reset() { clearFilters(); render(); }
function toggleState(key) {
  if (key==='ongoing' && $('#ongoing').checked) { $('#offer').value=''; $('#bundles').checked=false; }
  if (key==='custom' && $('#custom').checked) { group='Hosting';category=''; }
  if (key==='offer' && $('#offer').value) {
    $('#ongoing').checked=false;
    if ($('#offer').value==='Bundle') $('#bundles').checked=true;
    if (category==='Paid bundles' && $('#offer').value!=='Bundle') category='';
  }
  if (key==='bundles' && $('#bundles').checked) $('#ongoing').checked=false;
  if (!$('#bundles').checked) {
    if (category==='Paid bundles') category='';
    if ($('#offer').value==='Bundle') $('#offer').value='';
  }
  render();
}
function render(more=false) {
  if (!items.length) return;
  limit = more ? limit + pageSize : pageSize;
  sync();
  const terms = query.value.toLowerCase().trim().split(/\s+/);
  const filtered = items.filter(r => (!onlySaved || saved.has(r.name)) &&
    ($('#bundles').checked || r.access!=='Bundle') && (!$('#ongoing').checked || r.access==='Ongoing') &&
    (!$('#cardless').checked || r.card==='No') && (!$('#custom').checked || r.custom==='Yes') &&
    (!$('#offer').value || r.access===$('#offer').value) && (!$('#health').value || stateOf(r)===$('#health').value) &&
    terms.every(t=>[r.name,r.group,r.category,r.limit,r.address,r.terms].join(' ').toLowerCase().includes(t)));
  for (const b of $('#groups').children) {
    b.setAttribute('aria-pressed',b.value===group);
    b.querySelector('span').textContent = filtered.filter(r=>!b.value || r.group===b.value).length;
  }
  const current = filtered.filter(r=>!group || r.group===group);
  for (const b of $('#categories').children) {
    b.hidden = !!b.value && !items.some(r=>r.category===b.value && (!group || group===r.group));
    b.setAttribute('aria-pressed',b.value===category);
    b.querySelector('span').textContent = current.filter(r=>!b.value || r.category===b.value).length;
  }
  const chips = $('#filters'); chips.replaceChildren();
  if (category) chips.append(button(category+' ×',()=>{ category='';render(); }));
  for (const [key,label] of Object.entries(toggles)) {
    const el = $('#'+key);
    if (el.checked) chips.append(button(label+' ×',()=>{ el.checked=false;toggleState(key); }));
  }
  for (const key of ['offer','health']) {
    const el = $('#'+key);
    if (el.value) chips.append(button(el.selectedOptions[0].textContent+' ×',()=>{ el.selectedIndex=0;toggleState(key); }));
  }
  if (chips.children.length) chips.append(button('Reset all',reset));
  visible = current.filter(r=>!category || r.category===category);
  const order = $('#sort').selectedIndex;
  if (order===1) visible.sort((a,b)=>a.name.localeCompare(b.name));
  if (order>=2) { const key = order===2 ? 'added':'reviewed'; visible.sort((a,b)=>b[key].localeCompare(a[key])); }
  $('#heading').textContent = onlySaved ? 'Saved' : category || group || 'All listings';
  $('#count').textContent = visible.length;
  $('#saved').setAttribute('aria-pressed',onlySaved);
  $('#saved span').textContent = saved.size;
  const hint = hints[category] || (group==='Domains' && $('#bundles').checked ? 'Paid bundles are included. Check the first-year cost and renewal terms before registering.' : hints[group]);
  $('#hint').hidden = !hint; $('#hint').textContent = hint || '';
  cards.replaceChildren(...visible.slice(0,limit).map(card));
  $('#empty').hidden = visible.length>0;
  $('#empty h3').textContent = onlySaved && !saved.size ? 'No saved listings yet' : 'No matching listings';
  $('#more').hidden = visible.length<=limit;
  $('#more').textContent = `Show ${Math.min(pageSize,Math.max(0,visible.length-limit))} more · ${Math.max(0,visible.length-limit)} remaining`;
  tray();
}
function card(r) {
  const el=node('article'), top=node('div','','top'), logo=node('div','','logo'), title=node('div');
  logo.style.setProperty('--tint','#'+r.color);
  if (r.icon) { logo.style.setProperty('--glyph',`url(assets/${r.icon}.svg)`);logo.append(node('span')); }
  else logo.textContent = r.name.replace(/^\./,'').slice(0,2);
  title.append(node('h3',r.name),node('p',r.category));
  const save=button('',()=>{
    if (saved.has(r.name)) saved.delete(r.name); else saved.add(r.name);
    try { localStorage.setItem(store,JSON.stringify([...saved])); } catch {}
    if (onlySaved) render(); else { save.setAttribute('aria-pressed',saved.has(r.name)); $('#saved span').textContent=saved.size; }
  },'save');
  save.innerHTML=icon('save'); save.setAttribute('aria-pressed',saved.has(r.name));save.setAttribute('aria-label','Save '+r.name);
  top.append(logo,title,save);
  const tags=node('div','','tags'); tags.append(node('span',access[r.access],'pill '+r.access));
  if (r.custom==='Yes') tags.append(node('span','Custom domain','pill'));
  if (r.card!=='Unknown') tags.append(node('span',r.card==='No'?'No card':'Card required',r.card==='No'?'pill':'pill warn'));
  if (stateOf(r)==='missing') tags.append(node('span','Link missing','pill warn'));
  const bottom=node('div','','bottom');
  const compare=button('',()=>{
    if (selections.has(r)) selections.delete(r); else if (selections.size<3) selections.add(r);
    tray();
  },'select');
  compare.value=r.name;compare.setAttribute('aria-label','Compare '+r.name);
  const details=button('Details',()=>showListing(r),'view'); details.setAttribute('aria-label','Details for '+r.name);details.insertAdjacentHTML('beforeend',icon('arrow'));
  bottom.append(compare,details);
  el.append(top,node('p',r.limit,'allowance'),node('p',r.address,'address'),tags,bottom);
  return el;
}
function tray() {
  $('#tray').hidden=!selections.size;
  $('#picks').textContent=`${selections.size} of 3 selected`;
  $('#compare').disabled=selections.size<2;
  for (const b of document.querySelectorAll('.select')) {
    const picked=[...selections].some(r=>r.name===b.value);
    b.textContent=picked?'✓ Selected':'+ Compare'; b.disabled=!picked && selections.size>=3;
    b.setAttribute('aria-pressed',picked);
  }
}
const modal=$('dialog');
function openModal(title,children,wide=false) {
  modal.classList.toggle('wide',wide); $('#modalTitle').textContent=title;
  $('#content').replaceChildren(...children); modal.showModal();modal.scrollTop=0;
}
const facts = {
  'Category':r=>r.category,'Access':r=>access[r.access], 'Allowance':r=>r.limit,
  'Address':r=>r.address,'Custom domain':r=>r.custom, 'Card required':r=>r.card,
  'Source check':r=>`${statuses[stateOf(r)]} · ${r.checked || 'Pending'}${r.status ? ' · HTTP '+r.status : ''}`,
  'Terms reviewed':r=>r.reviewed,
};
function showCompare() {
  const wrap=node('div','','scroll'),table=node('table');
  for (const [label,get] of Object.entries({Provider:r=>r.name,...facts,Conditions:r=>r.terms,Source:r=>link('Official page ↗',r.url)})) {
    const tr=table.insertRow(); tr.append(node('th',label));
    for (const r of selections) tr.insertCell().append(get(r));
  }
  wrap.append(table);openModal('Compare listings',[wrap],true);
}
function download(label,filename,content,type) {
  const a=node('a',label,'soft'); a.download=filename;
  const url=URL.createObjectURL(new Blob([content],{type}));a.href=url;
  modal.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});return a;
}
function addReminder(r) {
  const details=node('details',null,'calendar'), date=node('input'), label=node('label','Renewal or expiry date'), slot=node('div');
  date.type='date';date.min=new Date().toISOString().slice(0,10);label.append(date);
  details.append(node('summary','Create a renewal reminder'),node('p','Enter the actual deadline from your dashboard. Import the calendar file to get a reminder 7 days before expiry. No dates are sent to a server.'),label,slot);
  date.onchange=()=>{
    slot.replaceChildren();if (!date.value || !date.checkValidity()) return;
    const day=date.value.replaceAll('-',''), stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
    const name=r.name.replace(/[\n\r;,\\]/g,' ').slice(0,38);
    const uid=r.name.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,36)+'-'+day+'@hostatlas';
    const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//HostAtlas//Renewals//EN','BEGIN:VEVENT',`UID:${uid}`,`DTSTAMP:${stamp}`,`DTSTART;VALUE=DATE:${day}`,`SUMMARY:Check renewal for ${name}`,'BEGIN:VALARM','TRIGGER:-P7D','ACTION:DISPLAY','DESCRIPTION:Check plan expiry and renewal cost','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
    slot.append(download('Download reminder (.ics)','renewal.ics',ics,'text/calendar'));
  };
  return details;
}
function showListing(r) {
  const dl=node('dl');
  for (const [label,get] of Object.entries(facts)) if (get(r)!=='N/A') dl.append(node('dt',label),node('dd',get(r)));
  if (r.lastReachable && stateOf(r)!=='up') dl.append(node('dt','Last reachable'),node('dd',r.lastReachable));
  const row=node('div','','row');
  const share=button('Copy link',async()=>{
    const url=new URL('./',location.href);url.searchParams.set('listing',r.name);
    try {await navigator.clipboard.writeText(url.href); share.textContent='Copied!';} catch {window.prompt('Copy listing link',url.href);}
  },'soft');
  row.append(share,link('Official source ↗',r.url,'primary'));
  openModal(r.name,[node('p',r.terms),dl,addReminder(r),row]);
}
function exportSelection() {
  const rows=visible, cols=Object.keys(items[0]), files=node('div','','row');
  const csvCell=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  const csv=[cols.join(','),...rows.map(r=>cols.map(k=>csvCell(r[k])).join(','))].join('\r\n');
  const md=['# HostAtlas shortlist','',...rows.map(r=>`- [${r.name}](${r.url}) — ${r.limit} (${r.access}). ${r.terms}`)].join('\n');
  files.append(download('JSON','hostatlas.json',JSON.stringify(rows,null,2),'application/json'),download('CSV','hostatlas.csv',csv,'text/csv'),download('Markdown','hostatlas.md',md,'text/markdown'));
  openModal('Export listings',[node('p',`Download all ${rows.length} matching listings, including results beyond the current page.`),files,link('Download full directory ↗','directory.json','primary')]);
}
const guides = [
  ['Portfolio with a custom name','GitHub Pages + is-a.dev',[
    'Create a public repository and publish a working static site from Settings → Pages. Check the generated github.io address.',
    'Follow the is-a.dev registration guide to request a developer subdomain. Check its naming and review rules first.',
    'In Pages, add the approved custom address. For the CNAME target, use your user.github.io hostname without a path. Verify the mapping, then enable HTTPS.'
  ],[['GitHub Pages','https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site'],['is-a.dev guide','https://docs.is-a.dev/']]],
  ['Static site on your own domain','Cloudflare Pages + DNS',[
    'Deploy a Git repository or upload your static build directory to Pages. Test the generated pages.dev address.',
    'Add your hostname under Custom domains in the Pages project before changing DNS. An apex domain requires Cloudflare nameservers. For a subdomain, create the requested CNAME at your DNS provider.',
    'Wait for domain verification and a valid certificate. Check both the apex and www names if you configured both.'
  ],[['Custom domain guide','https://developers.cloudflare.com/pages/configuration/custom-domains/'],['DNS setup','https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/']]],
  ['Backend API and Postgres','Render + Neon',[
    'Create a Neon database in a region close to your app. Save the pooled connection string privately.',
    'Deploy the API as a Render web service, bind to the assigned port and store the database URL in the service environment.',
    'Run migrations, check a health endpoint and test a cold start. Render can sleep after 15 minutes; store persistent data outside its filesystem.'
  ],[['Render limits','https://render.com/docs/free'],['Neon pricing','https://neon.com/pricing']]],
  ['WordPress on a budget','Hosted blog or PHP + MySQL',[
    'Choose WordPress.com for a managed blog on a free subdomain. Choose a PHP host such as InfinityFree if you need more control.',
    'For self-managed WordPress, check current PHP and MySQL requirements. Attach the domain, create a database and run the installer.',
    'Enable HTTPS and keep off-site backups of the database and uploads. Check plugin, mail and resource limits before publishing.'
  ],[['WordPress.com','https://wordpress.com/free/'],['WordPress requirements','https://wordpress.org/about/requirements/'],['InfinityFree','https://www.infinityfree.com/']]],
  ['Home server hostname','Duck DNS or No-IP',[
    'Choose an available dynamic DNS hostname. Confirm that your connection has the network access your service needs. DNS alone does not provide a public IP.',
    'Configure a supported router or update client. Keep the update token private and verify that the hostname follows your changing address.',
    'Use HTTPS for published services. No-IP free hostnames need confirmation every 30 days; add an expiry reminder from the listing.'
  ],[['Duck DNS install','https://www.duckdns.org/install.jsp'],['No-IP terms','https://www.noip.com/free']]],
  ['Email on a custom domain','ImprovMX + an existing inbox',[
    'Use a domain with editable MX records. Copy existing mail records before replacing them, especially if an inbox is already active.',
    'Add your domain and destination inbox in ImprovMX. Follow its verification steps and copy its exact MX records to your DNS zone.',
    'Send a test from a separate mailbox. Forwarding handles incoming messages only. Sending from your domain needs a separate outbound mail setup.'
  ],[['ImprovMX','https://improvmx.com/pricing'],['Forward Email','https://forwardemail.net/en/pricing']]],
];
for (const [title,subtitle,steps,refs] of guides) {
  const b=button(title+' ↗',()=>{
    const list=node('ol'),links=node('div','','guidelinks');
    list.append(...steps.map(text=>node('li',text)));links.append(...refs.map(([label,url])=>link(label+' ↗',url)));
    openModal(title,[list,links]);
  });
  b.append(node('span',subtitle));$('#guideList').append(b);
}
query.oninput=()=>render();
document.querySelectorAll('.clear').forEach(b=>b.onclick=reset);
$('#more').onclick=()=>render(true);
$('#unpick').onclick=()=>{selections.clear();tray();};$('#compare').onclick=showCompare;
$('#export').onclick=exportSelection;
$('#toggle').onclick=()=>$('#toggle').setAttribute('aria-expanded',$('aside').classList.toggle('open'));
$('#saved').onclick=()=>{const next=!onlySaved;clearFilters();onlySaved=next;if(next) $('#bundles').checked=items.some(r=>saved.has(r.name)&&r.access==='Bundle');render();root.scrollIntoView();};
$('#browse').onclick=reset;
for (const key of [...Object.keys(toggles),...selects]) $('#'+key).onchange=()=>toggleState(key);
document.querySelectorAll('.quick button').forEach(b=>b.onclick=()=>{
  clearFilters();category=b.dataset.cat || '';query.value=b.dataset.query || '';
  if (category==='VPS & cloud') $('#ongoing').checked=true;
  if (category) group=items.find(r=>r.category===category)?.group || '';
  render();root.scrollIntoView();
});
document.addEventListener('keydown',e=>{
  if (e.key==='/' && !e.target.matches('input,select,textarea') && !modal.open && !e.ctrlKey && !e.metaKey) { e.preventDefault();query.focus(); }
});
fetch('directory.json').then(r=>r.json()).then(data=>{
  const shared=new URLSearchParams(location.search).get('listing');
  items=data.items;saved=new Set(items.filter(r=>saved.has(r.name)).map(r=>r.name));
  const groups=[...new Set(items.map(r=>r.group))], categories=[...new Set(items.map(r=>r.category))];
  for (const name of ['All listings',...groups]) $('#groups').append(groupButton(name,true));
  for (const name of ['All categories',...categories]) $('#categories').append(groupButton(name,false));
  for (const [value,label] of Object.entries(access)) $('#offer').add(new Option(label,value));
  $('#summary').textContent=`${items.length} listings · ${categories.length} categories`;
  $('#updated').textContent=`HostAtlas · Updated ${data.date} UTC · Daily link checks`;
  if (data.removed.length) {$('#archive').hidden=false;data.removed.forEach(r=>$('#archive div').append(node('p',`${r.name} · ${r.date}`)));}
  readState();render();suggestNames();
  const selected=items.find(r=>r.name===shared);
  if (selected) showListing(selected);
  if (['#directory','#names','#guides'].includes(location.hash)) $(location.hash).scrollIntoView();
}).catch(()=>{cards.textContent='Could not load the directory. Reload or use the downloads in the footer.';});
