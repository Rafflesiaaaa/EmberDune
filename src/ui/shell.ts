export function mountGameShell(root: HTMLElement): void {
  root.innerHTML = `
    <div id="em-menu" hidden aria-label="Main Menu">
      <canvas id="em-scene"></canvas>
      <div id="em-column">
        <h1 id="em-logo" aria-label="Emberdune Chronicles"></h1>
        <nav id="em-nav" aria-label="Primary actions"></nav>
        <p id="em-notice" hidden></p>
      </div>
      <div id="em-veil" hidden>
        <div id="em-panel" class="bdo-frame" role="dialog" aria-modal="true">
          <div class="em-head">
            <h2 id="em-panel-title"></h2>
            <button id="em-panel-close" class="em-x" type="button" aria-label="Close">&times;</button>
          </div>
          <div id="em-panel-body" class="em-body"></div>
        </div>
      </div>
    </div>

    <div id="hx-top" aria-label="Top HUD">
      <header class="hud-topbar">
        <div class="obs-glass hud-hero-card">
          <div class="hx-who">
            <div id="hud-class-emblem" class="hx-emblem">W</div>
            <div class="hx-who-body">
              <div class="hx-who-row">
                <span id="hud-class-name" class="hx-name">Warrior</span>
                <span class="hx-meta-dot" aria-hidden="true">&middot;</span>
                <span id="hud-level" class="hx-lv tabular-nums">Lv. 1</span>
                <span class="hx-meta-dot" aria-hidden="true">&middot;</span>
                <span id="hud-spec-badge" class="hx-spec">Pre-56</span>
              </div>
              <div class="hx-exp">
                <div class="obs-track"><div id="hud-exp-bar" class="obs-fill" style="width:0%"></div></div>
                <span id="hud-exp-pct" class="hx-pct tabular-nums">0%</span>
              </div>
              <div class="hx-sexp">
                <span id="hud-skill-lv" class="hx-slv tabular-nums">Sk.1</span>
                <div class="obs-track"><div id="hud-skexp-bar" class="obs-fill is-steel" style="width:0%"></div></div>
                <span id="hud-skexp-pct" class="hx-pct tabular-nums">0%</span>
              </div>
            </div>
          </div>
        </div>

        <div class="obs-glass hud-world-strip">
          <div class="hud-loc-line">
            <div class="hud-loc-place">
              <span id="arena-territory-name" class="hx-terr">Balenos</span>
              <span class="hx-meta-dot" aria-hidden="true">&middot;</span>
              <span id="arena-spot-name" class="hx-spot">Grass Beetle Plains</span>
            </div>
            <div class="hud-loc-stats">
              <span>Rec GS <strong id="arena-rec-gs" class="tabular-nums">25</strong></span>
              <span class="hx-meta-dot" aria-hidden="true">&middot;</span>
              <span>Kills <strong id="arena-spot-kills" class="tabular-nums">0/100</strong></span>
              <span id="arena-spot-boss-badge"></span>
              <span class="hx-meta-dot" aria-hidden="true">&middot;</span>
              <span id="arena-terr-boss-status" class="hx-loc-terr">Terr Boss 0/3</span>
            </div>
          </div>

          <div class="hud-res-line">
            <div class="hx-plate" title="Silver">
              <span class="hx-gem hx-coin"></span>
              <span class="hx-lab">Silver</span>
              <span id="res-silver" class="hx-num tabular-nums">1,200</span>
            </div>
            <div class="hx-plate" title="Black Stone (Weapon)">
              <span class="hx-gem hx-stone" style="background:#f87171"></span>
              <span class="hx-lab">W.Stone</span>
              <span id="res-bs-w" class="hx-num tabular-nums">5</span>
            </div>
            <div class="hx-plate" title="Black Stone (Armor)">
              <span class="hx-gem hx-stone" style="background:#60a5fa"></span>
              <span class="hx-lab">A.Stone</span>
              <span id="res-bs-a" class="hx-num tabular-nums">5</span>
            </div>
            <div class="hx-plate" title="Memory Fragments">
              <span class="hx-gem hx-mem"></span>
              <span class="hx-lab">Mem</span>
              <span id="res-mem" class="hx-num tabular-nums">2</span>
            </div>
            <div class="hx-plate" title="Failstacks (Advice of Valks)">
              <span class="hx-lab">FS</span>
              <span id="res-fs" class="hx-num tabular-nums">+0</span>
            </div>
          </div>
        </div>

        <div class="obs-glass hud-sys-bar">
          <button id="arena-sp-pill" class="obs-btn is-steel" type="button" title="Open Skills (K)">SP: 2</button>
          <button id="btn-speed-toggle" class="obs-btn is-mono" type="button" title="Toggle Simulation Speed">1x</button>
          <button id="btn-sound-toggle" class="obs-btn" type="button" title="Toggle Sound">Audio</button>
          <button id="btn-dev-workbench" class="obs-btn" type="button" title="Personal Dev Workbench (F9)">Dev</button>
          <button id="btn-open-settings" class="obs-btn" type="button" title="Settings &amp; Save Vault">Settings</button>
          <button id="btn-open-menu" class="obs-btn" type="button" title="Return to Title Menu">Menu</button>
        </div>
      </header>

      <aside id="quest-tracker-bar" class="obs-glass hud-quest-rail" aria-label="Quest Tracker">
        <div class="hud-quest-rail-head">
          <div class="hud-quest-rail-meta">
            <span id="quest-chapter-tag" class="hx-quest-tag">Act I &middot; 1/30</span>
            <span id="quest-rail-ready-pill" class="hx-ready-txt hidden">1 Ready</span>
          </div>
          <div class="hud-quest-rail-tools">
            <button id="btn-open-quests-hud" class="obs-btn is-xs" type="button" title="Open Quest Journal (J)">Journal</button>
            <button id="btn-toggle-quest-rail" class="obs-btn is-xs" type="button" title="Collapse or expand tracker">Hide</button>
          </div>
        </div>

        <div id="quest-rail-body" class="hud-quest-rail-body">
          <div class="hud-mq-sec">
            <div class="hx-quest-left">
              <span id="quest-title-text" class="hx-quest-title">Awakening in the Plains</span>
              <span id="quest-progress-text" class="hx-quest-prog tabular-nums">0 / 15</span>
            </div>
            <div class="obs-track hud-q-bar"><div id="quest-progress-fill" class="obs-fill" style="width:0%"></div></div>
            <div id="quest-desc-text" class="hud-q-desc">Slay 15 monsters in Grass Beetle Plains</div>
            <div class="hx-quest-right">
              <span id="quest-reward-text" class="hx-quest-rew">1,200 Silver &middot; +350 EXP &middot; +2 SP</span>
              <div class="hx-quest-btns">
                <button id="btn-travel-quest" class="obs-btn is-xs hidden" type="button" title="Travel to Quest Hunting Ground">Go</button>
                <button id="btn-claim-quest" class="obs-btn is-xs" type="button" disabled>Active</button>
              </div>
            </div>
          </div>

          <div id="side-quest-mini" class="hx-side-mini">
            <div class="hx-side-mini-top">
              <span class="hx-side-kicker">Side</span>
              <span id="side-quest-title" class="hx-side-title">Velia Hunter's Conditioning</span>
              <span id="side-quest-prog" class="hx-side-prog tabular-nums">0 / 35</span>
            </div>
            <div class="hx-side-mini-bot">
              <span id="side-quest-rew" class="hx-side-rew">+3 AP &middot; +30 Max HP</span>
              <div class="hx-quest-btns">
                <button id="btn-travel-side-quest" class="obs-btn is-xs hidden" type="button" title="Travel to Side Quest Spot">Go</button>
                <button id="btn-claim-side-quest" class="obs-btn is-xs" type="button" disabled>Trial</button>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>

    <section id="hx-stage" aria-label="World Stage">
      <div class="hx-view">
        <canvas id="battle-canvas"></canvas>
      </div>
    </section>

    <div id="toast-container" aria-live="polite"></div>

    <main>
      <div id="cmd-drawer-backdrop" class="cmd-backdrop" hidden role="dialog" aria-modal="true" aria-label="Adventure Command Drawer">
        <div id="cmd-drawer" class="obs-surface cmd-drawer">
          <header class="cmd-header">
            <nav class="cmd-nav" aria-label="Drawer Sections">
              <button class="cmd-nav-btn" data-drawer-tab="character" type="button">Character <span class="cmd-key">C</span></button>
              <button class="cmd-nav-btn" data-drawer-tab="inventory" type="button">Gear &amp; Anvil <span class="cmd-key">I</span></button>
              <button class="cmd-nav-btn" data-drawer-tab="worldmap" type="button">World Map <span class="cmd-key">M</span></button>
              <button class="cmd-nav-btn" data-drawer-tab="skills" type="button">Skills <span class="cmd-key">K</span></button>
              <button class="cmd-nav-btn" data-drawer-tab="quests" type="button">Quests <span class="cmd-key">J</span></button>
            </nav>
            <button id="btn-close-cmd-drawer" class="obs-close" type="button" aria-label="Close Command Drawer">&times;</button>
          </header>

          <div class="cmd-body">
            <section id="tab-character" class="cmd-pane hx-char-grid" data-win="character" hidden>
              <div class="hx-char-col">
                <div class="obs-card">
                  <div class="obs-card-head">
                    <h2>Hero &amp; Black Spirit</h2>
                    <button id="btn-open-class-modal" class="obs-btn is-sm" type="button">Switch Class</button>
                  </div>
                  <div class="obs-card-body">
                    <div class="hx-hero-box">
                      <div class="hx-hero-stage">
                        <canvas id="char-hero-canvas" width="84" height="96"></canvas>
                        <span id="char-spirit-preview"></span>
                      </div>
                      <div class="hx-hero-info">
                        <div id="char-class-title">Warrior (Lv. 1)</div>
                        <div id="char-spirit-stage" class="obs-muted">Stage I: Infant Shadow</div>
                        <div id="char-rotation-summary">Rotation: Standard Sequence A/B/C</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div class="obs-card">
                  <div class="obs-card-head"><h2>Lv. 56 Specialization</h2></div>
                  <div id="char-spec-panel" class="obs-card-body"></div>
                </div>
              </div>

              <div class="hx-char-col">
                <div class="obs-card">
                  <div class="obs-card-head"><h2>Combat Attributes</h2></div>
                  <div class="obs-card-body">
                    <div id="char-stats-grid" class="hx-stat-grid"></div>
                  </div>
                </div>

                <div class="obs-card">
                  <div class="obs-card-head"><h2>Equipped Gear</h2></div>
                  <div class="obs-card-body">
                    <div id="char-loadout-grid" class="hx-loadout-grid"></div>
                  </div>
                </div>

                <div class="obs-card">
                  <div class="obs-card-head"><h2>Adventure Chronicle</h2></div>
                  <div class="obs-card-body">
                    <div id="char-chronicle-grid" class="hx-chron-grid"></div>
                  </div>
                </div>
              </div>
            </section>

            <section id="tab-inventory" class="cmd-pane hx-gear" data-win="inventory" hidden>
              <div class="obs-card hx-gear-eq">
                <div class="obs-card-head">
                  <h2>Equipped Gear</h2>
                  <span class="obs-muted">Select slot to enhance</span>
                </div>
                <div class="obs-card-body">
                  <div id="equipped-gear-grid" class="hx-eqgrid"></div>
                </div>
              </div>

              <div class="obs-card hx-gear-bag">
                <div class="obs-card-head">
                  <h2>Bag &amp; Loot</h2>
                  <span id="bag-count-label" class="obs-muted tabular-nums">0 / 60</span>
                </div>
                <div class="obs-card-body">
                  <div id="trash-loot-bar" class="hx-trash">
                    <div>
                      Trash Loot: <strong id="trash-count-text" class="tabular-nums">0</strong>
                      <span class="obs-muted">(<strong id="trash-val-text" class="tabular-nums">0</strong> Silver)</span>
                    </div>
                    <div class="hx-trash-act">
                      <label class="hx-check">
                        <input id="chk-auto-sell" type="checkbox" checked />
                        <span>Auto-Sell</span>
                      </label>
                      <button id="btn-sell-trash" class="obs-btn is-sm" type="button">Sell All</button>
                    </div>
                  </div>
                  <div id="inventory-bag-grid" class="hx-bag"></div>
                </div>
              </div>

              <div id="anvil-card" class="obs-card hx-anvil">
                <div class="obs-card-head">
                  <h2>Black Spirit Anvil</h2>
                  <span id="anvil-fs-badge" class="obs-fs-val tabular-nums">FS +0</span>
                </div>
                <div class="obs-card-body hx-anvil-body">
                  <div id="enhance-target-box" class="obs-well"></div>
                  <div id="anvil-preview-box" class="hx-preview"></div>
                  <button id="btn-enhance-now" class="obs-cta" type="button">Enhance Gear</button>
                  <div id="anvil-max-notice" class="hx-max hidden">Maximum PEN (+20) Reached</div>
                </div>
              </div>
            </section>

            <section id="tab-worldmap" class="cmd-pane hx-map-wrap" data-win="worldmap" hidden>
              <div id="territory-tabs-row" class="hx-terr-tabs"></div>
              <div id="worldmap-terr-header" class="obs-card"></div>
              <div id="worldmap-rift-box" class="hx-rift-box"></div>
              <div id="worldmap-spots-grid" class="hx-spots-grid"></div>
            </section>

            <section id="tab-skills" class="cmd-pane st-wrap" data-win="skills" hidden>
              <div id="skills-sp-header" class="st-top-bar"></div>
              <div id="skills-exp-card" class="st-sexp-card"></div>
              <div id="skills-filter-bar" class="st-filters"></div>
              <div id="skills-sequences-container"></div>
            </section>

            <section id="tab-quests" class="cmd-pane qj-wrap" data-win="quests" hidden>
              <div id="quests-window-body" class="qj-inner"></div>
            </section>
          </div>
        </div>
      </div>
    </main>

    <div id="modal-class-select" class="obs-modal-backdrop hidden" role="dialog" aria-modal="true">
      <div class="obs-surface obs-modal-card" style="max-width:860px">
        <div class="obs-modal-head">
          <h2>Choose Your Adventurer Class</h2>
          <button id="btn-close-class-modal" class="obs-close" type="button" aria-label="Close">&times;</button>
        </div>
        <div class="obs-modal-body">
          <p class="obs-muted" style="margin:0 0 14px">Progress, gear, level, and total Skill Points are shared across all classes. Skills auto-adjust cleanly.</p>
          <div id="class-select-grid" class="hx-class-grid"></div>
        </div>
      </div>
    </div>

    <div id="modal-offline" class="obs-modal-backdrop hidden" role="dialog" aria-modal="true">
      <div class="obs-surface obs-modal-card" style="max-width:480px">
        <div class="obs-modal-head"><h2>Welcome Back, Adventurer</h2></div>
        <div class="obs-modal-body">
          <div id="offline-report-body" style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px;font-size:13px"></div>
          <button id="btn-claim-offline" class="obs-cta is-wide" type="button">Claim AFK Rewards</button>
        </div>
      </div>
    </div>

    <div id="modal-settings" class="obs-modal-backdrop hidden" role="dialog" aria-modal="true">
      <div class="obs-surface obs-modal-card" style="max-width:580px">
        <div class="obs-modal-head">
          <h2>Settings &amp; Save Vault</h2>
          <button id="btn-close-settings" class="obs-close" type="button" aria-label="Close">&times;</button>
        </div>
        <div class="obs-modal-body" style="display:flex;flex-direction:column;gap:14px;font-size:13px">
          <div class="obs-well" style="display:flex;flex-direction:column;gap:10px">
            <div class="obs-row-between">
              <span>Simulation Speed</span>
              <div style="display:flex;gap:6px">
                <button class="obs-btn is-sm" data-set-speed="1" type="button">1x</button>
                <button class="obs-btn is-sm" data-set-speed="2" type="button">2x</button>
                <button class="obs-btn is-sm" data-set-speed="4" type="button">4x</button>
              </div>
            </div>
            <div class="obs-row-between">
              <span>Auto-Summon Ready Spot Boss</span>
              <label class="hx-check">
                <input id="chk-auto-spot-boss" type="checkbox" checked />
                <span>Enabled</span>
              </label>
            </div>
            <div class="obs-row-between">
              <span>Audio (BGM &amp; SFX)</span>
              <div style="display:flex;gap:6px">
                <button id="btn-set-music" class="obs-btn is-sm" type="button">Music: On</button>
                <button id="btn-set-sfx" class="obs-btn is-sm" type="button">SFX: On</button>
              </div>
            </div>
            <div class="obs-row-between">
              <span>Developer Tools</span>
              <button id="btn-open-dev-from-settings" class="obs-btn is-sm" type="button">Open Workbench (F9)</button>
            </div>
          </div>

          <div class="obs-well" style="display:flex;flex-direction:column;gap:8px">
            <strong class="obs-sec-label">Save Vault (JSON &amp; Folder Backup)</strong>
            <div style="display:flex;flex-wrap:wrap;gap:8px">
              <button id="btn-save-now" class="obs-btn is-sm" type="button">Save Now</button>
              <button id="btn-download-json" class="obs-btn is-sm" type="button">Download .json</button>
              <button id="btn-import-json-trigger" class="obs-btn is-sm" type="button">Import .json File</button>
              <input id="input-import-json" type="file" accept=".json,application/json" class="hidden" />
            </div>
            <div id="vault-folder-row" class="obs-row-between" style="margin-top:4px;flex-wrap:wrap">
              <span id="vault-folder-status" class="obs-muted">Folder Auto-Backup: Not connected</span>
              <div style="display:flex;gap:6px">
                <button id="btn-pick-backup-folder" class="obs-btn is-sm" type="button">Connect Folder</button>
                <button id="btn-write-backup-now" class="obs-btn is-sm hidden" type="button">Snapshot Now</button>
                <button id="btn-disconnect-backup" class="obs-btn is-sm hidden" type="button">Disconnect</button>
              </div>
            </div>
          </div>

          <div class="obs-well" style="display:flex;flex-direction:column;gap:8px">
            <strong class="obs-sec-label">Text Transfer (Base64 / JSON)</strong>
            <textarea id="settings-save-textarea" class="obs-input" rows="3" placeholder="Paste Base64 save string or JSON here..."></textarea>
            <div style="display:flex;flex-wrap:wrap;gap:8px">
              <button id="btn-export-save" class="obs-btn is-sm" type="button">Export &amp; Copy</button>
              <button id="btn-import-save" class="obs-btn is-sm" type="button">Load Text</button>
            </div>
          </div>

          <div class="obs-well obs-danger-well" style="display:flex;flex-direction:column;gap:8px">
            <div class="obs-row-between">
              <span class="obs-muted">Reset all local progress back to Lv.1</span>
              <button id="btn-hard-reset-init" class="obs-btn is-sm is-danger" type="button">Hard Reset</button>
            </div>
            <div id="hard-reset-confirm-row" class="obs-row-between hidden" style="gap:8px">
              <span class="obs-danger-txt">Confirm permanent erase?</span>
              <div style="display:flex;gap:6px">
                <button id="btn-hard-reset-confirm" class="obs-btn is-sm is-danger-fill" type="button">Erase All</button>
                <button id="btn-hard-reset-cancel" class="obs-btn is-sm" type="button">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <aside id="dev-workbench-drawer" class="obs-surface" hidden aria-label="Personal Dev Workbench">
      <div class="obs-modal-head">
        <h2>Dev Workbench (F9)</h2>
        <button id="btn-close-dev-workbench" class="obs-close" type="button" aria-label="Close Dev Workbench">&times;</button>
      </div>
      <div id="dev-workbench-body" class="dev-body"></div>
    </aside>

    <footer id="hx-bottom-nav" aria-label="Bottom Command Deck">
      <div class="hud-bottom-grid">
        <div class="hud-bot-left">
          <div id="arena-spirit-widget" class="hx-spirit-dock">
            <button id="btn-spirit-talk" class="hx-spirit-btn animate-spirit" type="button" title="Talk to the Black Spirit">
              <span id="black-spirit-avatar"></span>
            </button>
            <div id="black-spirit-bubble" class="obs-glass hx-spirit-bubble">
              <div id="black-spirit-stage-tag" class="hx-spirit-bubble-head">Black Spirit</div>
              <div id="black-spirit-text">Hehe... Ready to get stronger?</div>
            </div>
          </div>

          <div id="arena-log-widget" class="obs-glass hx-arena-log" title="Click to expand Adventure Log">
            <div class="hx-log-bar">
              <span class="hx-log-tag">Log</span>
              <span id="arena-log-preview" class="hx-log-preview">Welcome to Emberdune Chronicles!</span>
            </div>
            <div class="obs-surface hx-log-drawer">
              <div class="hx-log-controls">
                <button class="obs-seg-btn is-on" data-log-filter="all" type="button">All</button>
                <button class="obs-seg-btn" data-log-filter="combat" type="button">Combat</button>
                <button class="obs-seg-btn" data-log-filter="loot" type="button">Loot</button>
                <button class="obs-seg-btn" data-log-filter="enhance" type="button">Enhance</button>
                <button id="btn-clear-log" class="obs-seg-btn is-clr" type="button">Clear</button>
              </div>
              <div id="arena-log-list" class="hx-log-list"></div>
            </div>
          </div>
        </div>

        <div class="hud-bot-center">
          <div class="hud-boss-stack">
            <button id="arena-summon-terr-btn" class="obs-boss hidden" type="button">Summon Territory Boss</button>
            <button id="arena-summon-boss-btn" class="obs-boss hidden" type="button">Summon Spot Boss</button>
          </div>
          <div class="obs-glass hx-dock">
            <div id="arena-buffs-strip" class="hx-buffs"></div>
            <div class="hx-combo-wrap">
              <div class="hx-combo-meta">
                <span id="arena-seq-badge" class="hx-seq-pill">SEQ A</span>
                <span id="arena-flow-badge" class="hx-flow-pill">FLOW x1.00</span>
              </div>
              <div id="arena-chain-slots" class="hx-chain-slots"></div>
            </div>
            <div class="hx-vitals">
              <div class="hx-vrow">
                <span class="hx-vlab">HP</span>
                <div class="obs-track"><div id="arena-hp-bar" class="obs-fill is-hp" style="width:100%"></div></div>
                <span id="arena-hp-text" class="hx-vnum tabular-nums">320 / 320</span>
              </div>
              <div class="hx-vrow">
                <span id="arena-res-label" class="hx-vlab is-res">SP</span>
                <div class="obs-track"><div id="arena-res-bar" class="obs-fill is-steel" style="width:100%"></div></div>
                <span id="arena-res-text" class="hx-vnum tabular-nums">100 / 100</span>
              </div>
            </div>
          </div>
        </div>

        <nav class="hud-bot-right" aria-label="Game Windows">
          <div class="obs-glass hx-tabs">
            <button class="hx-tab" data-tab-btn="character" type="button">
              <span>Char</span><span class="bdo-key">C</span>
            </button>
            <button class="hx-tab" data-tab-btn="inventory" type="button">
              <span>Gear</span><span class="bdo-key">I</span>
            </button>
            <button class="hx-tab" data-tab-btn="worldmap" type="button">
              <span>Map</span><span class="bdo-key">M</span>
            </button>
            <button class="hx-tab" data-tab-btn="skills" type="button">
              <span>Skills</span>
              <span id="badge-sp-nav" class="hx-nav-count hidden">2</span>
              <span id="dot-awakening-nav" class="hx-dot hidden"></span>
              <span class="bdo-key">K</span>
            </button>
            <button class="hx-tab" data-tab-btn="quests" type="button">
              <span>Quests</span>
              <span id="badge-quest-nav" class="hx-nav-count hidden">1</span>
              <span class="bdo-key">J</span>
            </button>
          </div>
        </nav>
      </div>
    </footer>
  `;
}
