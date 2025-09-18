/* ========= Lost & Found Front-end (LocalStorage) =========
   - Stores items in localStorage under key "lf_items"
   - Renders recent items on index.html
   - Handles submissions for Lost & Found forms
   - Browse page filters & sorting
   - Image preview + base64 embed (optional)
=========================================================== */

const LS_KEY = "lf_items";

// ------- Utilities -------
const qs  = (sel, root=document) => root.querySelector(sel);
const qsa = (sel, root=document) => [...root.querySelectorAll(sel)];
const byId = id => document.getElementById(id);

function loadItems(){
  try { return JSON.parse(localStorage.getItem(LS_KEY)) || []; }
  catch { return []; }
}
function saveItems(items){
  localStorage.setItem(LS_KEY, JSON.stringify(items));
}
function uid(){
  return 'id-' + Math.random().toString(36).slice(2,9) + Date.now().toString(36);
}
function toBase64(file){
  return new Promise((res, rej)=>{
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}
function toast(msg, type="primary"){
  const container = byId("toastContainer") || createToastContainer();
  const id = uid();
  container.insertAdjacentHTML("beforeend", `
    <div id="${id}" class="toast align-items-center text-bg-${type} border-0" role="alert" aria-live="assertive" aria-atomic="true">
      <div class="d-flex">
        <div class="toast-body">${msg}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
      </div>
    </div>`);
  const el = byId(id);
  const t = new bootstrap.Toast(el, { delay: 2600 });
  t.show();
}
function createToastContainer(){
  const el = document.createElement("div");
  el.className = "toast-container position-fixed p-3 top-0 end-0";
  el.id = "toastContainer";
  document.body.appendChild(el);
  return el;
}

// ------- Stats on Home -------
function renderStats(){
  const items = loadItems();
  const total = items.length;
  const lost  = items.filter(i=>i.type==='lost').length;
  const found = items.filter(i=>i.type==='found').length;
  const resolved = items.filter(i=>i.resolved).length;

  if(byId('statTotal')) byId('statTotal').textContent = total;
  if(byId('statLost')) byId('statLost').textContent   = lost;
  if(byId('statFound')) byId('statFound').textContent = found;
  if(byId('statResolved')) byId('statResolved').textContent = resolved;
}

// ------- Recent on Home -------
function renderRecent(){
  const wrap = byId('recentGrid');
  if(!wrap) return;
  const items = loadItems()
    .sort((a,b)=> new Date(b.date) - new Date(a.date))
    .slice(0,6);

  if(items.length === 0){
    wrap.innerHTML = `<div class="col-12"><div class="alert alert-info">No items yet. Be the first to post!</div></div>`;
    return;
  }

  wrap.innerHTML = items.map(item => cardHtml(item)).join('');
}

// ------- Card HTML -------
function cardHtml(item){
  const badge = item.type==='lost'
    ? `<span class="badge badge-lost rounded-pill">Lost</span>`
    : `<span class="badge badge-found rounded-pill">Found</span>`;
  const img = item.image || 'https://images.unsplash.com/photo-1516387938699-a93567ec168e?q=80&w=1200&auto=format&fit=crop';
  const mapLink = item.map ? `<a class="small text-decoration-none" href="${item.map}" target="_blank"><i class="bi bi-geo-alt"></i> Map</a>` : '';
  return `
  <div class="col-12 col-sm-6 col-lg-4">
    <div class="card h-100 lf-card shadow-sm ${item.type}">

      <img src="${img}" class="card-img-top" alt="${item.name}">
      <div class="card-body d-flex flex-column">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <h5 class="card-title mb-0">${item.name}</h5>
          ${badge}
        </div>
        <div class="small-muted mb-2">${item.category} • ${item.location}</div>
        <p class="card-text flex-grow-1">${escapeHtml(item.description)}</p>
        <div class="d-flex justify-content-between align-items-center">
          <span class="small text-muted"><i class="bi bi-calendar3 me-1"></i>${item.date}</span>
          ${mapLink}
        </div>
        <div class="mt-2 small"><i class="bi bi-telephone-outbound me-1"></i>${escapeHtml(item.contact)}
        ${!item.resolved ? `
  <button class="btn btn-sm btn-outline-success mt-2" onclick="markResolved('${item.id}')">
    <i class="bi bi-check-circle me-1"></i> Mark Resolved
  </button>`
: `<span class="badge badge-resolved mt-2">Resolved</span>`}

        </div>
      </div>
    </div>
  </div>`;
}
function escapeHtml(s){
  return (s||"").replace(/[&<>"']/g, m=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;' }[m]));
}
// ------- Mark as Resolved -------
function markResolved(id){
  const items = loadItems();
  const idx = items.findIndex(i => i.id === id);
  if(idx > -1){
    items[idx].resolved = true;
    saveItems(items);
    toast('Item marked as resolved!', 'success');
    renderStats();
    renderRecent();
    if(byId('browseGrid')) bindBrowse(); // refresh browse page if open
  }
}

// ------- Submit Lost / Found -------
async function bindLost(){
  const form = byId('lostForm');
  if(!form) return;
  const imgInput = byId('lostImage');
  const preview = byId('lostPreview');

  imgInput?.addEventListener('change', async (e)=>{
    const f = e.target.files?.[0];
    if(!f){ preview?.classList.add('d-none'); return; }
    const b64 = await toBase64(f);
    preview.src = b64; preview.classList.remove('d-none'); preview.dataset.b64 = b64;
  });

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const item = {
      id: uid(),
      type: 'lost',
      name: byId('lostName').value.trim(),
      category: byId('lostCategory').value || 'Others',
      description: byId('lostDescription').value.trim(),
      date: byId('lostDate').value,
      location: byId('lostLocation').value.trim(),
      map: byId('lostMap').value.trim(),
      contact: byId('lostContact').value.trim(),
      image: preview?.dataset.b64 || '',
      resolved: false,
      createdAt: Date.now()
    };
    const items = loadItems();
    items.push(item); saveItems(items);
    toast('Lost item reported!', 'primary');
    form.reset();
    if(preview){ preview.classList.add('d-none'); preview.removeAttribute('data-b64'); }
    setTimeout(()=> location.href = 'browse.html', 600);
  });
}

async function bindFound(){
  const form = byId('foundForm');
  if(!form) return;
  const imgInput = byId('foundImage');
  const preview = byId('foundPreview');

  imgInput?.addEventListener('change', async (e)=>{
    const f = e.target.files?.[0];
    if(!f){ preview?.classList.add('d-none'); return; }
    const b64 = await toBase64(f);
    preview.src = b64; preview.classList.remove('d-none'); preview.dataset.b64 = b64;
  });

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const item = {
      id: uid(),
      type: 'found',
      name: byId('foundName').value.trim(),
      category: byId('foundCategory').value || 'Others',
      description: byId('foundDescription').value.trim(),
      date: byId('foundDate').value,
      location: byId('foundLocation').value.trim(),
      map: byId('foundMap').value.trim(),
      contact: byId('foundContact').value.trim(),
      image: preview?.dataset.b64 || '',
      resolved: false,
      createdAt: Date.now()
    };
    const items = loadItems();
    items.push(item); saveItems(items);
    toast('Found item reported!', 'success');
    form.reset();
    if(preview){ preview.classList.add('d-none'); preview.removeAttribute('data-b64'); }
    setTimeout(()=> location.href = 'browse.html', 600);
  });
}

