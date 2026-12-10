/* CafeOS Live — Cafe Culture | extracted app script (v5) */
/* Admin gate: only a SHA-256 hash is stored (see adminHash); no plaintext password is kept here. */

/* ================= STATE (in-memory, this session only) ================= */
var P = function(n){ return Math.round(n*100); }; // rupees -> paise
var fmt = function(p){ return '₹' + (p/100).toLocaleString('en-IN',{minimumFractionDigits: (p%100?2:0), maximumFractionDigits:2}); };
var state = {
  biz:{ name:'Cafe Culture', phone:'+91 98765 43210', address:'12, MG Road, Sasaram, Bihar', gstin:'10ABCDE1234F1Z5', upi:'misterritik@fam', upiName:'Cafe Culture', taxPct:5, servicePct:0, currency:'INR' },
  plan:{ name:'Growth', price:699, trialDay:1 },
  seq:{ order:1001, inv:501 },
  categories:['Coffee','Tea','Snacks','Bakery','Desserts'],
  products:[
    {id:'p1',name:'Cappuccino',cat:'Coffee',emoji:'☕',veg:true,base:150,variants:{Regular:0,Large:40},recipe:{'Coffee Beans':18,'Milk':150,'Sugar':8,'Cup':1}},
    {id:'p2',name:'Cafe Latte',cat:'Coffee',emoji:'🥛',veg:true,base:170,variants:{Regular:0,Large:50},recipe:{'Coffee Beans':18,'Milk':180,'Sugar':8,'Cup':1}},
    {id:'p3',name:'Cold Coffee',cat:'Coffee',emoji:'🧋',veg:true,base:180,variants:{Regular:0,Large:60},recipe:{'Coffee Beans':20,'Milk':120,'Sugar':15,'Cup':1}},
    {id:'p4',name:'Masala Tea',cat:'Tea',emoji:'🍵',veg:true,base:60,variants:{Regular:0,Large:20},recipe:{'Tea Leaves':5,'Milk':80,'Sugar':10,'Cup':1}},
    {id:'p5',name:'Veg Sandwich',cat:'Snacks',emoji:'🥪',veg:true,base:120,variants:{Regular:0,Cheese:40},recipe:{'Bread':2,'Cheese':20,'Packaging':1}},
    {id:'p6',name:'Chicken Burger',cat:'Snacks',emoji:'🍔',veg:false,base:160,variants:{Regular:0,Cheese:40},recipe:{'Packaging':1,'Cheese':20}},
    {id:'p7',name:'Croissant',cat:'Bakery',emoji:'🥐',veg:true,base:90,variants:{Regular:0,Butter:20},recipe:{'Flour':60,'Packaging':1}},
    {id:'p8',name:'Choco Lava Cake',cat:'Desserts',emoji:'🍫',veg:true,base:110,variants:{Regular:0},recipe:{'Cocoa':15,'Sugar':20,'Packaging':1}}
  ],
  ingredients:[
    {name:'Milk',qty:5000,unit:'ml',reorder:1000,costPer:0.06},
    {name:'Coffee Beans',qty:2000,unit:'g',reorder:400,costPer:1.2},
    {name:'Sugar',qty:3000,unit:'g',reorder:500,costPer:0.05},
    {name:'Tea Leaves',qty:800,unit:'g',reorder:200,costPer:0.8},
    {name:'Cup',qty:120,unit:'pc',reorder:30,costPer:4},
    {name:'Bread',qty:40,unit:'slice',reorder:12,costPer:6},
    {name:'Cheese',qty:600,unit:'g',reorder:150,costPer:0.55},
    {name:'Flour',qty:2500,unit:'g',reorder:600,costPer:0.06},
    {name:'Cocoa',qty:300,unit:'g',reorder:100,costPer:0.9},
    {name:'Packaging',qty:90,unit:'pc',reorder:25,costPer:6}
  ],
  tables:[{n:'T1',seats:2},{n:'T2',seats:4},{n:'T3',seats:4},{n:'T4',seats:6},{n:'T5',seats:2},{n:'T6',seats:8}],
  orders:[], payments:[], movements:[], customers:[
    {name:'Walk-in Guest',phone:'',points:0,visits:0,spent:0}
  ],
  suppliers:[{name:'Fresh Dairy Co.',phone:'+91 90000 11111',balance:0},{name:'BeanWorks Roasters',phone:'+91 90000 22222',balance:0}],
  purchases:[], expenses:[{label:'Milk delivery (sample day)',amount:850,date:'Today'}],
  staff:[{name:'Owner (You)',role:'Owner'},{name:'Priya',role:'Cashier'},{name:'Arjun',role:'Kitchen'},{name:'Ravi',role:'Waiter'}],
  branches:[{name:'Main Outlet — Sasaram',sales:0},{name:'Branch 2 — (add in Branches)',sales:0}],
  subRequests:[],
  auditLogs:[{action:'Workspace opened', when:'Session start'}],
  tickets:[]
};
var adminAuth=false, adminFails=0;
var adminHash='67a3196d2b8bdcd603652dc267ee272105265d494040d9481fb206ee6fd5a074'; // SHA-256 of the admin password — the password itself is never stored or shown in the page
function hashPw(s){ if(window.crypto&&crypto.subtle){ return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function(b){ return Array.prototype.map.call(new Uint8Array(b),function(x){return ('0'+x.toString(16)).slice(-2);}).join(''); }); } var h=0; for(var i=0;i<s.length;i++){ h=(h*31 + s.charCodeAt(i))|0; } return Promise.resolve('x'+h); }
var PROD_IMG={'p1':'assets/gallery-1.webp','p2':'assets/gallery-1.webp','p3':'assets/gallery-3.webp','p4':'assets/gallery-1.webp','p5':'assets/gallery-3.webp','p6':'assets/gallery-3.webp','p7':'assets/gallery-2.webp','p8':'assets/gallery-3.webp'};
var cart = []; // {pid, name, variant, price(paise), qty, note}
var posFilter='All', currentInvoice=null, lang='en';

function ing(name){ return state.ingredients.find(function(i){return i.name===name;}); }
function prodCost(p){ var c=0; for(var k in p.recipe){ var i=ing(k); if(i) c += p.recipe[k]*i.costPer; } return c; }
function tableStatus(n){ var o=state.orders.find(function(x){return x.table===n && ['New','Accepted','Preparing','Ready','Served'].indexOf(x.status)>=0;}); return o?o.status:null; }
function todaySales(){ return state.orders.filter(function(o){return o.status!=='Cancelled';}).reduce(function(s,o){return s+o.total;},0); }
function toast(msg){ var t=document.getElementById('toast'); t.textContent=msg; t.classList.add('show'); setTimeout(function(){t.classList.remove('show');},2600); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function upiString(amountPaise, ref){
  var b=state.biz;
  var s='upi://pay?pa='+encodeURIComponent(b.upi)+'&pn='+encodeURIComponent(b.upiName||b.name)+'&cu=INR';
  if(amountPaise) s+='&am='+(amountPaise/100).toFixed(2);
  if(ref) s+='&tn='+encodeURIComponent(ref);
  return s;
}
function menuUrl(table){ return 'https://cafeos.live/menu/cafe-culture' + (table?('?table='+encodeURIComponent(table)):''); }
function drawQR(canvas, text, size){
  if(!canvas||!text) return;
  if(window.QRCode){ QRCode.toCanvas(canvas, text, {width:size||220, margin:1, errorCorrectionLevel:'M', color:{dark:'#111111', light:'#ffffff'}}, function(){}); }
  else { var tries=0; var iv=setInterval(function(){ tries++; if(window.QRCode){ clearInterval(iv); QRCode.toCanvas(canvas, text, {width:size||220, margin:1, errorCorrectionLevel:'M', color:{dark:'#111111', light:'#ffffff'}}, function(){}); } else if(tries>20){ clearInterval(iv); var ctx=canvas.getContext('2d'); if(ctx){ ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.fillStyle='#111'; ctx.font='12px sans-serif'; ctx.textAlign='center'; ctx.fillText('QR loading… internet check karo', canvas.width/2, canvas.height/2); } } },250); }
}
function qrPNG(text, cb){ if(window.QRCode){ QRCode.toDataURL(text,{width:720,margin:2},function(e,url){ if(!e) cb(url); }); } }
function qrSVG(text, cb){ if(window.QRCode){ QRCode.toString(text,{type:'svg',margin:2},function(e,str){ if(!e) cb(str); }); } }
function download(url, name){ var a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove(); }
function downloadText(text, name, type){ var b=new Blob([text],{type:type||'text/plain'}); var u=URL.createObjectURL(b); download(u,name); setTimeout(function(){URL.revokeObjectURL(u);},800); }

/* ================= NAV ================= */
var MODULES=[
 ['overview','Overview','▦'],['pos','POS & Billing','🧾'],['orders','Orders','📋'],['kitchen','Kitchen Display','👨‍🍳'],
 ['tables','Table Management','🪑'],['menu','QR Menu (Customer)','📖'],['qr','QR Code Generator','▦'],
 ['products','Products & Categories','🍽'],['inventory','Inventory','📦'],['recipes','Recipe Costing','🧮'],
 ['suppliers','Suppliers','🚚'],['purchases','Purchases','🧾'],['customers','Customers','👥'],['loyalty','Loyalty Program','⭐'],
 ['staff','Staff Management','🧑‍💼'],['expenses','Expenses','💸'],['analytics','Analytics & Reports','📊'],
 ['ai','AI Cafe Assistant','🤖'],['branches','Branch Management','🏬'],['payments','Payment Management','💳'],
 ['subscription','Subscription','👑'],['settings','Settings','⚙'],['admin','Admin Panel','🛡']
];
var currentModule='overview';
function buildNav(){
  document.getElementById('sideNav').innerHTML = MODULES.map(function(m){
    return '<button class="navbtn'+(m[0]===currentModule?' on':'')+'" onclick="showModule(\''+m[0]+'\')"><span>'+m[2]+'</span>'+m[1]+'</button>';
  }).join('');
  document.querySelectorAll('#mobileBar button[data-mod]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-mod')===currentModule); });
  var mg=document.getElementById('moreGrid');
  if(mg) mg.innerHTML = MODULES.map(function(m){ return '<button class="btn" style="justify-content:flex-start" onclick="closeModal(\'moreModal\');showModule(\''+m[0]+'\')">'+m[2]+' '+m[1]+'</button>'; }).join('');
}
function openMore(){ buildNav(); document.getElementById('moreModal').classList.add('open'); }
function logAudit(action){ state.auditLogs.unshift({action:action, when:new Date().toLocaleString('en-IN')}); }
function openApp(mod){
  document.getElementById('landingView').style.display='none';
  document.getElementById('appView').style.display='block';
  showModule(mod||'overview'); window.scrollTo(0,0);
}
function backToSite(){
  document.getElementById('appView').style.display='none';
  document.getElementById('landingView').style.display='block'; window.scrollTo(0,0);
}
function choosePlan(name, price){
  state.plan={name:name, price:price, trialDay:1};
  state.subRequests.push({plan:name, amount:P(price), status:'Trial started — payment due at trial end', when:new Date().toLocaleString('en-IN')});
  openApp('subscription'); toast('7-day free trial started on the '+name+' plan. No payment is taken during the trial.');
}
function toggleLang(){
  lang = lang==='en'?'hi':'en';
  document.querySelectorAll('[data-en]').forEach(function(el){ el.textContent = el.getAttribute('data-'+lang); });
  document.getElementById('langBtn').textContent = lang==='en'?'EN / हिंदी':'हिंदी / EN';
}
function closeModal(id){ document.getElementById(id).classList.remove('open'); }
function animateCounters(scope){
  var els=(scope||document).querySelectorAll('.count-num');
  els.forEach(function(el){
    var target=parseFloat(el.getAttribute('data-count'))||0;
    var money=el.getAttribute('data-money')==='1';
    var start=null, dur=1100;
    function step(ts){ if(!start) start=ts; var p=Math.min(1,(ts-start)/dur); var eased=1-Math.pow(1-p,3); var val=target*eased;
      el.textContent= money ? ('₹'+val.toLocaleString('en-IN',{maximumFractionDigits: val%1?2:0, minimumFractionDigits:0})) : Math.round(val).toLocaleString('en-IN');
      if(p<1) requestAnimationFrame(step); else el.textContent= money ? fmt(Math.round(target*100)) : Math.round(target).toLocaleString('en-IN');
    }
    requestAnimationFrame(step);
  });
}
function forceReveal(){ document.querySelectorAll('.reveal').forEach(function(el){ el.classList.add('in'); el.style.opacity='1'; el.style.visibility='visible'; }); }
function initReveal(){
  var els=document.querySelectorAll('.reveal');
  if(!('IntersectionObserver' in window)){ forceReveal(); return; }
  var io=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }); },{threshold:.05,rootMargin:'0px 0px 8% 0px'});
  els.forEach(function(el){
    var r=el.getBoundingClientRect();
    if(r.top < window.innerHeight && r.bottom > 0){ el.classList.add('in'); } else { io.observe(el); }
  });
  setTimeout(forceReveal,1200);
  setTimeout(forceReveal,2500);
}
function copyText(txt){
  if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(function(){ toast('Copied! Ab kahin bhi paste karke bhej sakte ho.'); }); }
  else { var ta=document.createElement('textarea'); ta.value=txt; document.body.appendChild(ta); ta.select(); try{document.execCommand('copy'); toast('Copied!');}catch(e){ toast(txt); } ta.remove(); }
}
function drawCustomQR(){
  var t=(document.getElementById('customQrText')||{}).value||menuUrl('');
  var c=document.getElementById('qrCustom'); if(c) drawQR(c,t,220);
  var wa=document.getElementById('waCustom'); if(wa) wa.href='https://wa.me/?text='+encodeURIComponent('QR / Link: '+t);
}
function showModule(id){
  currentModule=id; buildNav();
  var M=document.getElementById('mainArea');
  var fn = RENDER[id] || RENDER.overview;
  M.innerHTML = fn();
  M.classList.remove('main-anim'); void M.offsetWidth; M.classList.add('main-anim');
  if(id==='qr'){ afterQR(); setTimeout(drawCustomQR,60); }
  if(id==='menu') afterMenu();
  setTimeout(function(){ animateCounters(M); },30);
  window.scrollTo(0,0);
}
function head(t, sub){ return '<h2>'+t+'</h2><p class="mut small" style="margin:0 0 14px">'+sub+'</p>'; }

