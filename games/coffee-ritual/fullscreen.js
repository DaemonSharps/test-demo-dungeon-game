export function setupFullscreen(documentRef = document, windowRef = window) {
  const screen = documentRef.getElementById('game-screen');
  const button = documentRef.getElementById('fullscreen-toggle');
  const {navigator} = windowRef;
  if (navigator.standalone || windowRef.matchMedia('(display-mode: standalone)').matches) return;

  // Detect capabilities for the native button. The device only selects the fallback instructions.
  const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  function showHomeScreenHelp() {
    const help = documentRef.getElementById('fullscreen-help');
    help.hidden = false;
    if (documentRef.getElementById('quality-panel').hidden) documentRef.getElementById('quality-toggle').click();
    help.focus();
  }

  if (!documentRef.fullscreenEnabled || !screen.requestFullscreen || !documentRef.exitFullscreen) {
    if (!appleMobile) return;
    button.removeAttribute('aria-pressed');
    button.setAttribute('aria-label', 'Как открыть игру без панелей Safari');
    button.setAttribute('aria-controls', 'quality-panel');
    button.title = button.getAttribute('aria-label');
    button.addEventListener('click', showHomeScreenHelp);
    button.hidden = false;
    return;
  }

  let switching = false;
  const isFullscreen = () => documentRef.fullscreenElement === screen;
  function syncButton() {
    const active = isFullscreen();
    button.setAttribute('aria-pressed', String(active));
    button.title = active ? 'Выйти из полноэкранного режима' : 'На весь экран';
  }

  documentRef.addEventListener('fullscreenchange', syncButton);
  button.addEventListener('click', async () => {
    if (switching) return;
    switching = true;
    try {
      if (isFullscreen()) await documentRef.exitFullscreen();
      else await screen.requestFullscreen({navigationUI: 'hide'});
    } catch {
      if (appleMobile && !isFullscreen()) showHomeScreenHelp();
      else documentRef.getElementById('status-text').textContent = 'Не удалось переключить полноэкранный режим.';
    } finally {
      switching = false;
      syncButton();
    }
  });
  syncButton();
  button.hidden = false;
}
