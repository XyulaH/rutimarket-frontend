/* ============================ STATIC TAXONOMY (client-side only, not user data) ============================ */
const GAMES = [
  {id:'roblox', name:'Roblox', emoji:'🧱', color:'#00A2FF', subs:[
    {id:'adoptme', name:'Adopt Me'}, {id:'mm2', name:'MM2'}, {id:'bladeball', name:'Blade Ball'},
    {id:'growgarden', name:'Grow a Garden'}, {id:'petsim99', name:'Pet Simulator 99'}, {id:'brookhaven', name:'Brookhaven'}
  ]},
  {id:'fortnite', name:'Fortnite', emoji:'🪂', color:'#8B5CF6', subs:[
    {id:'skins', name:'Скины'}, {id:'accounts', name:'Аккаунты'}, {id:'vbucks', name:'В-Баксы'}, {id:'battlepass', name:'Battle Pass'}
  ]},
  {id:'standoff2', name:'Standoff 2', emoji:'🎯', color:'#F97316', subs:[
    {id:'so2skins', name:'Скины'}, {id:'so2acc', name:'Аккаунты'}, {id:'so2gold', name:'Голда'}
  ]},
  {id:'cs2', name:'CS2', emoji:'🔫', color:'#EAB308', subs:[
    {id:'cs2skins', name:'Скины'}, {id:'cs2acc', name:'Аккаунты'}, {id:'cs2cases', name:'Кейсы'}
  ]},
  {id:'valorant', name:'Valorant', emoji:'🕹️', color:'#FF4655', subs:[
    {id:'valskins', name:'Скины'}, {id:'valacc', name:'Аккаунты'}
  ]},
  {id:'brawlstars', name:'Brawl Stars', emoji:'⭐', color:'#FFC800', subs:[
    {id:'bsacc', name:'Аккаунты'}, {id:'bsgems', name:'Гемы'}, {id:'bsbp', name:'Бравлпасс'}
  ]},
  {id:'minecraft', name:'Minecraft', emoji:'⛏️', color:'#5B8731', subs:[
    {id:'mcacc', name:'Аккаунты'}, {id:'mcdonate', name:'Донат на серверах'}
  ]},
  {id:'gta5rp', name:'GTA 5 RP', emoji:'🚗', color:'#38BDF8', subs:[
    {id:'gtacash', name:'Валюта'}, {id:'gtaacc', name:'Аккаунты'}, {id:'gtagear', name:'Шмот'}
  ]},
  {id:'pubgm', name:'PUBG Mobile', emoji:'🪖', color:'#F0B90B', subs:[
    {id:'uc', name:'UC'}, {id:'pubgacc', name:'Аккаунты'}
  ]},
  {id:'freefire', name:'Free Fire', emoji:'🔥', color:'#FF6B00', subs:[
    {id:'diamonds', name:'Алмазы'}, {id:'ffacc', name:'Аккаунты'}
  ]},
  {id:'genshin', name:'Genshin Impact', emoji:'⚔️', color:'#A78BFA', subs:[
    {id:'primo', name:'Примогемы'}, {id:'genacc', name:'Аккаунты'}
  ]},
  {id:'dota2', name:'Dota 2', emoji:'🛡️', color:'#B91C1C', subs:[
    {id:'dotaitems', name:'Предметы'}, {id:'dotaacc', name:'Аккаунты'}
  ]},
  {id:'nftservices', name:'NFT и услуги', emoji:'🖼️', color:'#00E5A0', subs:[
    {id:'nftart', name:'NFT / Арты'}, {id:'design', name:'Дизайн'}, {id:'boost', name:'Буст'}, {id:'other', name:'Другие услуги'}
  ]},
];

/* ============================ STATE (all populated from the backend) ============================ */
const state = {
  booted:false,
  registered:false,       // = user.rules_accepted, mirrors backend
  theme:'dark',
  screen:'home',
  params:{},
  history:[],
  user:null,              // {id, nick, avatar, balance_usdt, balance_ton, rules_accepted}
  listings:[],
  deals:[],
  chats:[],                // each chat already includes its .messages array
  tickets:[],
  modal:null,
  loading:false,
};
let draft = {};
let exchangeSelected = null;
let reviewStars = 5;
const sellerCache = {};     // sellerId -> {seller, listings, reviews, rating, dealsCompleted}
const dealPayUrls = {};     // dealId -> bot_invoice_url, kept in memory to re-open the payment link
let dealPollTimer = null;
let chatPollTimer = null;

