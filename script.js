const menuCards = document.querySelectorAll('.menu-card');
const vehicleCards = document.querySelectorAll('.vehicle-card');
const swatches = document.querySelectorAll('.swatch');
const weatherToggles = document.querySelectorAll('.toggle');
const scene = document.querySelector('.simulator-scene');
const launchButtons = document.querySelectorAll('.launch-btn, .primary-btn');
const loadingScreen = document.querySelector('.loading-screen');
const previewOverlay = document.querySelector('.preview-overlay');

menuCards.forEach((button) => {
  button.addEventListener('click', () => {
    menuCards.forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    const targetId = button.getAttribute('data-target');
    const target = document.getElementById(targetId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

vehicleCards.forEach((card) => {
  card.addEventListener('click', () => {
    vehicleCards.forEach((item) => item.classList.remove('active'));
    card.classList.add('active');
  });
});

swatches.forEach((swatch) => {
  swatch.addEventListener('click', () => {
    const group = swatch.closest('.swatches');
    group.querySelectorAll('.swatch').forEach((item) => item.classList.remove('active'));
    swatch.classList.add('active');
    const color = swatch.getAttribute('data-color');
    if (previewOverlay) {
      previewOverlay.style.borderColor = `${color}22`;
      previewOverlay.querySelector('p').textContent = `Paint Sync • Neon ${color.toUpperCase()} • Carbon Rims`;
    }
  });
});

weatherToggles.forEach((toggle) => {
  toggle.addEventListener('click', () => {
    weatherToggles.forEach((item) => item.classList.remove('active'));
    toggle.classList.add('active');
    if (scene) {
      const weather = toggle.getAttribute('data-weather');
      scene.setAttribute('data-weather', weather);
    }
  });
});

launchButtons.forEach((button) => {
  button.addEventListener('click', () => {
    if (!loadingScreen) return;
    loadingScreen.classList.add('active');
    setTimeout(() => {
      loadingScreen.classList.remove('active');
      document.getElementById('play-view')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 1400);
  });
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    // Offline support optional in unsupported environments.
  });
}