/* ================= ORDER ENGINE ================= */
function calcTotals(lines, discountPct){
  var sub = lines.reduce(function(s,l){ return s + l.price*l.qty; },0);
  var disc = Math.round(sub*(discountPct||0)/100);
  var taxable = sub - disc;
  var tax = Math.round(taxable * state.biz.taxPct/100);
  var svc = Math.round(taxable * state.biz.servicePct/100);
  return { sub:sub, disc:disc, tax:tax, svc:svc, total: taxable+tax+svc };
}
function deductStock(order){
  if(order.stockDeducted) return;
  order.items.forEach(function(it){
    var p = state.products.find(function(x){return x.id===it.pid;});
    if(!p) return;
    for(var k in p.recipe){
      var need = p.recipe[k]*it.qty, i = ing(k);
      if(i){ i.qty = Math.max(0, i.qty-need); state.movements.unshift({item:k, change:-need, unit:i.unit, reason:'Order '+order.num, when:'Just now'}); }
    }
  });
  order.stockDeducted = true;
}
function createOrder(opts){
  var t = calcTotals(opts.items, opts.discountPct||0);
  var order = {
    id:'o'+Date.now(), num:'ORD-'+(state.seq.order++), inv:'INV-'+(state.seq.inv++),
    items:opts.items, type:opts.type||'Dine-in', table:opts.table||'', customer:opts.customer||'Walk-in Guest',
    status:'New', source:opts.source||'POS', discountPct:opts.discountPct||0,
    sub:t.sub, disc:t.disc, tax:t.tax, svc:t.svc, total:t.total,
    payments:[], payStatus:'Unpaid', stockDeducted:false, when:new Date()
  };
  state.orders.unshift(order);
  if(order.type==='Dine-in' && order.table){ /* table occupancy derived from order */ }
  return order;
}
function orderPaidPaise(o){ return o.payments.filter(function(p){return p.status!=='Failed';}).reduce(function(s,p){return s+p.amount;},0); }
function refreshPayStatus(o){
  var paid = orderPaidPaise(o);
  var verified = o.payments.filter(function(p){return p.status==='Verified';}).reduce(function(s,p){return s+p.amount;},0);
  if(paid<=0) o.payStatus='Unpaid';
  else if(verified>=o.total) o.payStatus='Paid';
  else if(paid>=o.total) o.payStatus='Paid — pending verification';
  else o.payStatus='Partially paid';
}
function completeOrder(id){
  var o = state.orders.find(function(x){return x.id===id;}); if(!o) return;
  o.status='Completed'; deductStock(o); logAudit('Order '+o.num+' completed — stock deducted');
  var c = state.customers.find(function(x){return x.name===o.customer;});
  if(c){ c.visits++; c.spent+=o.total; c.points += Math.floor(o.total/10000)*10; }
  toast('Order '+o.num+' completed. Stock deducted once, per recipe.');
  showModule(currentModule);
}
function setStatus(id, st){
  var o = state.orders.find(function(x){return x.id===id;}); if(!o) return;
  o.status=st; if(st==='Completed') deductStock(o);
  toast(o.num+' → '+st); showModule(currentModule);
}
function cancelOrder(id){
  var o = state.orders.find(function(x){return x.id===id;}); if(!o) return;
  o.status='Cancelled'; toast(o.num+' cancelled.'); showModule(currentModule);
}

/* ================= INVOICE ================= */
function openInvoice(id){
  currentInvoice = state.orders.find(function(x){return x.id===id;});
  if(!currentInvoice) return;
  renderInvoice(currentInvoice);
  document.getElementById('invoiceModal').classList.add('open');
  document.getElementById('invQrDl').onclick=function(){ qrPNG(upiString(currentInvoice.total, currentInvoice.num), function(u){ download(u,'bill-qr-'+currentInvoice.num+'.png'); }); };
}
function renderInvoice(o){
  var f = document.getElementById('invFormat').value;
  var box = document.getElementById('receiptBox');
  box.style.maxWidth = f==='58'?'250px':(f==='a4'?'640px':'330px'); box.style.margin='0 auto';
  var rows = o.items.map(function(it){ return '<div style="display:flex;justify-content:space-between"><span>'+esc(it.name)+(it.variant?' ('+esc(it.variant)+')':'')+' × '+it.qty+'</span><span>'+fmt(it.price*it.qty)+'</span></div>'; }).join('');
  var pays = o.payments.length? o.payments.map(function(p){ return '<div style="display:flex;justify-content:space-between"><span>'+p.method+'</span><span>'+fmt(p.amount)+' · '+p.status+'</span></div>'; }).join('') : '<div>Payment: '+o.payStatus+'</div>';
  if(f==='kot'){
    box.innerHTML = '<h4>KITCHEN TICKET</h4><div class="c">'+o.num+' · '+esc(o.type)+(o.table?' · Table '+esc(o.table):'')+'</div><hr>'+rows+'<hr><div class="c">Status: '+o.status+'</div>';
    return;
  }
  box.innerHTML =
    '<h4>'+esc(state.biz.name)+'</h4><div class="c">'+esc(state.biz.address)+'<br>'+esc(state.biz.phone)+(state.biz.gstin?'<br>GSTIN: '+esc(state.biz.gstin):'')+'</div><hr>'+
    '<div style="display:flex;justify-content:space-between"><span>'+o.inv+'</span><span>'+o.when.toLocaleString('en-IN')+'</span></div>'+
    '<div style="display:flex;justify-content:space-between"><span>Order '+o.num+'</span><span>'+esc(o.type)+(o.table?' · '+esc(o.table):'')+'</span></div><hr>'+
    rows+'<hr>'+
    '<div style="display:flex;justify-content:space-between"><span>Subtotal</span><span>'+fmt(o.sub)+'</span></div>'+
    (o.disc?'<div style="display:flex;justify-content:space-between"><span>Discount</span><span>−'+fmt(o.disc)+'</span></div>':'')+
    '<div style="display:flex;justify-content:space-between"><span>Tax ('+state.biz.taxPct+'%)</span><span>'+fmt(o.tax)+'</span></div>'+
    (o.svc?'<div style="display:flex;justify-content:space-between"><span>Service charge</span><span>'+fmt(o.svc)+'</span></div>':'')+
    '<div style="display:flex;justify-content:space-between;font-weight:700;font-size:14px"><span>TOTAL</span><span>'+fmt(o.total)+'</span></div><hr>'+
    pays+'<hr><div class="c">Scan to pay '+fmt(o.total)+' via UPI</div>'+
    '<div style="text-align:center;margin:8px 0"><canvas id="invQr" width="150" height="150" style="background:#fff"></canvas></div>'+
    '<div class="c">'+esc(state.biz.upi)+'<br>Ref: '+o.num+'<br>Thank you! Visit again.</div>';
  drawQR(document.getElementById('invQr'), upiString(o.total, o.num), 150);
}