/* ============================ HELPERS ============================ */
const uid = p => p + Math.random().toString(36).slice(2,9);
const getGame = id => GAMES.find(g=>g.id===id);
const getSub = (gid,sid) => { const g=getGame(gid); return g ? g.subs.find(s=>s.id===sid) : null; };
const getListing = id => state.listings.find(l=>l.id===id);
const getDeal = id => state.deals.find(d=>d.id===id);
const getChat = id => state.chats.find(c=>c.id===id);
function starsStr(n){ const full=Math.round(n); return '★★★★★☆☆☆☆☆'.slice(5-full,10-full); }
function fmtCountdown(ms){ if(ms<0) ms=0; const s=Math.floor(ms/1000); const m=Math.floor(s/60); const ss=s%60; return String(m).padStart(2,'0')+':'+String(ss).padStart(2,'0'); }
function esc(s){ return (s==null?'':String(s)).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function fmtTime(iso){ if(!iso) return ''; const d=new Date(iso); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }
function fmtAgo(iso){
  if(!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs/60000);
  if(mins < 1) return 'только что';
  if(mins < 60) return mins+' мин назад';
  const hrs = Math.floor(mins/60);
  if(hrs < 24) return hrs+' ч назад';
  return Math.floor(hrs/24)+' дн назад';
}

function icon(name, size){
  size = size || 22;
  const P = {
    home:'<path d="M4 11l8-7 8 7M6 10v9a1 1 0 001 1h4v-6h4v6h4a1 1 0 001-1v-9"/>',
    orders:'<path d="M7 3h10a1 1 0 011 1v16l-3-2-2 2-2-2-2 2-2-2-1-1V4a1 1 0 011-1z"/><path d="M9 8h6M9 12h6"/>',
    chat:'<path d="M4 5h16v11H8l-4 4V5z"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 13a7.97 7.97 0 000-2l2-1.5-2-3.4-2.4 1a8 8 0 00-1.7-1L15 3h-6l-.3 2.1a8 8 0 00-1.7 1l-2.4-1-2 3.4L4.6 11a7.97 7.97 0 000 2l-2 1.5 2 3.4 2.4-1a8 8 0 001.7 1L9 21h6l.3-2.1a8 8 0 001.7-1l2.4 1 2-3.4z"/>',
    back:'<path d="M15 18l-6-6 6-6"/>',
    camera:'<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    close:'<path d="M6 6l12 12M18 6L6 18"/>',
    send:'<path d="M3 11l18-8-8 18-2-8-8-2z"/>',
    check:'<path d="M5 13l4 4L19 7"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
    moon:'<path d="M20 14.5A8.5 8.5 0 1110 3a7 7 0 0010 11.5z"/>',
    chevron:'<path d="M9 6l6 6-6 6"/>',
    ticket:'<path d="M3 9a2 2 0 012-2h14a2 2 0 012 2v1a2 2 0 000 4v1a2 2 0 01-2 2H5a2 2 0 01-2-2v-1a2 2 0 000-4V9z"/>',
    shield:'<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/>',
    logout:'<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>',
    external:'<path d="M14 4h6v6M20 4L10 14M18 13v5a2 2 0 01-2 2H6a2 2 0 01-2-2V8a2 2 0 012-2h5"/>',
  };
  return '<svg viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+P[name]+'</svg>';
}

function toast(text){
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  root.appendChild(el);
  requestAnimationFrame(()=>el.classList.add('show'));
  setTimeout(()=>{ el.classList.remove('show'); setTimeout(()=>el.remove(),300); }, 2600);
}
function toastError(e){ toast(e && e.message ? humanizeError(e.message) : 'Что-то пошло не так'); console.error(e); }
function humanizeError(code){
  const map = {
    NO_INIT_DATA:'Откройте приложение через Telegram, чтобы авторизоваться',
    INVALID_INIT_DATA:'Не удалось подтвердить вход через Telegram',
    LISTING_NOT_FOUND:'Объявление не найдено — возможно, его удалили',
    CANNOT_BUY_OWN_LISTING:'Нельзя купить собственное объявление',
    CANNOT_OFFER_OWN_LISTING:'Нельзя предложить обмен на собственное объявление',
    WRONG_STATUS:'Сделка уже изменила статус, обновите экран',
    FORBIDDEN:'Это действие доступно только другой стороне сделки',
    ALREADY_REVIEWED:'Вы уже оставили отзыв по этой сделке',
    DEAL_NOT_FINISHED:'Сделка ещё не завершена',
  };
  return map[code] || code;
}

/* ============================ NAVIGATION ============================ */
function go(screen, params){
  state.history.push({screen:state.screen, params:state.params});
  state.screen = screen;
  state.params = params || {};
  renderRoot();
  window.scrollTo(0,0);
}
function back(){
  const prev = state.history.pop();
  if(prev){ state.screen=prev.screen; state.params=prev.params; } else { state.screen='home'; state.params={}; }
  renderRoot();
  window.scrollTo(0,0);
}
function navTab(screen){
  state.history = [];
  state.screen = screen;
  state.params = {};
  renderRoot();
  window.scrollTo(0,0);
  haptic('light');
  if(screen==='orders') refreshDeals();
  if(screen==='chats') refreshChats();
  if(screen==='profile') refreshListings();
  if(screen==='settings') refreshTickets();
}
function haptic(style){
  try{ if(window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.HapticFeedback){ window.Telegram.WebApp.HapticFeedback.impactOccurred(style||'light'); } }catch(e){}
}
function activeTab(){
  if(['home','category','listing','checkout','exchange','create','seller'].includes(state.screen)) return 'home';
  if(state.screen==='deal') return 'orders';
  if(state.screen==='chat') return 'chats';
  return state.screen;
}
function getTitle(){
  switch(state.screen){
    case 'category': return getGame(state.params.gameId).name;
    case 'listing': return 'Объявление';
    case 'checkout': return 'Оплата';
    case 'exchange': return 'Предложить обмен';
    case 'deal': return 'Сделка';
    case 'chat': { const c=getChat(state.params.chatId); return c ? (c.seller_id===state.user.id ? c.buyer_nick : c.seller_nick) : 'Чат'; }
    case 'create': return draft.editingId ? 'Редактирование' : 'Новое объявление';
    case 'seller': return (sellerCache[state.params.sellerId]?.seller?.nick) || 'Продавец';
    case 'orders': return 'Мои сделки';
    case 'chats': return 'Чаты';
    case 'profile': return 'Профиль';
    case 'settings': return 'Настройки';
    default: return 'RuTi Market';
  }
}
function hasBack(){ return ['category','listing','checkout','exchange','deal','chat','create','seller'].includes(state.screen); }

/* ============================ DATA REFRESH HELPERS ============================ */
async function refreshListings(params){ try{ const {listings} = await api.listings(params||{}); state.listings = listings; if(state.screen!=='create') renderRoot(); }catch(e){ toastError(e); } }
async function refreshDeals(){ try{ const {deals} = await api.deals(); state.deals = deals; renderRoot(); }catch(e){ toastError(e); } }
async function refreshChats(){ try{ const {chats} = await api.chats(); state.chats = chats; renderRoot(); }catch(e){ toastError(e); } }
async function refreshTickets(){ try{ const {tickets} = await api.tickets(); state.tickets = tickets; renderRoot(); }catch(e){ toastError(e); } }
async function refreshOneDeal(id){ try{ const {deal} = await api.deal(id); const idx = state.deals.findIndex(d=>d.id===id); if(idx>-1) state.deals[idx]=deal; else state.deals.unshift(deal); return deal; }catch(e){ toastError(e); return null; } }
async function refreshOneChat(id){
  try{
    const {messages} = await api.messages(id);
    const chat = getChat(id);
    if(chat) chat.messages = messages;
    return messages;
  }catch(e){ return null; }
}

/* ============================ ONBOARDING (nickname + rules, persisted server-side) ============================ */
function checkRegisterReady(){
  const nick = document.getElementById('onb-nick').value.trim();
  const checked = document.getElementById('onb-check').checked;
  document.getElementById('onb-submit').disabled = !(nick.length>=2 && checked);
}
async function doRegister(){
  const nick = document.getElementById('onb-nick').value.trim();
  if(nick.length<2) return;
  document.getElementById('onb-submit').disabled = true;
  try{
    const {user} = await api.updateMe({ nick, rulesAccepted:true });
    state.user = user;
    state.registered = true;
    toast('Добро пожаловать в RuTi Market, '+user.nick+'!');
    await bootstrapAppData();
    navTab('home');
  }catch(e){ toastError(e); document.getElementById('onb-submit').disabled=false; }
}
function renderOnboarding(){
  return `
  <div class="onboarding">
    <div class="onb-glow"></div>
    <div class="onb-logo">Ru<span style="color:var(--accent)">Ti</span> Market</div>
    <div class="onb-tagline">Безопасная торговая площадка для геймеров: продажа, покупка и обмен внутриигровых ценностей за криптовалюту.</div>

    <div class="onb-feature"><div class="icon-wrap">${icon('shield',18)}</div><div><b>Безопасная сделка</b><span>Деньги замораживаются до подтверждения продавца</span></div></div>
    <div class="onb-feature"><div class="icon-wrap">🔁</div><div><b>Продажа и обмен</b><span>Выставляйте товары или предлагайте обмен другим игрокам</span></div></div>
    <div class="onb-feature"><div class="icon-wrap">💠</div><div><b>Оплата через @CryptoBot</b><span>USDT и TON, без посредников</span></div></div>

    <div class="onb-form">
      <div class="form-group" style="margin-bottom:12px;">
        <label class="form-label">Ваш никнейм</label>
        <input id="onb-nick" class="form-input" placeholder="Например, PixelHunter" maxlength="20" value="${esc(state.user?.nick||'')}" oninput="checkRegisterReady()">
      </div>
      <label class="onb-check"><input type="checkbox" id="onb-check" onchange="checkRegisterReady()"> Я принимаю <a onclick="event.preventDefault(); openRulesModal();" href="#">правила площадки</a> и согласен(на) с условиями безопасных сделок RuTi Market</label>
      <button id="onb-submit" class="btn btn-primary btn-block" disabled onclick="doRegister()">Войти в RuTi Market</button>
    </div>
  </div>`;
}

/* ============================ HEADER / BOTTOM NAV ============================ */
function quickToggleTheme(){ toggleTheme(); }
function renderHeader(){
  const back_ = hasBack();
  return `<header class="appbar">
    ${back_ ? `<button class="icon-btn" onclick="back()">${icon('back')}</button>` : `<div class="brand-mark">Ru<span class="brand-accent">Ti</span></div>`}
    <div class="appbar-title">${back_ ? esc(getTitle()) : ''}</div>
    <button class="icon-btn" onclick="quickToggleTheme()">${icon(state.theme==='dark'?'sun':'moon',18)}</button>
  </header>`;
}
function renderBottomNav(){
  const tabs = [
    {id:'home', label:'Главная', icon:'home'},
    {id:'orders', label:'Заказы', icon:'orders'},
    {id:'chats', label:'Чаты', icon:'chat'},
    {id:'profile', label:'Профиль', icon:'user'},
    {id:'settings', label:'Настройки', icon:'settings'},
  ];
  const act = activeTab();
  return `<nav class="bottom-nav">${tabs.map(t=>`
    <button class="nav-item ${act===t.id?'active':''}" onclick="navTab('${t.id}')">${icon(t.icon,21)}<span>${t.label}</span></button>
  `).join('')}</nav>`;
}

/* ============================ HOME ============================ */
function liveSearchGames(q){
  q = q.trim().toLowerCase();
  document.querySelectorAll('.game-card').forEach(el=>{
    const name = (el.dataset.name||'').toLowerCase();
    el.style.display = name.includes(q) ? '' : 'none';
  });
}
function openCategory(gameId){ state.params={}; go('category', {gameId, subId:'all', filter:'all'}); }

function renderHome(){
  return `
  <div class="hero-row">
    <div class="avatar">${state.user.avatar}</div>
    <div class="hero-text">
      <div class="hero-hi">С возвращением,</div>
      <div class="hero-name">${esc(state.user.nick)}</div>
    </div>
    <div class="balance-chip">💠 <b>${Number(state.user.balance_usdt).toFixed(2)}</b> USDT</div>
  </div>

  <input class="search-input" placeholder="Поиск по играм: Roblox, CS2, Fortnite..." oninput="liveSearchGames(this.value)">

  <div class="promo-banner">
    <div class="promo-title">Сделки без риска</div>
    <div class="promo-text">Оплата через @CryptoBot замораживается до подтверждения продавца. Не подтвердил — деньги вернутся автоматически.</div>
  </div>

  <div class="section-title">Категории</div>
  <div class="games-grid">
    ${GAMES.map(g=>{
      const count = state.listings.filter(l=>l.game_id===g.id).length;
      return `<button class="game-card" data-name="${esc(g.name)}" onclick="openCategory('${g.id}')">
        <div class="game-emoji" style="background:${g.color}22;color:${g.color}">${g.emoji}</div>
        <div class="game-name">${esc(g.name)}</div>
        <div class="game-count">${count} объявл.</div>
      </button>`;
    }).join('')}
  </div>

  <div class="section-title">Поддержка</div>
  <button class="support-pin" style="width:100%;text-align:left;border:1px solid var(--border);" onclick="navTab('settings')">
    <div class="avatar">🛟</div>
    <div class="support-pin-text"><b>Поддержка RuTi Market</b><span>Есть вопрос по сделке? Мы поможем</span></div>
    ${icon('chevron',18)}
  </button>
  `;
}

/* ============================ CATEGORY ============================ */
function setSub(subId){ state.params.subId = subId; renderRoot(); }
function setFilter(f){ state.params.filter = f; renderRoot(); }
function openListing(id){ go('listing', {listingId:id}); }

function renderCategory(){
  const game = getGame(state.params.gameId);
  const subId = state.params.subId || 'all';
  const filter = state.params.filter || 'all';
  let items = state.listings.filter(l=>l.game_id===game.id);
  if(subId!=='all') items = items.filter(l=>l.sub_id===subId);
  if(filter!=='all') items = items.filter(l=>l.type===filter);

  const subsHtml = `<div class="chip-row">
    <button class="chip ${subId==='all'?'active':''}" onclick="setSub('all')">Все</button>
    ${game.subs.map(s=>`<button class="chip ${subId===s.id?'active':''}" onclick="setSub('${s.id}')">${esc(s.name)}</button>`).join('')}
  </div>`;

  const filterHtml = `<div class="chip-row">
    <button class="chip ${filter==='all'?'active':''}" onclick="setFilter('all')">Все объявления</button>
    <button class="chip ${filter==='sale'?'active':''}" onclick="setFilter('sale')">💠 Продажа</button>
    <button class="chip ${filter==='exchange'?'active':''}" onclick="setFilter('exchange')">🔁 Обмен</button>
  </div>`;

  const list = items.length ? `<div class="listing-list">${items.map(listingCard).join('')}</div>` : `
    <div class="empty-state">
      <div class="empty-emoji">🗂️</div>
      <div class="empty-title">Пока нет объявлений</div>
      <div class="empty-text">Будьте первым — выставите товар или предложение обмена в этой категории.</div>
      <button class="btn btn-primary" onclick="openCreate('${game.id}', '${subId==='all'?game.subs[0].id:subId}')">Создать объявление</button>
    </div>`;

  return `
    <div class="breadcrumb">${game.emoji} ${esc(game.name)}</div>
    ${subsHtml}
    ${filterHtml}
    ${list}
    <button class="fab" onclick="openCreate('${game.id}', '${subId==='all'?game.subs[0].id:subId}')">${icon('plus',24)}</button>
  `;
}

function listingCard(l){
  const img = l.photo_url && l.photo_url.startsWith('data:') ? `<img src="${l.photo_url}">` : (l.photo_url || '🆕');
  const priceOrEx = l.type==='sale'
    ? `<span class="badge badge-sale">💠 ${l.price} ${l.currency}</span>`
    : `<span class="badge badge-exchange">🔁 Обмен</span>`;
  return `<button class="listing-card" onclick="openListing('${l.id}')">
    <div class="listing-img">${img}</div>
    <div class="listing-body">
      <div class="listing-title">${esc(l.title)}</div>
      <div class="listing-meta">
        ${priceOrEx}
        <span class="badge badge-time">${icon('clock',11)} ${l.confirm_min} мин</span>
      </div>
      <div class="listing-foot">
        <div class="seller-mini">${l.seller_avatar||'🧑'} ${esc(l.seller_nick)} ${l.seller_review_count>0?`<span class="stars">★</span>${l.seller_rating}`:''}</div>
        <span style="font-size:10.5px;color:var(--text-faint)">${fmtAgo(l.created_at)}</span>
      </div>
    </div>
  </button>`;
}

/* ============================ LISTING DETAIL ============================ */
async function openSeller(id){
  try{
    toast('Загружаем профиль продавца...');
    const data = await api.seller(id);
    sellerCache[id] = data;
    go('seller', {sellerId:id});
  }catch(e){ toastError(e); }
}
async function openOrCreateChatAndGo(sellerId, listingId){
  try{
    const {chat} = await api.ensureChat(sellerId, listingId);
    const existing = getChat(chat.id);
    if(!existing) state.chats.unshift({...chat, messages:[]});
    go('chat', {chatId:chat.id});
  }catch(e){ toastError(e); }
}

function renderListing(){
  const l = getListing(state.params.listingId);
  if(!l){ return `<div class="empty-state"><div class="empty-emoji">🔍</div><div class="empty-title">Объявление не найдено</div><button class="btn btn-primary" onclick="navTab('home')">На главную</button></div>`; }
  const game = getGame(l.game_id);
  const sub = getSub(l.game_id, l.sub_id);
  const img = l.photo_url && l.photo_url.startsWith('data:') ? `<img src="${l.photo_url}">` : (l.photo_url || '🆕');
  const isMine = l.seller_id === state.user.id;

  const priceBlock = l.type==='sale'
    ? `<div class="price-block"><span class="price-value">${l.price}</span><span class="price-cur">${l.currency}</span></div>`
    : `<div class="info-card">🔁 <div><b>Хочет получить взамен:</b><br>${esc(l.want_for||'—')}</div></div>`;

  const escrowInfo = l.type==='sale'
    ? `<div class="info-card">${icon('clock',16)} <div>Если продавец не подтвердит заказ за <b>${l.confirm_min} минут</b> после оплаты — средства автоматически вернутся вам.</div></div>`
    : `<div class="info-card">${icon('clock',16)} <div>Продавец рассмотрит предложение и ответит в чате в течение <b>${l.confirm_min} минут</b>.</div></div>`;

  let actions;
  if(isMine){
    actions = `<div class="action-bar">
      <button class="btn btn-ghost" onclick="openEdit('${l.id}')">Редактировать</button>
      <button class="btn btn-danger" onclick="askDeleteListing('${l.id}')">Удалить</button>
    </div>`;
  } else if(l.type==='sale'){
    actions = `<div class="action-bar">
      <button class="btn btn-ghost" onclick="openOrCreateChatAndGo('${l.seller_id}','${l.id}')">Написать</button>
      <button class="btn btn-primary" onclick="go('checkout', {listingId:'${l.id}'})">Купить за ${l.price} ${l.currency}</button>
    </div>`;
  } else {
    actions = `<div class="action-bar">
      <button class="btn btn-ghost" onclick="openOrCreateChatAndGo('${l.seller_id}','${l.id}')">Написать</button>
      <button class="btn btn-primary" onclick="go('exchange', {listingId:'${l.id}'})">Предложить обмен</button>
    </div>`;
  }

  return `
    <div class="detail-photo">${img}</div>
    <div class="breadcrumb">${game.emoji} ${esc(game.name)} · ${esc(sub ? sub.name : '')}</div>
    <div class="detail-title">${esc(l.title)}</div>
    <div class="listing-meta" style="margin-bottom:14px;">
      ${l.type==='sale' ? '<span class="badge badge-sale">💠 Продажа</span>' : '<span class="badge badge-exchange">🔁 Обмен</span>'}
      <span class="badge badge-time">${icon('clock',11)} ${l.confirm_min} мин на подтверждение</span>
    </div>
    <div class="desc-text">${esc(l.description)}</div>
    ${priceBlock}
    ${escrowInfo}
    <button class="seller-card" onclick="openSeller('${l.seller_id}')">
      <div class="avatar">${l.seller_avatar}</div>
      <div class="seller-info">
        <b>${esc(l.seller_nick)}</b>
        <div class="rating-row">${l.seller_review_count>0?`<span class="stars">${starsStr(l.seller_rating)}</span> ${l.seller_rating} (${l.seller_review_count})`:'Пока нет отзывов'}</div>
      </div>
      <span class="chev">${icon('chevron',18)}</span>
    </button>
    ${actions}
  `;
}

/* ============================ CHECKOUT (real Crypto Pay invoice) ============================ */
async function payNow(listingId){
  const btn = document.getElementById('pay-btn');
  if(btn){ btn.disabled = true; btn.textContent = 'Создаём счёт...'; }
  try{
    const { deal, payUrl, miniAppPayUrl } = await api.purchase(listingId);
    state.deals.unshift(deal);
    dealPayUrls[deal.id] = payUrl;

    const tg = window.Telegram && window.Telegram.WebApp;
    const linkToOpen = miniAppPayUrl || payUrl;
    if(tg && tg.openTelegramLink && linkToOpen){ tg.openTelegramLink(linkToOpen); }
    else if(payUrl){ window.open(payUrl, '_blank'); }

    go('deal', {dealId:deal.id});
    startDealPolling(deal.id);
  }catch(e){ toastError(e); if(btn){ btn.disabled=false; btn.textContent='Оплатить'; } }
}
function reopenInvoice(dealId){
  const url = dealPayUrls[dealId];
  if(!url){ toast('Ссылка на оплату устарела — оформите заказ заново'); return; }
  const tg = window.Telegram && window.Telegram.WebApp;
  if(tg && tg.openTelegramLink){ tg.openTelegramLink(url); } else { window.open(url, '_blank'); }
}
function startDealPolling(dealId){
  stopDealPolling();
  dealPollTimer = setInterval(async ()=>{
    const deal = await refreshOneDeal(dealId);
    if(!deal) return;
    if(state.screen==='deal' && state.params.dealId===dealId) renderRoot();
    if(deal.status !== 'awaiting_payment') stopDealPolling();
  }, 3000);
}
function stopDealPolling(){ if(dealPollTimer){ clearInterval(dealPollTimer); dealPollTimer=null; } }

function renderCheckout(){
  const l = getListing(state.params.listingId);
  const enough = Number(state.user.balance_usdt) >= (l.currency==='USDT'?l.price:0) || true; // real balance check happens via Crypto Pay itself
  return `
    <div class="summary-card">
      <div class="row-between" style="margin-bottom:10px;">
        <span style="font-size:13px;color:var(--text-dim);">Товар</span>
        <span style="font-size:13px;font-weight:600;max-width:60%;text-align:right;">${esc(l.title)}</span>
      </div>
      <div class="row-between">
        <span style="font-size:13px;color:var(--text-dim);">К оплате</span>
        <span style="font-family:var(--font-d);font-size:20px;font-weight:700;color:var(--accent-2);">${l.price} ${l.currency}</span>
      </div>
    </div>

    <div class="method-card">
      <div class="method-emoji">💠</div>
      <div>
        <b style="font-size:13.5px;">Оплата через @CryptoBot</b><br>
        <span style="font-size:11.5px;color:var(--text-dim);">Откроется настоящий счёт на оплату в Telegram</span>
      </div>
    </div>

    <div class="stepper">
      <div class="step active"><div class="step-line"></div><div class="step-dot">1</div><div class="step-label">Оплата</div></div>
      <div class="step"><div class="step-line"></div><div class="step-dot">2</div><div class="step-label">Заморозка средств</div></div>
      <div class="step"><div class="step-line"></div><div class="step-dot">3</div><div class="step-label">Подтверждение продавца</div></div>
    </div>

    <div class="info-card">${icon('shield',16)}<div>Средства будут заморожены и переданы продавцу только после вашего подтверждения получения. Продавцу даётся <b>${l.confirm_min} минут</b> на ответ — иначе автоматический возврат.</div></div>

    <button id="pay-btn" class="btn btn-primary btn-block" onclick="payNow('${l.id}')">Оплатить ${l.price} ${l.currency}</button>
  `;
}

/* ============================ EXCHANGE COMPOSER ============================ */
function selectExchangeItem(id, el){
  exchangeSelected = (exchangeSelected===id) ? null : id;
  document.querySelectorAll('.ex-item').forEach(e=>e.classList.remove('active'));
  if(exchangeSelected) el.classList.add('active');
}
async function sendOffer(listingId){
  const customText = document.getElementById('ex-custom').value.trim();
  const message = document.getElementById('ex-message').value.trim();
  if(!exchangeSelected && !customText){ toast('Выберите свой товар или опишите, что предлагаете'); return; }
  try{
    const { deal } = await api.exchange({ listingId, offerListingId: exchangeSelected, offerText: customText||null, message });
    state.deals.unshift(deal);
    const { chat } = await api.ensureChat(getListing(listingId).seller_id, listingId);
    await refreshChats();
    exchangeSelected = null;
    toast('Предложение обмена отправлено');
    go('chat', {chatId:chat.id});
  }catch(e){ toastError(e); }
}
function renderExchange(){
  const l = getListing(state.params.listingId);
  const mine = state.listings.filter(x=>x.seller_id===state.user.id);
  return `
    <div class="summary-card">
      <div style="font-size:13px;color:var(--text-dim);margin-bottom:6px;">Вы предлагаете обмен за:</div>
      <b style="font-size:14px;">${esc(l.title)}</b>
      ${l.want_for?`<div style="font-size:12px;color:var(--text-dim);margin-top:6px;">Продавец хочет: ${esc(l.want_for)}</div>`:''}
    </div>

    <div class="form-label">Выберите ваш товар для обмена</div>
    <div class="ex-items">
      ${mine.length ? mine.map(m=>`
        <button class="ex-item" onclick="selectExchangeItem('${m.id}', this)">
          <div class="listing-img">${m.photo_url && m.photo_url.startsWith('data:')?`<img src="${m.photo_url}">`:(m.photo_url||'🆕')}</div>
          <div class="ex-item-title">${esc(m.title)}</div>
        </button>
      `).join('') : `<div class="empty-text" style="text-align:left;padding:0;">У вас пока нет своих объявлений. Опишите товар текстом ниже.</div>`}
    </div>

    <div class="form-group">
      <label class="form-label">Или опишите свой вариант</label>
      <textarea id="ex-custom" class="form-textarea" placeholder="Например: Меняю на скин AK-47 любой редкости"></textarea>
    </div>
    <div class="form-group">
      <label class="form-label">Сообщение продавцу</label>
      <textarea id="ex-message" class="form-textarea" placeholder="Напишите пару слов о своём предложении..."></textarea>
    </div>

    <button class="btn btn-primary btn-block" onclick="sendOffer('${l.id}')">Отправить предложение</button>
  `;
}

/* ============================ DEAL ============================ */
function openReview(dealId){ reviewStars=5; state.modal={type:'review', dealId}; renderRoot(); }
async function sellerConfirm(id){ try{ await api.sellerConfirm(id); await refreshOneDeal(id); await refreshOneChat(getDeal(id).chat_id); toast('Заказ подтверждён'); renderRoot(); }catch(e){ toastError(e); } }
async function sellerDecline(id){ try{ await api.sellerDecline(id); await refreshOneDeal(id); await refreshOneChat(getDeal(id).chat_id); toast('Заказ отклонён, средства возвращены'); renderRoot(); }catch(e){ toastError(e); } }
async function buyerConfirmReceived(id){ try{ await api.buyerConfirm(id); await refreshOneDeal(id); await refreshOneChat(getDeal(id).chat_id); openReview(id); }catch(e){ toastError(e); } }
async function acceptOffer(id){ try{ await api.acceptOffer(id); await refreshOneDeal(id); await refreshChats(); toast('Предложение принято'); renderRoot(); }catch(e){ toastError(e); } }
async function declineOffer(id){ try{ await api.declineOffer(id); await refreshOneDeal(id); await refreshChats(); toast('Предложение отклонено'); renderRoot(); }catch(e){ toastError(e); } }
async function completeExchange(id){ try{ await api.completeExchange(id); await refreshOneDeal(id); await refreshOneChat(getDeal(id).chat_id); openReview(id); }catch(e){ toastError(e); } }

function statusLabel(s){
  return {awaiting_payment:'Ждём оплату', frozen:'Заморожено', accepted:'Подтверждено', completed:'Завершено', refunded:'Возврат',
    pending:'Ожидает ответа', declined:'Отклонено', exchange_completed:'Обмен завершён'}[s] || s;
}

function renderDeal(){
  const d = getDeal(state.params.dealId);
  if(!d){ return `<div class="empty-state"><div class="empty-emoji">🔍</div><div class="empty-title">Сделка не найдена</div></div>`; }
  const l = getListing(d.listing_id);
  const iAmBuyer = d.buyer_id === state.user.id;
  const iAmSeller = d.seller_id === state.user.id;

  let stepper, actionZone;
  if(d.kind==='purchase'){
    const st = d.status;
    const order = {awaiting_payment:0, frozen:1, accepted:2, completed:3};
    const cur = order[st] ?? 0;
    const stepClass = (n)=>{
      if(st==='refunded') return n<=1?'done':(n===2?'fail':'');
      if(n<cur) return 'done';
      if(n===cur) return 'active';
      return '';
    };
    stepper = `<div class="stepper">
      <div class="step ${cur>=0?'done':''}"><div class="step-line"></div><div class="step-dot">${icon('check',12)}</div><div class="step-label">Оплата</div></div>
      <div class="step ${stepClass(1)}"><div class="step-line"></div><div class="step-dot">2</div><div class="step-label">Заморозка средств</div></div>
      <div class="step ${stepClass(2)}"><div class="step-line"></div><div class="step-dot">3</div><div class="step-label">Подтверждение продавца</div></div>
      <div class="step ${stepClass(3)}"><div class="step-line"></div><div class="step-dot">4</div><div class="step-label">Получение подтверждено</div></div>
    </div>`;

    if(st==='awaiting_payment'){
      actionZone = `<div class="timer-box">
          <div class="timer-caption">Ожидаем оплату счёта в Telegram</div>
          <div class="timer-value" style="font-size:16px;">⏳</div>
        </div>
        <button class="btn btn-primary btn-block" onclick="reopenInvoice('${d.id}')">Открыть счёт на оплату</button>
        <div class="demo-note">Статус обновится автоматически, как только вы оплатите счёт в @CryptoBot.</div>`;
    } else if(st==='frozen'){
      const remain = new Date(d.deadline).getTime() - Date.now();
      actionZone = iAmSeller ? `
        <div class="timer-box">
          <div class="timer-caption">У вас есть время подтвердить заказ</div>
          <div class="timer-value">${fmtCountdown(remain)}</div>
          <div class="timer-caption">Если время истечёт — автоматический возврат покупателю</div>
        </div>
        <div class="action-bar">
          <button class="btn btn-danger" onclick="sellerDecline('${d.id}')">Отклонить</button>
          <button class="btn btn-primary" onclick="sellerConfirm('${d.id}')">Подтвердить заказ</button>
        </div>` : `
        <div class="timer-box">
          <div class="timer-caption">Средства заморожены, ждём продавца</div>
          <div class="timer-value">${fmtCountdown(remain)}</div>
          <div class="timer-caption">Если продавец не ответит — вернём деньги автоматически</div>
        </div>`;
    } else if(st==='accepted'){
      actionZone = iAmBuyer ? `
        <div class="info-card">${icon('check',16)}<div>Продавец подтвердил заказ и готовит товар к передаче.</div></div>
        <button class="btn btn-accent2 btn-block" onclick="buyerConfirmReceived('${d.id}')">Я получил товар — подтвердить</button>`
        : `<div class="info-card">${icon('clock',16)}<div>Вы подтвердили заказ. Ждём, пока покупатель подтвердит получение — после этого средства поступят вам.</div></div>`;
    } else if(st==='completed'){
      actionZone = `<div class="info-card">${icon('check',16)}<div>Сделка завершена. Средства переведены продавцу.</div></div>
        ${(!d.reviewed && iAmBuyer) ? `<button class="btn btn-ghost btn-block" onclick="openReview('${d.id}')">Оставить отзыв</button>` : (d.reviewed ? `<div class="demo-note">Спасибо, ваш отзыв сохранён ✅</div>` : '')}`;
    } else {
      actionZone = `<div class="info-card">${icon('clock',16)}<div>Средства возвращены (${d.price} ${d.currency}).</div></div>`;
    }
  } else {
    const order = {pending:1, accepted:2, exchange_completed:3, declined:2};
    const cur = order[d.status]||1;
    const step2class = d.status==='declined' ? 'fail' : (cur>2?'done':(cur===2?'active':''));
    stepper = `<div class="stepper">
      <div class="step done"><div class="step-line"></div><div class="step-dot">${icon('check',12)}</div><div class="step-label">Предложено</div></div>
      <div class="step ${step2class}"><div class="step-line"></div><div class="step-dot">2</div><div class="step-label">Ответ продавца</div></div>
      <div class="step ${cur>2?'active':''}"><div class="step-line"></div><div class="step-dot">3</div><div class="step-label">Обмен завершён</div></div>
    </div>`;
    if(d.status==='pending'){
      actionZone = iAmSeller ? `<div class="action-bar">
        <button class="btn btn-danger" onclick="declineOffer('${d.id}')">Отклонить</button>
        <button class="btn btn-primary" onclick="acceptOffer('${d.id}')">Принять</button>
      </div>` : `<div class="info-card">${icon('clock',16)}<div>Ждём ответа продавца на ваше предложение обмена.</div></div>`;
    } else if(d.status==='accepted'){
      actionZone = `<button class="btn btn-accent2 btn-block" onclick="completeExchange('${d.id}')">Отметить обмен завершённым</button>`;
    } else if(d.status==='exchange_completed'){
      actionZone = `<div class="info-card">${icon('check',16)}<div>Обмен завершён 🤝</div></div>
        ${(!d.reviewed && iAmBuyer) ? `<button class="btn btn-ghost btn-block" onclick="openReview('${d.id}')">Оставить отзыв</button>` : (d.reviewed ? `<div class="demo-note">Спасибо, ваш отзыв сохранён ✅</div>` : '')}`;
    } else {
      actionZone = `<div class="info-card">${icon('close',16)}<div>Продавец отклонил предложение обмена.</div></div>`;
    }
  }

  return `
    <div class="summary-card">
      <div class="row-between" style="margin-bottom:6px;">
        <span class="status-chip status-${d.status}">${statusLabel(d.status)}</span>
        <span style="font-size:11px;color:var(--text-faint);">${fmtAgo(d.created_at)}</span>
      </div>
      <b style="font-size:14.5px;">${esc(l ? l.title : '')}</b>
      <div style="font-size:12px;color:var(--text-dim);margin-top:4px;">
        ${d.kind==='purchase' ? d.price+' '+d.currency : 'Обмен'} · вы ${iAmBuyer?'покупатель':'продавец'}
      </div>
    </div>
    ${stepper}
    ${actionZone}
    ${d.chat_id ? `<button class="btn btn-ghost btn-block" style="margin-top:14px;" onclick="go('chat', {chatId:'${d.chat_id}'})">Открыть чат по сделке</button>` : ''}
  `;
}

/* ============================ ORDERS ============================ */
function renderOrders(){
  if(!state.deals.length){
    return `<div class="empty-state">
      <div class="empty-emoji">📦</div>
      <div class="empty-title">У вас пока нет сделок</div>
      <div class="empty-text">Купите товар или предложите обмен — сделка появится здесь.</div>
      <button class="btn btn-primary" onclick="navTab('home')">Перейти в каталог</button>
    </div>`;
  }
  return `<div class="listing-list">${state.deals.map(d=>{
    const l = getListing(d.listing_id);
    const iAmBuyer = d.buyer_id === state.user.id;
    return `<button class="deal-card" onclick="go('deal', {dealId:'${d.id}'})">
      <div class="row-between">
        <span class="deal-title">${esc(l ? l.title : 'Объявление')}</span>
        <span class="status-chip status-${d.status}">${statusLabel(d.status)}</span>
      </div>
      <div class="deal-sub">${d.kind==='purchase' ? d.price+' '+d.currency : 'Обмен'} · вы ${iAmBuyer?'покупатель':'продавец'}</div>
    </button>`;
  }).join('')}</div>`;
}

/* ============================ CHATS ============================ */
function renderChats(){
  if(!state.chats.length){
    return `<div class="empty-state">
      <div class="empty-emoji">💬</div>
      <div class="empty-title">Пока нет чатов</div>
      <div class="empty-text">Напишите продавцу или оформите сделку — чат появится здесь.</div>
      <button class="btn btn-primary" onclick="navTab('home')">Перейти в каталог</button>
    </div>`;
  }
  const sorted = [...state.chats].sort((a,b)=> new Date(b.created_at)-new Date(a.created_at));
  return `<div>${sorted.map(c=>{
    const iAmBuyer = c.buyer_id === state.user.id;
    const otherNick = iAmBuyer ? c.seller_nick : c.buyer_nick;
    const otherAvatar = iAmBuyer ? c.seller_avatar : c.buyer_avatar;
    const msgs = c.messages || [];
    const last = msgs[msgs.length-1];
    const preview = last ? (last.kind==='offer' ? '🔁 Предложение обмена' : last.text) : 'Нет сообщений';
    return `<button class="chat-list-item" onclick="go('chat', {chatId:'${c.id}'})">
      <div class="avatar">${otherAvatar||'🧑'}</div>
      <div style="flex:1;min-width:0;">
        <div class="chat-line1"><b>${esc(otherNick)}</b><span class="chat-time">${last?fmtTime(last.created_at):''}</span></div>
        <div class="chat-preview">${esc(preview||'')}</div>
      </div>
    </button>`;
  }).join('')}</div>`;
}

/* ============================ CHAT WINDOW ============================ */
async function sendMessage(chatId){
  const input = document.getElementById('chat-input');
  const text = input.value.trim();
  if(!text) return;
  input.value = '';
  try{
    await api.sendMessage(chatId, text);
    await refreshOneChat(chatId);
    renderRoot();
  }catch(e){ toastError(e); }
}
function handleChatKey(e, chatId){ if(e.key==='Enter'){ sendMessage(chatId); } }
function startChatPolling(chatId){
  stopChatPolling();
  chatPollTimer = setInterval(async ()=>{
    const chat = getChat(chatId);
    const before = chat ? (chat.messages||[]).length : 0;
    const msgs = await refreshOneChat(chatId);
    if(msgs && msgs.length !== before && state.screen==='chat' && state.params.chatId===chatId) renderRoot();
  }, 4000);
}
function stopChatPolling(){ if(chatPollTimer){ clearInterval(chatPollTimer); chatPollTimer=null; } }

function renderChat(){
  const c = getChat(state.params.chatId);
  if(!c){ return `<div class="empty-state"><div class="empty-emoji">💬</div><div class="empty-title">Чат не найден</div></div>`; }
  const msgs = c.messages || [];
  const bubbles = msgs.map(m=>{
    if(m.kind==='system'){
      return `<div class="bubble bubble-system">${esc(m.text)}</div>`;
    }
    if(m.kind==='offer'){
      const d = getDeal(m.deal_id);
      const iAmSeller = d && d.seller_id===state.user.id;
      const statusHtml = (d && d.status!=='pending')
        ? `<span class="status-chip status-${d.status}">${statusLabel(d.status)}</span>`
        : (iAmSeller ? `<div class="offer-actions">
             <button class="btn btn-danger btn-sm" onclick="declineOffer('${m.deal_id}')">Отклонить</button>
             <button class="btn btn-primary btn-sm" onclick="acceptOffer('${m.deal_id}')">Принять</button>
           </div>` : `<span class="status-chip status-pending">Ожидает ответа</span>`);
      return `<div class="offer-card">
        <div class="offer-tag">🔁 ПРЕДЛОЖЕНИЕ ОБМЕНА</div>
        <div class="offer-sum">${esc(m.offer_summary||'')}</div>
        <div class="offer-msg">${esc(m.text)}</div>
        ${statusHtml}
      </div>`;
    }
    const mine = m.sender_id === state.user.id;
    return `<div class="bubble ${mine?'bubble-me':'bubble-them'}">${esc(m.text)}<div class="bubble-time">${fmtTime(m.created_at)}</div></div>`;
  }).join('');

  return `
    <div class="chat-window-wrap">
      <div class="chat-window">${bubbles || '<div class="empty-text" style="text-align:center;padding:30px 0;">Сообщений пока нет</div>'}</div>
    </div>
    <div class="chat-input-bar">
      <input id="chat-input" class="chat-input" placeholder="Сообщение..." onkeydown="handleChatKey(event,'${c.id}')">
      <button class="send-btn" onclick="sendMessage('${c.id}')">${icon('send',16)}</button>
    </div>
  `;
}

/* ============================ SUPPORT TICKET MODAL ============================ */
function openTicketModal(){ state.modal={type:'ticket'}; renderModalRoot(); }
async function submitTicket(){
  const subject = document.getElementById('tk-subject').value;
  const msg = document.getElementById('tk-msg').value.trim();
  if(!msg){ toast('Опишите вашу проблему'); return; }
  try{
    const { ticket } = await api.createTicket({ subject, message: msg });
    state.tickets.unshift(ticket);
    state.modal = null;
    toast('Тикет создан, мы ответим в Telegram');
    renderRoot();
  }catch(e){ toastError(e); }
}
function openSupportChat(){
  const tg = window.Telegram && window.Telegram.WebApp;
  const url = 'https://t.me/'+SUPPORT_USERNAME;
  if(tg && tg.openTelegramLink){ tg.openTelegramLink(url); } else { window.open(url,'_blank'); }
}

/* ============================ PROFILE ============================ */
let editingProfile = false;
function toggleEditProfile(){ editingProfile = !editingProfile; renderRoot(); }
async function saveProfile(){
  const v = document.getElementById('profile-nick-input').value.trim();
  if(v.length<2){ toast('Ник слишком короткий'); return; }
  try{ const {user} = await api.updateMe({nick:v}); state.user = user; editingProfile=false; toast('Профиль обновлён'); renderRoot(); }
  catch(e){ toastError(e); }
}
function openCreate(gameId, subId){
  const g = gameId ? getGame(gameId) : GAMES[0];
  draft = {gameId: g.id, subId: subId || g.subs[0].id, type:'sale', confirmMin:30, photo:null, editingId:null, title:'', desc:'', price:'', currency:'USDT', wantFor:''};
  go('create', {});
}
function openEdit(listingId){
  const l = getListing(listingId);
  draft = {
    gameId:l.game_id, subId:l.sub_id, type:l.type, confirmMin:l.confirm_min,
    photo: (l.photo_url && l.photo_url.startsWith('data:')) ? l.photo_url : null,
    editingId:l.id, title:l.title, desc:l.description, price:l.price, currency:l.currency||'USDT', wantFor:l.want_for,
  };
  go('create', {});
}
function askDeleteListing(id){ state.modal={type:'confirmDelete', id}; renderModalRoot(); }
async function deleteListingConfirmed(id){
  try{
    await api.deleteListing(id);
    state.listings = state.listings.filter(l=>l.id!==id);
    state.modal=null;
    toast('Объявление удалено');
    navTab('profile');
  }catch(e){ toastError(e); }
}

function renderProfile(){
  const my = state.listings.filter(l=>l.seller_id===state.user.id);
  const completedDeals = state.deals.filter(d=>d.status==='completed'||d.status==='exchange_completed').length;

  return `
    <div class="profile-header">
      <div class="avatar-lg">${state.user.avatar}</div>
      ${editingProfile ? `
        <input id="profile-nick-input" class="form-input" style="text-align:center;max-width:220px;" value="${esc(state.user.nick)}">
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button class="btn btn-ghost btn-sm" onclick="toggleEditProfile()">Отмена</button>
          <button class="btn btn-primary btn-sm" onclick="saveProfile()">Сохранить</button>
        </div>
      ` : `
        <div class="profile-name">${esc(state.user.nick)} <span style="cursor:pointer;color:var(--text-dim);" onclick="toggleEditProfile()">✏️</span></div>
      `}
    </div>

    <div class="stats-row">
      <div class="stat-box"><div class="stat-num">${completedDeals}</div><div class="stat-label">Сделок</div></div>
      <div class="stat-box"><div class="stat-num">${my.length}</div><div class="stat-label">Объявлений</div></div>
    </div>

    <div class="balance-row">
      <div class="balance-box"><div class="amount">${Number(state.user.balance_usdt).toFixed(2)}</div><div class="cur">USDT (справочно)</div></div>
      <div class="balance-box"><div class="amount">${Number(state.user.balance_ton).toFixed(2)}</div><div class="cur">TON (справочно)</div></div>
    </div>
    <div class="demo-note">Реальный баланс и история платежей — в приложении @CryptoBot.</div>

    <div class="section-title" style="margin-top:18px;">Мои объявления <span class="link" onclick="openCreate()">+ Новое</span></div>
    ${my.length ? `<div class="my-listings-grid">${my.map(m=>`
      <div class="mini-listing">
        <button style="all:unset;display:block;width:100%;cursor:pointer;" onclick="openListing('${m.id}')">
          <div class="listing-img">${m.photo_url && m.photo_url.startsWith('data:')?`<img src="${m.photo_url}">`:(m.photo_url||'🆕')}</div>
          <div class="mini-listing-title">${esc(m.title)}</div>
        </button>
        <div class="mini-actions">
          <button class="btn btn-ghost btn-sm" onclick="openEdit('${m.id}')">Изменить</button>
          <button class="btn btn-danger btn-sm" onclick="askDeleteListing('${m.id}')">Удалить</button>
        </div>
      </div>
    `).join('')}</div>` : `<div class="empty-text" style="text-align:left;padding:0 0 10px;">У вас пока нет объявлений.</div>`}
  `;
}
function reviewItem(r){
  return `<div class="review-item">
    <div class="row-between"><b>${esc(r.buyer_nick)}</b><span class="stars">${starsStr(r.stars)}</span></div>
    <div class="review-text">${esc(r.text||'')}</div>
    <div class="review-date">${fmtAgo(r.created_at)}</div>
  </div>`;
}

/* ============================ SELLER PROFILE (read-only) ============================ */
function renderSellerProfile(){
  const data = sellerCache[state.params.sellerId];
  if(!data){ return `<div class="empty-state"><div class="empty-emoji">🔍</div><div class="empty-title">Загрузка...</div></div>`; }
  const { seller, listings, reviews, rating, dealsCompleted } = data;
  return `
    <div class="profile-header">
      <div class="avatar-lg">${seller.avatar}</div>
      <div class="profile-name">${esc(seller.nick)}</div>
      <div class="profile-rating">${rating.count? `<span class="stars">${starsStr(rating.avg)}</span> ${rating.avg} (${rating.count} отзывов) · ${dealsCompleted} сделок` : 'Пока нет отзывов'}</div>
    </div>
    <button class="btn btn-primary btn-block" style="margin-bottom:20px;" onclick="openOrCreateChatAndGo('${seller.id}', null)">Написать продавцу</button>

    <div class="section-title">Объявления продавца</div>
    ${listings.length ? `<div class="listing-list">${listings.map(listingCard).join('')}</div>` : `<div class="empty-text" style="text-align:left;padding:0 0 10px;">Нет активных объявлений.</div>`}

    <div class="section-title" style="margin-top:18px;">Отзывы</div>
    ${reviews.length ? reviews.map(reviewItem).join('') : `<div class="empty-text" style="text-align:left;padding:0;">Пока нет отзывов.</div>`}
  `;
}

/* ============================ CREATE / EDIT LISTING ============================ */
function onDraftGameChange(sel){
  draft.gameId = sel.value;
  const g = getGame(draft.gameId);
  draft.subId = g.subs[0].id;
  document.getElementById('cf-sub').innerHTML = g.subs.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('');
}
function onDraftSubChange(sel){ draft.subId = sel.value; }
function onDraftTypeChange(type){
  draft.type = type;
  document.querySelectorAll('.type-toggle .chip').forEach(c=>c.classList.remove('active'));
  document.getElementById('type-'+type).classList.add('active');
  document.getElementById('price-group').style.display = type==='sale' ? 'block' : 'none';
  document.getElementById('exchange-group').style.display = type==='exchange' ? 'block' : 'none';
}
function onDraftConfirm(min, el){
  draft.confirmMin = min;
  document.querySelectorAll('.confirm-chip').forEach(c=>c.classList.remove('active'));
  el.classList.add('active');
}
function onPhotoChange(input){
  const file = input.files[0];
  if(!file) return;
  if(file.size > 3*1024*1024){ toast('Файл слишком большой (максимум 3 МБ)'); return; }
  const reader = new FileReader();
  reader.onload = () => {
    draft.photo = reader.result;
    const img = document.getElementById('photo-preview');
    img.src = draft.photo; img.style.display='block';
    document.getElementById('photo-placeholder').style.display='none';
  };
  reader.readAsDataURL(file);
}
async function publishListing(){
  const title = document.getElementById('cf-title').value.trim();
  const desc = document.getElementById('cf-desc').value.trim();
  if(!title){ toast('Укажите название объявления'); return; }

  const payload = { gameId:draft.gameId, subId:draft.subId, title, description:desc, type:draft.type, confirmMin:draft.confirmMin, photoUrl: draft.photo || undefined };
  if(draft.type==='sale'){
    const price = parseFloat(document.getElementById('cf-price').value);
    const currency = document.getElementById('cf-currency').value;
    if(!price || price<=0){ toast('Укажите корректную цену'); return; }
    payload.price = price; payload.currency = currency;
  } else {
    const wantFor = document.getElementById('cf-want').value.trim();
    if(!wantFor){ toast('Опишите, что хотите получить взамен'); return; }
    payload.wantFor = wantFor;
  }

  try{
    if(draft.editingId){
      const { listing } = await api.updateListing(draft.editingId, payload);
      const idx = state.listings.findIndex(l=>l.id===listing.id);
      if(idx>-1) state.listings[idx]=listing; else state.listings.unshift(listing);
      toast('Объявление обновлено');
      go('listing', {listingId:listing.id});
    } else {
      const { listing } = await api.createListing(payload);
      state.listings.unshift(listing);
      toast('Объявление опубликовано');
      go('listing', {listingId:listing.id});
    }
  }catch(e){ toastError(e); }
}
function renderCreate(){
  const game = getGame(draft.gameId);
  return `
    <div class="form-group">
      <label class="form-label">Фотография товара</label>
      <div class="photo-upload">
        <input type="file" accept="image/*" onchange="onPhotoChange(this)">
        <img id="photo-preview" class="photo-preview" src="${draft.photo||''}" style="display:${draft.photo?'block':'none'}">
        <div id="photo-placeholder" class="photo-placeholder" style="display:${draft.photo?'none':'flex'}">${icon('camera',26)}Нажмите, чтобы загрузить фото</div>
      </div>
    </div>

    <div class="form-row2">
      <div class="form-group">
        <label class="form-label">Игра</label>
        <select class="form-select" onchange="onDraftGameChange(this)">
          ${GAMES.map(g=>`<option value="${g.id}" ${g.id===draft.gameId?'selected':''}>${g.emoji} ${esc(g.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Раздел</label>
        <select id="cf-sub" class="form-select" onchange="onDraftSubChange(this)">
          ${game.subs.map(s=>`<option value="${s.id}" ${s.id===draft.subId?'selected':''}>${esc(s.name)}</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="form-group">
      <label class="form-label">Тип объявления</label>
      <div class="type-toggle">
        <button id="type-sale" class="chip ${draft.type==='sale'?'active':''}" onclick="onDraftTypeChange('sale')">💠 Продажа</button>
        <button id="type-exchange" class="chip ${draft.type==='exchange'?'active':''}" onclick="onDraftTypeChange('exchange')">🔁 Обмен</button>
      </div>
    </div>

    <div class="form-group">
      <label class="form-label">Название</label>
      <input id="cf-title" class="form-input" placeholder="Например: Godly нож Chroma" value="${esc(draft.title||'')}">
    </div>
    <div class="form-group">
      <label class="form-label">Описание</label>
      <textarea id="cf-desc" class="form-textarea" placeholder="Опишите товар подробнее...">${esc(draft.desc||'')}</textarea>
    </div>

    <div id="price-group" class="form-group" style="display:${draft.type==='sale'?'block':'none'}">
      <label class="form-label">Цена</label>
      <div class="form-row2">
        <input id="cf-price" type="number" min="0" step="0.01" class="form-input" placeholder="Сумма" value="${draft.price||''}">
        <select id="cf-currency" class="form-select">
          <option value="USDT" ${draft.currency==='USDT'?'selected':''}>USDT</option>
          <option value="TON" ${draft.currency==='TON'?'selected':''}>TON</option>
        </select>
      </div>
    </div>
    <div id="exchange-group" class="form-group" style="display:${draft.type==='exchange'?'block':'none'}">
      <label class="form-label">Что хотите получить взамен</label>
      <textarea id="cf-want" class="form-textarea" placeholder="Опишите желаемый обмен...">${esc(draft.wantFor||'')}</textarea>
    </div>

    <div class="form-group">
      <label class="form-label">Время на принятие заказа продавцом</label>
      <div class="confirm-row">
        <button class="confirm-chip ${draft.confirmMin===15?'active':''}" onclick="onDraftConfirm(15,this)">15 мин</button>
        <button class="confirm-chip ${draft.confirmMin===30?'active':''}" onclick="onDraftConfirm(30,this)">30 мин</button>
        <button class="confirm-chip ${draft.confirmMin===60?'active':''}" onclick="onDraftConfirm(60,this)">60 мин</button>
      </div>
    </div>

    <button class="btn btn-primary btn-block" onclick="publishListing()">${draft.editingId?'Сохранить изменения':'Опубликовать объявление'}</button>
  `;
}

/* ============================ SETTINGS ============================ */
function toggleTheme(){
  state.theme = state.theme==='dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  renderRoot();
}
function openRulesModal(){ state.modal={type:'rules'}; renderModalRoot(); }
function askLogout(){ state.modal={type:'confirmLogout'}; renderModalRoot(); }
async function logoutConfirmed(){
  try{ await api.updateMe({ rulesAccepted:false }); }catch(e){}
  state.registered=false; state.modal=null;
  state.screen='home'; state.history=[];
  renderRoot();
}
function renderSettings(){
  return `
    <div class="settings-row">
      <div class="icon-wrap">${icon(state.theme==='dark'?'moon':'sun',18)}</div>
      <div class="settings-row-text"><b>Тёмная тема</b><span>${state.theme==='dark'?'Включена':'Выключена'}</span></div>
      <button class="switch ${state.theme==='dark'?'on':''}" onclick="toggleTheme()"><i></i></button>
    </div>
    <div class="settings-row">
      <div class="icon-wrap">🌐</div>
      <div class="settings-row-text"><b>Язык</b><span>Русский</span></div>
    </div>

    <div class="section-title" style="margin-top:22px;">Поддержка</div>
    <button class="settings-row" style="width:100%;text-align:left;border:none;" onclick="openSupportChat()">
      <div class="icon-wrap">${icon('chat',18)}</div>
      <div class="settings-row-text"><b>Написать в поддержку</b><span>Откроется чат в Telegram</span></div>
      ${icon('external',18)}
    </button>
    <button class="settings-row" style="width:100%;text-align:left;border:none;" onclick="openTicketModal()">
      <div class="icon-wrap">${icon('ticket',18)}</div>
      <div class="settings-row-text"><b>Открыть тикет</b><span>Опишите проблему — ответим по существу</span></div>
      ${icon('chevron',18)}
    </button>

    ${state.tickets.length ? `<div class="section-title" style="margin-top:18px;">Мои тикеты</div>${state.tickets.map(t=>`
      <div class="ticket-item">
        <div class="row-between"><b>${esc(t.subject)}</b><span class="status-chip status-pending">${esc(t.status)}</span></div>
        <div style="font-size:11.5px;color:var(--text-dim);">${esc(t.message)}</div>
      </div>
    `).join('')}` : ''}

    <div class="section-title" style="margin-top:22px;">Прочее</div>
    <button class="settings-row" style="width:100%;text-align:left;border-bottom:1px solid var(--border);" onclick="openRulesModal()">
      <div class="icon-wrap">${icon('shield',18)}</div>
      <div class="settings-row-text"><b>Правила площадки</b><span>Как устроены безопасные сделки</span></div>
      ${icon('chevron',18)}
    </button>

    <button class="btn btn-danger btn-block" style="margin-top:22px;" onclick="askLogout()">${icon('logout',16)} Выйти (сбросить принятие правил)</button>
  `;
}

/* ============================ MODALS ============================ */
function closeModal(){ state.modal=null; renderModalRoot(); }
function setReviewStars(n){ reviewStars=n; renderModalRoot(); }
async function submitReview(dealId){
  const text = document.getElementById('review-text').value.trim();
  try{
    await api.review({ dealId, stars:reviewStars, text });
    const d = getDeal(dealId); if(d) d.reviewed = true;
    state.modal = null;
    reviewStars = 5;
    toast('Спасибо за отзыв!');
    renderRoot();
  }catch(e){ toastError(e); }
}
function skipReview(){ state.modal=null; renderRoot(); }

function renderModalRoot(){
  const root = document.getElementById('modal-root');
  if(!state.modal){ root.innerHTML=''; return; }
  const m = state.modal;
  let inner = '';
  if(m.type==='rules'){
    inner = `
      <div class="modal-title">Правила площадки <button class="icon-btn" onclick="closeModal()">${icon('close',16)}</button></div>
      <ul class="rules-box">
        <li>Все сделки проходят через безопасную заморозку средств (эскроу) — оплата поступает продавцу только после вашего подтверждения.</li>
        <li>Продавец сам устанавливает время на принятие заказа: 15, 30 или 60 минут.</li>
        <li>Если продавец не подтвердил заказ вовремя — средства автоматически возвращаются покупателю.</li>
        <li>Общение и передача товара — только внутри чата RuTi Market.</li>
        <li>Обман, угрозы и попытки увести сделку в обход площадки запрещены.</li>
        <li>За нарушение правил аккаунт может быть ограничен без возврата репутации.</li>
      </ul>
      <button class="btn btn-primary btn-block" onclick="closeModal()">Понятно</button>`;
  } else if(m.type==='ticket'){
    inner = `
      <div class="modal-title">Открыть тикет <button class="icon-btn" onclick="closeModal()">${icon('close',16)}</button></div>
      <div class="form-group">
        <label class="form-label">Тема</label>
        <select id="tk-subject" class="form-select">
          <option>Проблема со сделкой</option>
          <option>Вопрос по оплате</option>
          <option>Жалоба на пользователя</option>
          <option>Технический вопрос</option>
          <option>Другое</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Опишите ситуацию</label>
        <textarea id="tk-msg" class="form-textarea" placeholder="Расскажите подробнее, что произошло..."></textarea>
      </div>
      <button class="btn btn-primary btn-block" onclick="submitTicket()">Отправить тикет</button>`;
  } else if(m.type==='confirmDelete'){
    inner = `
      <div class="modal-title">Удалить объявление?</div>
      <p style="font-size:13px;color:var(--text-dim);margin-bottom:18px;">Это действие нельзя отменить.</p>
      <div class="action-bar">
        <button class="btn btn-ghost" onclick="closeModal()">Отмена</button>
        <button class="btn btn-danger" onclick="deleteListingConfirmed('${m.id}')">Удалить</button>
      </div>`;
  } else if(m.type==='confirmLogout'){
    inner = `
      <div class="modal-title">Выйти?</div>
      <p style="font-size:13px;color:var(--text-dim);margin-bottom:18px;">Вам снова нужно будет принять правила площадки при следующем входе.</p>
      <div class="action-bar">
        <button class="btn btn-ghost" onclick="closeModal()">Отмена</button>
        <button class="btn btn-danger" onclick="logoutConfirmed()">Выйти</button>
      </div>`;
  } else if(m.type==='review'){
    inner = `
      <div class="modal-title">Оцените продавца</div>
      <div class="stars-picker">
        ${[1,2,3,4,5].map(n=>`<span class="${n<=reviewStars?'on':''}" onclick="setReviewStars(${n})">★</span>`).join('')}
      </div>
      <div class="form-group">
        <textarea id="review-text" class="form-textarea" placeholder="Расскажите, как прошла сделка (необязательно)"></textarea>
      </div>
      <div class="action-bar">
        <button class="btn btn-ghost" onclick="skipReview()">Пропустить</button>
        <button class="btn btn-primary" onclick="submitReview('${m.dealId}')">Отправить отзыв</button>
      </div>`;
  }
  root.innerHTML = `<div class="modal-overlay" onclick="if(event.target===this) closeModal()"><div class="modal-card">${inner}</div></div>`;
}

/* ============================ MAIN RENDER ============================ */
function renderScreen(){
  switch(state.screen){
    case 'home': return renderHome();
    case 'category': return renderCategory();
    case 'listing': return renderListing();
    case 'checkout': return renderCheckout();
    case 'exchange': return renderExchange();
    case 'deal': return renderDeal();
    case 'orders': return renderOrders();
    case 'chats': return renderChats();
    case 'chat': return renderChat();
    case 'profile': return renderProfile();
    case 'seller': return renderSellerProfile();
    case 'settings': return renderSettings();
    case 'create': return renderCreate();
    default: return renderHome();
  }
}
function renderRoot(){
  const root = document.getElementById('root');
  if(!state.booted){
    root.innerHTML = `<div class="onboarding"><div class="onb-glow"></div><div class="onb-logo">Ru<span style="color:var(--accent)">Ti</span> Market</div><div class="onb-tagline">Загружаем...</div></div>`;
    return;
  }
  if(!state.registered){
    root.innerHTML = renderOnboarding();
  } else {
    root.innerHTML = renderHeader() + `<main id="screen" class="screen">` + renderScreen() + `</main>` + renderBottomNav();
  }
  renderModalRoot();
  syncTelegramBackButton();

  if(state.screen==='chat') startChatPolling(state.params.chatId); else stopChatPolling();
  if(state.screen==='deal'){ const d=getDeal(state.params.dealId); if(d && d.status==='awaiting_payment') startDealPolling(d.id); else stopDealPolling(); } else stopDealPolling();
}
function syncTelegramBackButton(){
  try{
    const tg = window.Telegram && window.Telegram.WebApp;
    if(!tg || !tg.BackButton) return;
    if(state.registered && hasBack()){ tg.BackButton.show(); } else { tg.BackButton.hide(); }
  }catch(e){}
}

/* ============================ BOOTSTRAP ============================ */
async function bootstrapAppData(){
  const [{listings}, {deals}, {chats}, {tickets}] = await Promise.all([
    api.listings(), api.deals(), api.chats(), api.tickets()
  ]);
  state.listings = listings;
  state.deals = deals;
  state.chats = chats;
  state.tickets = tickets;
}

async function initTelegram(){
  const tg = window.Telegram && window.Telegram.WebApp;
  if(tg){
    tg.ready();
    tg.expand();
    try{ tg.disableVerticalSwipes && tg.disableVerticalSwipes(); }catch(e){}
    const applyTgTheme = () => { state.theme = tg.colorScheme === 'light' ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', state.theme); };
    applyTgTheme();
    tg.onEvent('themeChanged', () => { applyTgTheme(); renderRoot(); });
    tg.onEvent('backButtonClicked', () => { back(); });
  }
  document.documentElement.setAttribute('data-theme', state.theme);
}

async function boot(){
  await initTelegram();
  renderRoot(); // shows the "Загружаем..." splash

  try{
    const { user } = await api.me();
    state.user = user;
    state.registered = !!user.rules_accepted;
    if(state.registered){ await bootstrapAppData(); }
  }catch(e){
    console.error('boot failed', e);
    toast('Не удалось подключиться к серверу. Проверьте API_BASE_URL в config.js');
  }

  state.booted = true;
  renderRoot();
}

boot();
