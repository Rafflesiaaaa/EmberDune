import { STORAGE_KEY, escapeHtml } from '../core/utils';
import { CLASSES_CONFIG } from '../data/classes';
import { EmberAudio } from '../engine/audio';
import { EmberArt, type MenuSceneData } from '../engine/pixelArt';
import {
  decodeSaveBase64,
  downloadSaveJsonFile,
  encodeSaveBase64,
  getBackupFolderName,
  importSaveJson,
  isFileBackupSupported,
  mergeLoadedState,
  pickBackupDirectory,
  saveGame,
} from '../state/persistence';
import { gameState, runtime } from '../state/store';
import type { ClassId } from '../types/game';

interface MenuCallbacks {
  onContinue: () => void;
  onStartNew: () => void;
}

let callbacks: MenuCallbacks = {
  onContinue: () => {},
  onStartNew: () => {},
};

let sceneData: MenuSceneData | null = null;
let menuRaf: number | null = null;
let sceneTargetScale = 4;
let menuBound = false;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: Record<string, string>,
  ...kids: Array<Node | string | null | undefined>
): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (attrs) {
    Object.entries(attrs).forEach(([k, v]) => {
      if (v != null) n.setAttribute(k, v);
    });
  }
  kids.forEach((k) => {
    if (k != null) n.append(k);
  });
  return n;
}

function getEl<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function peekSavedSummary(): Record<string, any> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function showNotice(msg: string, kind = 'info'): void {
  const box = getEl('em-notice');
  if (!box) return;
  box.textContent = msg;
  box.dataset.kind = kind;
  box.hidden = false;
}

function clearNotice(): void {
  const box = getEl('em-notice');
  if (box) box.hidden = true;
}

function closePanel(): void {
  const veil = getEl('em-veil');
  if (!veil || veil.hidden) return;
  veil.hidden = true;
  const firstBtn = document.querySelector<HTMLElement>('#em-nav .em-btn');
  firstBtn?.focus();
}

function openPanel(titleStr: string, buildFn: (body: HTMLElement) => void): void {
  const titleEl = getEl('em-panel-title');
  const bodyEl = getEl('em-panel-body');
  const veil = getEl('em-veil');
  if (!titleEl || !bodyEl || !veil) return;

  const titleCvs = EmberArt.text(titleStr, '#ecd493');
  titleCvs.style.height = '16px';
  titleCvs.style.width = 'auto';
  titleEl.replaceChildren(titleCvs);
  bodyEl.replaceChildren();
  buildFn(bodyEl);
  veil.hidden = false;
  getEl('em-panel-close')?.focus();
}

function menuButton(
  label: string,
  opts: { primary?: boolean; sub?: string; onClick: () => void },
): HTMLButtonElement {
  const b = el('button', {
    class: `em-btn ${opts.primary ? 'em-primary' : ''}`,
    type: 'button',
  });
  const textCvs = EmberArt.text(label, opts.primary ? '#fff6dd' : '#eadfbe');
  textCvs.style.height = opts.primary ? '22px' : '15px';
  textCvs.style.width = 'auto';
  b.append(textCvs);
  if (opts.sub) b.append(el('span', { class: 'em-sub' }, opts.sub));
  b.addEventListener('click', () => {
    EmberAudio.unlock();
    EmberAudio.sfx('ui');
    opts.onClick();
  });
  return b;
}

function showLoadErrorPanel(raw: string): void {
  openPanel('SAVE CORRUPTED', (body) => {
    body.append(
      el('p', {}, 'Stored local save could not be parsed cleanly. You can copy it below or start a fresh chronicle.'),
      el('textarea', { rows: '4', readonly: 'readonly' }, raw),
      el(
        'div',
        { class: 'em-actions' },
        (() => {
          const b = el('button', { class: 'em-small em-danger', type: 'button' }, 'Delete Corrupted Save');
          b.addEventListener('click', () => {
            localStorage.removeItem(STORAGE_KEY);
            closePanel();
            renderNav();
            showNotice('Corrupted save removed.');
          });
          return b;
        })(),
      ),
    );
  });
}

