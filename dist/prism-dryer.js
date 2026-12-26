/**
 * Prism Dryer Card
 * Filament dryer (food-dehydrator style) card with the 3-tier chamber artwork,
 * heating / fan switches, target temperature control and a temperature sensor.
 *
 * Entity options:
 *   temperature_sensor  - current temperature (sensor.*)
 *   temperature_control - target temperature (climate.* air conditioner / thermostat,
 *                         number.* or input_number.*) (optional)
 *   hvac_mode           - optional climate HVAC mode to engage when the setpoint is
 *                         adjusted while the climate is off (heat / cool / auto / ... ,
 *                         "keep" = never switch mode, unset = auto-pick from hvac_modes)
 *   heating_switch      - heating switch (switch.* / input_boolean.*)
 *   fan_switch          - fan switch
 *   deadband_sensor     - optional dead-band / holding sensor (e.g. Drying-Box 死区状态, 0/1)
 *   humidity_sensor     - optional humidity sensor
 */

class PrismDryerCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._config = null;
    this._rendered = false;
    this._dragging = false;
    this._pendingTarget = null;

    // Delegated listeners live on the shadow root, so they survive re-renders
    this.shadowRoot.addEventListener('click', (e) => {
      const chip = e.target.closest?.('.climate-chip');
      if (chip && !chip.disabled && !chip.hidden) {
        this._toggleClimatePower();
        return;
      }
      const tile = e.target.closest?.('.switch-tile');
      if (tile) {
        this._toggleSwitch(tile.dataset.key);
        return;
      }
      const btn = e.target.closest?.('.temp-btn');
      if (btn && !btn.disabled) {
        this._stepTarget(parseInt(btn.dataset.dir, 10));
      }
    });
    this.shadowRoot.addEventListener('input', (e) => {
      if (e.target.classList?.contains('temp-slider') && !e.target.disabled) {
        this._dragging = true;
        this._previewTarget(e.target.value);
      }
    });
    this.shadowRoot.addEventListener('change', (e) => {
      if (e.target.classList?.contains('temp-slider')) {
        this._dragging = false;
        this._setTarget(e.target.value);
      }
    });
  }

  static getStubConfig() {
    return {
      name: '烘干机',
      temperature_sensor: 'sensor.box_temp',
      temperature_control: 'climate.pid_box_controller',
      heating_switch: 'switch.heater',
      fan_switch: 'switch.fan'
    };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: 'name',
          label: '卡片名称',
          selector: { text: {} }
        },
        {
          name: 'temperature_sensor',
          label: '温度传感器（当前温度）',
          selector: { entity: { domain: ['sensor'] } }
        },
        {
          name: 'temperature_control',
          label: '温度控制实体（空调 / 温控器 climate，或 number / input_number）',
          selector: { entity: { domain: ['climate', 'number', 'input_number'] } }
        },
        {
          name: 'hvac_mode',
          label: '空调模式（climate 关机时调温自动切入的模式；heat / cool / auto / heat_cool / dry / fan_only；keep = 不切换；留空自动选择）',
          selector: { select: { options: ['heat', 'cool', 'auto', 'heat_cool', 'dry', 'fan_only', 'keep'], mode: 'dropdown' } }
        },
        {
          name: 'heating_switch',
          label: '制热开关',
          selector: { entity: { domain: ['switch', 'input_boolean'] } }
        },
        {
          name: 'fan_switch',
          label: '风扇开关',
          selector: { entity: { domain: ['switch', 'input_boolean'] } }
        },
        {
          name: 'deadband_sensor',
          label: '恒温（死区）状态传感器（可选，如 Drying-Box 死区状态 0/1）',
          selector: { entity: { domain: ['sensor', 'binary_sensor'] } }
        },
        {
          name: 'humidity_sensor',
          label: '湿度传感器（可选）',
          selector: { entity: { domain: ['sensor'] } }
        },
        {
          type: 'expandable',
          name: '',
          title: '温度范围与步进（留空则读取温控实体属性）',
          schema: [
            {
              name: 'min_temp',
              label: '最低温度 (°C)',
              selector: { number: { min: 0, max: 200, step: 1, mode: 'box' } }
            },
            {
              name: 'max_temp',
              label: '最高温度 (°C)',
              selector: { number: { min: 0, max: 300, step: 1, mode: 'box' } }
            },
            {
              name: 'temp_step',
              label: '调节步进 (°C)',
              selector: { number: { min: 0.1, max: 10, step: 0.1, mode: 'box' } }
            }
          ]
        }
      ]
    };
  }

  setConfig(config) {
    if (!config) throw new Error('Invalid configuration');
    this._config = {
      name: '烘干机',
      ...config
    };
    this._pendingTarget = null;
    this._render();
    this._update();
  }

  set hass(hass) {
    if (!hass) return;
    this._hass = hass;
    if (!this._rendered && this._config) this._render();
    this._update();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    if (this._config && !this._rendered) {
      this._render();
      this._update();
    }
  }

  getCardSize() {
    return 10;
  }

  // ---------------------------------------------------------------------------
  // Artwork: 3-tier clear chamber, three filament spools, white base + knob panel
  // ---------------------------------------------------------------------------
  _dryerSvg() {
    const C = 200;
    const spools = [
      { key: 'red',   top: 116, rx: 96,  ry: 16,   side: 139 },
      { key: 'gold',  top: 184, rx: 100, ry: 17,   side: 208 },
      { key: 'green', top: 256, rx: 104, ry: 17.5, side: 281 }
    ];
    const trays = [
      { y: 160, rx: 112, ry: 17 },
      { y: 230, rx: 116, ry: 18 },
      { y: 304, rx: 118, ry: 19 }
    ];

    const traySvg = (t) => `
      <g class="tray">
        <ellipse cx="${C}" cy="${t.y}" rx="${t.rx}" ry="${t.ry}" fill="rgba(210,232,250,0.07)" stroke="rgba(255,255,255,0.30)" stroke-width="1.2"/>
        <path d="M ${C - t.rx + 12} ${t.y + 2} A ${t.rx - 12} ${t.ry - 1} 0 0 0 ${C + t.rx - 12} ${t.y + 2}" fill="none" stroke="rgba(8,12,16,0.52)" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1.1 7.5"/>
        <path d="M ${C - t.rx + 4} ${t.y + 4} A ${t.rx - 4} ${t.ry} 0 0 0 ${C + t.rx - 4} ${t.y + 4}" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.1"/>
      </g>`;

    const spoolSvg = (s) => {
      const x1 = C - s.rx;
      const x2 = C + s.rx;
      const side = `M ${x1} ${s.top} L ${x1} ${s.side} A ${s.rx} ${s.ry} 0 0 0 ${x2} ${s.side} L ${x2} ${s.top} Z`;
      return `
      <g class="spool spool-${s.key}">
        <path d="${side}" fill="url(#pd-spool-${s.key}-side)"/>
        <path d="${side}" fill="url(#pd-wind-${s.key})"/>
        <path d="${side}" fill="url(#pd-spool-shade)"/>
        <ellipse cx="${C}" cy="${s.top}" rx="${s.rx}" ry="${s.ry}" fill="url(#pd-spool-${s.key}-top)"/>
        <ellipse cx="${C}" cy="${s.top}" rx="${(s.rx * 0.62).toFixed(1)}" ry="${(s.ry * 0.62).toFixed(1)}" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="1"/>
        <ellipse cx="${C}" cy="${s.top}" rx="${(s.rx * 0.27).toFixed(1)}" ry="${(s.ry * 0.42).toFixed(1)}" fill="#0b0e12" opacity="0.85"/>
        <path d="M ${(C - s.rx * 0.78).toFixed(1)} ${(s.top - s.ry * 0.42).toFixed(1)} A ${s.rx} ${s.ry} 0 0 1 ${(C + s.rx * 0.2).toFixed(1)} ${(s.top - s.ry * 0.82).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="1.6" stroke-linecap="round"/>
      </g>`;
    };

    // Stack top-to-bottom: spool, its shelf, next spool ...
    const chamberContent = spools.map((s, i) => spoolSvg(s) + traySvg(trays[i])).join('');

    // Knob tick marks (around 230, 434), -135deg .. +135deg
    let ticks = '';
    for (let i = 0; i <= 8; i++) {
      const a = (-135 + i * 270 / 8) * Math.PI / 180;
      const r1 = 21;
      const r2 = i % 4 === 0 ? 24.5 : 23;
      const x1 = (230 + Math.sin(a) * r1).toFixed(1);
      const y1 = (434 - Math.cos(a) * r1).toFixed(1);
      const x2 = (230 + Math.sin(a) * r2).toFixed(1);
      const y2 = (434 - Math.cos(a) * r2).toFixed(1);
      ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${i % 4 === 0 ? 1.7 : 1.1}"/>`;
    }

    const spoolGradients = ['red', 'gold', 'green'].map((k) => {
      const stops = {
        red:   ['#5a0d12', '#a81d25', '#e0444c', '#b22029', '#7a1319', '#4c0a0e'],
        gold:  ['#6e5114', '#b8902d', '#ebc968', '#c29a36', '#866420', '#5a4210'],
        green: ['#0d3a23', '#1e7a4b', '#44b076', '#248953', '#145536', '#0b3320']
      }[k];
      const tops = {
        red:   ['#f47278', '#d23a43', '#8e1c22'],
        gold:  ['#f5de94', '#d8b24b', '#9a7824'],
        green: ['#66d29a', '#2f9d66', '#1a5d3c']
      }[k];
      return `
        <linearGradient id="pd-spool-${k}-side" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="${stops[0]}"/>
          <stop offset="16%" stop-color="${stops[1]}"/>
          <stop offset="40%" stop-color="${stops[2]}"/>
          <stop offset="62%" stop-color="${stops[3]}"/>
          <stop offset="86%" stop-color="${stops[4]}"/>
          <stop offset="100%" stop-color="${stops[5]}"/>
        </linearGradient>
        <radialGradient id="pd-spool-${k}-top" cx="35%" cy="28%" r="82%">
          <stop offset="0%" stop-color="${tops[0]}"/>
          <stop offset="55%" stop-color="${tops[1]}"/>
          <stop offset="100%" stop-color="${tops[2]}"/>
        </radialGradient>
        <pattern id="pd-wind-${k}" width="14" height="3.4" patternUnits="userSpaceOnUse">
          <rect width="14" height="1.2" fill="#000" opacity="0.22"/>
          <rect y="1.2" width="14" height="1" fill="#fff" opacity="0.10"/>
        </pattern>`;
    }).join('');

    return `
    <svg class="dryer-svg" viewBox="0 0 400 510" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="烘干机">
      <defs>
        <radialGradient id="pd-floor" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#000" stop-opacity="0.55"/>
          <stop offset="70%" stop-color="#000" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#000" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="pd-base-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#8f99a4"/>
          <stop offset="10%" stop-color="#dde3ea"/>
          <stop offset="34%" stop-color="#ffffff"/>
          <stop offset="58%" stop-color="#edf0f4"/>
          <stop offset="82%" stop-color="#c8d0d9"/>
          <stop offset="100%" stop-color="#88929d"/>
        </linearGradient>
        <linearGradient id="pd-base-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="55%" stop-color="#eef2f6"/>
          <stop offset="100%" stop-color="#c9d1da"/>
        </linearGradient>
        <linearGradient id="pd-panel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2b2f35"/>
          <stop offset="100%" stop-color="#111316"/>
        </linearGradient>
        <linearGradient id="pd-rocker" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f2564d"/>
          <stop offset="55%" stop-color="#cf2f2a"/>
          <stop offset="100%" stop-color="#9e1b18"/>
        </linearGradient>
        <linearGradient id="pd-knob-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="100%" stop-color="#9ea8b3"/>
        </linearGradient>
        <radialGradient id="pd-knob-face" cx="35%" cy="30%" r="80%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="55%" stop-color="#e6eaef"/>
          <stop offset="100%" stop-color="#b3bcc7"/>
        </radialGradient>
        <linearGradient id="pd-chamber" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#a9c8e0" stop-opacity="0.16"/>
          <stop offset="45%" stop-color="#7691a8" stop-opacity="0.08"/>
          <stop offset="100%" stop-color="#1b2833" stop-opacity="0.34"/>
        </linearGradient>
        <linearGradient id="pd-glass-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.16"/>
          <stop offset="22%" stop-color="#ffffff" stop-opacity="0.04"/>
          <stop offset="55%" stop-color="#ffffff" stop-opacity="0"/>
          <stop offset="84%" stop-color="#ffffff" stop-opacity="0.05"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0.14"/>
        </linearGradient>
        <linearGradient id="pd-lid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#eaf5ff" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#b7d6ee" stop-opacity="0.05"/>
        </linearGradient>
        <linearGradient id="pd-streak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.38"/>
          <stop offset="60%" stop-color="#ffffff" stop-opacity="0.08"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <radialGradient id="pd-heat" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ff8a3d" stop-opacity="0.6"/>
          <stop offset="45%" stop-color="#ff6a2a" stop-opacity="0.25"/>
          <stop offset="100%" stop-color="#ff6a2a" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="pd-fan" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fde047"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </linearGradient>
        <linearGradient id="pd-spool-shade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#000" stop-opacity="0.45"/>
          <stop offset="18%" stop-color="#000" stop-opacity="0"/>
          <stop offset="36%" stop-color="#fff" stop-opacity="0.10"/>
          <stop offset="55%" stop-color="#000" stop-opacity="0"/>
          <stop offset="82%" stop-color="#000" stop-opacity="0.2"/>
          <stop offset="100%" stop-color="#000" stop-opacity="0.5"/>
        </linearGradient>
        ${spoolGradients}
      </defs>

      <!-- floor shadow -->
      <ellipse cx="200" cy="486" rx="142" ry="16" fill="url(#pd-floor)"/>

      <!-- heat waves above the lid (heating only) -->
      <g class="heat-waves" fill="none" stroke="#ff9d6c" stroke-width="2.4" stroke-linecap="round">
        <path d="M 158 62 c 7 -7 -7 -13 0 -20 c 7 -7 -7 -13 0 -20"/>
        <path d="M 200 56 c 7 -7 -7 -13 0 -20 c 7 -7 -7 -13 0 -20"/>
        <path d="M 242 62 c 7 -7 -7 -13 0 -20 c 7 -7 -7 -13 0 -20"/>
      </g>

      <!-- spinning fan emblem (bottom left, fan on) -->
      <g class="fan-emblem" transform="translate(34 468)">
        <circle class="fan-halo" r="24" fill="rgba(251,191,36,0.08)"/>
        <g class="fan-blades" fill="url(#pd-fan)">
          <path d="M 0 -4 C 4 -9 13 -13 16 -7 C 18 -2 9 1 0 4 Z"/>
          <path d="M 0 -4 C 4 -9 13 -13 16 -7 C 18 -2 9 1 0 4 Z" transform="rotate(90)"/>
          <path d="M 0 -4 C 4 -9 13 -13 16 -7 C 18 -2 9 1 0 4 Z" transform="rotate(180)"/>
          <path d="M 0 -4 C 4 -9 13 -13 16 -7 C 18 -2 9 1 0 4 Z" transform="rotate(270)"/>
        </g>
        <circle r="4.6" fill="#fde68a"/>
        <circle r="2" fill="#b45309"/>
      </g>

      <!-- clear chamber back -->
      <path d="M 74 94 L 74 356 A 126 22 0 0 0 326 356 L 326 94 Z" fill="url(#pd-chamber)"/>

      <!-- warm inner glow -->
      <ellipse class="heat-glow" cx="200" cy="252" rx="126" ry="130" fill="url(#pd-heat)"/>

      <!-- spools + trays -->
      ${chamberContent}

      <!-- glass front -->
      <path d="M 74 94 L 74 356 A 126 22 0 0 0 326 356 L 326 94 Z" fill="url(#pd-glass-body)"/>
      <path d="M 74 96 L 74 354" fill="none" stroke="rgba(230,244,255,0.30)" stroke-width="1.4"/>
      <path d="M 326 96 L 326 354" fill="none" stroke="rgba(230,244,255,0.22)" stroke-width="1.4"/>
      <path d="M 96 130 C 89 190 89 268 97 330" fill="none" stroke="url(#pd-streak)" stroke-width="12" stroke-linecap="round"/>
      <path d="M 305 134 C 311 195 311 270 304 324" fill="none" stroke="url(#pd-streak)" stroke-width="5" stroke-linecap="round" opacity="0.6"/>

      <!-- lid -->
      <ellipse cx="200" cy="94" rx="126" ry="24" fill="url(#pd-lid)" stroke="rgba(255,255,255,0.55)" stroke-width="1.5"/>
      <ellipse cx="200" cy="96" rx="114" ry="19" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="1.2"/>
      <path d="M 88 86 A 126 24 0 0 1 180 71" fill="none" stroke="rgba(255,255,255,0.62)" stroke-width="2.6" stroke-linecap="round"/>

      <!-- white base -->
      <path d="M 60 366 L 60 456 A 140 26 0 0 0 340 456 L 340 366 Z" fill="url(#pd-base-body)"/>
      <ellipse cx="200" cy="366" rx="140" ry="26" fill="url(#pd-base-top)"/>
      <ellipse cx="200" cy="364" rx="128" ry="21" fill="none" stroke="rgba(0,0,0,0.16)" stroke-width="2.4"/>
      <ellipse cx="200" cy="366" rx="133" ry="23" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.2"/>
      <path d="M 61 446 A 139 25 0 0 0 339 446" fill="none" stroke="rgba(15,22,30,0.20)" stroke-width="2.2"/>
      <path d="M 62 450 A 139 25 0 0 0 338 450" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.2"/>
      <path d="M 60 456 A 140 26 0 0 0 340 456" fill="none" stroke="rgba(15,22,30,0.28)" stroke-width="2"/>

      <!-- control panel -->
      <rect x="124" y="392" width="154" height="66" rx="11" fill="url(#pd-panel)" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>
      <rect x="126" y="394" width="150" height="62" rx="9" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>
      <text x="135" y="406" font-size="8" font-weight="700" letter-spacing="1.1" fill="#9aa3ad" font-family="system-ui, -apple-system, sans-serif">FILAMENT DRYER</text>

      <!-- power LED -->
      <g class="pwr-led">
        <circle class="led-halo" cx="262" cy="404" r="6"/>
        <circle class="led-core" cx="262" cy="404" r="2.6"/>
      </g>

      <!-- red rocker switch -->
      <rect x="134" y="424" width="34" height="24" rx="4" fill="#2a1214" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
      <rect class="rocker" x="136" y="426" width="30" height="20" rx="3" fill="url(#pd-rocker)"/>
      <circle cx="151" cy="432" r="1.7" fill="rgba(255,255,255,0.9)"/>

      <!-- knob -->
      <g class="knob-ticks" stroke="rgba(210,216,224,0.55)" stroke-linecap="round">${ticks}</g>
      <g transform="translate(230 434)">
        <circle r="18" fill="rgba(0,0,0,0.45)"/>
        <circle r="16" fill="url(#pd-knob-rim)"/>
        <circle r="13.5" fill="url(#pd-knob-face)"/>
        <g class="knob-pointer" transform="rotate(-60 0 0)">
          <line x1="0" y1="-11" x2="0" y2="-4" stroke="#4b5563" stroke-width="2.4" stroke-linecap="round"/>
          <circle cy="-11" r="1.6" fill="#4b5563"/>
        </g>
        <circle r="3.2" fill="rgba(255,255,255,0.85)"/>
      </g>
    </svg>`;
  }

  _switchTile(key, label, icon) {
    return `
      <button class="switch-tile" data-key="${key}" type="button" aria-pressed="false">
        <span class="tile-icon"><ha-icon icon="${icon}"></ha-icon></span>
        <span class="tile-label">${label}</span>
        <span class="tile-state">--</span>
      </button>`;
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------
  _render() {
    if (!this._config) return;
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
        }
        * { box-sizing: border-box; }
        .card {
          position: relative;
          width: 100%;
          min-height: var(--prism-card-min-height, 880px);
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          grid-template-rows: minmax(0, 1fr) auto minmax(0, 1fr);
          padding: 22px 22px 20px;
          border-radius: 32px;
          overflow: hidden;
          color: #fff;
          user-select: none;
          background:
            radial-gradient(120% 78% at 50% 0%, rgba(66, 76, 90, 0.55) 0%, rgba(34, 37, 42, 0.86) 52%, rgba(22, 24, 28, 0.94) 100%);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.07);
          box-shadow: 0 20px 40px -10px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.06);
        }
        .header {
          position: relative;
          z-index: 2;
          align-self: start;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 6px;
        }
        .bottom {
          align-self: end;
          display: flex;
          flex-direction: column;
          min-width: 0;
        }
        .identity {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
        }
        .icon-badge {
          width: 42px;
          height: 42px;
          flex-shrink: 0;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #ffb27d;
          background: linear-gradient(145deg, #2d3038, #22252b);
          box-shadow: 3px 3px 6px rgba(0, 0, 0, 0.4), -2px -2px 4px rgba(255, 255, 255, 0.03), inset 1px 1px 2px rgba(255, 255, 255, 0.05);
          transition: color 0.3s ease, box-shadow 0.3s ease;
        }
        .icon-badge ha-icon {
          --mdc-icon-size: 22px;
          width: 22px;
          height: 22px;
          display: flex;
          align-items: center;
          justify-content: center;
          filter: drop-shadow(0 0 5px rgba(255, 150, 90, 0.35));
        }
        .is-heating .icon-badge {
          color: #ff9a5c;
          box-shadow: 3px 3px 6px rgba(0, 0, 0, 0.4), 0 0 16px rgba(255, 122, 68, 0.28), inset 1px 1px 2px rgba(255, 255, 255, 0.05);
        }
        .title-block { min-width: 0; }
        .name {
          font-size: 16px;
          font-weight: 600;
          letter-spacing: 0.2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .status-line {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 3px;
        }
        .status-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.28);
          transition: background 0.3s ease, box-shadow 0.3s ease;
        }
        .card[data-status="heating"] .status-dot { background: #fb923c; box-shadow: 0 0 8px rgba(251, 146, 60, 0.85); }
        .card[data-status="fan"] .status-dot { background: #38bdf8; box-shadow: 0 0 8px rgba(56, 189, 248, 0.85); }
        .status-text {
          font-size: 11.5px;
          color: rgba(255, 255, 255, 0.55);
          letter-spacing: 0.2px;
        }
        .temp-now {
          text-align: right;
          flex-shrink: 0;
          line-height: 1;
        }
        .temp-now-value {
          display: flex;
          justify-content: flex-end;
          align-items: baseline;
          gap: 2px;
          font-variant-numeric: tabular-nums;
        }
        .temp-value {
          font-size: 30px;
          font-weight: 700;
          letter-spacing: -0.8px;
          color: #f8fafc;
          transition: color 0.3s ease;
        }
        .is-heating .temp-value { color: #ffd4b8; }
        .temp-unit {
          font-size: 12px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.55);
        }
        .temp-now-label {
          margin-top: 5px;
          font-size: 10px;
          color: rgba(255, 255, 255, 0.38);
          letter-spacing: 0.4px;
        }

        /* Stage / illustration */
        .stage {
          position: relative;
          align-self: center;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 2px 0;
        }
        .dryer-svg {
          width: min(100%, 292px);
          height: auto;
          display: block;
          overflow: visible;
          /* nudge the artwork up so the drum + base (not the heat waves) sit on the card centre */
          transform: translateY(-4.2%);
          filter: drop-shadow(0 16px 22px rgba(0, 0, 0, 0.42));
        }
        .stage-chip {
          position: absolute;
          top: 85px;
          left: 25px;
          z-index: 2;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 5px 9px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 600;
          color: #bfe4ff;
          background: rgba(20, 30, 40, 0.55);
          border: 1px solid rgba(140, 200, 255, 0.18);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
        }
        .stage-chip[hidden] { display: none; }
        .stage-chip ha-icon {
          --mdc-icon-size: 14px;
          width: 14px;
          height: 14px;
          display: flex;
        }

        /* SVG state animations */
        .heat-glow { opacity: 0; transition: opacity 0.6s ease; }
        .heat-waves { opacity: 0; transition: opacity 0.5s ease; }
        .is-heating .heat-glow { opacity: 1; animation: pdHeatPulse 2.4s ease-in-out infinite; }
        .is-heating .heat-waves { opacity: 0.9; }
        .is-heating .heat-waves path {
          stroke-dasharray: 10 8;
          animation: pdHeatFlow 1.4s linear infinite;
        }
        @keyframes pdHeatPulse {
          0%, 100% { opacity: 0.72; }
          50% { opacity: 1; }
        }
        @keyframes pdHeatFlow {
          to { stroke-dashoffset: -36; }
        }
        .fan-blades {
          transform-box: fill-box;
          transform-origin: center;
        }
        .fan-halo { transition: fill 0.4s ease; }
        .is-fan .fan-halo { fill: rgba(251, 191, 36, 0.2); }
        .is-fan .fan-blades { animation: pdFanSpin 1.5s linear infinite; }
        @keyframes pdFanSpin {
          to { transform: rotate(360deg); }
        }
        .pwr-led .led-core { fill: #5b2520; transition: fill 0.3s ease; }
        .pwr-led .led-halo { fill: rgba(255, 90, 60, 0); transition: fill 0.3s ease; }
        .is-heating .pwr-led .led-core { fill: #ff5a3c; }
        .is-heating .pwr-led .led-halo { fill: rgba(255, 90, 60, 0.3); animation: pdLedPulse 2s ease-in-out infinite; }
        @keyframes pdLedPulse {
          0%, 100% { opacity: 0.55; }
          50% { opacity: 1; }
        }
        .is-heating .rocker { filter: drop-shadow(0 0 5px rgba(255, 84, 66, 0.55)); }
        .is-holding .heat-waves { opacity: 0.35; }
        .is-holding .heat-glow { animation: none; opacity: 0.55; }
        .is-holding .pwr-led .led-halo { animation: none; opacity: 0.7; }

        /* Switches */
        .switches {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 9px;
          margin-top: 4px;
        }
        .bottom > .switches:first-child { margin-top: 0; }
        .switch-tile {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 5px;
          padding: 12px 6px 9px;
          border-radius: 18px;
          border: 1px solid rgba(255, 255, 255, 0.07);
          background: rgba(255, 255, 255, 0.045);
          color: rgba(255, 255, 255, 0.62);
          font-family: inherit;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease, transform 0.12s ease;
        }
        .switch-tile:not(:disabled):hover { background: rgba(255, 255, 255, 0.075); }
        .switch-tile:not(:disabled):active { transform: scale(0.96); }
        .switch-tile:disabled { cursor: default; opacity: 0.55; }
        .tile-icon {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(255, 255, 255, 0.055);
          transition: background 0.25s ease, color 0.25s ease, box-shadow 0.25s ease;
        }
        .tile-icon ha-icon {
          --mdc-icon-size: 19px;
          width: 19px;
          height: 19px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .tile-label { font-size: 12px; font-weight: 600; letter-spacing: 0.3px; }
        .tile-state { font-size: 10px; opacity: 0.55; letter-spacing: 0.3px; }

        .switch-tile[data-key="heating"].on {
          color: #ffc09a;
          border-color: rgba(255, 138, 76, 0.55);
          background: linear-gradient(150deg, rgba(255, 122, 68, 0.30), rgba(255, 122, 68, 0.08));
          box-shadow: 0 6px 18px -8px rgba(255, 122, 68, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .switch-tile[data-key="heating"].on .tile-icon {
          color: #ffb27d;
          background: rgba(255, 138, 76, 0.20);
          box-shadow: 0 0 14px rgba(255, 122, 68, 0.35);
        }
        .switch-tile[data-key="fan"].on {
          color: #b9e9ff;
          border-color: rgba(56, 189, 248, 0.5);
          background: linear-gradient(150deg, rgba(56, 189, 248, 0.26), rgba(56, 189, 248, 0.07));
          box-shadow: 0 6px 18px -8px rgba(56, 189, 248, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .switch-tile[data-key="fan"].on .tile-icon {
          color: #7dd3fc;
          background: rgba(56, 189, 248, 0.18);
          box-shadow: 0 0 14px rgba(56, 189, 248, 0.35);
        }
        .switch-tile[data-key="fan"].on .tile-icon ha-icon { animation: pdFanSpin 2.2s linear infinite; }

        /* Temperature control */
        .temp-control {
          margin-top: 11px;
          padding: 11px 14px 8px;
          border-radius: 18px;
          background: rgba(255, 255, 255, 0.045);
          border: 1px solid rgba(255, 255, 255, 0.07);
          transition: opacity 0.25s ease;
        }
        .temp-control.disabled { opacity: 0.55; }
        .climate-chip {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          margin-left: 7px;
          padding: 1px 7px;
          border-radius: 999px;
          font-family: inherit;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.2px;
          line-height: 1.5;
          color: #bfe4ff;
          background: rgba(96, 165, 250, 0.16);
          border: 1px solid rgba(96, 165, 250, 0.32);
          vertical-align: 1px;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
        }
        .climate-chip[hidden] { display: none; }
        .climate-chip:disabled { cursor: default; opacity: 0.55; }
        .climate-chip:not(.off):not(:disabled):hover {
          background: rgba(96, 165, 250, 0.26);
          border-color: rgba(96, 165, 250, 0.5);
        }
        .climate-chip ha-icon {
          --mdc-icon-size: 12px;
          width: 12px;
          height: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .climate-chip-text {
          max-width: 132px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .climate-chip.off {
          color: rgba(255, 255, 255, 0.55);
          background: rgba(255, 255, 255, 0.06);
          border-color: rgba(255, 255, 255, 0.12);
        }
        .climate-chip.off:not(:disabled):hover {
          color: rgba(255, 255, 255, 0.85);
          background: rgba(255, 255, 255, 0.12);
        }
        .temp-head {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          margin-bottom: 4px;
        }
        .temp-title {
          display: inline-flex;
          align-items: center;
          min-width: 0;
          font-size: 11.5px;
          color: rgba(255, 255, 255, 0.5);
          letter-spacing: 0.4px;
        }
        .temp-target {
          font-variant-numeric: tabular-nums;
          color: #fff;
        }
        .target-value {
          font-size: 21px;
          font-weight: 700;
          letter-spacing: -0.4px;
        }
        .target-unit {
          font-size: 11px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.5);
          margin-left: 2px;
        }
        .temp-row {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .temp-btn {
          width: 34px;
          height: 34px;
          flex-shrink: 0;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: linear-gradient(145deg, #2e323a, #202329);
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: color 0.15s ease, border-color 0.15s ease, transform 0.12s ease, box-shadow 0.15s ease;
        }
        .temp-btn ha-icon {
          --mdc-icon-size: 18px;
          width: 18px;
          height: 18px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .temp-btn:not(:disabled):hover {
          color: #ffc09a;
          border-color: rgba(255, 150, 90, 0.45);
          box-shadow: 0 0 12px rgba(255, 122, 68, 0.18);
        }
        .temp-btn:not(:disabled):active { transform: scale(0.93); }
        .temp-btn:disabled { opacity: 0.35; cursor: default; }

        input.temp-slider {
          -webkit-appearance: none;
          appearance: none;
          flex: 1;
          min-width: 0;
          height: 24px;
          margin: 0 2px;
          background: transparent;
          cursor: pointer;
          --fill: 50%;
        }
        input.temp-slider:disabled { cursor: default; opacity: 0.4; }
        input.temp-slider::-webkit-slider-runnable-track {
          height: 8px;
          border-radius: 999px;
          background: linear-gradient(90deg, #f59e0b 0%, #fb7185 var(--fill), rgba(255, 255, 255, 0.12) var(--fill), rgba(255, 255, 255, 0.12) 100%);
        }
        input.temp-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 20px;
          height: 20px;
          margin-top: -6px;
          border-radius: 50%;
          border: none;
          background: radial-gradient(circle at 35% 30%, #ffffff, #dfe4ea 60%, #b9c1cb);
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5), 0 0 0 3px rgba(255, 255, 255, 0.08);
          cursor: grab;
        }
        input.temp-slider::-webkit-slider-thumb:active { cursor: grabbing; }
        input.temp-slider::-moz-range-track {
          height: 8px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.12);
        }
        input.temp-slider::-moz-range-progress {
          height: 8px;
          border-radius: 999px;
          background: linear-gradient(90deg, #f59e0b, #fb7185);
        }
        input.temp-slider::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          border: none;
          background: radial-gradient(circle at 35% 30%, #ffffff, #dfe4ea 60%, #b9c1cb);
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5), 0 0 0 3px rgba(255, 255, 255, 0.08);
        }
        .temp-slider:focus-visible,
        .temp-btn:focus-visible,
        .switch-tile:focus-visible,
        .climate-chip:focus-visible {
          outline: 2px solid rgba(255, 178, 125, 0.65);
          outline-offset: 2px;
        }
        .temp-scale {
          display: flex;
          justify-content: space-between;
          margin: -1px 42px 0;
          font-size: 10px;
          color: rgba(255, 255, 255, 0.32);
          font-variant-numeric: tabular-nums;
        }
        @media (prefers-reduced-motion: reduce) {
          .is-heating .heat-glow,
          .is-heating .heat-waves path,
          .is-fan .fan-blades,
          .is-heating .pwr-led .led-halo {
            animation: none;
          }
        }
      </style>
      <div class="card" data-status="idle">
        <div class="header">
          <div class="identity">
            <div class="icon-badge"><ha-icon icon="mdi:tumble-dryer"></ha-icon></div>
            <div class="title-block">
              <div class="name"></div>
              <div class="status-line"><span class="status-dot"></span><span class="status-text">待机</span></div>
            </div>
          </div>
          <div class="temp-now">
            <div class="temp-now-value"><span class="temp-value">--</span><span class="temp-unit">°C</span></div>
            <div class="temp-now-label">仓内温度</div>
          </div>
        </div>

        <div class="stage">
          ${this._dryerSvg()}
        </div>
        <div class="stage-chip" hidden><ha-icon icon="mdi:water-percent"></ha-icon><span class="humidity-text"></span></div>

        <div class="bottom">
        <div class="switches">
          ${this._switchTile('heating', '制热', 'mdi:fire')}
          ${this._switchTile('fan', '风扇', 'mdi:fan')}
        </div>

        <div class="temp-control">
          <div class="temp-head">
            <span class="temp-title">目标温度<button class="climate-chip" type="button" hidden><ha-icon icon="mdi:power"></ha-icon><span class="climate-chip-text"></span></button></span>
            <span class="temp-target"><span class="target-value">--</span><span class="target-unit">°C</span></span>
          </div>
          <div class="temp-row">
            <button class="temp-btn" data-dir="-1" type="button" aria-label="降低目标温度"><ha-icon icon="mdi:minus"></ha-icon></button>
            <input class="temp-slider" type="range" min="30" max="80" step="1" value="50" aria-label="目标温度">
            <button class="temp-btn" data-dir="1" type="button" aria-label="升高目标温度"><ha-icon icon="mdi:plus"></ha-icon></button>
          </div>
          <div class="temp-scale"><span class="scale-min"></span><span class="scale-max"></span></div>
        </div>
        </div>
      </div>`;
    this._rendered = true;
    const root = this.shadowRoot;
    const tileRoot = (key) => root.querySelector(`.switch-tile[data-key="${key}"]`);
    const heatingTile = tileRoot('heating');
    const fanTile = tileRoot('fan');
    this._refs = {
      card: root.querySelector('.card'),
      name: root.querySelector('.name'),
      statusText: root.querySelector('.status-text'),
      tempValue: root.querySelector('.temp-value'),
      tempUnit: root.querySelector('.temp-unit'),
      stageChip: root.querySelector('.stage-chip'),
      humidityText: root.querySelector('.humidity-text'),
      tiles: {
        heating: { root: heatingTile, state: heatingTile?.querySelector('.tile-state') },
        fan: { root: fanTile, state: fanTile?.querySelector('.tile-state') }
      },
      tempControl: root.querySelector('.temp-control'),
      targetValue: root.querySelector('.target-value'),
      climateChip: root.querySelector('.climate-chip'),
      climateChipText: root.querySelector('.climate-chip-text'),
      slider: root.querySelector('.temp-slider'),
      scaleMin: root.querySelector('.scale-min'),
      scaleMax: root.querySelector('.scale-max'),
      tempBtns: Array.from(root.querySelectorAll('.temp-btn')),
      knobPointer: root.querySelector('.knob-pointer')
    };
  }

  // ---------------------------------------------------------------------------
  // State helpers
  // ---------------------------------------------------------------------------
  _state(entityId) {
    return (entityId && this._hass?.states?.[entityId]) || null;
  }

  _isUsable(state) {
    return !!state && state.state !== 'unavailable' && state.state !== 'unknown';
  }

  _num(value, fallback) {
    const n = parseFloat(value);
    return Number.isFinite(n) ? n : fallback;
  }

  _fmtTemp(v) {
    if (!Number.isFinite(v)) return '--';
    return Number.isInteger(v) ? String(v) : String(parseFloat(v.toFixed(1)));
  }

  // Dead-band sensors on the Drying-Box report numeric "0.0" / "1.0"; binary sensors "on"/"off"
  _isTruthy(state) {
    if (!this._isUsable(state)) return false;
    const raw = String(state.state).trim().toLowerCase();
    if (raw === 'on' || raw === 'true') return true;
    const n = parseFloat(raw);
    return Number.isFinite(n) && n > 0;
  }

  // Setpoint of a climate entity: single setpoint `temperature`, or the midpoint of
  // the `target_temp_low` / `target_temp_high` dead-band (heat_cool thermostats)
  _climateTargetValue(attrs = {}) {
    const temp = parseFloat(attrs.temperature);
    if (Number.isFinite(temp)) return temp;
    const low = parseFloat(attrs.target_temp_low);
    const high = parseFloat(attrs.target_temp_high);
    if (Number.isFinite(low) && Number.isFinite(high)) return (low + high) / 2;
    if (Number.isFinite(low)) return low;
    if (Number.isFinite(high)) return high;
    return null;
  }

  // HVAC mode used to power an air conditioner on when its target is adjusted while off.
  // Config `hvac_mode`: explicit mode, or "keep" to only change the setpoint.
  // Unset: pick a neutral active mode from the entity's hvac_modes (auto first).
  _pickPowerMode(attrs = {}) {
    const cfgMode = String(this._config?.hvac_mode || '').trim();
    if (cfgMode && cfgMode !== 'keep') return cfgMode;
    const modes = Array.isArray(attrs.hvac_modes)
      ? attrs.hvac_modes.filter((m) => m && m !== 'off')
      : [];
    const pref = ['auto', 'heat_cool', 'heat', 'cool', 'dry', 'fan_only'];
    return pref.find((m) => modes.includes(m)) || modes[0] || null;
  }

  _pickHvacMode(attrs = {}) {
    const cfgMode = String(this._config?.hvac_mode || '').trim();
    if (cfgMode === 'keep') return null;
    return this._pickPowerMode(attrs);
  }

  _getTargetInfo() {
    const cfg = this._config || {};
    const id = cfg.temperature_control;
    const state = this._state(id);
    const domain = id ? id.split('.')[0] : '';
    const isClimate = domain === 'climate';
    let entityTarget = null;
    let entityMin;
    let entityMax;
    let entityStep;
    let currentFallback = null;

    if (this._isUsable(state)) {
      const a = state.attributes || {};
      if (isClimate) {
        entityTarget = this._climateTargetValue(a);
        entityMin = parseFloat(a.min_temp);
        entityMax = parseFloat(a.max_temp);
        entityStep = parseFloat(a.target_temp_step) || parseFloat(a.step);
        currentFallback = parseFloat(a.current_temperature);
      } else {
        entityTarget = parseFloat(state.state);
        entityMin = parseFloat(a.min);
        entityMax = parseFloat(a.max);
        entityStep = parseFloat(a.step);
      }
    }

    const cfgMin = parseFloat(cfg.min_temp);
    const cfgMax = parseFloat(cfg.max_temp);
    const cfgStep = parseFloat(cfg.temp_step);
    // Air conditioners typically expose a 16-30 °C range; if the entity does not report
    // min/max (some AC integrations omit them) fall back to that instead of 30-80 °C
    const min = Number.isFinite(cfgMin) ? cfgMin : this._num(entityMin, isClimate ? 16 : 30);
    let max = Number.isFinite(cfgMax) ? cfgMax : this._num(entityMax, isClimate ? 30 : 80);
    const step = Number.isFinite(cfgStep) && cfgStep > 0 ? cfgStep : this._num(entityStep, 1);
    if (max <= min) max = min + step * 10;

    let target = Number.isFinite(entityTarget) ? entityTarget : null;
    // Optimistic value while the service call / state round-trip is in flight
    const pending = this._pendingTarget;
    if (pending && Date.now() - pending.ts < 1500) {
      if (target === null || Math.abs(target - pending.value) > 1e-6) target = pending.value;
    }

    return {
      id,
      domain,
      state,
      min,
      max,
      step: step > 0 ? step : 1,
      target,
      currentFallback: Number.isFinite(currentFallback) ? currentFallback : null
    };
  }

  _switchEntity(key) {
    return {
      heating: this._config?.heating_switch,
      fan: this._config?.fan_switch
    }[key];
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------
  _toggleSwitch(key) {
    const id = this._switchEntity(key);
    if (!id || !this._hass) return;
    const state = this._state(id);
    if (!this._isUsable(state)) return;
    this._hass.callService('homeassistant', 'toggle', { entity_id: id });
  }

  // Clicking the climate chip powers the PID thermostat on (picked HVAC mode) or off
  _toggleClimatePower() {
    const id = this._config?.temperature_control;
    if (!id || !id.startsWith('climate.') || !this._hass) return;
    const state = this._state(id);
    if (!this._isUsable(state)) return;
    if (state.state === 'off') {
      const mode = this._pickPowerMode(state.attributes || {});
      if (!mode) return;
      this._hass.callService('climate', 'set_hvac_mode', { entity_id: id, hvac_mode: mode });
    } else {
      this._hass.callService('climate', 'set_hvac_mode', { entity_id: id, hvac_mode: 'off' });
    }
  }

  _sanitizeTarget(value, info) {
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    const clamped = Math.min(info.max, Math.max(info.min, n));
    const steps = Math.round((clamped - info.min) / info.step);
    return Math.min(info.max, Number((info.min + steps * info.step).toFixed(2)));
  }

  _setTarget(value) {
    const info = this._getTargetInfo();
    if (!info.id || !this._hass) return;
    const v = this._sanitizeTarget(value, info);
    if (v === null) return;
    this._pendingTarget = { value: v, ts: Date.now() };

    switch (info.domain) {
      case 'climate': {
        const st = info.state;
        const a = st?.attributes || {};
        const payload = { entity_id: info.id };
        const low = parseFloat(a.target_temp_low);
        const high = parseFloat(a.target_temp_high);
        const singleSetpoint = Number.isFinite(parseFloat(a.temperature));
        // Dead-band thermostats (heat_cool) take target_temp_low / target_temp_high instead
        // of a single temperature; keep their existing spread around the new target.
        if (!singleSetpoint && Number.isFinite(low) && Number.isFinite(high)) {
          const half = Math.max(0.5, (high - low) / 2);
          payload.target_temp_low = this._sanitizeTarget(v - half, info);
          payload.target_temp_high = this._sanitizeTarget(v + half, info);
        } else {
          payload.temperature = v;
        }
        const powerOn = st?.state === 'off' ? this._pickHvacMode(a) : null;
        // Turn the AC on first when it is off, so integrations that ignore setpoints
        // while off still apply the new target; then send the setpoint.
        if (powerOn) {
          this._hass.callService('climate', 'set_hvac_mode', { entity_id: info.id, hvac_mode: powerOn });
        }
        this._hass.callService('climate', 'set_temperature', payload);
        break;
      }
      case 'number':
        this._hass.callService('number', 'set_value', { entity_id: info.id, value: v });
        break;
      case 'input_number':
        this._hass.callService('input_number', 'set_value', { entity_id: info.id, value: v });
        break;
      default:
        break;
    }
    this._update();
  }

  _stepTarget(dir) {
    const info = this._getTargetInfo();
    if (!info.id) return;
    const state = this._state(info.id);
    if (!this._isUsable(state)) return;
    const base = Number.isFinite(info.target)
      ? info.target
      : (info.currentFallback ?? (info.min + info.max) / 2);
    this._setTarget(base + dir * info.step);
  }

  _previewTarget(rawValue) {
    if (!this._rendered || !this._refs) return;
    const info = this._getTargetInfo();
    const v = this._sanitizeTarget(rawValue, info);
    if (v === null) return;
    const refs = this._refs;
    if (refs.targetValue) refs.targetValue.textContent = this._fmtTemp(v);
    const slider = refs.slider;
    if (slider) {
      const fill = Math.max(0, Math.min(1, (v - info.min) / (info.max - info.min))) * 100;
      slider.style.setProperty('--fill', `${fill.toFixed(1)}%`);
      const pointer = refs.knobPointer;
      if (pointer) {
        const angle = -135 + fill / 100 * 270;
        pointer.setAttribute('transform', `rotate(${angle.toFixed(1)} 0 0)`);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Live update
  // ---------------------------------------------------------------------------
  _update() {
    if (!this._rendered || !this._config || !this.shadowRoot) return;
    const refs = this._refs;
    if (!refs) return;
    const cfg = this._config;
    const card = refs.card;
    const setText = (el, text) => {
      if (el && el.textContent !== text) el.textContent = text;
    };

    // Optional dead-band sensor (the Drying-Box exposes 死区状态 as 0/1)
    const deadbandState = this._state(cfg.deadband_sensor);
    const inDeadband = !!cfg.deadband_sensor && this._isTruthy(deadbandState);

    // Switches
    const switchState = {};
    for (const key of ['heating', 'fan']) {
      const id = this._switchEntity(key);
      const state = this._state(id);
      const usable = this._isUsable(state);
      const on = usable && state.state === 'on';
      switchState[key] = { on, usable, configured: !!id, state };

      const tile = refs.tiles[key];
      if (!tile?.root) continue;
      tile.root.classList.toggle('on', on);
      tile.root.classList.toggle('unavailable', !!id && !usable);
      if (tile.root.disabled !== !usable) tile.root.disabled = !usable;
      const pressed = on ? 'true' : 'false';
      if (tile.root.getAttribute('aria-pressed') !== pressed) tile.root.setAttribute('aria-pressed', pressed);
      setText(tile.state, !id
        ? '未配置'
        : (usable ? (on ? '开' : '关') : (state ? '离线' : '未找到')));
    }

    const heatingOn = switchState.heating.on;
    const fanOn = switchState.fan.on;
    const holding = heatingOn && inDeadband;

    card.classList.toggle('is-heating', heatingOn);
    card.classList.toggle('is-fan', fanOn);
    card.classList.toggle('is-holding', holding);

    let statusText = '待机';
    let statusKey = 'idle';
    if (heatingOn) {
      statusText = holding ? '恒温中' : '制热中';
      statusKey = 'heating';
    } else if (fanOn) {
      statusText = '风扇运行';
      statusKey = 'fan';
    }
    if (card.dataset.status !== statusKey) card.dataset.status = statusKey;
    setText(refs.name, cfg.name || '烘干机');
    setText(refs.statusText, statusText);

    // Current temperature
    const targetInfo = this._getTargetInfo();
    const tempState = this._state(cfg.temperature_sensor);
    let current = this._isUsable(tempState) ? parseFloat(tempState.state) : NaN;
    if (!Number.isFinite(current) && targetInfo.currentFallback !== null) {
      current = targetInfo.currentFallback;
    }
    const tempUnit = tempState?.attributes?.unit_of_measurement || '°C';
    setText(refs.tempValue, Number.isFinite(current) ? current.toFixed(1) : '--');
    setText(refs.tempUnit, tempUnit);

    // Humidity chip (optional)
    const humState = this._state(cfg.humidity_sensor);
    const hum = this._isUsable(humState) ? parseFloat(humState.state) : NaN;
    if (refs.stageChip) {
      if (cfg.humidity_sensor && Number.isFinite(hum)) {
        refs.stageChip.hidden = false;
        const humUnit = humState?.attributes?.unit_of_measurement || '%';
        setText(refs.humidityText, `湿度 ${this._fmtTemp(hum)}${humUnit}`);
      } else {
        refs.stageChip.hidden = true;
      }
    }

    // Target temperature control
    const hasControl = !!targetInfo.id;
    const controlUsable = hasControl && this._isUsable(targetInfo.state);
    const targetVal = hasControl && targetInfo.target !== null ? targetInfo.target : null;

    refs.tempControl.classList.toggle('disabled', !controlUsable);
    setText(refs.targetValue, targetVal !== null ? this._fmtTemp(targetVal) : '--');

    // Climate (PID thermostat) mode chip – also toggles the controller power when clicked
    const chip = refs.climateChip;
    if (chip) {
      if (targetInfo.domain === 'climate' && targetInfo.id && controlUsable) {
        const a = targetInfo.state.attributes || {};
        const mode = targetInfo.state.state;
        const action = a.hvac_action;
        const modeLabels = { off: '已关机', heat: '制热', cool: '制冷', heat_cool: '自动', auto: '自动', dry: '除湿', fan_only: '送风' };
        const actionLabels = { heating: '加热中', cooling: '制冷中', drying: '除湿中', fan: '送风中', idle: '恒温', preheating: '预热' };
        let modeText;
        if (mode === 'off') modeText = '已关机';
        else if (holding) modeText = '恒温';
        else if (actionLabels[action]) modeText = actionLabels[action];
        else modeText = modeLabels[mode] || action;
        const label = String(a.friendly_name || '').trim() || '温控';
        setText(refs.climateChipText, `${label} · ${modeText}`);
        chip.hidden = false;
        if (chip.disabled) chip.disabled = false;
        chip.classList.toggle('off', mode === 'off');
        const powerMode = this._pickPowerMode(a);
        const hint = mode === 'off'
          ? (powerMode ? `点击开启${label}（${modeLabels[powerMode] || powerMode}）` : `点击开启${label}`)
          : `点击关闭${label}`;
        if (chip.title !== hint) chip.title = hint;
        const aria = mode === 'off' ? `开启${label}` : `关闭${label}`;
        if (chip.getAttribute('aria-label') !== aria) chip.setAttribute('aria-label', aria);
      } else {
        if (!chip.hidden) chip.hidden = true;
        if (!chip.disabled) chip.disabled = true;
      }
    }

    const slider = refs.slider;
    const minStr = String(targetInfo.min);
    const maxStr = String(targetInfo.max);
    const stepStr = String(targetInfo.step);
    if (slider.min !== minStr) slider.min = minStr;
    if (slider.max !== maxStr) slider.max = maxStr;
    if (slider.step !== stepStr) slider.step = stepStr;
    if (slider.disabled !== !controlUsable) slider.disabled = !controlUsable;
    setText(refs.scaleMin, `${this._fmtTemp(targetInfo.min)}°`);
    setText(refs.scaleMax, `${this._fmtTemp(targetInfo.max)}°`);
    for (const btn of refs.tempBtns) {
      if (btn.disabled !== !controlUsable) btn.disabled = !controlUsable;
    }

    if (!this._dragging) {
      if (targetVal !== null) {
        const valueStr = String(targetVal);
        if (slider.value !== valueStr) slider.value = valueStr;
        const fill = Math.max(0, Math.min(1, (targetVal - targetInfo.min) / (targetInfo.max - targetInfo.min))) * 100;
        const fillStr = `${fill.toFixed(1)}%`;
        if (slider.style.getPropertyValue('--fill') !== fillStr) slider.style.setProperty('--fill', fillStr);
      } else {
        // No setpoint reported (e.g. AC off without a temperature attribute): keep the
        // thumb and the fill bar consistent at the midpoint.
        const mid = String(targetInfo.min + (targetInfo.max - targetInfo.min) / 2);
        if (slider.value !== mid) slider.value = mid;
        if (slider.style.getPropertyValue('--fill') !== '50%') slider.style.setProperty('--fill', '50%');
      }
    }

    // Knob follows target temperature, falls back to the reading
    const pointer = refs.knobPointer;
    if (pointer) {
      const knobVal = targetVal !== null ? targetVal : (Number.isFinite(current) ? current : null);
      let transform = 'rotate(-60 0 0)';
      if (knobVal !== null) {
        const ratio = Math.max(0, Math.min(1, (knobVal - targetInfo.min) / (targetInfo.max - targetInfo.min)));
        transform = `rotate(${(-135 + ratio * 270).toFixed(1)} 0 0)`;
      }
      if (pointer.getAttribute('transform') !== transform) pointer.setAttribute('transform', transform);
    }
  }
}

customElements.define('prism-dryer', PrismDryerCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'prism-dryer',
  name: 'Prism Dryer',
  preview: true,
  description: 'Filament dryer card with 3-tier chamber artwork, heating / fan switches and temperature control'
});
