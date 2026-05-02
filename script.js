let cart = [];
let transactions = [];
let totalTrx = 0;
let totalBuku = 0;
let totalOmzet = 0;
let salesMap = {};

function fmt(n){
  return 'Rp ' + parseInt(n).toLocaleString('id-ID');
}

function addToCart(img, name, price, btn){
  const card = btn.closest('.book-card');
  let stok = parseInt(card.dataset.stock);
  if(stok <= 0) return;
  stok--;
  card.dataset.stock = stok;

  const badge = card.querySelector('.stock-badge');
  if(stok === 0){
    badge.className = 'stock-badge stock-empty';
    badge.innerHTML = '<i class="fas fa-circle" style="font-size:6px"></i> Habis';
    btn.disabled = true;
  } else if(stok <= 3){
    badge.className = 'stock-badge stock-low';
    badge.innerHTML = `<i class="fas fa-circle" style="font-size:6px"></i> Menipis: ${stok}`;
  } else {
    badge.innerHTML = `<i class="fas fa-circle" style="font-size:6px"></i> Stok: ${stok}`;
  }

  const existing = cart.find(item => item.name === name);
  if(existing){
    existing.qty += 1;
  } else {
    cart.push({ img, name, price, qty: 1 });
  }

  renderCart();

  document.getElementById('kasirPanel').classList.add('open');
  document.getElementById('overlay').classList.add('open');
}

function renderCart(){
  const el = document.getElementById('cart-list');

  if(cart.length === 0){
    el.innerHTML = `
      <div class="cart-empty">
        <i class="fas fa-shopping-basket"></i>
        Belum ada item di keranjang
      </div>
    `;
    document.getElementById('total').textContent = 'Rp 0';
    return;
  }

  el.innerHTML = cart.map(item => `
    <div class="cart-item">
      <div class="cart-left">
        <img src="${item.img}" class="cart-img">
        <div>
          <div style="font-weight:500;color:var(--text)">${item.name}</div>
          <span>${fmt(item.price)} × ${item.qty}</span>
          <div class="cart-actions">
            <button onclick="changeQty('${item.name}', -1)">−</button>
            <button onclick="changeQty('${item.name}', 1)">+</button>
            <button class="btn-remove" onclick="removeItem('${item.name}')">×</button>
          </div>
        </div>
      </div>
      <strong>${fmt(item.price * item.qty)}</strong>
    </div>
  `).join('');

  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  document.getElementById('total').textContent = fmt(total);
}

function changeQty(name, amount){
  const item = cart.find(i => i.name === name);
  if(!item) return;

  item.qty += amount;

  if(item.qty <= 0){
    cart = cart.filter(i => i.name !== name);
  }

  renderCart();
}

function removeItem(name){
  cart = cart.filter(i => i.name !== name);
  renderCart();
}

function hitung(){
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  if(cart.length === 0){
    document.getElementById('kembalian').textContent = 'Keranjang kosong';
    return;
  }

  const diskon = parseFloat(document.getElementById('diskon').value) || 0;
  const bayar  = parseFloat(document.getElementById('bayar').value)  || 0;

  const afterDiskon = total - (total * diskon / 100);
  const kembalian   = bayar - afterDiskon;

  const el = document.getElementById('kembalian');

  if(bayar === 0){
    el.textContent = '';
    return;
  }

  if(kembalian >= 0){
    el.textContent = '✓ Change: ' + fmt(Math.round(kembalian));
    el.style.color = 'var(--olive2)';

    const trx = {
      id:          genTrxId(),
      date:        new Date().toISOString(),
      items:       JSON.parse(JSON.stringify(cart)),
      total,
      diskon,
      afterDiskon: Math.round(afterDiskon),
      bayar,
      kembalian:   Math.round(kembalian)
    };

    transactions.push(trx);
    saveData();
    window.lastTransaction = trx;

    totalTrx++;
    totalOmzet += Math.round(afterDiskon);
    cart.forEach(item => {
      totalBuku += item.qty;
      salesMap[item.name] = (salesMap[item.name] || 0) + item.qty;
    });
    updateDashboard();

  } else {
    el.textContent = '✗ Kurang: ' + fmt(Math.round(Math.abs(kembalian)));
    el.style.color = '#c0392b';
  }
}

function saveData(){
  localStorage.setItem('papirus_transactions', JSON.stringify(transactions));
}

function loadData(){
  const data = localStorage.getItem('papirus_transactions');
  if(data) transactions = JSON.parse(data);
}

loadData();

function resetCart(){
  cart = [];
  document.getElementById('diskon').value   = '';
  document.getElementById('bayar').value    = '';
  document.getElementById('kembalian').textContent = '';
  renderCart();
}

function toggleKasir(){
  document.getElementById('kasirPanel').classList.toggle('open');
  document.getElementById('overlay').classList.toggle('open');
}

function genKode(idx){
  return 'BK-' + String(idx + 1).padStart(3, '0');
}

