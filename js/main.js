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

// Лайтбокс галереи: фото и видео, свайпы, перетаскивание мышью и стрелки клавиатуры.
function createLightbox() {
  const overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.hidden = true;
  const media = document.createElement('div');
  media.className = 'lightbox-media';
  const img = document.createElement('img');
  img.alt = '';
  const video = document.createElement('video');
  video.controls = true;
  video.playsInline = true;
  video.addEventListener('click', (e) => e.stopPropagation());
  const caption = document.createElement('p');
  caption.className = 'lightbox-caption';
  media.append(img, video, caption);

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
  overlay.append(media, prevBtn, nextBtn, closeBtn);

  const items = [...document.querySelectorAll('.gallery-item')].map((item) => ({
    src: item.dataset.full,
    isVideo: item.dataset.type === 'video',
    caption: item.dataset.caption || '',
  }));
  let index = 0;
  let dragJustHappened = false;

  function stopVideo() {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }

  function show(nextIndex) {
    // Зацикливаем просмотр: после последнего кадра — снова первый.
    index = (nextIndex + items.length) % items.length;
    const item = items[index];
    if (item.isVideo) {
      img.hidden = true;
      video.hidden = false;
      video.src = item.src;
    } else {
      // Уходим с видео — полностью останавливаем и выгружаем его.
      stopVideo();
      video.hidden = true;
      img.hidden = false;
      img.src = item.src;
    }
    // Подпись описывает, что происходит в кадре или ролике.
    caption.textContent = item.caption;
    caption.hidden = !item.caption;
    media.style.transition = '';
    media.style.transform = '';
  }

  function close() {
    overlay.hidden = true;
    stopVideo();
  }

  function open(startIndex) {
    show(startIndex);
    overlay.hidden = false;
  }

  const next = () => show(index + 1);
  const prev = () => show(index - 1);
  prevBtn.addEventListener('click', prev);
  nextBtn.addEventListener('click', next);
  closeBtn.addEventListener('click', close);

  // Свайп (палец) и перетаскивание (мышь): общий порог и логика.
  const SWIPE_THRESHOLD = 50;
  let startX = null;
  let startY = null;
  let dragging = false;

  function press(x, y) {
    if (overlay.hidden) return;
    startX = x;
    startY = y;
  }
  function move(x, y) {
    if (startX === null) return;
    const dx = x - startX;
    const dy = y - startY;
    if (!dragging && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
      dragging = true;
    }
    if (dragging) {
      // Кадр следует за пальцем/мышью без инерции.
      media.style.transition = 'none';
      media.style.transform = `translateX(${dx}px)`;
    }
  }
  function release(x, y) {
    if (startX === null) return;
    const dx = x - startX;
    const dy = y - startY;
    startX = startY = null;
    if (!dragging) return;
    dragging = false;
    dragJustHappened = true;
    setTimeout(() => { dragJustHappened = false; }, 0);
    media.style.transition = '';
    media.style.transform = '';
    if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) next(); else prev();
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

  overlay.addEventListener('click', () => {
    // Клик, которым закончили перетаскивание, не должен закрывать лайтбокс.
    if (!dragJustHappened) close();
  });

  document.addEventListener('keydown', (e) => {
    if (overlay.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') next();
    if (e.key === 'ArrowLeft') prev();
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