// ------- Browse page -------
function bindBrowse(){
  const grid = byId('browseGrid');
  if(!grid) return;

  const form = byId('filterForm');
  const typeSel = byId('fType');
  const catSel = byId('fCategory');
  const queryIn = byId('fQuery');
  const sortSel = byId('fSort');

  function render(){
    const q = (queryIn.value || '').toLowerCase().trim();
    const t = typeSel.value;
    const c = catSel.value;
    const s = sortSel.value;

    let items = loadItems();

    if(t !== 'all') items = items.filter(i=>i.type === t);
    if(c !== 'all') items = items.filter(i=> (i.category||'').toLowerCase() === c.toLowerCase());
    if(q){
      items = items.filter(i =>
        [i.name, i.description, i.location, i.category]
          .filter(Boolean)
          .some(v => v.toLowerCase().includes(q))
      );
    }

    items.sort((a,b)=> s==='newest'
      ? new Date(b.date) - new Date(a.date)
      : new Date(a.date) - new Date(b.date)
    );

    if(items.length === 0){
      grid.innerHTML = `<div class="col-12"><div class="alert alert-warning">No items match your filters.</div></div>`;
      return;
    }
    grid.innerHTML = items.map(cardHtml).join('');
  }

  form.addEventListener('submit', e=>{ e.preventDefault(); render(); });
  render();
}

// ------- Contact form -------
function bindContact(){
  const form = byId('contactForm');
  if(!form) return;
  form.addEventListener('submit', e=>{
    e.preventDefault();
    toast('Thanks! We will respond soon.', 'primary');
    form.reset();
  });
}

// ------- Boot -------
document.addEventListener('DOMContentLoaded', ()=>{
  renderStats();
  renderRecent();
  bindLost();
  bindFound();
  bindBrowse();
  bindContact();
});