/* ================= QR MODAL ================= */
function openQR(title, text){
  document.getElementById('qrModalTitle').textContent=title;
  document.getElementById('qrModalText').textContent=text;
  document.getElementById('qrModal').classList.add('open');
  drawQR(document.getElementById('qrBig'), text, 264);
  document.getElementById('qrDlPng').onclick=function(){ qrPNG(text,function(u){ download(u, title.replace(/\s+/g,'-')+'.png'); }); };
  document.getElementById('qrDlSvg').onclick=function(){ qrSVG(text,function(s){ downloadText(s, title.replace(/\s+/g,'-')+'.svg','image/svg+xml'); }); };
}

/* ================= RENDERERS ================= */
var RENDER = {
/* ---- Overview ---- */
overview: function(){
  var pend = state.orders.filter(function(o){return ['New','Accepted','Preparing'].indexOf(o.status)>=0;}).length;
  var low = state.ingredients.filter(function(i){return i.qty<=i.reorder;});
  var aov = state.orders.length? Math.round(todaySales()/state.orders.filter(function(o){return o.status!=='Cancelled';}).length):0;
  var cash = state.payments.filter(function(p){return p.method==='Cash';}).reduce(function(s,p){return s+p.amount;},0);
  var upi = state.payments.filter(function(p){return p.method==='UPI';}).reduce(function(s,p){return s+p.amount;},0);
  var pop = {};
  state.orders.forEach(function(o){ o.items.forEach(function(it){ pop[it.name]=(pop[it.name]||0)+it.qty; }); });
  var popRows = Object.keys(pop).sort(function(a,b){return pop[b]-pop[a];}).slice(0,5).map(function(k){
    var mx = Math.max.apply(null, Object.values(pop).concat([1]));
    return '<div class="bar-row"><span style="width:130px">'+esc(k)+'</span><div class="bar-track"><div class="bar-fill" style="width:'+Math.round(pop[k]/mx*100)+'%"></div></div><b>'+pop[k]+'</b></div>';
  }).join('') || '<p class="mut small">No sales yet — place your first POS order.</p>';
  var recent = state.orders.slice(0,5).map(function(o){ return '<tr><td class="mono">'+o.num+'</td><td>'+esc(o.type)+'</td><td>'+o.items.reduce(function(s,i){return s+i.qty;},0)+' items</td><td>'+fmt(o.total)+'</td><td><span class="tag '+(o.status==='Completed'?'green':o.status==='Cancelled'?'red':'amber')+'">'+o.status+'</span></td></tr>'; }).join('');
  return head('Overview','Live numbers from your orders, payments and stock in this session.')+
  '<div class="kpis">'+
    '<div class="glass kpi"><div class="l">TODAY\'S SALES</div><div class="v count-num" data-count="'+(todaySales()/100)+'" data-money="1">₹0</div></div>'+
    '<div class="glass kpi"><div class="l">TOTAL ORDERS</div><div class="v count-num" data-count="'+state.orders.filter(function(o){return o.status!=='Cancelled';}).length+'">0</div></div>'+
    '<div class="glass kpi"><div class="l">AVG ORDER VALUE</div><div class="v count-num" data-count="'+(aov/100)+'" data-money="1">₹0</div></div>'+
    '<div class="glass kpi"><div class="l">PENDING ORDERS</div><div class="v count-num" data-count="'+pend+'">0</div></div></div>'+
  '<div class="grid g2"><div class="glass panel"><h3>Popular products</h3>'+popRows+'</div>'+
  '<div class="glass panel"><h3>Payment summary</h3><p class="small">Cash collected: <b>'+fmt(cash)+'</b><br>UPI recorded: <b>'+fmt(upi)+'</b></p>'+
  (low.length? '<h3 style="margin-top:14px">⚠ Low stock</h3>'+low.map(function(i){return '<p class="small" style="margin:4px 0">'+esc(i.name)+' — '+i.qty+' '+esc(i.unit)+' left (reorder at '+i.reorder+')</p>';}).join('') : '<p class="small mut">No low-stock alerts. 👍</p>')+'</div></div>'+
  '<div class="glass panel"><h3>Recent transactions</h3>'+(recent? '<div class="tblwrap"><table><tr><th>Order</th><th>Type</th><th>Items</th><th>Total</th><th>Status</th></tr>'+recent+'</table></div>' : '<div class="empty">No orders yet. Open POS &amp; Billing to place the first one.</div>')+'</div>';
},
/* ---- POS ---- */
pos: function(){
  var cats=['All'].concat(state.categories);
  var prods = state.products.filter(function(p){ return posFilter==='All'||p.cat===posFilter; });
  var t = calcTotals(cart, parseFloat((document.getElementById('discInp')||{}).value)||0);
  return head('POS & Billing','Search, tap to add, configure tax in Settings. Money is calculated in paise.')+
  '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">'+cats.map(function(c){ return '<button class="chip'+(c===posFilter?' on':'')+'" onclick="posFilter=\''+c+'\';showModule(\'pos\')">'+c+'</button>'; }).join('')+'</div>'+
  '<div class="posgrid"><div class="prodgrid">'+
    prods.map(function(p){ return '<button class="glass prod" onclick="addToCart(\''+p.id+'\')"><img class="prodimg" src="'+(PROD_IMG[p.id]||'assets/gallery-1.webp')+'" alt="'+esc(p.name)+'" loading="lazy"><span class="em">'+p.emoji+'</span><b>'+esc(p.name)+'</b><span>'+(p.veg?'🟢 Veg':'🔴 Non-veg')+' · '+fmt(P(p.base))+'</span></button>'; }).join('')+
  '</div>'+
  '<div class="glass panel" style="margin:0"><h3>Current bill</h3>'+
    (cart.length? cart.map(function(l,i){ return '<div class="cartline"><span>'+esc(l.name)+' <span class="mut">('+esc(l.variant)+')</span><br><span class="mut">'+fmt(l.price)+' each</span></span><span><button class="qtybtn" onclick="chQty('+i+',-1)">−</button> <b>'+l.qty+'</b> <button class="qtybtn" onclick="chQty('+i+',1)">+</button><br><b>'+fmt(l.price*l.qty)+'</b></span></div>'; }).join('') : '<p class="mut small">Cart is empty. Tap a product to add it.</p>')+
    '<div class="rowflex" style="margin-top:12px"><div><label>Variant (last tapped item)</label><select id="varSel"><option>Regular</option><option>Large</option><option>Cheese</option><option>Butter</option></select></div>'+
    '<div><label>Discount %</label><input id="discInp" type="number" min="0" max="90" value="0" onchange="showModule(\'pos\')"></div></div>'+
    '<div class="rowflex" style="margin-top:10px"><div><label>Order type</label><select id="ordType"><option>Dine-in</option><option>Takeaway</option><option>Delivery</option></select></div>'+
    '<div><label>Table</label><select id="ordTable"><option value="">—</option>'+state.tables.map(function(tb){return '<option>'+tb.n+'</option>';}).join('')+'</select></div></div>'+
    '<div style="margin-top:12px"><div class="tot"><span>Subtotal</span><span>'+fmt(t.sub)+'</span></div>'+
    (t.disc?'<div class="tot"><span>Discount</span><span>−'+fmt(t.disc)+'</span></div>':'')+
    '<div class="tot"><span>Tax ('+state.biz.taxPct+'%)</span><span>'+fmt(t.tax)+'</span></div>'+
    (t.svc?'<div class="tot"><span>Service charge</span><span>'+fmt(t.svc)+'</span></div>':'')+
    '<div class="tot grand"><span>Total</span><span>'+fmt(t.total)+'</span></div></div>'+
    '<div class="rowflex" style="margin-top:12px"><div><label>Pay method 1</label><select id="payM1"><option>Cash</option><option>UPI</option><option>Card</option><option>Other</option></select></div>'+
    '<div><label>Amount 1 (₹, blank = full)</label><input id="payA1" type="number" min="0" placeholder="Full"></div></div>'+
    '<div class="rowflex" style="margin-top:8px"><div><label>Split: method 2 (optional)</label><select id="payM2"><option value="">—</option><option>Cash</option><option>UPI</option><option>Card</option></select></div>'+
    '<div><label>Amount 2 (₹)</label><input id="payA2" type="number" min="0"></div></div>'+
    '<p class="tiny mut">UPI payments are recorded as <b>Pending verification</b> — verify them later in Payments. Cash/card are recorded as received.</p>'+
    '<div class="rowflex"><button class="btn red" onclick="placeOrder()">Place Order → Kitchen</button><button class="btn" onclick="cart=[];toast(\'Cart cleared / order held in memory cleared.\');showModule(\'pos\')">Clear</button></div>'+
  '</div></div>';
},
/* ---- Orders ---- */
orders: function(){
  if(!state.orders.length) return head('Orders','Every order from POS and QR menu lands here.')+'<div class="empty">No orders yet.</div>';
  return head('Orders','Search, track status, record payments, print invoices with dynamic bill QR.')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Order</th><th>Source</th><th>Type / Table</th><th>Items</th><th>Total</th><th>Status</th><th>Payment</th><th>Actions</th></tr>'+
  state.orders.map(function(o){ return '<tr><td class="mono">'+o.num+'<br><span class="tiny mut">'+o.inv+'</span></td><td>'+o.source+'</td><td>'+esc(o.type)+(o.table?' · '+esc(o.table):'')+'</td><td>'+o.items.map(function(i){return esc(i.name)+' ×'+i.qty;}).join(', ')+'</td><td><b>'+fmt(o.total)+'</b></td><td><span class="tag '+(o.status==='Completed'?'green':o.status==='Cancelled'?'red':'amber')+'">'+o.status+'</span></td><td><span class="tag '+(o.payStatus==='Paid'?'green':o.payStatus==='Unpaid'?'grey':'amber')+'">'+o.payStatus+'</span></td>'+
  '<td style="white-space:nowrap"><button class="btn sm" onclick="openInvoice(\''+o.id+'\')">Invoice + QR</button> '+(o.status!=='Completed'&&o.status!=='Cancelled'?'<button class="btn sm red" onclick="completeOrder(\''+o.id+'\')">Complete</button> <button class="btn sm" onclick="cancelOrder(\''+o.id+'\')">Cancel</button>':'')+'</td></tr>'; }).join('')+
  '</table></div></div>';
},
/* ---- Kitchen ---- */
kitchen: function(){
  var act = state.orders.filter(function(o){return ['New','Accepted','Preparing','Ready'].indexOf(o.status)>=0;});
  if(!act.length) return head('Kitchen Display','Live order cards for the kitchen team.')+'<div class="empty">No active kitchen orders. New POS / menu orders appear here instantly.</div>';
  var nxt={'New':'Accepted','Accepted':'Preparing','Preparing':'Ready','Ready':'Served'};
  var lbl={'New':'Accept','Accepted':'Start Preparing','Preparing':'Mark Ready','Ready':'Serve'};
  return head('Kitchen Display','Accept → Preparing → Ready → Served. Timers show order age.')+
  '<div class="kds">'+act.map(function(o){ var mins=Math.max(0,Math.round((Date.now()-o.when.getTime())/60000));
    return '<div class="glass kcard"><div style="display:flex;justify-content:space-between"><b class="mono">'+o.num+'</b><span class="tag amber">'+o.status+'</span></div>'+
    '<p class="tiny mut" style="margin:4px 0">'+esc(o.type)+(o.table?' · Table '+esc(o.table):'')+' · '+mins+' min ago · Station: '+(o.items[0]&&o.items[0].cat==='Bakery'?'Bakery':'Main Kitchen / Coffee')+'</p><ul>'+
    o.items.map(function(i){return '<li>'+esc(i.name)+(i.variant?' ('+esc(i.variant)+')':'')+' × '+i.qty+'</li>';}).join('')+'</ul>'+
    '<button class="btn red sm" style="width:100%" onclick="setStatus(\''+o.id+'\',\''+nxt[o.status]+'\')">'+lbl[o.status]+'</button></div>'; }).join('')+'</div>';
},
/* ---- Tables ---- */
tables: function(){
  return head('Tables & Reservations','Live table status from open orders. Each table has its own QR for the digital menu.')+
  '<div class="tgrid">'+state.tables.map(function(tb){ var st=tableStatus(tb.n);
    return '<div class="glass tcard"><b>'+tb.n+'</b><span class="tiny mut">'+tb.seats+' seats</span><br><span class="tag '+(st?'amber':'green')+'" style="margin:8px 0;display:inline-block">'+(st?('Occupied · '+st):'Available')+'</span><br><button class="btn sm" onclick="openQR(\'Table '+tb.n+' QR\', menuUrl(\''+tb.n+'\'))">View QR</button> <button class="btn sm" onclick="showModule(\'menu\');setMenuTable(\''+tb.n+'\')">Open Menu</button></div>'; }).join('')+'</div>'+
  '<div class="glass panel" style="margin-top:14px"><h3>Add a table</h3><div class="rowflex"><div><label>Table name</label><input id="ntName" placeholder="T7"></div><div><label>Seats</label><input id="ntSeats" type="number" value="4"></div><button class="btn red" onclick="addTable()">Add Table</button></div></div>';
},
/* ---- Public menu ---- */
menu: function(){
  return head('Digital Menu — '+state.biz.name,'This is what guests see after scanning a table or menu QR. Orders go straight to the kitchen.')+
  '<div class="rowflex" style="margin-bottom:12px;max-width:560px"><div><label>Ordering for</label><select id="menuTable"><option value="">Takeaway</option>'+state.tables.map(function(t){return '<option value="'+t.n+'">Table '+t.n+'</option>';}).join('')+'</select></div>'+
  '<div><label>Your name (optional)</label><input id="menuCust" placeholder="Guest"></div></div>'+
  '<div class="prodgrid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">'+
  state.products.map(function(p){ return '<div class="glass prod" style="cursor:default"><img class="menuimg" src="'+(PROD_IMG[p.id]||'assets/gallery-1.webp')+'" alt="'+esc(p.name)+'" loading="lazy"><span class="em">'+p.emoji+'</span><b>'+esc(p.name)+'</b><span>'+(p.veg?'🟢 Veg':'🔴 Non-veg')+' · '+esc(p.cat)+'<br><b style="color:#fff">'+fmt(P(p.base))+'</b></span><br><button class="btn sm red" style="margin-top:8px" onclick="menuAdd(\''+p.id+'\')">Add +</button></div>'; }).join('')+'</div>'+
  '<div class="glass panel" style="margin-top:14px"><h3>Your order <span class="mut" id="menuCartInfo"></span></h3><div id="menuCart"></div>'+
  '<button class="btn red" onclick="menuPlace()">Place Order → Kitchen</button></div>';
},
/* ---- QR Center ---- */
qr: function(){
  return head('QR Code Generator','Real QR codes: dynamic bill QR, menu QR, table QRs and UPI payment QR — with PNG / SVG download and print cards.')+
  '<div class="grid g2">'+
  '<div class="glass panel"><h3>💳 Dynamic Bill QR (UPI)</h3><p class="small mut">Built from the live bill amount + order reference. Regenerates whenever the amount changes. Payment stays “Pending verification” until you confirm it in your bank app.</p>'+
  '<div class="rowflex"><div><label>Amount (₹)</label><input id="qrAmt" type="number" value="399" oninput="afterQR()"></div><div><label>Reference</label><input id="qrRef" value="ORD-1001" oninput="afterQR()"></div></div>'+
  '<div style="text-align:center;margin:14px 0"><span class="qrbox"><canvas id="qrBill" width="200" height="200"></canvas></span><p class="tiny mut mono" id="qrBillTxt" style="word-break:break-all"></p></div>'+
  '<div class="rowflex"><button class="btn red" onclick="dlQR(\'qrBill\',upiString(P(parseFloat(document.getElementById(\'qrAmt\').value)||0),document.getElementById(\'qrRef\').value),\'bill-qr\')">⬇ PNG</button><button class="btn" onclick="svgQR(upiString(P(parseFloat(document.getElementById(\'qrAmt\').value)||0),document.getElementById(\'qrRef\').value),\'bill-qr\')">⬇ SVG</button><button class="btn" onclick="copyText(upiString(P(parseFloat(document.getElementById(\'qrAmt\').value)||0),document.getElementById(\'qrRef\').value))">📋 Copy UPI Link</button></div></div>'+
  '<div class="glass panel"><h3>📖 Digital Menu QR</h3><p class="small mut">One QR for your public menu. Menu content can change — the QR destination stays the same.</p>'+
  '<div style="text-align:center;margin:14px 0"><span class="qrbox"><canvas id="qrMenu" width="200" height="200"></canvas></span><p class="tiny mut mono">'+menuUrl('')+'</p></div>'+
  '<div class="rowflex"><button class="btn red" onclick="dlQR(\'qrMenu\',menuUrl(\'\'),\'menu-qr\')">⬇ PNG</button><button class="btn" onclick="svgQR(menuUrl(\'\'),\'menu-qr\')">⬇ SVG</button><button class="btn" onclick="showModule(\'menu\')">Preview Menu</button></div></div></div>'+
  '<div class="glass panel"><h3>🪑 Table QR Codes</h3><p class="small mut">A unique QR per table — the table is auto-selected when a guest orders. Download individually, in bulk, or print table cards.</p>'+
  '<div class="tgrid">'+state.tables.map(function(tb){ return '<div class="tcard glass"><b>'+tb.n+'</b><br><span class="qrbox" style="padding:8px;margin:8px 0"><canvas class="tqr" data-t="'+tb.n+'" width="110" height="110"></canvas></span><br><button class="btn sm" onclick="dlTableQR(\''+tb.n+'\')">⬇ PNG</button> <button class="btn sm" onclick="openQR(\'Table '+tb.n+'\',menuUrl(\''+tb.n+'\'))">Enlarge</button></div>'; }).join('')+'</div>'+
  '<div class="rowflex" style="margin-top:14px"><button class="btn red" onclick="bulkTableQR()">⬇ Bulk Download All Table QRs</button><button class="btn" onclick="showModule(\'menu\')">Preview Guest Menu</button></div></div>'+
  '<div class="glass panel"><h3>🎨 QR Designer</h3><div class="rowflex"><div><label>Brand name on cards</label><input id="dBrand" value="'+esc(state.biz.name)+'"></div><div><label>QR size (px)</label><select id="dSize"><option>200</option><option selected>300</option><option>512</option></select></div><div><label>Frame colour</label><select id="dColor"><option value="#F12B3D">CafeOS Red</option><option value="#111111">Black</option><option value="#9B6245">Coffee</option></select></div></div><p class="tiny mut" style="margin-top:8px">Designer settings apply to downloads and printed table cards from this center.</p></div>'+
  '<div class="glass panel"><h3>✨ Custom QR Generator — Any Link / Text / UPI</h3><p class="small mut">Koi bhi link, text, number ya UPI ID daalo — live QR turant banta hai. Copy karke ya WhatsApp par bhej sakte ho.</p><div class="rowflex"><div style="flex:3"><label>Text / Link / UPI ID</label><input id="customQrText" value="'+menuUrl('')+'" oninput="drawCustomQR()"></div><button class="btn red" onclick="drawCustomQR();toast(\'Custom QR ready!\')">Generate QR</button></div><div style="text-align:center;margin:16px 0"><span class="qrbox"><canvas id="qrCustom" width="220" height="220"></canvas></span></div><div class="rowflex"><button class="btn red" onclick="qrPNG(document.getElementById(\'customQrText\').value,function(u){download(u,\'custom-qr.png\')})">⬇ Download PNG</button><button class="btn" onclick="copyText(document.getElementById(\'customQrText\').value)">📋 Copy Link / Text</button><a class="btn" id="waCustom" target="_blank" rel="noopener" href="#">💬 Send on WhatsApp</a><button class="btn" onclick="copyText(menuUrl(\'\'))">📋 Copy Menu Link</button><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent('☕ '+state.biz.name+' — Digital Menu: '+menuUrl(''))+'">💬 WhatsApp Menu Link</a></div></div>';
},
/* ---- Products ---- */
products: function(){
  return head('Products & Categories','Your menu catalog. Variants and recipes power POS pricing and stock deduction.')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Item</th><th>Category</th><th>Type</th><th>Base price</th><th>Variants</th><th>Recipe cost</th><th>Gross contribution</th></tr>'+
  state.products.map(function(p){ var c=prodCost(p); return '<tr><td>'+p.emoji+' <b>'+esc(p.name)+'</b></td><td>'+esc(p.cat)+'</td><td>'+(p.veg?'🟢 Veg':'🔴 Non-veg')+'</td><td>'+fmt(P(p.base))+'</td><td class="small mut">'+Object.keys(p.variants).map(function(v){return v+(p.variants[v]?(' +'+fmt(P(p.variants[v]))):'');}).join(', ')+'</td><td>'+fmt(P(c))+'</td><td>'+fmt(P(p.base)-P(c))+' ('+Math.round((1-c/p.base)*100)+'%)</td></tr>'; }).join('')+'</table></div>'+
  '<p class="tiny mut">Gross contribution = selling price − direct ingredient cost. It is not net profit.</p></div>'+
  '<div class="glass panel"><h3>Add product</h3><div class="rowflex"><div><label>Name</label><input id="npName" placeholder="Filter Coffee"></div><div><label>Category</label><select id="npCat">'+state.categories.map(function(c){return '<option>'+c+'</option>';}).join('')+'</select></div><div><label>Base price (₹)</label><input id="npPrice" type="number" value="100"></div><div><label>Type</label><select id="npVeg"><option value="1">Veg</option><option value="0">Non-veg</option></select></div><button class="btn red" onclick="addProduct()">Add</button></div></div>';
},
/* ---- Inventory ---- */
inventory: function(){
  return head('Inventory','Live stock. Completed orders deduct recipe ingredients exactly once; every movement is logged.')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Ingredient</th><th>Stock</th><th>Reorder level</th><th>Cost / unit</th><th>Status</th><th>Adjust</th></tr>'+
  state.ingredients.map(function(i,ix){ var low=i.qty<=i.reorder; return '<tr><td><b>'+esc(i.name)+'</b></td><td>'+i.qty+' '+esc(i.unit)+'</td><td>'+i.reorder+' '+esc(i.unit)+'</td><td>'+fmt(P(i.costPer))+'</td><td><span class="tag '+(low?'red':'green')+'">'+(low?'LOW STOCK':'In stock')+'</span></td><td><button class="btn sm" onclick="adjStock('+ix+',100)">+100</button> <button class="btn sm" onclick="adjStock('+ix+',-50)">−50</button></td></tr>'; }).join('')+'</table></div></div>'+
  '<div class="glass panel"><h3>Stock movements</h3>'+(state.movements.length? '<div class="tblwrap"><table><tr><th>Item</th><th>Change</th><th>Reason</th><th>When</th></tr>'+state.movements.slice(0,12).map(function(m){return '<tr><td>'+esc(m.item)+'</td><td>'+(m.change>0?'+':'')+m.change+' '+esc(m.unit)+'</td><td>'+esc(m.reason)+'</td><td>'+esc(m.when)+'</td></tr>';}).join('')+'</table></div>' : '<div class="empty">No movements yet. Complete a POS order to see recipe deduction here.</div>')+'</div>';
},
/* ---- Recipes ---- */
recipes: function(){
  return head('Recipe Costing','Ingredients per item, direct cost and gross contribution at the Regular price.')+
  '<div class="grid g2">'+state.products.map(function(p){ var c=prodCost(p);
    return '<div class="glass panel" style="margin:0"><h3>'+p.emoji+' '+esc(p.name)+' — '+fmt(P(p.base))+'</h3>'+
    Object.keys(p.recipe).map(function(k){ var i=ing(k); return '<div class="tot"><span>'+esc(k)+' × '+p.recipe[k]+' '+(i?esc(i.unit):'')+'</span><span>'+(i?fmt(P(p.recipe[k]*i.costPer)):'—')+'</span></div>'; }).join('')+
    '<div class="tot grand"><span>Direct cost '+fmt(P(c))+' · Contribution</span><span>'+fmt(P(p.base)-P(c))+'</span></div></div>'; }).join('')+'</div>'+
  '<p class="tiny mut" style="margin-top:10px">Gross contribution excludes rent, staff and overheads — it is not net profit.</p>';
},
/* ---- Suppliers / Purchases ---- */
suppliers: function(){
  return head('Suppliers','Supplier profiles and outstanding balances.')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Supplier</th><th>Phone</th><th>Balance payable</th></tr>'+state.suppliers.map(function(s){return '<tr><td><b>'+esc(s.name)+'</b></td><td>'+esc(s.phone)+'</td><td>'+fmt(s.balance)+'</td></tr>';}).join('')+'</table></div>'+
  '<div class="rowflex" style="margin-top:12px"><div><label>Supplier name</label><input id="nsName"></div><div><label>Phone</label><input id="nsPhone"></div><button class="btn red" onclick="addSupplier()">Add Supplier</button></div></div>';
},
purchases: function(){
  return head('Purchases','Receiving stock through a purchase adds it to inventory and logs the movement.')+
  '<div class="glass panel"><div class="rowflex"><div><label>Ingredient</label><select id="puIng">'+state.ingredients.map(function(i){return '<option>'+esc(i.name)+'</option>';}).join('')+'</select></div><div><label>Quantity</label><input id="puQty" type="number" value="500"></div><div><label>Supplier</label><select id="puSup">'+state.suppliers.map(function(s){return '<option>'+esc(s.name)+'</option>';}).join('')+'</select></div><button class="btn red" onclick="addPurchase()">Receive Stock</button></div></div>'+
  '<div class="glass panel"><h3>Purchase history</h3>'+(state.purchases.length? '<div class="tblwrap"><table><tr><th>Ingredient</th><th>Qty</th><th>Supplier</th><th>Cost</th></tr>'+state.purchases.map(function(p){return '<tr><td>'+esc(p.ing)+'</td><td>'+p.qty+'</td><td>'+esc(p.sup)+'</td><td>'+fmt(p.cost)+'</td></tr>';}).join('')+'</table></div>' : '<div class="empty">No purchases recorded yet.</div>')+'</div>';
},
/* ---- Customers / Loyalty ---- */
customers: function(){
  return head('Customers','Profiles built from completed orders: visits, spend and loyalty points.')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Customer</th><th>Phone</th><th>Visits</th><th>Total spent</th><th>Loyalty points</th></tr>'+state.customers.map(function(c){return '<tr><td><b>'+esc(c.name)+'</b></td><td>'+esc(c.phone||'—')+'</td><td>'+c.visits+'</td><td>'+fmt(c.spent)+'</td><td>⭐ '+c.points+'</td></tr>';}).join('')+'</table></div>'+
  '<div class="rowflex" style="margin-top:12px"><div><label>Name</label><input id="ncName"></div><div><label>Phone</label><input id="ncPhone"></div><button class="btn red" onclick="addCustomer()">Add Customer</button></div>'+
  '<p class="tiny mut" style="margin-top:8px">Marketing messages are only sent with customer consent.</p></div>';
},
loyalty: function(){
  return head('Loyalty Program','Earn 10 points per ₹100 spent on completed orders. Points appear on customer profiles automatically.')+
  '<div class="grid g3"><div class="glass panel" style="margin:0"><h3>🥉 Bronze</h3><p class="small mut">0–199 points · Welcome offers</p></div><div class="glass panel" style="margin:0"><h3>🥈 Silver</h3><p class="small mut">200–499 points · Free add-on Fridays</p></div><div class="glass panel" style="margin:0"><h3>🥇 Gold</h3><p class="small mut">500+ points · Birthday treat + priority</p></div></div>'+
  '<div class="glass panel" style="margin-top:14px"><h3>Top members</h3>'+(state.customers.filter(function(c){return c.points>0;}).length? state.customers.filter(function(c){return c.points>0;}).map(function(c){return '<div class="tot"><span>'+esc(c.name)+'</span><span>⭐ '+c.points+'</span></div>';}).join('') : '<div class="empty">No points earned yet — complete an order to award points.</div>')+'</div>';
},
/* ---- Staff ---- */
staff: function(){
  return head('Staff Management','Roles: Owner (full), Manager, Cashier (POS), Waiter (tables/orders), Kitchen (KDS only).')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Name</th><th>Role</th><th>Access</th></tr>'+state.staff.map(function(s){return '<tr><td><b>'+esc(s.name)+'</b></td><td>'+esc(s.role)+'</td><td class="small mut">'+({Owner:'Everything',Manager:'Operations',Cashier:'POS & payments',Waiter:'Tables & orders',Kitchen:'Kitchen display'})[s.role]+'</td></tr>';}).join('')+'</table></div>'+
  '<div class="rowflex" style="margin-top:12px"><div><label>Name</label><input id="nstName"></div><div><label>Role</label><select id="nstRole"><option>Manager</option><option>Cashier</option><option>Waiter</option><option>Kitchen</option></select></div><button class="btn red" onclick="addStaff()">Add Staff</button></div></div>';
},
/* ---- Expenses ---- */
expenses: function(){
  var tot = state.expenses.reduce(function(s,e){return s+P(e.amount);},0);
  return head('Expenses','Day-to-day cafe expenses. Total this session: '+fmt(tot))+
  '<div class="glass panel"><div class="rowflex"><div><label>Label</label><input id="exLabel" placeholder="Gas refill"></div><div><label>Amount (₹)</label><input id="exAmt" type="number" value="200"></div><button class="btn red" onclick="addExpense()">Add Expense</button></div>'+
  '<div class="tblwrap" style="margin-top:12px"><table><tr><th>Label</th><th>Amount</th><th>When</th></tr>'+state.expenses.map(function(e){return '<tr><td>'+esc(e.label)+'</td><td>'+fmt(P(e.amount))+'</td><td>'+esc(e.date)+'</td></tr>';}).join('')+'</table></div></div>';
},
/* ---- Analytics ---- */
analytics: function(){
  var byProd={}; state.orders.filter(function(o){return o.status!=='Cancelled';}).forEach(function(o){ o.items.forEach(function(it){ byProd[it.name]=(byProd[it.name]||0)+it.price*it.qty; }); });
  var mx=Math.max.apply(null,Object.values(byProd).concat([1]));
  var rows=Object.keys(byProd).sort(function(a,b){return byProd[b]-byProd[a];}).map(function(k){ return '<div class="bar-row"><span style="width:140px">'+esc(k)+'</span><div class="bar-track"><div class="bar-fill" style="width:'+Math.round(byProd[k]/mx*100)+'%"></div></div><b>'+fmt(byProd[k])+'</b></div>'; }).join('') || '<p class="mut small">No sales data yet.</p>';
  var methods={}; state.payments.forEach(function(p){ methods[p.method]=(methods[p.method]||0)+p.amount; });
  var mrows=Object.keys(methods).map(function(k){return '<div class="tot"><span>'+k+'</span><span>'+fmt(methods[k])+'</span></div>';}).join('') || '<p class="mut small">No payments recorded yet.</p>';
  var taxTot=state.orders.filter(function(o){return o.status!=='Cancelled';}).reduce(function(s,o){return s+o.tax;},0);
  var expTot=state.expenses.reduce(function(s,e){return s+P(e.amount);},0);
  return head('Analytics & Reports','Built only from your real orders, payments and expenses in this session.')+
  '<div class="kpis"><div class="glass kpi"><div class="l">REVENUE</div><div class="v count-num" data-count="'+(todaySales()/100)+'" data-money="1">₹0</div></div><div class="glass kpi"><div class="l">TAX COLLECTED</div><div class="v count-num" data-count="'+(taxTot/100)+'" data-money="1">₹0</div></div><div class="glass kpi"><div class="l">EXPENSES</div><div class="v count-num" data-count="'+(expTot/100)+'" data-money="1">₹0</div></div><div class="glass kpi"><div class="l">REVENUE − EXPENSES</div><div class="v count-num" data-count="'+((todaySales()-expTot)/100)+'" data-money="1">₹0</div></div></div>'+
  '<div class="grid g2"><div class="glass panel"><h3>Product-wise sales</h3>'+rows+'</div><div class="glass panel"><h3>Payment-method breakdown</h3>'+mrows+'<button class="btn" style="margin-top:12px" onclick="exportCSV()">⬇ Export Sales CSV</button></div></div>'+
  '<p class="tiny mut">“Revenue − expenses” is a simple session estimate, not audited net profit.</p>';
},
/* ---- AI Assistant ---- */
ai: function(){
  return head('AI Cafe Assistant','Answers are computed from your live workspace data — never invented.')+
  '<div class="glass panel"><div id="aiLog" style="display:grid;gap:10px;margin-bottom:14px"><div class="glass" style="padding:12px 14px">👋 Ask me: “How much did I sell today?”, “Which product sold the most?”, “What is running low?”, “How many orders are pending?”</div></div>'+
  '<div class="rowflex"><div style="flex:3"><label>Your question</label><input id="aiQ" placeholder="How much did I sell today?" onkeydown="if(event.key===\'Enter\')askAI()"></div><button class="btn red" onclick="askAI()">Ask</button></div></div>';
},
/* ---- Branches ---- */
branches: function(){
  return head('Branch Management','Branch-wise view of your outlets. Records stay inside your one business workspace.')+
  '<div class="grid g2">'+state.branches.map(function(b){ return '<div class="glass panel" style="margin:0"><h3>🏬 '+esc(b.name)+'</h3><p class="small mut">Sales are tracked centrally in this static edition; the main outlet holds all live orders.</p><div class="tot"><span>Orders today</span><span>'+state.orders.length+'</span></div><div class="tot"><span>Sales</span><span>'+fmt(todaySales())+'</span></div></div>'; }).join('')+'</div>';
},
/* ---- Payments ---- */
payments: function(){
  if(!state.payments.length) return head('Payment Management','Every recorded payment with method, status and reference.')+'<div class="empty">No payments recorded yet. Place a POS order to record one.</div>';
  return head('Payment Management','UPI stays “Pending verification” until you confirm it in your bank app and mark it verified here.')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Order</th><th>Method</th><th>Amount</th><th>Status</th><th>Reference</th><th></th></tr>'+
  state.payments.map(function(p,ix){ return '<tr><td class="mono">'+p.order+'</td><td>'+p.method+'</td><td>'+fmt(p.amount)+'</td><td><span class="tag '+(p.status==='Verified'?'green':'amber')+'">'+p.status+'</span></td><td class="tiny mut">'+esc(p.ref||'—')+'</td><td>'+(p.status!=='Verified'?'<button class="btn sm red" onclick="verifyPayment('+ix+')">Mark Verified ✓</button>':'')+'</td></tr>'; }).join('')+'</table></div></div>';
},
/* ---- Subscription ---- */
subscription: function(){
  return head('Subscription','7-day free trial · Monthly plans. A plan activates only after a verified payment — never on a button click alone.')+
  '<div class="glass panel"><div class="tot"><span>Current plan</span><b>'+state.plan.name+' — '+fmt(P(state.plan.price))+'/month</b></div><div class="tot"><span>Trial</span><span>Day '+state.plan.trialDay+' of 7</span></div><div class="tot"><span>Status</span><span class="tag green">Trial active</span></div></div>'+
  '<div class="grid g3">'+[['Starter',299,'1 outlet · 2 staff · POS · QR menu · basic reports'],['Growth',699,'1 outlet · 8 staff · KDS · recipe costing · loyalty · advanced analytics'],['Enterprise',1499,'3 outlets · 25 staff · multi-branch · priority support']].map(function(pl){ return '<div class="glass price" style="padding:20px"><h3>'+pl[0].toUpperCase()+'</h3><div class="amt" style="font-size:30px">₹'+pl[1].toLocaleString('en-IN')+'<span class="small mut">/mo</span></div><p class="small mut">'+pl[2]+'</p><button class="btn '+(state.plan.name===pl[0]?'':'red')+'" style="width:100%" onclick="requestPlan(\''+pl[0]+'\','+pl[1]+')">'+(state.plan.name===pl[0]?'Current plan':'Request '+pl[0])+'</button></div>'; }).join('')+'</div>'+
  '<div class="glass panel" style="margin-top:14px"><h3>Payment &amp; request history</h3>'+(state.subRequests.length? state.subRequests.map(function(r){return '<div class="tot"><span>'+esc(r.plan)+' — '+esc(r.when)+'</span><span class="tag amber">'+esc(r.status)+'</span></div>';}).join('') : '<p class="mut small">No requests yet.</p>')+
  '<p class="tiny mut" style="margin-top:8px">Razorpay is not connected in this static edition. To go live, a Razorpay Key ID + webhook must be configured on a server — secret keys never belong in a web page.</p></div>';
},
/* ---- Settings ---- */
settings: function(){
  var b=state.biz;
  return head('Settings','Cafe profile, UPI and tax. These values drive bills, QR codes and POS totals everywhere.')+
  '<div class="glass panel"><div class="grid g2">'+
  '<div><label>Cafe name</label><input id="sName" value="'+esc(b.name)+'"></div>'+
  '<div><label>Phone</label><input id="sPhone" value="'+esc(b.phone)+'"></div>'+
  '<div><label>Address</label><input id="sAddr" value="'+esc(b.address)+'"></div>'+
  '<div><label>GSTIN</label><input id="sGst" value="'+esc(b.gstin)+'"></div>'+
  '<div><label>UPI ID (VPA)</label><input id="sUpi" value="'+esc(b.upi)+'"></div>'+
  '<div><label>UPI payee name</label><input id="sUpiName" value="'+esc(b.upiName)+'"></div>'+
  '<div><label>Tax %</label><input id="sTax" type="number" value="'+b.taxPct+'"></div>'+
  '<div><label>Service charge %</label><input id="sSvc" type="number" value="'+b.servicePct+'"></div></div>'+
  '<button class="btn red" style="margin-top:14px" onclick="saveSettings()">Save Settings</button>'+
  '<p class="tiny mut" style="margin-top:10px">Static edition note: settings apply for this browser session only and reset on refresh.</p></div>'+
  '<div class="glass panel"><h3>🔐 Admin Password</h3><p class="small mut">Admin Panel ka password yahan se change karo. Naya password is session ke liye turant active ho jayega.</p>'+
  '<div class="rowflex"><div><label>Current password</label><input id="pwCur" type="password" autocomplete="current-password" placeholder="••••••••"></div>'+
  '<div><label>New password (min 6 characters)</label><input id="pwNew" type="password" autocomplete="new-password" placeholder="••••••••"></div>'+
  '<button class="btn red" onclick="changeAdminPass()">Change Password</button></div>'+
  '<p class="tiny mut" style="margin-top:8px">Password screen par kahin display nahi hota. Static edition mein password sirf is browser session mein check hota hai — real multi-user security ke liye password server par hona chahiye.</p></div>';
},
/* ---- Admin Panel (password protected) ---- */
admin: function(){
  if(!adminAuth){
    return head('Admin Panel','Platform administration — password protected.')+
    '<div class="glass lockwrap" id="lockCard"><div class="lockic">🛡</div><h3 style="margin:0 0 6px">Admin Login</h3>'+
    '<p class="small mut" style="margin:0 0 16px">Ye area sirf platform admin ke liye hai. Apna admin password daalo.</p>'+
    '<div class="pwrow"><input id="adminPw" type="password" autocomplete="current-password" placeholder="Admin password" onkeydown="if(event.key===\'Enter\')tryAdminLogin()"><button class="btn" id="pwEye" onclick="togglePwEye()">👁</button></div>'+
    '<p class="tiny" id="adminErr" style="color:#ff8291;min-height:16px;margin:8px 0 0"></p>'+
    '<button class="btn red" style="width:100%;margin-top:10px" onclick="tryAdminLogin()">Unlock Admin Panel →</button>'+
    '<p class="tiny mut" style="margin-top:12px">Password bhool gaye? Settings → Admin Password se change kar sakte ho (current password chahiye hoga).</p></div>';
  }
  var pendUpi = state.payments.filter(function(p){return p.status!=='Verified';}).length;
  var low = state.ingredients.filter(function(i){return i.qty<=i.reorder;}).length;
  var expSub = state.subRequests.length;
  return head('Admin Panel','Platform control room — businesses, subscriptions, payments, plans, support & audit logs.')+
  '<div class="kpis">'+
    '<div class="glass adminstat"><div class="l">TOTAL REVENUE (SESSION)</div><div class="v count-num" data-count="'+(todaySales()/100)+'" data-money="1">₹0</div></div>'+
    '<div class="glass adminstat"><div class="l">TOTAL ORDERS</div><div class="v count-num" data-count="'+state.orders.length+'">0</div></div>'+
    '<div class="glass adminstat"><div class="l">UPI PENDING VERIFICATION</div><div class="v count-num" data-count="'+pendUpi+'">0</div></div>'+
    '<div class="glass adminstat"><div class="l">LOW-STOCK ALERTS</div><div class="v count-num" data-count="'+low+'">0</div></div></div>'+
  '<div class="grid g2"><div class="glass panel"><h3>🏢 Business & Subscription</h3>'+
  '<div class="tot"><span>Business</span><b>'+esc(state.biz.name)+'</b></div>'+
  '<div class="tot"><span>UPI ID on bills</span><span class="mono small">'+esc(state.biz.upi)+'</span></div>'+
  '<div class="tot"><span>Current plan</span><b>'+state.plan.name+' — '+fmt(P(state.plan.price))+'/month</b></div>'+
  '<div class="tot"><span>Trial</span><span>Day '+state.plan.trialDay+' of 7 · <span class="tag green">Active</span></span></div>'+
  '<div class="tot"><span>Subscription requests</span><span>'+expSub+' recorded</span></div>'+
  '<div class="rowflex" style="margin-top:10px"><div><label>Set plan</label><select id="adPlan"><option'+(state.plan.name==='Starter'?' selected':'')+'>Starter</option><option'+(state.plan.name==='Growth'?' selected':'')+'>Growth</option><option'+(state.plan.name==='Enterprise'?' selected':'')+'>Enterprise</option></select></div>'+
  '<div><label>Trial day (1–7)</label><input id="adTrial" type="number" min="1" max="7" value="'+state.plan.trialDay+'"></div>'+
  '<button class="btn red" onclick="adminSaveSub()">Save</button></div></div>'+
  '<div class="glass panel"><h3>💳 Plan Configuration (₹/month)</h3>'+
  [['Starter','adP1'],['Growth','adP2'],['Enterprise','adP3']].map(function(pl,ix){ var pr=[299,699,1499][ix]; if(state.plan.name===pl[0]) pr=state.plan.price; return '<div class="rowflex" style="margin-bottom:8px"><div><label>'+pl[0]+' price</label><input id="'+pl[1]+'" type="number" value="'+pr+'"></div></div>'; }).join('')+
  '<button class="btn red" onclick="adminSavePlans()">Save Plan Prices</button>'+
  '<p class="tiny mut" style="margin-top:8px">Feature limits — Starter: 1 outlet · 2 staff · Growth: 1 outlet · 8 staff · Enterprise: 3 outlets · 25 staff.</p></div></div>'+
  '<div class="grid g2"><div class="glass panel"><h3>🎫 Support Tickets</h3>'+
  '<div class="rowflex"><div style="flex:3"><label>New ticket subject</label><input id="tkSub" placeholder="e.g. Printer not connecting"></div><button class="btn red" onclick="addTicket()">Raise Ticket</button></div>'+
  (state.tickets.length? state.tickets.map(function(t,ix){ return '<div class="tot" style="margin-top:8px"><span>'+esc(t.subject)+'<br><span class="tiny mut">'+esc(t.when)+'</span></span><span>'+(t.status==='Open'?'<span class="tag amber">Open</span> <button class="btn sm" onclick="resolveTicket('+ix+')">Resolve</button>':'<span class="tag green">Resolved</span>')+'</span></div>'; }).join('') : '<p class="mut small" style="margin-top:10px">No tickets yet.</p>')+'</div>'+
  '<div class="glass panel"><h3>🔐 Security</h3>'+
  '<p class="small mut">Admin access is unlocked for this session only. Password change: Settings → Admin Password.</p>'+
  '<div class="rowflex"><button class="btn" onclick="showModule(\'settings\')">Go to Settings</button><button class="btn red" onclick="adminLogout()">🔒 Lock Admin Panel</button></div>'+
  '<p class="tiny mut" style="margin-top:8px">Static edition: the password is checked inside this browser only and resets on refresh. Production admin security belongs on a server with hashed passwords.</p></div></div>'+
  '<div class="glass panel"><h3>📜 Audit Logs</h3>'+(state.auditLogs.length? '<div class="tblwrap"><table><tr><th>Action</th><th>When</th></tr>'+state.auditLogs.slice(0,15).map(function(l){return '<tr><td>'+esc(l.action)+'</td><td class="small mut">'+esc(l.when)+'</td></tr>';}).join('')+'</table></div>' : '<div class="empty">No activity logged yet.</div>')+'</div>';
}
};