function openSaveVaultModal(): void {
  openPanel('SAVE VAULT & BACKUPS', (body) => {
    const status = el('p', { class: 'em-status' }, '');
    const setStatus = (msg: string, err = false) => {
      status.textContent = msg;
      status.dataset.kind = err ? 'error' : 'info';
    };

    const ta = el('textarea', {
      rows: '4',
      placeholder: 'Paste Base64 save or JSON snapshot here...',
    }) as HTMLTextAreaElement;

    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing) {
      try {
        mergeLoadedState(JSON.parse(existing));
        ta.value = encodeSaveBase64();
      } catch {
        ta.value = existing;
      }
    }

    const actions = el('div', { class: 'em-actions' });

    const dlJsonBtn = el('button', { class: 'em-small', type: 'button' }, 'Download .json');
    dlJsonBtn.addEventListener('click', () => {
      try {
        downloadSaveJsonFile();
        setStatus('Downloaded JSON snapshot!');
      } catch {
        setStatus('Unable to export current save.', true);
      }
    });

    const uploadInput = el('input', {
      type: 'file',
      accept: '.json,application/json',
      hidden: 'hidden',
    }) as HTMLInputElement;
    uploadInput.addEventListener('change', async () => {
      const file = uploadInput.files?.[0];
      if (!file) return;
      try {
        const parsed = importSaveJson(await file.text());
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        mergeLoadedState(parsed);
        setStatus(`Imported ${file.name}! Launching...`);
        renderNav();
        setTimeout(() => {
          closePanel();
          callbacks.onContinue();
        }, 320);
      } catch {
        setStatus('Invalid JSON or Base64 file.', true);
      } finally {
        uploadInput.value = '';
      }
    });

    const upJsonBtn = el('button', { class: 'em-small', type: 'button' }, 'Import .json');
    upJsonBtn.addEventListener('click', () => uploadInput.click());

    const folderBtn = el(
      'button',
      { class: 'em-small', type: 'button' },
      getBackupFolderName() ? `Folder: ${getBackupFolderName()}` : 'Connect Backup Folder',
    );
    if (!isFileBackupSupported()) folderBtn.disabled = true;
    folderBtn.addEventListener('click', async () => {
      try {
        const name = await pickBackupDirectory();
        folderBtn.textContent = `Folder: ${name}`;
        setStatus(`Auto-backup connected to ${name}/emberdune-latest.json`);
      } catch (err) {
        setStatus(err instanceof Error ? err.message : 'Folder selection cancelled.', true);
      }
    });

    const loadTxtBtn = el('button', { class: 'em-small', type: 'button' }, 'Load Text');
    loadTxtBtn.addEventListener('click', () => {
      try {
        const parsed = ta.value.trim().startsWith('{')
          ? importSaveJson(ta.value)
          : decodeSaveBase64(ta.value);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        mergeLoadedState(parsed);
        setStatus('Save restored! Starting adventure...');
        renderNav();
        setTimeout(() => {
          closePanel();
          callbacks.onContinue();
        }, 320);
      } catch {
        setStatus('Could not decode save payload.', true);
      }
    });

    const delBtn = el('button', { class: 'em-small em-danger', type: 'button' }, 'Delete Local Save');
    let confirmArmed = false;
    delBtn.addEventListener('click', () => {
      if (!confirmArmed) {
        confirmArmed = true;
        delBtn.textContent = 'Click Again to Erase';
        return;
      }
      localStorage.removeItem(STORAGE_KEY);
      renderNav();
      closePanel();
      showNotice('Local save erased.');
    });

    actions.append(dlJsonBtn, upJsonBtn, folderBtn, loadTxtBtn, delBtn);
    body.append(
      el('h3', {}, 'Local JSON Snapshots & Folder Auto-Backup'),
      el('p', { class: 'em-hint' }, 'Your progress stays local. Export .json backups or connect a folder for automatic snapshots every save.'),
      uploadInput,
      ta,
      actions,
      status,
    );
  });
}