function genTrxId(){
  return 'TX-' + Math.floor(100000 + Math.random() * 900000);
}

function formatTrxDate(isoStr){
  const d = isoStr ? new Date(isoStr) : new Date();
  return d.toLocaleDateString('id-ID', {
    day:   '2-digit',
    month: 'long',
    year:  'numeric'
  }) + ' • ' + d.toLocaleTimeString('id-ID', {
    hour:   '2-digit',
    minute: '2-digit'
  });
}

function renderReceipt(trx){
  const dateEl     = document.getElementById('r-date');
  const idEl       = document.getElementById('r-id');
  const itemsEl    = document.getElementById('r-items');
  const subtotalEl = document.getElementById('r-subtotal');
  const diskonEl   = document.getElementById('r-diskon');
  const totalEl    = document.getElementById('r-total');
  const bayarEl    = document.getElementById('r-bayar');
  const kembalianEl= document.getElementById('r-kembalian');

  if(dateEl)  dateEl.textContent = formatTrxDate(trx.date);
  if(idEl)    idEl.textContent   = trx.id;

  const diskonNominal = trx.total * (trx.diskon / 100);

  if(itemsEl){
    itemsEl.innerHTML = trx.items.map((item, idx) => {
      const subtotalItem  = item.price * item.qty;
      const subtotalAfter = trx.diskon > 0
        ? Math.round(subtotalItem - (subtotalItem * trx.diskon / 100))
        : subtotalItem;

      return `<tr>
        <td>${genKode(idx)}</td>
        <td>${item.name}</td>
        <td>${item.qty}</td>
        <td>${fmt(item.price)}</td>
        <td>${trx.diskon > 0 ? trx.diskon + '%' : '—'}</td>
        <td>${fmt(subtotalAfter)}</td>
      </tr>`;
    }).join('');
  }

  if(subtotalEl)  subtotalEl.textContent  = fmt(trx.total);
  if(diskonEl)    diskonEl.textContent    = diskonNominal > 0 ? '-' + fmt(Math.round(diskonNominal)) : '—';
  if(totalEl)     totalEl.textContent     = fmt(trx.afterDiskon);
  if(bayarEl)     bayarEl.textContent     = fmt(trx.bayar);
  if(kembalianEl) kembalianEl.textContent = fmt(trx.kembalian);

  document.getElementById('receiptOverlay').classList.add('open');
  document.getElementById('receiptModal').classList.add('open');
}

function tutupReceipt(){
  document.getElementById('receiptOverlay').classList.remove('open');
  document.getElementById('receiptModal').classList.remove('open');
}

