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

    <div id="hx-top" aria-label="HUD">
      <div class="bdo-left">
        <div class="bdo-frame bdo-pf">
          <div class="hx-who">
            <div id="hud-class-emblem" class="hx-emblem">W</div>
            <div class="hx-who-body">
              <div class="hx-who-row">
                <span id="hud-class-name" class="hx-name">Warrior</span>
                <span id="hud-level" class="hx-lv">Lv. 1</span>
                <span id="hud-spec-badge" class="hx-spec">Pre-56</span>
              </div>
              <div class="hx-exp">
                <div class="hx-track"><div id="hud-exp-bar" class="hx-fill" style="width:0%"></div></div>
                <span id="hud-exp-pct" class="hx-pct tabular-nums">0%</span>
              </div>
              <div class="hx-sexp">
                <span id="hud-skill-lv" class="hx-slv tabular-nums">Sk.1</span>
                <div class="hx-track"><div id="hud-skexp-bar" class="hx-fill hx-skxp" style="width:0%"></div></div>
                <span id="hud-skexp-pct" class="hx-pct tabular-nums">0%</span>
              </div>
            </div>
          </div>
        </div>

        <div id="quest-tracker-bar" class="hx-quest-bar">
          <div class="hx-quest-left">
            <span class="hx-quest-tag">MAIN QUEST</span>
            <span id="quest-title-text" class="hx-quest-title">First Blood in Balenos</span>
            <span id="quest-progress-text" class="hx-quest-prog tabular-nums">0 / 10</span>
          </div>
          <div id="quest-desc-text">Defeat 10 monsters across any grinding spot.</div>
          <div class="hx-quest-right">
            <span id="quest-reward-text" class="hx-quest-rew">Reward: 1,500 Silver, +2 SP</span>
            <button id="btn-claim-quest" class="hx-btn" type="button" disabled>Claim</button>
          </div>
        </div>
      </div>

      <div class="bdo-right">
        <div class="bdo-sys hx-sys">
          <button id="arena-sp-pill" type="button" title="Open Skills Window (K)">SP: 2</button>
          <button id="btn-speed-toggle" class="hx-btn hx-speed" type="button" title="Toggle Simulation Speed">1x</button>
          <button id="btn-sound-toggle" class="hx-btn" type="button" title="Toggle Sound">Audio</button>
          <button id="btn-dev-workbench" class="hx-btn" type="button" title="Personal Dev Workbench (F9)">Dev</button>
          <button id="btn-open-settings" class="hx-btn" type="button" title="Settings &amp; Save Vault">Settings</button>
          <button id="btn-open-menu" class="hx-btn" type="button" title="Return to Title Menu">Menu</button>
        </div>

        <div class="bdo-frame bdo-res">
          <div class="hx-res">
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

        <div class="bdo-frame bdo-loc">
          <span id="arena-territory-name" class="hx-terr">Balenos</span>
          <span id="arena-spot-name" class="hx-spot">Western Guard Camp</span>
          <div class="hx-loc-meta">
            <span>Rec GS <strong id="arena-rec-gs" class="tabular-nums">25</strong></span>
            <span>Spot Boss <strong id="arena-spot-kills" class="tabular-nums">0/100</strong></span>
            <span id="arena-spot-boss-badge"></span>
          </div>
          <div id="arena-terr-boss-status" class="hx-loc-terr">Territory Boss: 0/3 Spots</div>
        </div>
      </div>
    </div>

    <section id="hx-stage" aria-label="World Stage">
      <div class="hx-view">
        <canvas id="battle-canvas"></canvas>

        <div id="arena-log-widget" class="hx-arena-log" title="Click to expand Adventure Log">
          <div class="hx-log-bar">
            <span class="hx-log-tag">LOG</span>
            <span id="arena-log-preview" class="hx-log-preview">Welcome to Emberdune Chronicles!</span>
          </div>
          <div class="hx-log-drawer">
            <div class="hx-log-controls">
              <button class="hx-log-fbtn is-on" data-log-filter="all" type="button">All</button>
              <button class="hx-log-fbtn" data-log-filter="combat" type="button">Combat</button>
              <button class="hx-log-fbtn" data-log-filter="loot" type="button">Loot</button>
              <button class="hx-log-fbtn" data-log-filter="enhance" type="button">Enhance</button>
              <button id="btn-clear-log" class="hx-log-fbtn is-clr" type="button">Clear</button>
            </div>
            <div id="arena-log-list" class="hx-log-list"></div>
          </div>
        </div>

        <div id="arena-spirit-widget" class="hx-spirit-dock">
          <button id="btn-spirit-talk" class="hx-spirit-btn animate-spirit" type="button" title="Talk to the Black Spirit">
            <span id="black-spirit-avatar"></span>
          </button>
          <div id="black-spirit-bubble" class="hx-spirit-bubble">
            <div id="black-spirit-stage-tag" class="hx-spirit-bubble-head">BLACK SPIRIT</div>
            <div id="black-spirit-text">Hehe... Ready to get stronger?</div>
          </div>
        </div>

        <button id="arena-summon-boss-btn" class="hx-boss hx-boss-alarm hidden" type="button">Summon Spot Boss</button>
        <button id="arena-summon-terr-btn" class="hx-boss hx-boss-alarm hidden" type="button">Summon Territory Boss</button>

        <div class="hx-dock">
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
              <div class="hx-track"><div id="arena-hp-bar" class="hx-fill hx-hp" style="width:100%"></div></div>
              <span id="arena-hp-text" class="hx-vnum tabular-nums">320 / 320</span>
            </div>
            <div class="hx-vrow">
              <span id="arena-res-label" class="hx-vlab">SP</span>
              <div class="hx-track"><div id="arena-res-bar" class="hx-fill hx-wp" style="width:100%"></div></div>
              <span id="arena-res-text" class="hx-vnum tabular-nums">100 / 100</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <div id="toast-container" aria-live="polite"></div>

    <main>
      <section id="tab-character" class="bdo-win" data-win="character" hidden>
        <div class="bdo-win-title">
          <span>CHARACTER PROFILE (C)</span>
          <button class="bdo-win-close" data-win-close="character" type="button" aria-label="Close Character">&times;</button>
        </div>
        <div class="bdo-win-body hx-char-grid">
          <div class="hx-char-col">
            <div class="bdo-frame">
              <div class="hx-head">
                <h2>Hero &amp; Black Spirit</h2>
                <button id="btn-open-class-modal" class="hx-btn hx-sm" type="button">Switch Class</button>
              </div>
              <div class="hx-body">
                <div class="hx-hero-box">
                  <div class="hx-hero-stage">
                    <canvas id="char-hero-canvas" width="84" height="96"></canvas>
                    <span id="char-spirit-preview"></span>
                  </div>
                  <div class="hx-hero-info">
                    <div id="char-class-title">Warrior (Lv. 1)</div>
                    <div id="char-spirit-stage" class="hx-dim">Stage I: Infant Shadow</div>
                    <div id="char-rotation-summary">Rotation: Standard Sequence A/B/C</div>
                  </div>
                </div>
              </div>
            </div>

            <div class="bdo-frame">
              <div class="hx-head"><h2>Combat Attributes</h2></div>
              <div class="hx-body">
                <div id="char-stats-grid" class="hx-stat-grid"></div>
              </div>
            </div>

            <div class="bdo-frame">
              <div class="hx-head"><h2>Lv. 56 Specialization</h2></div>
              <div id="char-spec-panel" class="hx-body"></div>
            </div>
          </div>

          <div class="hx-char-col">
            <div class="bdo-frame">
              <div class="hx-head"><h2>Equipped Gear</h2></div>
              <div class="hx-body">
                <div id="char-loadout-grid" class="hx-loadout-grid"></div>
              </div>
            </div>

            <div class="bdo-frame">
              <div class="hx-head"><h2>Adventure Chronicle</h2></div>
              <div class="hx-body">
                <div id="char-chronicle-grid" class="hx-chron-grid"></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="tab-inventory" class="bdo-win" data-win="inventory" hidden>
        <div class="bdo-win-title">
          <span>INVENTORY &amp; BLACK SPIRIT ANVIL (I)</span>
          <button class="bdo-win-close" data-win-close="inventory" type="button" aria-label="Close Inventory">&times;</button>
        </div>
        <div class="bdo-win-body hx-gear">
          <div class="hx-panel">
            <div class="hx-head"><h2>Equipped Gear (Click to Enhance)</h2></div>
            <div class="hx-body">
              <div id="equipped-gear-grid" class="hx-eqgrid"></div>
            </div>
          </div>

          <div id="anvil-card" class="hx-panel hx-anvil">
            <div class="hx-head">
              <h2>Enhancement Anvil</h2>
              <span id="anvil-fs-badge" class="hx-enh hx-fsmini tabular-nums">FS +0</span>
            </div>
            <div class="hx-body hx-anvil-body">
              <div id="enhance-target-box" class="hx-well"></div>
              <div id="anvil-preview-box" class="hx-preview"></div>
              <button id="btn-enhance-now" class="hx-cta" type="button">ENHANCE GEAR</button>
              <div id="anvil-max-notice" class="hx-max hidden">Maximum PEN (+20) Reached!</div>
            </div>
          </div>

          <div class="hx-panel">
            <div class="hx-head">
              <h2>Bag &amp; Loot</h2>
              <span id="bag-count-label" class="hx-dim tabular-nums">0 / 60</span>
            </div>
            <div class="hx-body">
              <div id="trash-loot-bar" class="hx-trash">
                <div>
                  Trash Loot: <strong id="trash-count-text" class="tabular-nums">0</strong>
                  (<strong id="trash-val-text" class="tabular-nums">0</strong> Silver)
                </div>
                <div class="hx-trash-act">
                  <label class="hx-check">
                    <input id="chk-auto-sell" type="checkbox" checked />
                    <span>Auto-Sell</span>
                  </label>
                  <button id="btn-sell-trash" class="hx-btn hx-sm" type="button">Sell All</button>
                </div>
              </div>
              <div id="inventory-bag-grid" class="hx-bag"></div>
            </div>
          </div>
        </div>
      </section>

      <section id="tab-worldmap" class="bdo-win" data-win="worldmap" hidden>
        <div class="bdo-win-title">
          <span>WORLD MAP &amp; DARK RIFTS (M)</span>
          <button class="bdo-win-close" data-win-close="worldmap" type="button" aria-label="Close World Map">&times;</button>
        </div>
        <div class="bdo-win-body hx-map-wrap">
          <div id="territory-tabs-row" class="hx-terr-tabs"></div>
          <div id="worldmap-terr-header" class="bdo-frame"></div>
          <div id="worldmap-rift-box" class="hx-rift-box"></div>
          <div id="worldmap-spots-grid" class="hx-spots-grid"></div>
        </div>
      </section>

      <section id="tab-skills" class="bdo-win" data-win="skills" hidden>
        <div class="bdo-win-title">
          <span>SKILL SEQUENCES &amp; PASSIVES (K)</span>
          <button class="bdo-win-close" data-win-close="skills" type="button" aria-label="Close Skills">&times;</button>
        </div>
        <div class="bdo-win-body st-wrap">
          <div id="skills-sp-header" class="hx-row" style="margin-bottom:10px;align-items:center;flex-wrap:wrap"></div>
          <div id="skills-exp-card" class="st-sexp-card"></div>
          <div id="skills-filter-bar" class="st-filters"></div>
          <div id="skills-sequences-container"></div>
        </div>
      </section>
    </main>

    <div id="modal-class-select" class="hx-modal-backdrop hidden" role="dialog" aria-modal="true">
      <div class="bdo-frame hx-modal-card" style="max-width:840px">
        <div class="hx-head">
          <h2>Choose Your Adventurer Class</h2>
          <button id="btn-close-class-modal" class="bdo-win-close" type="button" aria-label="Close">&times;</button>
        </div>
        <div class="hx-body">
          <p class="hx-dim" style="margin:0 0 12px">Progress, gear, level, and total Skill Points are shared across all classes. Skills auto-adjust cleanly.</p>
          <div id="class-select-grid" class="hx-class-grid"></div>
        </div>
      </div>
    </div>

    <div id="modal-offline" class="hx-modal-backdrop hidden" role="dialog" aria-modal="true">
      <div class="bdo-frame hx-modal-card" style="max-width:460px">
        <div class="hx-head"><h2>Welcome Back, Adventurer</h2></div>
        <div class="hx-body">
          <div id="offline-report-body" style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;font-size:13px"></div>
          <button id="btn-claim-offline" class="hx-cta hx-wide" type="button">CLAIM AFK REWARDS</button>
        </div>
      </div>
    </div>

    <div id="modal-settings" class="hx-modal-backdrop hidden" role="dialog" aria-modal="true">
      <div class="bdo-frame hx-modal-card" style="max-width:560px">
        <div class="hx-head">
          <h2>Settings &amp; Save Vault</h2>
          <button id="btn-close-settings" class="bdo-win-close" type="button" aria-label="Close">&times;</button>
        </div>
        <div class="hx-body" style="display:flex;flex-direction:column;gap:14px;font-size:13px">
          <div class="hx-well" style="display:flex;flex-direction:column;gap:10px">
            <div class="hx-row" style="align-items:center">
              <span>Simulation Speed</span>
              <div style="display:flex;gap:6px">
                <button class="hx-btn hx-sm" data-set-speed="1" type="button">1x</button>
                <button class="hx-btn hx-sm" data-set-speed="2" type="button">2x</button>
                <button class="hx-btn hx-sm" data-set-speed="4" type="button">4x</button>
              </div>
            </div>
            <div class="hx-row" style="align-items:center">
              <span>Auto-Summon Ready Spot Boss</span>
              <label class="hx-check">
                <input id="chk-auto-spot-boss" type="checkbox" checked />
                <span>Enabled</span>
              </label>
            </div>
            <div class="hx-row" style="align-items:center">
              <span>Audio (BGM &amp; SFX)</span>
              <div style="display:flex;gap:6px">
                <button id="btn-set-music" class="hx-btn hx-sm" type="button">Music: On</button>
                <button id="btn-set-sfx" class="hx-btn hx-sm" type="button">SFX: On</button>
              </div>
            </div>
            <div class="hx-row" style="align-items:center">
              <span>Personal Experimentation Tools</span>
              <button id="btn-open-dev-from-settings" class="hx-btn hx-sm" type="button">Open Dev Workbench (F9)</button>
            </div>
          </div>

          <div class="hx-well" style="display:flex;flex-direction:column;gap:8px">
            <strong style="color:var(--bdo-gold-hi);font-family:var(--bdo-display)">SAVE VAULT (JSON &amp; FOLDER BACKUP)</strong>
            <div style="display:flex;flex-wrap:wrap;gap:8px">
              <button id="btn-save-now" class="hx-btn hx-sm" type="button">Save Now</button>
              <button id="btn-download-json" class="hx-btn hx-sm" type="button">Download .json</button>
              <button id="btn-import-json-trigger" class="hx-btn hx-sm" type="button">Import .json File</button>
              <input id="input-import-json" type="file" accept=".json,application/json" class="hidden" />
            </div>
            <div id="vault-folder-row" class="hx-row" style="align-items:center;margin-top:4px;flex-wrap:wrap">
              <span id="vault-folder-status" class="hx-dim">Folder Auto-Backup: Not connected</span>
              <div style="display:flex;gap:6px">
                <button id="btn-pick-backup-folder" class="hx-btn hx-sm" type="button">Connect Folder</button>
                <button id="btn-write-backup-now" class="hx-btn hx-sm hidden" type="button">Snapshot Now</button>
                <button id="btn-disconnect-backup" class="hx-btn hx-sm hidden" type="button">Disconnect</button>
              </div>
            </div>
          </div>

          <div class="hx-well" style="display:flex;flex-direction:column;gap:8px">
            <strong style="color:var(--bdo-gold-hi);font-family:var(--bdo-display)">BASE64 / TEXT TRANSFER</strong>
            <textarea id="settings-save-textarea" class="hx-input" rows="3" placeholder="Paste Base64 save string or JSON here..."></textarea>
            <div style="display:flex;flex-wrap:wrap;gap:8px">
              <button id="btn-export-save" class="hx-btn hx-sm" type="button">Export &amp; Copy</button>
              <button id="btn-import-save" class="hx-btn hx-sm" type="button">Load Text</button>
            </div>
          </div>

          <div class="hx-well" style="display:flex;flex-direction:column;gap:8px;border-left:2px solid var(--bdo-ember)">
            <div class="hx-row" style="align-items:center">
              <span class="hx-dim">Reset all local progress back to Lv.1</span>
              <button id="btn-hard-reset-init" class="hx-btn hx-sm" style="color:var(--bdo-ember-hi)" type="button">Hard Reset</button>
            </div>
            <div id="hard-reset-confirm-row" class="hx-row hidden" style="align-items:center;gap:8px">
              <span style="color:var(--bdo-ember-hi);font-weight:700">Confirm permanent erase?</span>
              <div style="display:flex;gap:6px">
                <button id="btn-hard-reset-confirm" class="hx-btn hx-sm" style="background:var(--bdo-ember);color:#fff" type="button">Erase All</button>
                <button id="btn-hard-reset-cancel" class="hx-btn hx-sm" type="button">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <aside id="dev-workbench-drawer" hidden aria-label="Personal Dev Workbench">
      <div class="bdo-win-title">
        <span>PERSONAL DEV WORKBENCH (F9)</span>
        <button id="btn-close-dev-workbench" class="bdo-win-close" type="button" aria-label="Close Dev Workbench">&times;</button>
      </div>
      <div id="dev-workbench-body" class="dev-body"></div>
    </aside>

    <nav id="hx-bottom-nav" aria-label="Game Windows">
      <div class="hx-tabs">
        <button class="hx-tab" data-tab-btn="character" type="button">
          Char <span class="bdo-key">C</span>
        </button>
        <button class="hx-tab" data-tab-btn="inventory" type="button">
          Gear <span class="bdo-key">I</span>
        </button>
        <button class="hx-tab" data-tab-btn="worldmap" type="button">
          Map <span class="bdo-key">M</span>
        </button>
        <button class="hx-tab" data-tab-btn="skills" type="button">
          Skills <span id="badge-sp-nav" class="hx-badge hidden">SP</span>
          <span id="dot-awakening-nav" class="hx-dot hidden"></span>
          <span class="bdo-key">K</span>
        </button>
      </div>
    </nav>
  `;
}
