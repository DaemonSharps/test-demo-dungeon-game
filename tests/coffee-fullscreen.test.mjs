import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setupFullscreen} from '../games/coffee-ritual/fullscreen.js';

function element(hidden = false) {
  const handlers = new Map(), attributes = new Map([['aria-pressed', 'false']]);
  return {
    hidden,
    attributes,
    addEventListener(type, handler) { handlers.set(type, handler); },
    setAttribute(name, value) { attributes.set(name, value); },
    getAttribute(name) { return attributes.get(name); },
    removeAttribute(name) { attributes.delete(name); },
    click() { return handlers.get('click')?.(); },
    emit(type) { handlers.get(type)?.(); },
    focus() { this.focused = true; }
  };
}

function fixture({native = false, iPhone = false, standalone = false} = {}) {
  const screen = element(), button = element(true), panel = element(true), help = element(true), status = element();
  const settings = {click() { panel.hidden = !panel.hidden; }};
  const elements = {'game-screen': screen, 'fullscreen-toggle': button, 'quality-panel': panel,
    'quality-toggle': settings, 'fullscreen-help': help, 'status-text': status};
  const documentRef = {...element(), fullscreenEnabled: native, fullscreenElement: null,
    getElementById: id => elements[id]};
  if (native) {
    screen.requestFullscreen = async options => {
      assert.equal(options.navigationUI, 'hide');
      documentRef.fullscreenElement = screen;
      documentRef.emit('fullscreenchange');
    };
    documentRef.exitFullscreen = async () => {
      documentRef.fullscreenElement = null;
      documentRef.emit('fullscreenchange');
    };
  }
  const windowRef = {navigator: {userAgent: iPhone ? 'iPhone' : 'Android'}, matchMedia: () => ({matches: standalone})};
  setupFullscreen(documentRef, windowRef);
  return {screen, button, panel, help, status, documentRef};
}

test('the native fullscreen toggle enters and exits fullscreen from a click', async () => {
  const {screen, button, help, documentRef} = fixture({native: true});
  assert.equal(button.hidden, false);
  await button.click();
  assert.equal(documentRef.fullscreenElement, screen);
  assert.equal(button.getAttribute('aria-pressed'), 'true');
  await button.click();
  assert.equal(documentRef.fullscreenElement, null);
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  assert.equal(help.hidden, true);
});

test('an iPhone without element fullscreen opens and focuses the home-screen instructions', () => {
  const {button, panel, help} = fixture({iPhone: true});
  assert.equal(button.hidden, false);
  assert.equal(button.attributes.has('aria-pressed'), false);
  button.click();
  assert.equal(panel.hidden, false);
  assert.equal(help.hidden, false);
  assert.equal(help.focused, true);
  button.click();
  assert.equal(panel.hidden, false);
});

test('an iPhone gets the installation instructions when its native request is rejected', async () => {
  const {screen, button, panel, help} = fixture({native: true, iPhone: true});
  screen.requestFullscreen = async () => { throw new Error('Fullscreen is unavailable'); };
  await button.click();
  assert.equal(panel.hidden, false);
  assert.equal(help.hidden, false);
  assert.equal(button.getAttribute('aria-pressed'), 'false');
});

test('standalone and unsupported browsers hide the toggle when there is no action to offer', () => {
  assert.equal(fixture({iPhone: true, standalone: true}).button.hidden, true);
  assert.equal(fixture().button.hidden, true);
});

test('the home-screen app opens the same game path in a standalone window', () => {
  const base = new URL('../games/coffee-ritual/', import.meta.url);
  const html = readFileSync(new URL('index.html', base), 'utf8');
  assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/);
  const manifestPath = html.match(/<link rel="manifest" href="([^"]+)">/)[1];
  const manifestUrl = new URL(manifestPath, base);
  const manifest = JSON.parse(readFileSync(manifestUrl, 'utf8'));
  assert.equal(new URL(manifest.start_url, manifestUrl).href, base.href);
  assert.equal(manifest.display, 'standalone');
});
