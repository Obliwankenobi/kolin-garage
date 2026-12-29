const SHOW_PROFIT = false; // true — показывать прибыль на сайте

let cars = [];
let currentCar = null;
let galleryIdx = 0;

const $ = id => document.getElementById(id);

async function init() {
  cars = await (await fetch('cars.json')).json();
  buildStats();
  buildFilters();
  renderCars();
  buildCharts();
}

// ---------- Статистика ----------
function buildStats() {
  const total = cars.length;
  const brands = new Set(cars.map(c => c.brand)).size;
  const inGarage = cars.filter(c => c.status === 'в гараже').length;
  const trans = count(cars, 'transmission');

  $('stats').innerHTML = `
    <div class="stat"><b>${total}</b><span>всего авто</span></div>
    <div class="stat"><b>${brands}</b><span>марок</span></div>
    <div class="stat"><b>${inGarage}</b><span>в гараже сейчас</span></div>
    ${Object.entries(trans).map(([k,v]) =>
      `<div class="stat"><b>${v}</b><span>${k}</span></div>`).join('')}
  `;
}

function count(arr, key) {
  return arr.reduce((a, x) => { a[x[key]] = (a[x[key]]||0)+1; return a; }, {});
}

// ---------- Фильтры ----------
function buildFilters() {
  fillSelect('fBrand', [...new Set(cars.map(c => c.brand))].sort());
  fillSelect('fTrans', [...new Set(cars.map(c => c.transmission))]);
  fillSelect('fBody', [...new Set(cars.map(c => c.body))]);

  ['fBrand','fTrans','fBody','fStatus'].forEach(id =>
    $(id).onchange = renderCars);
  $('reset').onclick = () => {
    ['fBrand','fTrans','fBody','fStatus'].forEach(id => $(id).value = '');
    renderCars();
  };
}

function fillSelect(id, values) {
  const sel = $(id);
  values.forEach(v => {
    const opt = document.createElement('option');
    opt.value = opt.textContent = v;
    sel.appendChild(opt);
  });
}

// ---------- Список авто ----------
function renderCars() {
  const brand = $('fBrand').value;
  const trans = $('fTrans').value;
  const body = $('fBody').value;
  const status = $('fStatus').value;

  let list = cars.filter(c =>
    (!brand || c.brand === brand) &&
    (!trans || c.transmission === trans) &&
    (!body || c.body === body) &&
    (!status || c.status === status)
  );

  // сортировка: по году покупки, новые сверху
  list.sort((a, b) => b.purchaseYear - a.purchaseYear || b.id - a.id);

  $('cars').innerHTML = list.map(car => {
    const cover = car.photos[0];
    const statusBadge =
      car.status === 'в гараже' ? '<span class="badge garage">в гараже</span>' :
      car.status === 'передан' ? '<span class="badge transferred">передан</span>' :
      '<span class="badge sold">продан</span>';

    return `
      <div class="car" data-id="${car.id}">
        <div class="car-preview" style="${cover ? `background-image:url('${cover}')` : ''}">
          ${cover ? '' : 'Нет фото'}
          ${car.photos.length > 1 ? `<span class="car-photo-count">📷 ${car.photos.length}</span>` : ''}
        </div>
        <div class="car-body">
          <p class="car-title">${car.brand} ${car.model}</p>
          <div class="car-meta">${car.year} · ${car.transmission} · ${car.body}</div>
          ${statusBadge}
        </div>
      </div>`;
  }).join('') || '<p style="color:var(--text-dim)">Ничего не найдено</p>';

  $('cars').querySelectorAll('.car').forEach(el =>
    el.onclick = () => openCar(+el.dataset.id));
}

// ---------- Модальное окно авто ----------
function openCar(id) {
  currentCar = cars.find(c => c.id === id);
  galleryIdx = 0;
  const car = currentCar;

  const gallery = car.photos.length ? `
    <div class="gallery-main">
      <button id="prevPhoto">‹</button>
      <img id="mainPhoto" src="${car.photos[0]}">
      <button id="nextPhoto">›</button>
    </div>
    <div class="gallery-thumbs">
      ${car.photos.map((p,i) => `<img src="${p}" data-idx="${i}" class="${i===0?'active':''}">`).join('')}
    </div>` : '<p style="color:var(--text-dim)">Фото пока нет</p>';

  $('modalBody').innerHTML = `
    <h2>${car.brand} ${car.model} <small style="color:var(--text-dim)">(${car.year})</small></h2>
    ${gallery}
    <div class="car-specs">
      <div class="spec"><small>Год выпуска</small><b>${car.year}</b></div>
      <div class="spec"><small>Куплен в</small><b>${car.purchaseYear}</b></div>
      <div class="spec"><small>Трансмиссия</small><b>${car.transmission}</b></div>
      <div class="spec"><small>Кузов</small><b>${car.body}</b></div>
      <div class="spec"><small>Статус</small><b>${car.status}</b></div>
      ${car.purchasePrice ? `<div class="spec"><small>Куплен за</small><b>${fmt(car.purchasePrice)}</b></div>` : ''}
      ${car.salePrice ? `<div class="spec"><small>Продан за</small><b>${fmt(car.salePrice)}</b></div>` : ''}
      ${car.dealType ? `<div class="spec"><small>Сделка</small><b>${car.dealType}</b></div>` : ''}
      ${SHOW_PROFIT && car.purchasePrice && car.salePrice ? `
        <div class="spec"><small>Прибыль</small><b style="color:${car.salePrice-car.purchasePrice>=0?'var(--accent-2)':'var(--danger)'}">${fmt(car.salePrice - car.purchasePrice)}</b></div>` : ''}
    </div>
    ${car.note ? `<p style="color:var(--text-dim)">${car.note}</p>` : ''}
  `;

  if (car.photos.length) {
    $('prevPhoto').onclick = () => showPhoto(galleryIdx - 1);
    $('nextPhoto').onclick = () => showPhoto(galleryIdx + 1);
    $('mainPhoto').onclick = () => openLightbox(galleryIdx);
    $('modalBody').querySelectorAll('.gallery-thumbs img').forEach(img =>
      img.onclick = () => showPhoto(+img.dataset.idx));
  }

  $('modal').classList.remove('hidden');
}

