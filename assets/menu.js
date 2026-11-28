// Menu mobile condiviso da tutte le pagine.
// Apertura e chiusura solo con style.display (l'unico metodo affidabile su iOS Safari) + dissolvenza di opacità.
(function () {
  var btn = document.getElementById('hbg-btn');
  var overlay = document.getElementById('hbg-overlay');
  if (!btn || !overlay) return;
  var spans = btn.querySelectorAll('span');
  var isOpen = false;

  function open() {
    isOpen = true;
    overlay.style.display = 'flex';
    setTimeout(function () { overlay.style.opacity = '0'; }, 10);
    setTimeout(function () {
      overlay.style.transition = 'opacity 0.3s ease';
      overlay.style.opacity = '1';
    }, 20);
    spans[0].style.transform = 'translateY(6px) rotate(45deg)';
    spans[1].style.opacity = '0';
    spans[2].style.transform = 'translateY(-6px) rotate(-45deg)';
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-label', 'Chiudi menu');
  }

  function close() {
    isOpen = false;
    overlay.style.opacity = '0';
    setTimeout(function () {
      overlay.style.display = 'none';
      overlay.style.opacity = '';
      overlay.style.transition = '';
    }, 300);
    spans[0].style.transform = '';
    spans[1].style.opacity = '';
    spans[2].style.transform = '';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Apri menu');
  }

  btn.addEventListener('click', function (e) {
    e.preventDefault();
    e.stopPropagation();
    isOpen ? close() : open();
  });

  overlay.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () { close(); });
  });

  document.addEventListener('keydown', function (e) {
    if (isOpen && e.key === 'Escape') { close(); btn.focus(); }
  });
})();
