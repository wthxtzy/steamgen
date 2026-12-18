// Поведение лендинга: навигация, карточки услуг, форма заявки, анимации.
// Вся работа с сетью (отправка формы) — TODO(backend): бэкенда пока нет.

const form = document.querySelector('#request-form');
const formError = document.querySelector('#form-error');
const formSuccess = document.querySelector('#form-success');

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

function submitRequest(data) {
  // TODO(backend): заменить на отправку в Telegram-бот или на почту заказчика.
  return new Promise((resolve) => setTimeout(resolve, 400));
}

function isFieldEmpty(field) {
  return field.tagName === 'SELECT' || field.type === 'tel'
    ? !field.value
    : !field.value.trim();
}

async function handleSubmit(event) {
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

  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = 'Отправляем…';
  try {
    await submitRequest(data);
    form.reset();
    formSuccess.hidden = false;
    formError.hidden = true;
    submitButton.hidden = true;
  } catch {
    showFormError('Не получилось отправить. Позвоните нам — так даже быстрее.');
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = 'Отправить заявку';
  }
}

form.addEventListener('submit', handleSubmit);

// Карточка услуги подставляет услугу в форму и скроллит к ней.
document.querySelectorAll('.service-card').forEach((card) => {
  card.addEventListener('click', () => {
    const service = card.dataset.service;
    const select = form.elements.service;
    const option = [...select.options].find((opt) => opt.value === service);
    if (option) select.value = service;

    formSuccess.hidden = true;
    hideFormError();
    document.querySelector('#kontakty').scrollIntoView({ behavior: 'smooth' });
    select.focus({ preventScroll: true });
  });
});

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
    video.preload = 'none';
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
    if (item.isVideo && isActive) {
      slide.video.hidden = false;
      if (slide.video.getAttribute('src') !== item.src) {
        slide.video.src = item.src;
        // Постер держим на экране, пока видео не готово к воспроизведению.
        slide.img.hidden = false;
        slide.video.addEventListener(
          'canplay',
          () => {
            slide.img.hidden = true;
          },
          { once: true }
        );
      } else {
        slide.img.hidden = true;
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
  let startX = null;
  let startY = null;
  let startT = 0;
  let dragging = false;

  function press(x, y) {
    if (overlay.hidden || animating) return;
    startX = x;
    startY = y;
    startT = performance.now();
  }

  function move(x, y) {
    if (startX === null || animating) return;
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

  overlay.addEventListener('touchstart', (e) =>
    press(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  overlay.addEventListener('touchmove', (e) =>
    move(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  overlay.addEventListener('touchend', (e) =>
    release(e.changedTouches[0].clientX, e.changedTouches[0].clientY));
  overlay.addEventListener('mousedown', (e) => press(e.clientX, e.clientY));
  document.addEventListener('mousemove', (e) => move(e.clientX, e.clientY));
  document.addEventListener('mouseup', (e) => release(e.clientX, e.clientY));

  window.addEventListener('resize', () => {
    if (!overlay.hidden) renderAll();
  });

  overlay.addEventListener('click', () => {
    // Клик, которым закончили перетаскивание, не должен закрывать лайтбокс.
    if (!dragJustHappened) close();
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

// Плавное появление секций при скролле.
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.1 },
);

document.querySelectorAll('.section, .steps li, .service-card').forEach((el) => {
  el.classList.add('reveal');
  revealObserver.observe(el);
});
