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

// Лайтбокс галереи: фото и видео.
function createLightbox() {
  const overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.hidden = true;
  const img = document.createElement('img');
  img.alt = '';
  const video = document.createElement('video');
  video.controls = true;
  video.playsInline = true;
  video.addEventListener('click', (e) => e.stopPropagation());
  overlay.append(img, video);

  function close() {
    overlay.hidden = true;
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  function open(src, isVideo) {
    if (isVideo) {
      img.hidden = true;
      video.hidden = false;
      video.src = src;
      overlay.hidden = false;
    } else {
      video.pause();
      video.hidden = true;
      img.hidden = false;
      img.src = src;
      overlay.hidden = false;
    }
  }

  overlay.addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
  return { overlay, open };
}

const lightbox = createLightbox();
document.body.append(lightbox.overlay);

document.querySelectorAll('.gallery-item').forEach((item) => {
  item.addEventListener('click', () =>
    lightbox.open(item.dataset.full, item.dataset.type === 'video')
  );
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