function openMenuSettingsModal(): void {
  openPanel('SETTINGS', (body) => {
    const prefs = EmberAudio.get();
    const makeSeg = (label: string, active: boolean, onToggle: () => void) => {
      const b = el('button', { type: 'button', 'aria-pressed': String(active) }, label);
      b.addEventListener('click', () => {
        EmberAudio.unlock();
        onToggle();
        openMenuSettingsModal();
      });
      return b;
    };

    body.append(
      el(
        'div',
        { class: 'em-row' },
        el('span', {}, 'Music'),
        el(
          'div',
          { class: 'em-seg' },
          makeSeg('On', prefs.music, () => EmberAudio.set({ music: true })),
          makeSeg('Off', !prefs.music, () => EmberAudio.set({ music: false })),
        ),
      ),
      el(
        'div',
        { class: 'em-row' },
        el('span', {}, 'Sound Effects'),
        el(
          'div',
          { class: 'em-seg' },
          makeSeg('On', prefs.sfx, () => EmberAudio.set({ sfx: true })),
          makeSeg('Off', !prefs.sfx, () => EmberAudio.set({ sfx: false })),
        ),
      ),
      el(
        'div',
        { class: 'em-row' },
        el('span', {}, 'Master Volume'),
        el(
          'div',
          { class: 'em-seg' },
          makeSeg('Low', prefs.vol === 0.35, () => EmberAudio.set({ vol: 0.35 })),
          makeSeg('Med', prefs.vol === 0.7, () => EmberAudio.set({ vol: 0.7 })),
          makeSeg('High', prefs.vol === 1, () => EmberAudio.set({ vol: 1 })),
        ),
      ),
    );
  });
}

function openAboutModal(): void {
  openPanel('ABOUT EMBERDUNE', (body) => {
    body.append(
      el('h3', {}, 'Personal Sandbox Idle RPG'),
      el(
        'p',
        {},
        'An auto-roaming fantasy idle RPG with 5 classes, 4-step skill sequences & flows, Lv.56 Awakening/Succession twists, Black Spirit anvil enhancement (+0 to +20 PEN), Dark Rift bosses, and local JSON Save Vault + Dev Workbench (F9).',
      ),
      el(
        'p',
        { class: 'em-hint' },
        'Hotkeys: C (Character) · I (Gear/Anvil) · M (World Map) · K (Skills) · ` (Roam Debug) · F9 (Dev Workbench).',
      ),
    );
  });
}

function renderNav(): void {
  const nav = getEl('em-nav');
  if (!nav) return;
  nav.replaceChildren();
  clearNotice();

  const saved = peekSavedSummary();
  if (saved) {
    const cls = CLASSES_CONFIG[saved.classId as ClassId] || CLASSES_CONFIG.warrior;
    const sub = `${escapeHtml(cls.name)} · Lv. ${saved.level || 1}`;
    nav.append(
      menuButton('CONTINUE', {
        primary: true,
        sub,
        onClick: () => {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (!raw) {
            renderNav();
            return;
          }
          try {
            JSON.parse(raw);
          } catch {
            showLoadErrorPanel(raw);
            return;
          }
          callbacks.onContinue();
        },
      }),
    );
  }

  nav.append(
    menuButton(saved ? 'NEW GAME' : 'START ADVENTURE', {
      primary: !saved,
      onClick: () => {
        if (!saved) {
          callbacks.onStartNew();
          return;
        }
        openPanel('START NEW CHRONICLE?', (body) => {
          body.append(
            el('p', {}, 'Starting a new chronicle replaces your local browser save. Download a .json backup first if you want to keep it.'),
            el(
              'div',
              { class: 'em-actions' },
              (() => {
                const c = el('button', { class: 'em-small', type: 'button' }, 'Cancel');
                c.addEventListener('click', closePanel);
                return c;
              })(),
              (() => {
                const go = el('button', { class: 'em-small em-danger', type: 'button' }, 'Overwrite & Start');
                go.addEventListener('click', () => {
                  closePanel();
                  callbacks.onStartNew();
                });
                return go;
              })(),
            ),
          );
        });
      },
    }),
    menuButton('SAVE VAULT', { onClick: openSaveVaultModal }),
    menuButton('SETTINGS', { onClick: openMenuSettingsModal }),
    menuButton('ABOUT', { onClick: openAboutModal }),
  );
}

