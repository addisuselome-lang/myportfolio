'use strict';

/* ── NAV TOGGLE ─────────────────────────────────── */
function toggleNav() {
  document.getElementById('navLinks')?.classList.toggle('open');
  document.getElementById('hamburger')?.classList.toggle('active');
}

document.querySelectorAll('.nav-links a').forEach(a =>
  a.addEventListener('click', () => {
    document.getElementById('navLinks')?.classList.remove('open');
    document.getElementById('hamburger')?.classList.remove('active');
  })
);

/* ── ACTIVE NAV ─────────────────────────────────── */
(function () {
  const page = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach(a => {
    a.classList.toggle('active', a.getAttribute('href') === page);
  });
})();

/* ── NAVBAR SHADOW ON SCROLL ────────────────────── */
const navbar = document.querySelector('.navbar');
window.addEventListener('scroll', () => {
  if (!navbar) return;
  navbar.style.boxShadow = window.scrollY > 20
    ? '0 4px 30px rgba(0,0,0,0.5)'
    : 'none';
}, { passive: true });

/* ── TYPING ANIMATION ───────────────────────────── */
const typingEl = document.getElementById('typingText');
if (typingEl) {
  const phrases = ['Developer', 'AI Researcher', 'Problem Solver', 'Graphics Designer', 'Student & Builder'];
  let pi = 0, ci = 0, del = false, speed = 100;

  (function type() {
    const cur = phrases[pi];

    if (del) {
      ci--;
      typingEl.textContent = cur.substring(0, ci);
      speed = 45;
    } else {
      typingEl.textContent = cur.substring(0, ci + 1);
      ci++;
      speed = 110;
    }

    if (!del && ci === cur.length)       { speed = 1800; del = true; }
    else if (del && ci === 0)            { del = false; pi = (pi + 1) % phrases.length; speed = 400; }

    setTimeout(type, speed);
  })();
}

/* ── SCROLL REVEAL ──────────────────────────────── */
setTimeout(() => {
  const els = document.querySelectorAll('.card,.timeline-item,.hobby-card,.cert-card,.fact-item,.value-item');
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.style.opacity = '1';
        e.target.style.transform = 'translateY(0)';
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });

  els.forEach((el, i) => {
    el.style.cssText += `opacity:0;transform:translateY(20px);transition:opacity .45s ease ${i * 0.04}s,transform .45s ease ${i * 0.04}s`;
    io.observe(el);
  });
}, 80);

/* ── SKILL BARS ─────────────────────────────────── */
const bars = document.querySelectorAll('.skill-bar-fill');
if (bars.length) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.style.width = e.target.dataset.width + '%';
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.3 });
  bars.forEach(b => io.observe(b));
}

/* ── CONTACT FORM ───────────────────────────────── */
const form = document.getElementById('contactForm');
if (form) {
  const msgField  = document.getElementById('message');
  const charCount = document.getElementById('charCount');

  // Character counter
  msgField?.addEventListener('input', () => {
    const n = Math.min(msgField.value.length, 500);
    if (msgField.value.length > 500) msgField.value = msgField.value.slice(0, 500);
    charCount.textContent = `${n} / 500`;
    charCount.style.color = n >= 480 ? '#fb923c' : 'var(--text-muted)';
  });

  // Validators
  const rules = {
    firstName: v => v.trim().length >= 2  ? '' : 'At least 2 characters required.',
    lastName:  v => v.trim().length >= 2  ? '' : 'At least 2 characters required.',
    email:     v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter a valid email.',
    subject:   v => v !== ''              ? '' : 'Please select a subject.',
    message:   v => v.trim().length >= 20 ? '' : 'At least 20 characters required.',
  };

  function check(id) {
    const f = document.getElementById(id);
    const e = document.getElementById(id + 'Error');
    if (!f || !e) return true;
    const err = rules[id]?.(f.value) ?? '';
    e.textContent = err;
    f.classList.toggle('error', !!err);
    f.classList.toggle('valid', !err);
    return !err;
  }

  const fields = ['firstName', 'lastName', 'email', 'subject', 'message'];
  fields.forEach(id => {
    const f = document.getElementById(id);
    f?.addEventListener('blur',  () => check(id));
    f?.addEventListener('input', () => { if (f.classList.contains('error')) check(id); });
  });

  // Submit → Web3Forms (free, no backend needed)
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!fields.map(check).every(Boolean)) return;

    const btn      = document.getElementById('submitBtn');
    const btnText  = document.getElementById('submitText');
    const success  = document.getElementById('formSuccess');
    const errorBox = document.getElementById('formError');

    btn.disabled = true;
    btnText.textContent = 'Sending…';
    if (errorBox) errorBox.classList.remove('show');

    try {
      const formData = {
        access_key:  document.querySelector('[name="access_key"]').value,
        subject:     'New Portfolio Contact — ' + document.getElementById('subject').value,
        from_name:   document.getElementById('firstName').value + ' ' + document.getElementById('lastName').value,
        email:       document.getElementById('email').value,
        message:
          'Name: '    + document.getElementById('firstName').value + ' ' + document.getElementById('lastName').value + '\n' +
          'Email: '   + document.getElementById('email').value    + '\n' +
          'Subject: ' + document.getElementById('subject').value  + '\n\n' +
          document.getElementById('message').value,
        botcheck: '',
      };

      const res  = await fetch('https://api.web3forms.com/submit', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body:    JSON.stringify(formData),
      });

      const data = await res.json();

      if (data.success) {
        form.reset();
        fields.forEach(id => document.getElementById(id)?.classList.remove('valid', 'error'));
        if (charCount) charCount.textContent = '0 / 500';
        success.classList.add('show');
        setTimeout(() => success.classList.remove('show'), 7000);
      } else {
        const msg = data.message || 'Something went wrong. Please try again.';
        errorBox.textContent = msg;
        errorBox.classList.add('show');
      }
    } catch {
      errorBox.textContent = 'Network error. Check your connection and try again.';
      errorBox.classList.add('show');
    } finally {
      btn.disabled = false;
      btnText.textContent = 'Send Message';
    }
  });
}
