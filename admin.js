let projectDir = null;
let cars = [];
let carsJsonHandle = null;
let currentCar = null;

const $ = id => document.getElementById(id);
const log = msg => { $('log').textContent += msg + '\n'; $('log').scrollTop = 1e9; };

// ---- 1. Выбор папки проекта ----
$('pickDir').onclick = async () => {
  try {
    projectDir = await window.showDirectoryPicker();
    $('dirStatus').textContent = '✅ ' + projectDir.name;

    carsJsonHandle = await (await projectDir.getFileHandle('cars.json')).getFile();
    const file = await projectDir.getFileHandle('cars.json');
    cars = JSON.parse(await (await file.getFile()).text());

    $('carSelectRow').style.display = 'block';
    renderCarList();
    log(`Загружено ${cars.length} авто`);
  } catch (e) { log('Ошибка: ' + e.message); }
};

// ---- 2. Список авто ----
function renderCarList() {
  $('carList').innerHTML = cars.map(c => `
    <div class="car-item ${currentCar?.id === c.id ? 'active' : ''}" data-id="${c.id}">
      <b>№${c.id}</b> ${c.brand} ${c.model}<br>
      <small>${c.year} · ${c.transmission} · 📷 ${c.photos.length}</small>
    </div>
  `).join('');

  $('carList').querySelectorAll('.car-item').forEach(el => {
    el.onclick = () => selectCar(+el.dataset.id);
  });
}

function selectCar(id) {
  currentCar = cars.find(c => c.id === id);
  $('uploadArea').style.display = 'block';
  $('carTitle').textContent = `№${currentCar.id} — ${currentCar.brand} ${currentCar.model} (${currentCar.year})`;
  renderCarList();
  renderPhotos();
}

// ---- 3. Превью фото текущего авто ----
function renderPhotos() {
  const grid = $('photoGrid');
  grid.innerHTML = currentCar.photos.map((relPath, idx) => `
    <div class="photo">
      ${idx === 0 ? '<span class="cover">обложка</span>' : ''}
      <img src="${relPath}" alt="">
      <div class="tools">
        <button onclick="movePhoto(${idx}, -1)" ${idx === 0 ? 'disabled' : ''}>↑</button>
        <button onclick="movePhoto(${idx}, 1)" ${idx === currentCar.photos.length - 1 ? 'disabled' : ''}>↓</button>
        <button class="del" onclick="deletePhoto(${idx})">✕</button>
      </div>
    </div>
  `).join('');
}

// ---- 4. Загрузка файлов (кнопка + drag&drop) ----
$('photoInput').onchange = e => handleFiles([...e.target.files]);

const dz = $('dropzone');
dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
dz.ondragleave = () => dz.classList.remove('over');
dz.ondrop = e => {
  e.preventDefault(); dz.classList.remove('over');
  handleFiles([...e.dataTransfer.files].filter(f => f.type.startsWith('image/')));
};

async function handleFiles(files) {
  if (!currentCar) return;
  if (!files.length) return;

  const photosDir = await (await projectDir.getDirectoryHandle('photos', { create: true }))
    .getDirectoryHandle(String(currentCar.id), { create: true });

  // определяем следующий номер
  let maxNum = 0;
  for await (const [name] of photosDir.entries()) {
    const m = name.match(/^(\d+)\./);
    if (m) maxNum = Math.max(maxNum, +m[1]);
  }

  let added = 0;
  for (const file of files) {
    maxNum++;
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const newName = `${maxNum}.${ext}`;
    const fh = await photosDir.getFileHandle(newName, { create: true });
    const w = await fh.createWritable();
    await w.write(file);
    await w.close();

    const relPath = `photos/${currentCar.id}/${newName}`;
    if (!currentCar.photos.includes(relPath)) {
      currentCar.photos.push(relPath);
      added++;
    }
  }

  await saveCarsJson();
  renderCarList();
  renderPhotos();
  log(`✅ Добавлено ${added} фото для ${currentCar.brand} ${currentCar.model}. Не забудьте git push.`);
}

// ---- 5. Удаление и перемещение ----
async function deletePhoto(idx) {
  if (!currentCar) return;
  if (!confirm('Удалить фото из списка? (файл останется на диске — удалите вручную, если нужно)')) return;
  currentCar.photos.splice(idx, 1);
  await saveCarsJson();
  renderCarList(); renderPhotos();
  log('🗑 Фото убрано из списка. Файл на диске остался.');
}

async function movePhoto(idx, delta) {
  if (!currentCar) return;
  const to = idx + delta;
  if (to < 0 || to >= currentCar.photos.length) return;
  [currentCar.photos[idx], currentCar.photos[to]] = [currentCar.photos[to], currentCar.photos[idx]];
  await saveCarsJson();
  renderPhotos();
}

// ---- 6. Сохранение cars.json ----
async function saveCarsJson() {
  const fh = await projectDir.getFileHandle('cars.json');
  const w = await fh.createWritable();
  await w.write(JSON.stringify(cars, null, 2));
  await w.close();
}