function printStruk(){
  if(!window.lastTransaction){
    alert('Belum ada transaksi!');
    return;
  }

  renderReceipt(window.lastTransaction);

  setTimeout(() => {
    const modalContent = document.getElementById('receiptModal').innerHTML;

    const w = window.open('', '_blank');
    w.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Struk Papirus</title>
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">
        <style>
          :root{
            --olive:#4a5230;
            --olive3:#3a4220;
            --cream:#f0eedc;
            --bg3:#eaeada;
            --bg2:#c2c19e;
            --text:#2e2e1a;
            --text2:#5a5a38;
            --muted:#9a9a6a;
          }

          *{
          margin:0;
          padding:0;
          box-sizing:border-box;
          }

          body{
          font-family:'Poppins',sans-serif;
          background:white;
          padding:20px;
          }

          .receipt-header-bar{
          background:var(--olive3);
          padding:24px 28px;
          border-radius:12px 12px 0 0;
          display:flex;
          justify-content:center;
          }

          .receipt-logo{
          display:flex;
          align-items:center;
          gap:12px;
          }

          .receipt-logo-icon{
          font-size:32px;
          }

          .receipt-logo h2{
          font-size:22px;
          font-weight:600;
          color:var(--cream);
          letter-spacing:1px;
          }

          .receipt-logo h2 span{
          font-size:13px;
          opacity:0.6;
          }

          .receipt-logo p{
          font-size:9px;
          letter-spacing:0.2em;
          color:rgba(240,238,220,0.5);
          margin-top:2px;
          }

          .receipt-body{
          padding:0 0 8px;
          background:var(--cream);
          border-radius:0 0 12px 12px;
          }
          .receipt-meta-row{
          display:flex;
          justify-content:space-between;
          align-items:center;
          padding:16px 24px 12px;
          }

          .receipt-meta-date{
          display:flex;
          align-items:center;
          gap:8px;
          background:var(--bg3);
          border:1px solid rgba(74,82,48,0.15);
          border-radius:50px;
          padding:6px 14px;
          font-size:12px;
          }

          .receipt-status{
          background:rgba(74,122,48,0.12);
          color:#3a5a1a;
          border-radius:50px;
          padding:6px 14px;
          font-size:11px;
          font-weight:600;
          }

          .receipt-info{
          padding:2px 24px 14px;
          display:flex;
          flex-direction:column;
          gap:4px;
          }

          .r-info-row{
          display:grid;
          grid-template-columns:110px 14px 1fr;
          font-size:12px;
          }

          .r-info-row span:first-child{
          color:var(--muted);
          }

          .r-divider-dashed{
          border:none;
          border-top:1.5px dashed rgba(74,82,48,0.18);
          margin:0 24px;
          }

          .r-divider-solid{
          border:none;
          border-top:1px solid rgba(74,82,48,0.12);
          margin:6px 0;
          }

          .r-table{
          width:100%;
          border-collapse:collapse;
          font-size:12px;
          margin:16px 0;
          }

          .r-table thead tr{
          background:var(--olive);
          }

          .r-table thead th{
          color:var(--cream);
          font-weight:500;
          font-size:10px;
          letter-spacing:0.05em;
          padding:8px;
          text-align:left;
          }

          .r-table thead th:first-child{
          padding-left:24px;
          }

          .r-table thead th:last-child{
          padding-right:24px;
          text-align:right;
          }

          .r-table thead th:nth-child(3),
          .r-table thead th:nth-child(4),
          .r-table thead th:nth-child(5){
          text-align:center;
          }

          .r-table tbody tr{
          border-bottom:1px solid rgba(74,82,48,0.07);
          }

          .r-table tbody td{
          padding:10px 8px;
          color:var(--text);
          vertical-align:top;
          }

          .r-table tbody td:first-child{
          padding-left:24px;
          color:var(--muted);
          font-size:11px;
          }

          .r-table tbody td:last-child{
          padding-right:24px;
          text-align:right;
          font-weight:500;
          }

          .r-table tbody td:nth-child(3){
          text-align:center;
          }

          .r-table tbody td:nth-child(4){
          text-align:center;
          }

          .r-table tbody td:nth-child(5){
          text-align:center;color:#c47a30;
          }

          .r-totals{
          padding:0 24px 16px;
          display:flex;
          flex-direction:column;
          gap:5px;
          }

          .r-total-row{
          display:flex;
          justify-content:space-between;
          font-size:12px;
          color:var(--text2);
          }

          .r-diskon span:last-child{
          color:#c47a30;
          font-weight:500;
          }

          .r-kembalian span:last-child{
          color:#3a5a1a;
          font-weight:600;
          }

          .r-final{
          font-size:15px;
          font-weight:700;
          color:var(--text);
          margin:4px 0;
          }

          .r-final strong{
          font-size:18px;
          color:var(--olive3);
          }

          .r-footer{
          display:flex;
          align-items:center;
          justify-content:center;
          gap:14px;
          padding:20px 24px 14px;
          border-top:1px solid rgba(74,82,48,0.1);
          }

          .r-footer-icon{
          font-size:32px;
          }

          .r-thanks{
          font-size:18px;
          font-weight:300;
          font-style:italic;
          color:var(--olive3);
          }

          .r-thanks-sub{
          font-size:11px;
          color:var(--muted);
          margin-top:1px;
          }

          .r-watermark{
          text-align:center;
          font-size:9px;
          font-weight:500;
          letter-spacing:0.15em;
          color:var(--muted);
          padding:8px 24px 16px;
          }

          .receipt-actions{
          display:none!important;
          }
        </style>
      </head>
      <body>
        ${modalContent}
        <script>window.onload = function(){ window.print(); window.close(); }<\/script>
      </body>
      </html>
    `);
    w.document.close();
  }, 200);
}

function scrollCarousel(dir){
  const c = document.getElementById('carousel');
  c.scrollBy({ left: dir * 440, behavior: 'smooth' });
}

function filterCat(btn, cat){
  document.querySelectorAll('.cat-pill').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');

  document.querySelectorAll('.book-card').forEach(card => {
    card.style.display =
      (cat === 'semua' || cat === 'all' || card.dataset.cat === cat)
        ? 'block'
        : 'none';
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const searchInput = document.getElementById('search');
  if(searchInput){
    searchInput.addEventListener('input', function(){
      const keyword = this.value.toLowerCase();
      document.querySelectorAll('.book-card').forEach(card => {
        const title  = card.querySelector('h3')?.textContent.toLowerCase()  || '';
        const author = card.querySelector('.author')?.textContent.toLowerCase() || '';
        card.style.display = (title.includes(keyword) || author.includes(keyword))
          ? 'block'
          : 'none';
      });
    });
  }

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', function(){
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      this.classList.add('active');
    });
  });

  const sections = [
    ...document.querySelectorAll('.header'),
    ...document.querySelectorAll('.hero'),
    ...document.querySelectorAll('.section-head'),
    ...document.querySelectorAll('.cats'),
    ...document.querySelectorAll('.carousel-wrap'),
    ...document.querySelectorAll('.footer'),
  ];

  sections.forEach((el, i) => {
    el.classList.add('fade-up');
    setTimeout(() => el.classList.add('show'), i * 120);
  });

  document.querySelectorAll('.book-card').forEach((card, i) => {
    card.classList.add('fade-up');
    setTimeout(() => card.classList.add('show'), i * 60);
  });
});