function sizeScene(): void {
  const c = getEl<HTMLCanvasElement>('em-scene');
  if (!c) return;
  const H = 180;
  const s = Math.max(2, Math.ceil(window.innerHeight / H));
  const W = Math.max(320, Math.ceil(window.innerWidth / s));
  sceneTargetScale = s;
  if (!sceneData || sceneData.W !== W || sceneData.H !== H) {
    sceneData = EmberArt.build(W, H);
    c.width = W;
    c.height = H;
  }
  c.style.width = `${W * s}px`;
  c.style.height = `${H * s}px`;
}

function startMenuLoop(): void {
  if (menuRaf !== null) return;
  const c = getEl<HTMLCanvasElement>('em-scene');
  const x = c?.getContext('2d');
  if (!x) return;

  const tick = (now: number) => {
    const menuEl = getEl('em-menu');
    if (!menuEl || menuEl.hidden) {
      menuRaf = null;
      return;
    }
    if (sceneData) {
      x.imageSmoothingEnabled = false;
      EmberArt.draw(x, sceneData, now / 1000);
    }
    menuRaf = requestAnimationFrame(tick);
  };
  menuRaf = requestAnimationFrame(tick);
}

function bindMenuOnce(): void {
  if (menuBound) return;
  menuBound = true;

  getEl('em-logo')?.replaceChildren(EmberArt.logo());
  getEl('em-panel-close')?.addEventListener('click', closePanel);
  getEl('em-veil')?.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).id === 'em-veil') closePanel();
  });

  window.addEventListener('resize', () => {
    const menuEl = getEl('em-menu');
    if (menuEl && !menuEl.hidden) sizeScene();
  });

  window.addEventListener('keydown', (e) => {
    const menuEl = getEl('em-menu');
    if (!menuEl || menuEl.hidden) return;
    const veil = getEl('em-veil');
    if (e.key === 'Escape' && veil && !veil.hidden) {
      e.preventDefault();
      closePanel();
      return;
    }
    if (!veil || !veil.hidden) return;
    const btns = Array.from(document.querySelectorAll<HTMLButtonElement>('#em-nav .em-btn'));
    const idx = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      btns[(idx + 1) % btns.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      btns[(idx - 1 + btns.length) % btns.length]?.focus();
    }
  });
}

export const EmberMenu = {
  configure(cb: MenuCallbacks): void {
    callbacks = cb;
  },

  open(): void {
    bindMenuOnce();
    const menuEl = getEl('em-menu');
    if (!menuEl) return;
    menuEl.hidden = false;
    closePanel();
    renderNav();
    sizeScene();
    startMenuLoop();
    EmberAudio.menu(true);
    document.querySelector<HTMLElement>('#em-nav .em-btn')?.focus();
  },

  close(): void {
    const menuEl = getEl('em-menu');
    if (!menuEl) return;
    menuEl.hidden = true;
    closePanel();
    if (menuRaf !== null) {
      cancelAnimationFrame(menuRaf);
      menuRaf = null;
    }
    EmberAudio.menu(false);
    EmberAudio.sync();
  },

  refreshAfterLoad(): void {
    if (runtime.sessionStarted) saveGame(true);
    void gameState;
    void sceneTargetScale;
  },
};
