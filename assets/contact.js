'use strict';

const contactForm = document.querySelector('#contact-form');
const formStatus = document.querySelector('#form-status');
const linkedin = document.querySelector('#linkedin-draft');
contactForm.addEventListener('input', () => { formStatus.textContent = ''; });
contactForm.addEventListener('submit', async event => {
  event.preventDefault();
  const data = new FormData(contactForm);
  const subject = data.get('besoin');
  const message = data.get('message').trim();
  const name = data.get('nom').trim();
  if (!name || !message) {
    formStatus.dataset.state = 'error';
    formStatus.textContent = 'Indiquez votre nom et votre message.';
    return;
  }
  const text = ['Bonjour Mehmet,', subject && 'Ma demande concerne « ' + subject + ' ».', message, name].filter(Boolean).join('\n\n');
  try {
    await navigator.clipboard.writeText(text);
    formStatus.dataset.state = 'success';
    formStatus.textContent = 'Message copié. Ouvrez LinkedIn pour le coller et l’envoyer.';
    linkedin.focus({preventScroll:true});
  } catch {
    const draft = document.createElement('textarea');
    draft.value = text;
    draft.readOnly = true;
    draft.rows = 5;
    draft.setAttribute('aria-label', 'Message à copier');
    formStatus.dataset.state = 'error';
    formStatus.textContent = 'Copiez ce texte manuellement, puis envoyez-le via LinkedIn.';
    formStatus.append(draft);
    draft.select();
  }
});