function showPhoto(idx) {
  const car = currentCar;
  if (!car.photos.length) return;
  galleryIdx = (idx + car.photos.length) % car.photos.length;
  $('mainPhoto').src = car.photos[galleryIdx];
  $('modalBody').querySelectorAll('.gallery-thumbs img').forEach((img, i) =>
    img.classList.toggle('active', i === galleryIdx));
}

function fmt(n) {
  return new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
}

$('closeModal').onclick = () => $('modal').classList.add('hidden');
$('modal').onclick = e => { if (e.target.id === 'modal') $('modal').classList.add('hidden'); };

// ---------- Светбокс ----------
function openLightbox(idx) {
  galleryIdx = idx;
  $('lbImg').src = currentCar.photos[galleryIdx];
  $('lightbox').classList.remove('hidden');
}
$('lbClose').onclick = () => $('lightbox').classList.add('hidden');
$('lbPrev').onclick = () => { galleryIdx = (galleryIdx - 1 + currentCar.photos.length) % currentCar.photos.length; $('lbImg').src = currentCar.photos[galleryIdx]; };
$('lbNext').onclick = () => { galleryIdx = (galleryIdx + 1) % currentCar.photos.length; $('lbImg').src = currentCar.photos[galleryIdx]; };

document.addEventListener('keydown', e => {
  if ($('lightbox').classList.contains('hidden')) return;
  if (e.key === 'Escape') $('lightbox').classList.add('hidden');
  if (e.key === 'ArrowLeft') $('lbPrev').click();
  if (e.key === 'ArrowRight') $('lbNext').click();
});

// ---------- Графики ----------
function buildCharts() {
  const dark = { ticks: { color: '#9aa0ac' }, grid: { color: '#2a2f3a' } };

  new Chart($('chartBrands'), {
    type: 'bar',
    data: {
      labels: Object.keys(count(cars, 'brand')).sort((a,b)=>count(cars,'brand')[b]-count(cars,'brand')[a]),
      datasets: [{ label: 'Авто', data: Object.values(count(cars, 'brand')).sort((a,b)=>b-a), backgroundColor: '#4f8cff' }]
    },
    options: { plugins: { legend: { display: false }, title: { display: true, text: 'По маркам', color: '#e6e8ee' } },
      scales: { x: dark, y: { ...dark, beginAtZero: true } } }
  });

  new Chart($('chartTrans'), {
    type: 'doughnut',
    data: {
      labels: Object.keys(count(cars, 'transmission')),
      datasets: [{ data: Object.values(count(cars, 'transmission')), backgroundColor: ['#4f8cff','#22c55e','#f59e0b','#ef4444'] }]
    },
    options: { plugins: { legend: { labels: { color: '#e6e8ee' } }, title: { display: true, text: 'Трансмиссии', color: '#e6e8ee' } } }
  });

  new Chart($('chartYears'), {
    type: 'line',
    data: {
      labels: [...new Set(cars.map(c => c.purchaseYear))].sort(),
      datasets: [{
        label: 'Покупок',
        data: [...new Set(cars.map(c => c.purchaseYear))].sort().map(y => cars.filter(c => c.purchaseYear === y).length),
        borderColor: '#4f8cff', backgroundColor: 'rgba(79,140,255,.2)', fill: true, tension: .3
      }]
    },
    options: { plugins: { legend: { display: false }, title: { display: true, text: 'Покупки по годам', color: '#e6e8ee' } },
      scales: { x: dark, y: { ...dark, beginAtZero: true } } }
  });

  new Chart($('chartBody'), {
    type: 'doughnut',
    data: {
      labels: Object.keys(count(cars, 'body')),
      datasets: [{ data: Object.values(count(cars, 'body')), backgroundColor: ['#4f8cff','#22c55e','#f59e0b','#ef4444','#a855f7'] }]
    },
    options: { plugins: { legend: { labels: { color: '#e6e8ee' } }, title: { display: true, text: 'Типы кузова', color: '#e6e8ee' } } }
  });
}

init();