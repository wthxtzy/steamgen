const form = document.querySelector('#request-form');
const formError = document.querySelector('#form-error');
function setInvalidField(field, invalid) {
  if (invalid) {
    field.setAttribute('aria-invalid', 'true');
  } else {
    field.removeAttribute('aria-invalid');
  }
}

function showFormError(message) {
  formError.textContent = message;
  formError.hidden = false;
}

function hideFormError() {
  formError.hidden = true;
}

function validatePhone(phone) {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function validateForm(data) {
  if (!data.name.trim()) return 'Укажите имя.';
  if (!validatePhone(data.phone)) return 'Укажите телефон — например, 8 952 659-59-35.';
  if (!data.service) return 'Выберите тип работ.';
  return null;
}

function isFieldEmpty(field) {
  return field.tagName === 'SELECT' || field.type === 'tel'
    ? !field.value
    : !field.value.trim();
}

function handleSubmit(event) {
  event.preventDefault();
  const formData = new FormData(form);
  const data = {
    name: formData.get('name') ?? '',
    phone: formData.get('phone') ?? '',
    service: formData.get('service') ?? '',
    comment: formData.get('comment') ?? '',
  };

  const requiredFields = [
    form.elements.name,
    form.elements.phone,
    form.elements.service,
  ];
  requiredFields.forEach((field) => setInvalidField(field, false));

  const error = validateForm(data);
  if (error) {
    const firstInvalid = requiredFields.find(
      (field) => isFieldEmpty(field)
        || field.type === 'tel' && !validatePhone(field.value),
    );
    setInvalidField(firstInvalid, true);
    showFormError(error);
    return;
  }
  hideFormError();

  const body = [data.name, data.phone, data.service, summary.hidden ? '' : summary.textContent, data.comment].filter(Boolean).join('\r\n');
  const address = document.querySelector('.contacts-list a[href^="mailto:"]').href;
  window.location.href = address + '?subject=' + encodeURIComponent('Заявка на выезд') +
    '&body=' + encodeURIComponent(body);
}

form.addEventListener('submit', handleSubmit);

// Временные ориентиры и источники приведены в PRICING.md.
const hourly = { label: 'Время работы ППУ', unit: 'ч', max: 24, initial: 4, rate: 2900 };
const rates = {
  tank: { label: 'Объём ёмкости', unit: 'м³', max: 100, initial: 25, rate: 350,
    title: 'Пропарка цистерн', hint: 'На время пропарки влияют тип продукта и количество осадка на стенках.' },
  ice: { label: 'Площадь обработки', unit: 'м²', max: 1000, initial: 250, rate: 130,
    title: 'Очистка от снега и льда', hint: 'Укажите только участок со снегом и наледью. Стоимость зависит от толщины льда и доступа к арматуре.' },
  vehicle: { ...hourly, title: 'Отогрев и мойка техники', hint: 'Учитывайте количество машин и степень обмерзания узлов.' },
  wax: { ...hourly, title: 'Удаление парафина', hint: 'Время очистки зависит от длины трубопровода и толщины отложений.' },
  equipment: { ...hourly, title: 'Разогрев оборудования', hint: 'Для уточнения времени понадобятся размеры и начальная температура оборудования.' },
  oil: { ...hourly, title: 'Разогрев нефтепродуктов', hint: 'Уточните вид продукта, объём и требуемую температуру нагрева.' },
  well: { ...hourly, title: 'Обслуживание скважин', hint: 'Учтена только работа ППУ. Переезды между скважинами рассчитываем отдельно.' },
  spill: { ...hourly, title: 'Разливы нефтепродуктов', hint: 'Только работа ППУ на месте разлива. Откачка, вывоз и утилизация в расчёт не входят.' },
};

const price = document.querySelector('#price');
const job = price.querySelector('#job');
const quantity = price.querySelector('#quantity');
const summary = form.querySelector('#request-summary');
const cost = price.querySelector('#cost');
const format = new Intl.NumberFormat('ru-RU', { useGrouping: 'always' });
const services = new Map();

function calculate() {
  const { unit, rate } = rates[job.value];
  const amount = format.format(quantity.valueAsNumber) + ' ' + unit;
  quantity.setAttribute('aria-valuetext', amount);
  price.querySelector('#amount').textContent = amount;
  price.querySelector('#formula').textContent = amount + ' × ' + format.format(rate) + ' ₽/' + unit;
  cost.value = format.format(quantity.valueAsNumber * rate) + ' ₽';
}

function selectJob() {
  const current = rates[job.value];
  price.querySelector('#measure').textContent = current.label;
  price.querySelector('#factor').textContent = current.hint;
  quantity.max = current.max;
  quantity.value = current.initial;
  price.querySelector('#upper').textContent = format.format(current.max) + ' ' + current.unit;
  calculate();
}

document.querySelectorAll('.service-card').forEach((card) => {
  const key = card.dataset.rate;
  services.set(key, card.dataset.service);
  job.add(new Option(rates[key].title, key));
  card.addEventListener('click', () => {
    job.value = key;
    selectJob();
    price.scrollIntoView();
    job.focus({ preventScroll: true });
  });
});

job.addEventListener('change', selectJob);
quantity.addEventListener('input', calculate);
job.value = 'ice';
selectJob();
price.hidden = false;

price.querySelector('a').addEventListener('click', () => {
  form.elements.service.value = services.get(job.value);
  summary.textContent = rates[job.value].label + ' — ' + quantity.getAttribute('aria-valuetext') +
    '. Ориентир без выезда — ' + cost.value + '.';
  summary.hidden = false;
  setInvalidField(form.elements.service, false);
  hideFormError();
  form.elements.name.focus({ preventScroll: true });
});
form.elements.service.addEventListener('change', () => { summary.hidden = true; });

// Лайтбокс галереи: бесконечная лента кадров — как системная галерея на телефоне.
// Кадр следует за пальцем, переход едет по ленте без «отскока», соседние кадры
// предзагружены, поэтому свайп мгновенный.
function createLightbox() {
  const overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.hidden = true;

  const track = document.createElement('div');
  track.className = 'lightbox-track';
  // Три слайда: сосед слева, текущий кадр, сосед справа. После каждого
  // перехода слайды перезаполняются вокруг нового кадра — лента бесконечна.
  const slides = [0, 1, 2].map(() => {
    const slide = document.createElement('div');
    slide.className = 'lightbox-slide';
    const img = document.createElement('img');
    img.alt = '';
    img.draggable = false;
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.addEventListener('click', (e) => e.stopPropagation());
    const caption = document.createElement('p');
    caption.className = 'lightbox-caption';
    slide.append(img, video, caption);
    track.append(slide);
    return { slide, img, video, caption };
  });
  overlay.append(track);

  const prevBtn = document.createElement('button');
  prevBtn.className = 'lightbox-nav lightbox-prev';
  prevBtn.type = 'button';
  prevBtn.textContent = '‹';
  prevBtn.setAttribute('aria-label', 'Предыдущий кадр');
  const nextBtn = document.createElement('button');
  nextBtn.className = 'lightbox-nav lightbox-next';
  nextBtn.type = 'button';
  nextBtn.textContent = '›';
  nextBtn.setAttribute('aria-label', 'Следующий кадр');
  const closeBtn = document.createElement('button');
  closeBtn.className = 'lightbox-close';
  closeBtn.type = 'button';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Закрыть');
  [prevBtn, nextBtn, closeBtn].forEach((btn) =>
    btn.addEventListener('click', (e) => e.stopPropagation())
  );
  overlay.append(prevBtn, nextBtn, closeBtn);

  const items = [...document.querySelectorAll('.gallery-item')].map((item) => ({
    src: item.dataset.full,
    poster: item.querySelector('img')?.getAttribute('src') || '',
    isVideo: item.dataset.type === 'video',
    caption: item.dataset.caption || '',
  }));
  let index = 0;
  let animating = false;
  let dragJustHappened = false;

  const wrap = (i) => (i + items.length) % items.length;

  // Ширина слайда равна ширине ленты — каждый слайд занимает 100% её ширины.
  function slideWidth() {
    return track.clientWidth || window.innerWidth;
  }

  function stopVideo(slide) {
    slide.video.pause();
    slide.video.removeAttribute('src');
    slide.video.load();
  }

  // Заполняет слайд конкретным кадром. Активный слайд показывает видео,
  // соседние — только постер-превью, чтобы свайп был мгновенным.
  function fillSlide(slide, item, isActive) {
    // При смене кадра зум сбрасывается — трансформы чистятся.
    slide.img.style.transform = '';
    slide.video.style.transform = '';
    if (item.isVideo && isActive) {
      slide.video.hidden = false;
      slide.img.hidden = true;
      if (slide.video.getAttribute('src') !== item.src) {
        slide.video.poster = item.poster;
        slide.video.src = item.src;
      }
    } else {
      // Видео на неактивном слайде выгружаем — память не течёт.
      stopVideo(slide);
      slide.video.hidden = true;
      slide.img.hidden = false;
      // У видео на соседнем слайде показываем постер вместо самого видео.
      const src = item.isVideo ? item.poster : item.src;
      if (slide.img.getAttribute('src') !== src) slide.img.src = src;
    }
    slide.caption.textContent = item.caption;
    slide.caption.hidden = !item.caption;
  }

  // Ставит ленту в центральное положение без анимации.
  function snapToCenter() {
    track.style.transition = 'none';
    track.style.transform = `translateX(${-slideWidth()}px)`;
    // Фиксируем позицию до следующей анимации, чтобы не было скачка.
    track.offsetHeight;
  }

  // Полное заполнение ленты: открыть лайтбокс или изменить размер окна.
  function renderAll() {
    zoomScale = 1;
    zoomX = 0;
    zoomY = 0;
    fillSlide(slides[0], items[wrap(index - 1)], false);
    fillSlide(slides[1], items[index], true);
    fillSlide(slides[2], items[wrap(index + 1)], false);
    snapToCenter();
  }

  // Завершение перехода: кадр, к которому приехали, уже показан на своём
  // слайде, поэтому «вращаем» слайды (flex-order, без перестройки DOM —
  // чтобы не сбрасывать медиаэлементы) и перезаполняем только ушедшие за край.
  // Картинка текущего кадра не перезагружается — подпись всегда ей соответствует.
  function settle(dir) {
    index = wrap(index + dir);
    if (dir > 0) slides.push(slides.shift());
    else slides.unshift(slides.pop());
    slides.forEach((s, i) => {
      s.slide.style.order = i;
    });
    fillSlide(slides[0], items[wrap(index - 1)], false);
    fillSlide(slides[2], items[wrap(index + 1)], false);
    // Слайд в центре мог быть видеососедом — переводим его на видео.
    fillSlide(slides[1], items[index], true);
    // Зум не переходит на соседний кадр.
    zoomScale = 1;
    zoomX = 0;
    zoomY = 0;
    snapToCenter();
    animating = false;
  }

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Плавно едет к target (px), затем один раз вызывает onDone.
  function animateTo(target, onDone) {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      track.removeEventListener('transitionend', finish);
      onDone();
    };
    if (prefersReducedMotion.matches) {
      finish();
      return;
    }
    track.style.transition = 'transform 0.25s ease-out';
    track.style.transform = `translateX(${target}px)`;
    track.addEventListener('transitionend', finish);
    // Страховка, если transitionend не придёт (вкладка в фоне).
    setTimeout(finish, 400);
  }

  function shift(dir) {
    if (animating) return;
    animating = true;
    animateTo(-slideWidth() * (1 + dir), () => settle(dir));
  }

  function close() {
    overlay.hidden = true;
    document.body.classList.remove('lightbox-open');
    slides.forEach(stopVideo);
  }

  function open(startIndex) {
    index = wrap(startIndex);
    overlay.hidden = false;
    renderAll();
    // Страница за лайтбоксом не должна прокручиваться.
    document.body.classList.add('lightbox-open');
  }

  prevBtn.addEventListener('click', () => shift(-1));
  nextBtn.addEventListener('click', () => shift(1));
  closeBtn.addEventListener('click', close);

  // Свайп (палец) и перетаскивание (мышь): лента едет за пальцем 1:1,
  // быстрый короткий жест («флик») тоже листает кадр.
  const SWIPE_THRESHOLD = 50;
  const FLICK_THRESHOLD = 30;
  const FLICK_MS = 250;
  const MAX_ZOOM = 3;
  let startX = null;
  let startY = null;
  let startT = 0;
  let dragging = false;

  // --- Зум кадра: щипок, двойной тап, колесо мыши, пан перетаскиванием ---
  let zoomScale = 1;
  let zoomX = 0;
  let zoomY = 0;
  let pinchBaseDist = 0;
  let pinchBaseScale = 1;
  let panning = false;
  let panLastX = 0;
  let panLastY = 0;
  let lastTapT = 0;
  let lastTapX = 0;
  let lastTapY = 0;

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  function centerSlideEl() {
    return slides.find((s) => s.slide.style.order === '1') || slides[1];
  }

  function centerMedia() {
    const s = centerSlideEl();
    if (!s) return null;
    return s.img.hidden ? (s.video.hidden ? null : s.video) : s.img;
  }

  // Размер видимого изображения внутри элемента (без полей letterbox).
  function mediaContentBox(media) {
    const elW = media.offsetWidth;
    const elH = media.offsetHeight;
    const natW = media.naturalWidth || media.videoWidth || elW;
    const natH = media.naturalHeight || media.videoHeight || elH;
    const k = Math.min(elW / natW, elH / natH);
    return { w: natW * k, h: natH * k };
  }

  function applyZoom(animate) {
    const media = centerMedia();
    if (!media) return;
    media.style.transition = animate ? 'transform 0.2s ease-out' : 'none';
    media.style.transform = `translate(${zoomX}px, ${zoomY}px) scale(${zoomScale})`;
  }

  function clampPan() {
    if (zoomScale <= 1) {
      zoomX = 0;
      zoomY = 0;
      return;
    }
    const media = centerMedia();
    if (!media) return;
    const { w, h } = mediaContentBox(media);
    const maxX = ((zoomScale - 1) * w) / 2;
    const maxY = ((zoomScale - 1) * h) / 2;
    zoomX = clamp(zoomX, -maxX, maxX);
    zoomY = clamp(zoomY, -maxY, maxY);
  }

  function resetZoom(animate) {
    zoomScale = 1;
    zoomX = 0;
    zoomY = 0;
    applyZoom(animate);
  }

  // Масштабирует кадр к s1, сохраняя экранную точку (fx, fy) на месте.
  function zoomAt(s1, fx, fy, animate) {
    const media = centerMedia();
    if (!media) return;
    const rect = media.getBoundingClientRect();
    zoomX += (fx - (rect.left + rect.width / 2)) * (1 - s1 / zoomScale);
    zoomY += (fy - (rect.top + rect.height / 2)) * (1 - s1 / zoomScale);
    zoomScale = s1;
    clampPan();
    applyZoom(animate);
  }

  function toggleZoom(x, y) {
    if (zoomScale > 1) resetZoom(true);
    else zoomAt(2, x, y, true);
  }

  function touchDist(touches) {
    return Math.hypot(
      touches[0].clientX - touches[1].clientX,
      touches[0].clientY - touches[1].clientY
    );
  }

  function press(x, y) {
    if (overlay.hidden || animating) return;
    startX = x;
    startY = y;
    startT = performance.now();
    if (zoomScale > 1) {
      // Увеличенный кадр перетаскивается, лента не листает.
      panning = true;
      panLastX = x;
      panLastY = y;
    } else {
      panning = false;
    }
  }

  function move(x, y) {
    if (animating) return;
    if (panning) {
      zoomX += x - panLastX;
      zoomY += y - panLastY;
      panLastX = x;
      panLastY = y;
      clampPan();
      applyZoom(false);
      return;
    }
    if (startX === null) return;
    const dx = x - startX;
    const dy = y - startY;
    if (!dragging && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
      dragging = true;
    }
    if (dragging) {
      track.style.transition = 'none';
      track.style.transform = `translateX(${-slideWidth() + dx}px)`;
    }
  }

  function release(x, y) {
    if (startX === null) return;
    const dx = x - startX;
    const dy = y - startY;
    const elapsed = performance.now() - startT;
    startX = startY = null;
    if (panning) {
      panning = false;
      dragJustHappened = true;
      setTimeout(() => { dragJustHappened = false; }, 0);
      return;
    }
    if (!dragging) return;
    dragging = false;
    dragJustHappened = true;
    setTimeout(() => { dragJustHappened = false; }, 0);
    const horizontal = Math.abs(dx) > Math.abs(dy);
    const passed =
      horizontal &&
      (Math.abs(dx) > SWIPE_THRESHOLD ||
        (Math.abs(dx) > FLICK_THRESHOLD && elapsed < FLICK_MS));
    animating = true;
    if (passed) {
      const dir = dx < 0 ? 1 : -1;
      animateTo(-slideWidth() * (1 + dir), () => settle(dir));
    } else {
      // Недолистали — лента мягко возвращается на текущий кадр.
      animateTo(-slideWidth(), () => { animating = false; });
    }
  }

  function onTouchEnd(e) {
    // Конец щипка: лёгкий зум возвращаем к единице,
    // оставшийся палец продолжает пан.
    if (pinchBaseDist && e.touches.length < 2) {
      pinchBaseDist = 0;
      if (zoomScale < 1.15) resetZoom(true);
      else if (e.touches.length === 1) {
        panning = true;
        panLastX = e.touches[0].clientX;
        panLastY = e.touches[0].clientY;
        startX = null;
      }
      return;
    }
    // Двойной тап — увеличить к точке тапа или вернуть как было.
    if (e.touches.length === 0 && !animating) {
      const t = e.changedTouches[0];
      const now = performance.now();
      if (now - lastTapT < 350 && Math.hypot(t.clientX - lastTapX, t.clientY - lastTapY) < 40) {
        lastTapT = 0;
        panning = false;
        toggleZoom(t.clientX, t.clientY);
        return;
      }
      lastTapT = now;
      lastTapX = t.clientX;
      lastTapY = t.clientY;
    }
    release(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
  }

  overlay.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2 && !animating) {
      // Второй палец: начинаем щипок, ленту не листаем.
      panning = false;
      dragging = false;
      startX = null;
      if (centerMedia()) {
        pinchBaseDist = touchDist(e.touches);
        pinchBaseScale = zoomScale;
      }
      return;
    }
    if (e.touches.length === 1) press(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  overlay.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && pinchBaseDist) {
      const s = clamp(pinchBaseScale * (touchDist(e.touches) / pinchBaseDist), 1, MAX_ZOOM);
      const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      zoomAt(s, mx, my, false);
      return;
    }
    move(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  overlay.addEventListener('touchend', onTouchEnd);
  overlay.addEventListener('mousedown', (e) => press(e.clientX, e.clientY));
  document.addEventListener('mousemove', (e) => move(e.clientX, e.clientY));
  document.addEventListener('mouseup', (e) => release(e.clientX, e.clientY));

  // Колесо мыши и двойной клик — зум на десктопе.
  overlay.addEventListener('wheel', (e) => {
    if (overlay.hidden) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.25 : 0.8;
    const s1 = clamp(zoomScale * factor, 1, MAX_ZOOM);
    if (s1 === zoomScale) return;
    zoomAt(s1, e.clientX, e.clientY, false);
  }, { passive: false });
  overlay.addEventListener('dblclick', (e) => {
    if (overlay.hidden) return;
    toggleZoom(e.clientX, e.clientY);
  });

  window.addEventListener('resize', () => {
    if (!overlay.hidden) renderAll();
  });

  overlay.addEventListener('click', (e) => {
    // Клик, которым закончили перетаскивание, не должен закрывать лайтбокс.
    if (dragJustHappened) return;
    // Тап по самому кадру не закрывает — иначе невозможен двойной тап для зума.
    const media = centerMedia();
    if (media && (e.target === media || media.contains(e.target))) return;
    close();
  });

  document.addEventListener('keydown', (e) => {
    if (overlay.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') shift(1);
    if (e.key === 'ArrowLeft') shift(-1);
  });

  return { overlay, open };
}

const lightbox = createLightbox();
document.body.append(lightbox.overlay);

document.querySelectorAll('.gallery-item').forEach((item, galleryIndex) => {
  item.addEventListener('click', () => lightbox.open(galleryIndex));
});