/* ================= ACTIONS ================= */
var lastVariant='Regular';
function addToCart(pid){
  var p=state.products.find(function(x){return x.id===pid;}); if(!p) return;
  var vs=Object.keys(p.variants); var v=vs.indexOf(lastVariant)>=0?lastVariant:vs[0];
  var ex=cart.find(function(l){return l.pid===pid&&l.variant===v;});
  if(ex) ex.qty++;
  else cart.push({pid:pid,name:p.name,variant:v,price:P(p.base+(p.variants[v]||0)),qty:1,cat:p.cat});
  toast(p.name+' ('+v+') added'); showModule('pos');
  var sel=document.getElementById('varSel'); if(sel){ sel.onchange=function(){ lastVariant=sel.value; }; }
}
function chQty(i,d){ cart[i].qty+=d; if(cart[i].qty<=0) cart.splice(i,1); showModule('pos'); }
function placeOrder(){
  if(!cart.length){ toast('Cart is empty — add a product first.'); return; }
  var disc=parseFloat(document.getElementById('discInp').value)||0;
  var o=createOrder({items:cart.slice(), discountPct:disc, type:document.getElementById('ordType').value, table:document.getElementById('ordTable').value, source:'POS'});
  var t=o.total, paid=0;
  function rec(method, amtStr){
    var amt = amtStr===''? (t-paid) : P(parseFloat(amtStr)||0);
    if(amt<=0) return;
    var pay={order:o.num, method:method, amount:Math.min(amt, t-paid), status:(method==='UPI'?'Pending verification':'Verified'), ref:(method==='UPI'?o.num:''), when:new Date()};
    o.payments.push(pay); state.payments.unshift(pay); paid+=pay.amount;
  }
  rec(document.getElementById('payM1').value, document.getElementById('payA1').value);
  var m2=document.getElementById('payM2').value;
  if(m2 && paid<t) rec(m2, document.getElementById('payA2').value);
  refreshPayStatus(o);
  cart=[];
  logAudit('Order '+o.num+' placed — '+fmt(o.total));
  toast('Order '+o.num+' placed — sent to Kitchen. '+fmt(o.total)+(paid?(' · recorded '+fmt(paid)):' · unpaid'));
  showModule('orders');
  openInvoice(o.id);
}
var menuCart=[];
function setMenuTable(t){ var s=document.getElementById('menuTable'); if(s) s.value=t; }
function menuAdd(pid){
  var p=state.products.find(function(x){return x.id===pid;});
  var ex=menuCart.find(function(l){return l.pid===pid;});
  if(ex) ex.qty++; else menuCart.push({pid:pid,name:p.name,variant:'Regular',price:P(p.base),qty:1,cat:p.cat});
  renderMenuCart(); toast(p.name+' added to your order');
}
function renderMenuCart(){
  var el=document.getElementById('menuCart'); if(!el) return;
  var t=calcTotals(menuCart,0);
  el.innerHTML = menuCart.length? menuCart.map(function(l){return '<div class="cartline"><span>'+esc(l.name)+' × '+l.qty+'</span><b>'+fmt(l.price*l.qty)+'</b></div>';}).join('')+'<div class="tot grand"><span>Total (incl. '+state.biz.taxPct+'% tax)</span><span>'+fmt(t.total)+'</span></div>' : '<p class="mut small">Your cart is empty.</p>';
}
function afterMenu(){ renderMenuCart(); }
function menuPlace(){
  if(!menuCart.length){ toast('Your cart is empty.'); return; }
  var tbl=document.getElementById('menuTable').value;
  var o=createOrder({items:menuCart.slice(), type:tbl?'Dine-in':'Takeaway', table:tbl, customer:document.getElementById('menuCust').value||'Walk-in Guest', source:'QR Menu'});
  menuCart=[]; renderMenuCart();
  toast('Order '+o.num+' placed! It is now with the kitchen.'); showModule('kitchen');
}
function afterQR(){
  var amt=P(parseFloat((document.getElementById('qrAmt')||{}).value)||0);
  var ref=(document.getElementById('qrRef')||{}).value||'';
  var s=upiString(amt, ref);
  var c1=document.getElementById('qrBill'); if(c1) drawQR(c1,s,200);
  var txt=document.getElementById('qrBillTxt'); if(txt) txt.textContent=s;
  var c2=document.getElementById('qrMenu'); if(c2) drawQR(c2,menuUrl(''),200);
  document.querySelectorAll('.tqr').forEach(function(c){ drawQR(c, menuUrl(c.getAttribute('data-t')), 110); });
}
function dlQR(canvasId, text, name){ qrPNG(text,function(u){ download(u,name+'.png'); }); }
function svgQR(text, name){ qrSVG(text,function(s){ downloadText(s,name+'.svg','image/svg+xml'); }); }
function dlTableQR(t){ qrPNG(menuUrl(t),function(u){ download(u,'table-'+t+'-qr.png'); }); }
function bulkTableQR(){
  var i=0; function next(){ if(i>=state.tables.length){ toast('All table QRs downloaded.'); return; } dlTableQR(state.tables[i].n); i++; setTimeout(next,450); } next();
}
function adjStock(ix, d){
  var i=state.ingredients[ix]; i.qty=Math.max(0,i.qty+d);
  state.movements.unshift({item:i.name, change:d, unit:i.unit, reason:'Manual adjustment', when:'Just now'});
  showModule('inventory');
}
function addTable(){
  var n=document.getElementById('ntName').value.trim(); if(!n){ toast('Enter a table name.'); return; }
  state.tables.push({n:n, seats:parseInt(document.getElementById('ntSeats').value)||4}); toast('Table '+n+' added with its own QR.'); showModule('tables');
}
function addProduct(){
  var n=document.getElementById('npName').value.trim(); if(!n){ toast('Enter a product name.'); return; }
  state.products.push({id:'p'+Date.now(), name:n, cat:document.getElementById('npCat').value, emoji:'🍽', veg:document.getElementById('npVeg').value==='1', base:parseFloat(document.getElementById('npPrice').value)||0, variants:{Regular:0}, recipe:{}});
  toast(n+' added to the menu.'); showModule('products');
}
function addSupplier(){ var n=document.getElementById('nsName').value.trim(); if(!n) return; state.suppliers.push({name:n, phone:document.getElementById('nsPhone').value, balance:0}); showModule('suppliers'); }
function addPurchase(){
  var name=document.getElementById('puIng').value, qty=parseFloat(document.getElementById('puQty').value)||0, sup=document.getElementById('puSup').value;
  var i=ing(name); if(!i||qty<=0) return;
  i.qty+=qty; var cost=P(qty*i.costPer);
  state.purchases.unshift({ing:name, qty:qty, sup:sup, cost:cost});
  state.movements.unshift({item:name, change:qty, unit:i.unit, reason:'Purchase · '+sup, when:'Just now'});
  var s=state.suppliers.find(function(x){return x.name===sup;}); if(s) s.balance+=cost;
  toast('Received '+qty+' '+i.unit+' of '+name+'. Stock updated.'); showModule('purchases');
}
function addCustomer(){ var n=document.getElementById('ncName').value.trim(); if(!n) return; state.customers.push({name:n, phone:document.getElementById('ncPhone').value, points:0, visits:0, spent:0}); showModule('customers'); }
function addStaff(){ var n=document.getElementById('nstName').value.trim(); if(!n) return; state.staff.push({name:n, role:document.getElementById('nstRole').value}); showModule('staff'); }
function addExpense(){ var l=document.getElementById('exLabel').value.trim(); if(!l) return; state.expenses.unshift({label:l, amount:parseFloat(document.getElementById('exAmt').value)||0, date:'Today'}); showModule('expenses'); }
function verifyPayment(ix){
  var p=state.payments[ix]; p.status='Verified'; logAudit('Payment verified: '+fmt(p.amount)+' for '+p.order);
  var o=state.orders.find(function(x){return x.num===p.order;}); if(o) refreshPayStatus(o);
  toast('Payment of '+fmt(p.amount)+' marked verified for '+p.order+'.'); showModule('payments');
}
/* ================= ADMIN ================= */
function togglePwEye(){ var i=document.getElementById('adminPw'); if(i) i.type = i.type==='password'?'text':'password'; }
function tryAdminLogin(){
  var v=(document.getElementById('adminPw')||{}).value||'';
  hashPw(v).then(function(h){
    if(h===adminHash){ adminAuth=true; adminFails=0; logAudit('Admin panel unlocked'); toast('Welcome, Admin 🛡'); showModule('admin'); }
    else { adminFails++; logAudit('Failed admin login attempt'); var c=document.getElementById('lockCard'); if(c){ c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); } var e=document.getElementById('adminErr'); if(e) e.textContent='Galat password. Dobara try karo. ('+adminFails+' failed attempt'+(adminFails>1?'s':'')+')'; }
  });
}
function adminLogout(){ adminAuth=false; logAudit('Admin panel locked'); toast('Admin Panel locked 🔒'); showModule('overview'); }
function changeAdminPass(){
  var cur=(document.getElementById('pwCur')||{}).value||'', nw=(document.getElementById('pwNew')||{}).value||'';
  if(nw.length<6){ toast('Naya password kam se kam 6 characters ka ho.'); return; }
  hashPw(cur).then(function(h){
    if(h!==adminHash){ toast('Current password galat hai.'); return; }
    hashPw(nw).then(function(nh){ adminHash=nh; logAudit('Admin password changed'); toast('Admin password change ho gaya ✓ Ab naye password se login hoga.'); document.getElementById('pwCur').value=''; document.getElementById('pwNew').value=''; });
  });
}
function adminSaveSub(){
  var prices={Starter:299,Growth:699,Enterprise:1499};
  var name=document.getElementById('adPlan').value;
  state.plan={name:name, price:(state.plan.name===name?state.plan.price:prices[name]), trialDay:Math.min(7,Math.max(1,parseInt(document.getElementById('adTrial').value)||1))};
  document.getElementById('bizMetaSide').textContent='Trial · Day '+state.plan.trialDay+' of 7 · '+state.plan.name+' plan';
  logAudit('Admin set plan to '+name+', trial day '+state.plan.trialDay);
  toast('Subscription updated: '+name+' plan, trial day '+state.plan.trialDay+'.'); showModule('admin');
}
function adminSavePlans(){
  var g=parseInt(document.getElementById('adP2').value)||state.plan.price;
  if(state.plan.name==='Growth') state.plan.price=g;
  if(state.plan.name==='Starter') state.plan.price=parseInt(document.getElementById('adP1').value)||state.plan.price;
  if(state.plan.name==='Enterprise') state.plan.price=parseInt(document.getElementById('adP3').value)||state.plan.price;
  logAudit('Admin updated plan prices'); toast('Plan prices saved for this session.'); showModule('admin');
}
function addTicket(){ var s=document.getElementById('tkSub').value.trim(); if(!s){ toast('Ticket subject likho.'); return; } state.tickets.unshift({subject:s, status:'Open', when:new Date().toLocaleString('en-IN')}); logAudit('Support ticket raised: '+s); showModule('admin'); }
function resolveTicket(ix){ state.tickets[ix].status='Resolved'; logAudit('Support ticket resolved: '+state.tickets[ix].subject); showModule('admin'); }
function requestPlan(name, price){
  state.subRequests.unshift({plan:name, amount:P(price), status:'Pending verification — no payment taken yet', when:new Date().toLocaleString('en-IN')});
  toast('Request recorded for '+name+'. The plan activates only after a verified payment.'); showModule('subscription');
}
function saveSettings(){
  state.biz.name=document.getElementById('sName').value||state.biz.name;
  state.biz.phone=document.getElementById('sPhone').value;
  state.biz.address=document.getElementById('sAddr').value;
  state.biz.gstin=document.getElementById('sGst').value;
  state.biz.upi=document.getElementById('sUpi').value;
  state.biz.upiName=document.getElementById('sUpiName').value;
  state.biz.taxPct=parseFloat(document.getElementById('sTax').value)||0;
  state.biz.servicePct=parseFloat(document.getElementById('sSvc').value)||0;
  document.getElementById('bizNameSide').textContent=state.biz.name;
  logAudit('Settings saved — '+state.biz.name+', UPI '+state.biz.upi+', tax '+state.biz.taxPct+'%');
  toast('Settings saved for this session. Bills and QRs now use the new values.');
}
function exportCSV(){
  var rows=[['Order','Invoice','Type','Items','Subtotal','Tax','Total','Status','Payment']];
  state.orders.forEach(function(o){ rows.push([o.num,o.inv,o.type,o.items.reduce(function(s,i){return s+i.qty;},0),(o.sub/100),(o.tax/100),(o.total/100),o.status,o.payStatus]); });
  downloadText(rows.map(function(r){return r.join(',');}).join('\n'),'cafeos-sales.csv','text/csv');
  toast('Sales CSV downloaded.');
}
function askAI(){
  var q=(document.getElementById('aiQ').value||'').toLowerCase(), ans='';
  var low=state.ingredients.filter(function(i){return i.qty<=i.reorder;});
  var pop={}; state.orders.forEach(function(o){ o.items.forEach(function(it){ pop[it.name]=(pop[it.name]||0)+it.qty; }); });
  var top=Object.keys(pop).sort(function(a,b){return pop[b]-pop[a];})[0];
  var pend=state.orders.filter(function(o){return ['New','Accepted','Preparing'].indexOf(o.status)>=0;}).length;
  if(q.indexOf('sell')>=0||q.indexOf('sale')>=0||q.indexOf('today')>=0) ans='Today\'s recorded sales are '+fmt(todaySales())+' across '+state.orders.filter(function(o){return o.status!=='Cancelled';}).length+' orders.';
  else if(q.indexOf('most')>=0||q.indexOf('popular')>=0||q.indexOf('product')>=0) ans= top? ('Your best seller so far is '+top+' with '+pop[top]+' units sold.') : 'No products have sold yet in this session.';
  else if(q.indexOf('low')>=0||q.indexOf('stock')>=0||q.indexOf('ingredient')>=0) ans= low.length? ('Running low: '+low.map(function(i){return i.name+' ('+i.qty+' '+i.unit+')';}).join(', ')+'.') : 'Nothing is at or below its reorder level right now.';
  else if(q.indexOf('pending')>=0) ans='There are '+pend+' pending orders (New / Accepted / Preparing).';
  else ans='I answer from your live data. Try asking about today\'s sales, your best-selling product, low stock, or pending orders.';
  var log=document.getElementById('aiLog');
  log.innerHTML += '<div style="text-align:right"><span class="glass" style="padding:10px 14px;display:inline-block">'+esc(document.getElementById('aiQ').value)+'</span></div><div class="glass" style="padding:12px 14px;border-color:rgba(241,43,61,.4)">🤖 '+esc(ans)+'</div>';
  document.getElementById('aiQ').value='';
}
buildNav();
if(document.readyState==='loading'){ document.addEventListener('DOMContentLoaded',function(){ initReveal(); animateCounters(document); }); } else { initReveal(); animateCounters(document); }
window.addEventListener('load',function(){ forceReveal(); setTimeout(function(){ animateCounters(document.getElementById('landingView')); },150); });
setTimeout(forceReveal,1800);
