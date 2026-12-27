/**
 * Prism DC1 Card
 * Phicomm DC1 smart power strip (278 x 66 x 30 mm white strip, 3 universal
 * 5-hole AC outlets each with its own physical switch + indicator, a master
 * power button, 4 USB ports (2x2, one USB 3.0), a glowing PHICOMM wordmark
 * and a Wi-Fi indicator).  The artwork reacts to the live entity states and
 * the sockets / master button in the drawing are directly clickable.
 *
 * Entity options (defaults match the HA MQTT entities of the zDC1 strips):
 *   name              - card title (default derived from the master entity, e.g. "zDC1_1")
 *   master_entity     - master switch (switch.zdc1_1_plug0)
 *   outlet_1_entity   - outlet 1 switch (switch.zdc1_1_plug1, 临时插座)
 *   outlet_1_name     - optional label override
 *   outlet_1_color    - optional accent colour (default #fb923c)
 *   outlet_2_entity / outlet_2_name / outlet_2_color   (default colour #34d399)
 *   outlet_3_entity / outlet_3_name / outlet_3_color   (default colour #60a5fa)
 *   power_entity      - power sensor in W   (sensor.zdc1_1_power)
 *   current_entity    - current sensor in A (sensor.zdc1_1_current)
 *   voltage_entity    - voltage sensor in V (sensor.zdc1_1_voltage)
 *   energy_entity     - optional total energy sensor in kWh (sensor.zdc1_spent)
 *   cost_entity       - optional cost sensor (sensor.zdc1_spent_cost)
 *
 * Interactions: tap a socket / outlet tile to toggle it, tap the master button
 * (header or on the artwork) to toggle the whole strip, long-press a socket or
 * outlet tile to open the more-info dialog of that switch, and tap the power /
 * current / voltage / energy tiles for their more-info dialog.
 */

const PD_ACCENT = '#fbbf24';
const PD_OUTLET_COLORS = ['#fb923c', '#34d399', '#60a5fa'];
const PD_SENSORS = [
  { key: 'power', icon: 'mdi:flash', label: '功率', color: '#fbbf24', unit: 'W' },
  { key: 'current', icon: 'mdi:current-ac', label: '电流', color: '#34d399', unit: 'A' },
  { key: 'voltage', icon: 'mdi:sine-wave', label: '电压', color: '#60a5fa', unit: 'V' }
];
const PD_CURRENCY = { CNY: '¥', RMB: '¥', USD: '$', EUR: '€', GBP: '£', JPY: '¥', HKD: 'HK$' };

const pdEsc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function pdNormalizeHex(v, fallback) {
  let s = String(v ?? '').trim();
  if (!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s)) return fallback;
  if (s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
  return s.toLowerCase();
}

function pdRgba(hex, alpha) {
  const s = hex.replace('#', '');
  const r = parseInt(s.slice(0, 2), 16);
  const g = parseInt(s.slice(2, 4), 16);
  const b = parseInt(s.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

class PrismDc1Card extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._config = null;
    this._rendered = false;
    this._pending = {};
    this._refreshTimer = null;
    this._lpTimer = null;
    this._lpFired = false;
    this._lpPos = null;

    // Delegated listeners live on the shadow root, so they survive re-renders
    this.shadowRoot.addEventListener('click', (e) => {
      const hit = e.target.closest?.('[data-toggle-entity], [data-master]');
      if (hit) {
        if (this._lpFired) { this._lpFired = false; return; }
        const id = hit.dataset.toggleEntity || this._masterId();
        this._toggleEntity(id);
        return;
      }
      const info = e.target.closest?.('[data-more-info]');
      if (info) this._openMoreInfo(info.dataset.moreInfo);
    });

    // Long press (600 ms) on a switch tile / socket / master button opens more-info
    this.shadowRoot.addEventListener('pointerdown', (e) => {
      const hit = e.target.closest?.('[data-toggle-entity], [data-master]');
      if (!hit || e.button > 0) return;
      const id = hit.dataset.toggleEntity || this._masterId();
      if (!id) return;
      clearTimeout(this._lpTimer);
      this._lpFired = false;
      this._lpPos = { x: e.clientX, y: e.clientY };
      this._lpTimer = setTimeout(() => {
        this._lpTimer = null;
        this._lpFired = true;
        this._openMoreInfo(id);
        setTimeout(() => { this._lpFired = false; }, 500);
      }, 600);
    });
    const cancelLp = () => {
      clearTimeout(this._lpTimer);
      this._lpTimer = null;
    };
    this.shadowRoot.addEventListener('pointerup', cancelLp);
    this.shadowRoot.addEventListener('pointercancel', cancelLp);
    this.shadowRoot.addEventListener('pointerleave', cancelLp);
    this.shadowRoot.addEventListener('pointermove', (e) => {
      if (!this._lpTimer || !this._lpPos) return;
      if (Math.abs(e.clientX - this._lpPos.x) > 12 || Math.abs(e.clientY - this._lpPos.y) > 12) cancelLp();
    });
    this.shadowRoot.addEventListener('contextmenu', (e) => {
      if (e.target.closest?.('[data-toggle-entity], [data-master]')) e.preventDefault();
    });
  }

  static getStubConfig() {
    return {
      name: 'zDC1_1 排插',
      master_entity: 'switch.zdc1_1_plug0',
      outlet_1_entity: 'switch.zdc1_1_plug1',
      outlet_2_entity: 'switch.zdc1_1_plug2',
      outlet_3_entity: 'switch.zdc1_1_plug3',
      power_entity: 'sensor.zdc1_1_power',
      current_entity: 'sensor.zdc1_1_current',
      voltage_entity: 'sensor.zdc1_1_voltage',
      energy_entity: 'sensor.zdc1_spent',
      cost_entity: 'sensor.zdc1_spent_cost'
    };
  }

  static getConfigForm() {
    const switchSel = { entity: { domain: ['switch', 'input_boolean'] } };
    const sensorSel = { entity: { domain: ['sensor'] } };
    const outletGroup = (n) => ({
      type: 'expandable',
      name: '',
      title: `插座 ${n}（插孔 + 对应指示灯）`,
      schema: [
        { name: `outlet_${n}_entity`, label: `插座 ${n} 开关实体`, selector: switchSel },
        { name: `outlet_${n}_name`, label: '显示名称（留空读取实体名称）', selector: { text: {} } },
        { name: `outlet_${n}_color`, label: '强调色（十六进制，如 #fb923c）', selector: { text: {} } }
      ]
    });
    return {
      schema: [
        { name: 'name', label: '卡片名称（留空自动取总开关名称，如 zDC1_1）', selector: { text: {} } },
        { name: 'master_entity', label: '总开关实体（plug0）', selector: switchSel },
        outletGroup(1),
        outletGroup(2),
        outletGroup(3),
        {
          type: 'expandable',
          name: '',
          title: '计量传感器（功率 / 电流 / 电压）',
          schema: [
            { name: 'power_entity', label: '功率传感器（W）', selector: sensorSel },
            { name: 'current_entity', label: '电流传感器（A）', selector: sensorSel },
            { name: 'voltage_entity', label: '电压传感器（V）', selector: sensorSel }
          ]
        },
        {
          type: 'expandable',
          name: '',
          title: '电量统计（可选，仅 zDC1_1 有）',
          schema: [
            { name: 'energy_entity', label: '累计用电量（kWh）', selector: sensorSel },
            { name: 'cost_entity', label: '电费（CNY 等货币单位）', selector: sensorSel }
          ]
        }
      ]
    };
  }

  setConfig(config) {
    if (!config) throw new Error('Invalid configuration');
    this._config = { ...config };
    this._pending = {};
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

  disconnectedCallback() {
    if (this._refreshTimer) {
      clearTimeout(this._refreshTimer);
      this._refreshTimer = null;
    }
    if (this._lpTimer) {
      clearTimeout(this._lpTimer);
      this._lpTimer = null;
    }
  }

  getCardSize() {
    return 8;
  }

  // ---------------------------------------------------------------------------
  // Config helpers
  // ---------------------------------------------------------------------------
  _masterId() {
    return String(this._config?.master_entity || '').trim();
  }

  _outletMeta(i) {
    const cfg = this._config || {};
    const defColor = PD_OUTLET_COLORS[i - 1] || PD_OUTLET_COLORS[0];
    const color = pdNormalizeHex(cfg[`outlet_${i}_color`], defColor);
    return {
      index: i,
      entity: String(cfg[`outlet_${i}_entity`] || '').trim(),
      nameOverride: String(cfg[`outlet_${i}_name`] || '').trim(),
      color,
      soft: pdRgba(color, 0.18),
      line: pdRgba(color, 0.55),
      glow: pdRgba(color, 0.5)
    };
  }

  _outlets() {
    return [this._outletMeta(1), this._outletMeta(2), this._outletMeta(3)];
  }

  // ---------------------------------------------------------------------------
  // Artwork: Phicomm DC1 white power strip in top-front product view
  // (glowing PHICOMM wordmark, Wi-Fi indicator, round master power button,
  // 2x2 USB ports, three 5-hole sockets each with a pill switch + LED)
  // ---------------------------------------------------------------------------
  _dc1Svg(outlets, masterId) {
    const usbPorts = [
      [98, 88, '#3b82f6'], [118, 88, '#9aa3b0'],
      [98, 108, '#9aa3b0'], [118, 108, '#9aa3b0']
    ];
    const usb = usbPorts.map(([x, y, tongue]) => `
      <g>
        <rect x="${x}" y="${y}" width="17" height="14" rx="3.2" fill="url(#pd-usb)" stroke="rgba(255,255,255,0.4)" stroke-width="0.8"/>
        <rect x="${x + 1.2}" y="${y + 1.2}" width="14.6" height="3.2" rx="1.6" fill="rgba(0,0,0,0.28)"/>
        <rect x="${x + 3.4}" y="${y + 6.4}" width="10.2" height="3.3" rx="1.65" fill="${tongue}"/>
      </g>`).join('');

    const glows = outlets.map((o) => `
        <radialGradient id="pd-glow-${o.index}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${o.color}" stop-opacity="0.44"/>
          <stop offset="68%" stop-color="${o.color}" stop-opacity="0.11"/>
          <stop offset="100%" stop-color="${o.color}" stop-opacity="0"/>
        </radialGradient>`).join('');

    const sockets = outlets.map((o, idx) => {
      const x0 = 152 + idx * 92;
      const cx = x0 + 43;
      const t = o.entity;
      return `
      <g class="socket-group" data-outlet="${o.index}"${t ? ` data-toggle-entity="${pdEsc(t)}"` : ''} style="--oc:${o.color}">
        <rect class="sw-body" x="${cx - 16}" y="56" width="32" height="16" rx="8" fill="url(#pd-switch)" stroke="rgba(15,23,42,0.14)" stroke-width="1"/>
        <rect class="sw-led" x="${cx - 8}" y="62" width="16" height="4" rx="2" fill="#b6bdc9"/>
        <rect class="socket-plate" x="${x0 + 5}" y="80" width="76" height="58" rx="11" fill="url(#pd-socket)" stroke="rgba(15,23,42,0.10)" stroke-width="1"/>
        <rect class="socket-glow" x="${x0 + 5}" y="80" width="76" height="58" rx="11" fill="url(#pd-glow-${o.index})"/>
        <g class="socket-holes" fill="#20242b">
          <rect x="${cx - 2.2}" y="88" width="4.4" height="10" rx="2.2"/>
          <rect x="${cx - 10.7}" y="104" width="4.4" height="12" rx="2.2" transform="rotate(30 ${cx - 8.5} 110)"/>
          <rect x="${cx + 6.3}" y="104" width="4.4" height="12" rx="2.2" transform="rotate(-30 ${cx + 8.5} 110)"/>
          <rect x="${cx - 8.7}" y="123" width="4.4" height="10" rx="2.2"/>
          <rect x="${cx + 4.3}" y="123" width="4.4" height="10" rx="2.2"/>
        </g>
        <rect class="socket-hit" x="${x0 + 2}" y="50" width="82" height="92" rx="14" fill="transparent" pointer-events="all"/>
      </g>`;
    }).join('');

    const masterAttr = masterId ? ` data-master="1" data-toggle-entity="${pdEsc(masterId)}"` : '';

    return `
    <svg class="dc1-svg" viewBox="0 0 460 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="斐讯 DC1 智能排插">
      <defs>
        <radialGradient id="pd-floor" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#000" stop-opacity="0.58"/>
          <stop offset="64%" stop-color="#000" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#000" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="pd-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="46%" stop-color="#f2f3f6"/>
          <stop offset="100%" stop-color="#dadde5"/>
        </linearGradient>
        <linearGradient id="pd-edge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#c6cbd6"/>
          <stop offset="100%" stop-color="#98a0ae"/>
        </linearGradient>
        <linearGradient id="pd-sheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="pd-socket" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#eceef2"/>
          <stop offset="100%" stop-color="#dfe2e9"/>
        </linearGradient>
        <linearGradient id="pd-switch" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fdfdfe"/>
          <stop offset="100%" stop-color="#dbdee6"/>
        </linearGradient>
        <radialGradient id="pd-btn" cx="36%" cy="30%" r="82%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="62%" stop-color="#eef0f4"/>
          <stop offset="100%" stop-color="#d2d6df"/>
        </radialGradient>
        <linearGradient id="pd-usb" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#22252c"/>
          <stop offset="100%" stop-color="#3e434e"/>
        </linearGradient>
        <pattern id="pd-lines" width="6" height="6" patternUnits="userSpaceOnUse">
          <line x1="0" y1="3" x2="6" y2="3" stroke="rgba(15,23,42,0.035)" stroke-width="1"/>
        </pattern>
        <clipPath id="pd-clip">
          <rect x="36" y="46" width="398" height="96" rx="16"/>
        </clipPath>
        ${glows}
      </defs>

      <!-- floor shadow -->
      <ellipse cx="232" cy="168" rx="198" ry="11" fill="url(#pd-floor)"/>

      <!-- power cord leaving the left end -->
      <path d="M 50 119 C 26 126 24 152 5 165" fill="none" stroke="#c3c9d3" stroke-width="6.4" stroke-linecap="round"/>
      <path d="M 50 117.4 C 28 124 26 150 7 163" fill="none" stroke="#e8eaee" stroke-width="1.8" stroke-linecap="round"/>

      <!-- chassis thickness + top face -->
      <rect x="36" y="52" width="398" height="96" rx="16" fill="url(#pd-edge)"/>
      <rect x="36" y="46" width="398" height="96" rx="16" fill="url(#pd-body)" stroke="rgba(255,255,255,0.85)" stroke-width="1"/>
      <g clip-path="url(#pd-clip)">
        <rect x="36" y="46" width="398" height="96" fill="url(#pd-lines)"/>
        <rect x="36" y="46" width="398" height="38" fill="url(#pd-sheen)"/>
        <rect x="36" y="132" width="398" height="10" fill="rgba(15,23,42,0.06)"/>
      </g>
      <rect x="36.6" y="46.6" width="396.8" height="94.8" rx="15.4" fill="none" stroke="rgba(15,23,42,0.08)" stroke-width="1"/>

      <!-- PHICOMM wordmark + Wi-Fi indicator -->
      <g font-family="system-ui, -apple-system, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif" font-weight="800" font-size="11" letter-spacing="1.4">
        <text class="pd-logo-shadow" x="47.5" y="75.5" fill="rgba(15,23,42,0.16)">PHICOMM</text>
        <text class="pd-logo-main" x="47" y="75" fill="#9aa2b0">PHICOMM</text>
      </g>
      <g class="pd-wifi" transform="translate(129 71)" fill="none" stroke="#a4acb9" stroke-width="1.7" stroke-linecap="round">
        <circle cx="0" cy="1.6" r="1.5" fill="#a4acb9" stroke="none"/>
        <path d="M -3.6 -1.8 A 4.9 4.9 0 0 1 3.6 -1.8"/>
        <path d="M -6.4 -4.6 A 8.6 8.6 0 0 1 6.4 -4.6"/>
      </g>

      <!-- master power button + power LED -->
      <g class="master-hit-g"${masterAttr}>
        <circle class="master-ring" cx="69" cy="108" r="11.5" fill="url(#pd-btn)" stroke="rgba(15,23,42,0.16)" stroke-width="1"/>
        <circle cx="69" cy="108" r="8.8" fill="none" stroke="rgba(15,23,42,0.07)" stroke-width="1"/>
        <path class="master-glyph" d="M 64.4 104.4 A 6.3 6.3 0 1 1 73.6 104.4" fill="none" stroke="#8c95a3" stroke-width="2" stroke-linecap="round"/>
        <line class="master-glyph" x1="69" y1="101.8" x2="69" y2="107.6" stroke="#8c95a3" stroke-width="2" stroke-linecap="round"/>
        <circle class="master-led" cx="88" cy="108" r="1.9" fill="#c2c8d2"/>
        <circle class="master-tap" cx="70" cy="108" r="19" fill="transparent" pointer-events="all"/>
      </g>

      <!-- 2x2 USB ports (top-left one is USB 3.0 with blue tongue) -->
      ${usb}

      <!-- three AC sockets with individual switches -->
      ${sockets}
    </svg>`;
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  _render() {
    const cfg = this._config || {};
    const outlets = this._outlets();
    const masterId = String(cfg.master_entity || '').trim();
    const svg = this._dc1Svg(outlets, masterId);

    const statsHtml = PD_SENSORS.map((s) => {
      const id = String(cfg[`${s.key}_entity`] || '').trim();
      return `
        <button class="stat" type="button" data-stat="${s.key}" style="--sc:${s.color}"${id ? ` data-more-info="${pdEsc(id)}"` : ' hidden'}>
          <ha-icon icon="${s.icon}"></ha-icon>
          <span class="stat-value"><span class="stat-num">--</span><span class="stat-unit">${s.unit}</span></span>
          <span class="stat-label">${s.label}</span>
        </button>`;
    }).join('');

    const outletsHtml = outlets.map((o) => {
      const attrs = o.entity ? ` data-toggle-entity="${pdEsc(o.entity)}"` : '';
      return `
        <button class="outlet" type="button" data-outlet="${o.index}"${attrs} style="--oc:${o.color};--oc-soft:${o.soft};--oc-line:${o.line};--oc-glow:${o.glow}">
          <span class="outlet-head"><span class="outlet-led"></span><span class="outlet-name">--</span></span>
          <span class="outlet-state">--</span>
        </button>`;
    }).join('');

    const energyId = String(cfg.energy_entity || '').trim();
    const costId = String(cfg.cost_entity || '').trim();
    const energyHtml = `
      <div class="energy-row"${energyId || costId ? '' : ' hidden'}>
        <button class="energy-chip" type="button" data-energy="energy"${energyId ? ` data-more-info="${pdEsc(energyId)}"` : ' hidden'}>
          <ha-icon icon="mdi:lightning-bolt-outline"></ha-icon>
          <span class="energy-label">总用电</span>
          <span class="energy-val">--</span>
        </button>
        <button class="energy-chip" type="button" data-energy="cost"${costId ? ` data-more-info="${pdEsc(costId)}"` : ' hidden'}>
          <ha-icon icon="mdi:currency-cny"></ha-icon>
          <span class="energy-label">电费</span>
          <span class="energy-val">--</span>
        </button>
      </div>`;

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
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 22px 20px 18px;
          border-radius: 32px;
          overflow: hidden;
          color: #fff;
          user-select: none;
          -webkit-user-select: none;
          --accent: ${PD_ACCENT};
          background:
            radial-gradient(120% 78% at 50% 0%, rgba(104, 78, 42, 0.5) 0%, rgba(36, 31, 26, 0.9) 52%, rgba(20, 18, 16, 0.96) 100%);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.07);
          box-shadow: 0 20px 40px -10px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.06);
        }
        .header {
          position: relative;
          z-index: 2;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
        }
        .identity {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
          flex: 1 1 auto;
        }
        .icon-badge {
          width: 42px;
          height: 42px;
          flex-shrink: 0;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #fde68a;
          background: linear-gradient(145deg, #3a3125, #241f17);
          box-shadow: 3px 3px 6px rgba(0, 0, 0, 0.4), -2px -2px 4px rgba(255, 255, 255, 0.03), inset 1px 1px 2px rgba(0, 0, 0, 0.1);
          transition: color 0.3s ease, box-shadow 0.3s ease;
        }
        .icon-badge ha-icon {
          --mdc-icon-size: 23px;
          width: 23px;
          height: 23px;
          display: flex;
          align-items: center;
          justify-content: center;
          filter: drop-shadow(0 0 5px rgba(251, 191, 36, 0.25));
        }
        .is-powered .icon-badge {
          color: #fef3c7;
          box-shadow: 3px 3px 6px rgba(0, 0, 0, 0.4), 0 0 16px rgba(251, 191, 36, 0.25), inset 1px 1px 2px rgba(0, 0, 0, 0.1);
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
          min-width: 0;
        }
        .status-dot {
          width: 7px;
          height: 7px;
          flex-shrink: 0;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.28);
          transition: background 0.3s ease, box-shadow 0.3s ease;
        }
        .card[data-status="on"] .status-dot {
          background: #fbbf24;
          box-shadow: 0 0 8px rgba(251, 191, 36, 0.85);
        }
        .card[data-status="offline"] .status-dot {
          background: #f87171;
          box-shadow: 0 0 8px rgba(248, 113, 113, 0.8);
        }
        .status-text {
          font-size: 11.5px;
          color: rgba(255, 255, 255, 0.55);
          letter-spacing: 0.2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .master-btn {
          width: 42px;
          height: 42px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.09);
          background: rgba(255, 255, 255, 0.05);
          color: rgba(255, 255, 255, 0.5);
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, color 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease, transform 0.12s ease, opacity 0.25s ease;
        }
        .master-btn[hidden] { display: none; }
        .master-btn ha-icon {
          --mdc-icon-size: 21px;
          width: 21px;
          height: 21px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .master-btn:not(:disabled):hover { background: rgba(255, 255, 255, 0.09); color: rgba(255, 255, 255, 0.82); }
        .master-btn:not(:disabled):active { transform: scale(0.93); }
        .master-btn:disabled { opacity: 0.4; cursor: default; }
        .master-btn.on {
          color: #78350f;
          border-color: rgba(253, 230, 138, 0.85);
          background: linear-gradient(145deg, #fde68a, #fbbf24);
          box-shadow: 0 0 18px rgba(251, 191, 36, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.55);
        }
        .master-btn.on ha-icon { filter: drop-shadow(0 1px 1px rgba(120, 53, 15, 0.25)); }

        /* Stage / artwork */
        .stage {
          position: relative;
          align-self: stretch;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 8px 0 4px;
        }
        .stage::before {
          content: "";
          position: absolute;
          left: 50%;
          top: 52%;
          width: 100%;
          aspect-ratio: 1 / 0.52;
          max-width: 400px;
          transform: translate(-50%, -50%);
          border-radius: 50%;
          background: radial-gradient(closest-side, rgba(251, 191, 36, 0.15), transparent 72%);
          opacity: 0;
          transition: opacity 0.6s ease;
          pointer-events: none;
        }
        .is-powered .stage::before { opacity: 1; }
        .dc1-svg {
          position: relative;
          width: 100%;
          max-width: 400px;
          height: auto;
          display: block;
          overflow: visible;
          filter: drop-shadow(0 14px 18px rgba(0, 0, 0, 0.45));
        }

        /* SVG state changes */
        .pd-logo-main, .master-ring, .master-glyph, .master-led, .pd-wifi, .sw-body, .sw-led, .socket-glow, .socket-plate {
          transition: fill 0.3s ease, stroke 0.3s ease, opacity 0.3s ease, filter 0.3s ease, stroke-width 0.3s ease;
        }
        .is-powered .pd-logo-main { fill: #f59e0b; filter: drop-shadow(0 0 5px rgba(251, 191, 36, 0.85)); }
        .is-powered .pd-wifi { stroke: #f59e0b; }
        .is-powered .pd-wifi circle { fill: #f59e0b; }
        .is-powered .master-ring { stroke: rgba(217, 119, 6, 0.85); stroke-width: 1.5; }
        .is-powered .master-glyph { stroke: #b45309; }
        .is-powered .master-led { fill: #fbbf24; filter: drop-shadow(0 0 4px rgba(251, 191, 36, 0.95)); }
        .master-hit-g[data-toggle-entity] { cursor: pointer; }
        .master-hit-g[data-toggle-entity]:hover .master-ring { stroke: rgba(245, 158, 11, 0.9); }
        .socket-group .socket-glow { opacity: 0; }
        .socket-group .sw-led { fill: #b7bec9; }
        .socket-group.on .socket-glow { opacity: 1; }
        .socket-group.on .sw-body { stroke: var(--oc); }
        .socket-group.on .sw-led { fill: var(--oc); filter: drop-shadow(0 0 3.5px var(--oc)); }
        .socket-group[data-toggle-entity] { cursor: pointer; }
        .socket-group[data-toggle-entity]:hover .socket-plate { stroke: rgba(15, 23, 42, 0.24); }
        .socket-group.is-unconfigured .socket-plate { opacity: 0.55; }
        .socket-group.is-unconfigured .sw-led { opacity: 0.5; }
        .socket-group.is-blocked { opacity: 0.6; }

        /* Stat tiles */
        .stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
        }
        .stats[hidden] { display: none; }
        .stat {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1px;
          min-width: 0;
          padding: 8px 4px 7px;
          border-radius: 16px;
          border: 1px solid rgba(255, 255, 255, 0.06);
          background: rgba(255, 255, 255, 0.04);
          color: inherit;
          font-family: inherit;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease, transform 0.12s ease, opacity 0.25s ease;
        }
        .stat[hidden] { display: none; }
        .stat:hover { background: rgba(255, 255, 255, 0.07); border-color: rgba(251, 191, 36, 0.22); }
        .stat:active { transform: scale(0.97); }
        .stat.is-offline { opacity: 0.5; }
        .stat ha-icon {
          --mdc-icon-size: 15px;
          width: 15px;
          height: 15px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--sc, var(--accent));
          opacity: 0.9;
        }
        .stat-value {
          display: flex;
          align-items: baseline;
          gap: 2px;
          line-height: 1.15;
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
        }
        .stat-num {
          font-size: 16.5px;
          font-weight: 700;
          letter-spacing: -0.2px;
        }
        .stat-unit {
          font-size: 10px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.45);
        }
        .stat-label {
          font-size: 10px;
          color: rgba(255, 255, 255, 0.45);
          letter-spacing: 0.2px;
          white-space: nowrap;
        }

        /* Outlet controls */
        .outlets {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
        }
        .outlet {
          --oc: ${PD_ACCENT};
          --oc-soft: rgba(251, 191, 36, 0.18);
          --oc-line: rgba(251, 191, 36, 0.55);
          --oc-glow: rgba(251, 191, 36, 0.5);
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
          min-width: 0;
          padding: 9px 6px 8px;
          border-radius: 17px;
          border: 1px solid rgba(255, 255, 255, 0.07);
          background: rgba(255, 255, 255, 0.04);
          color: rgba(255, 255, 255, 0.6);
          font-family: inherit;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease, transform 0.12s ease, opacity 0.25s ease;
        }
        .outlet:not(:disabled):hover { background: rgba(255, 255, 255, 0.07); border-color: rgba(255, 255, 255, 0.14); color: rgba(255, 255, 255, 0.82); }
        .outlet:not(:disabled):active { transform: scale(0.97); }
        .outlet:disabled { cursor: default; }
        .outlet.on {
          color: #fff;
          border-color: var(--oc-line);
          background: linear-gradient(155deg, var(--oc-soft), rgba(255, 255, 255, 0.02));
          box-shadow: 0 10px 22px -14px var(--oc-glow), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .outlet-head {
          display: flex;
          align-items: center;
          gap: 5px;
          max-width: 100%;
          min-width: 0;
        }
        .outlet-led {
          width: 7px;
          height: 7px;
          flex-shrink: 0;
          border-radius: 50%;
          background: #4b5563;
          transition: background 0.25s ease, box-shadow 0.25s ease;
        }
        .outlet-name {
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.1px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .outlet-state {
          font-size: 10.5px;
          font-weight: 600;
          letter-spacing: 0.3px;
          color: rgba(255, 255, 255, 0.4);
          white-space: nowrap;
          transition: color 0.25s ease;
        }
        .outlet.on .outlet-led { background: var(--oc); box-shadow: 0 0 7px var(--oc-glow), 0 0 2px var(--oc); }
        .outlet.on .outlet-state { color: var(--oc); }
        .outlet.is-unconfigured { opacity: 0.42; }
        .outlet.is-offline { opacity: 0.5; }
        .outlet.is-blocked:not(.on) { opacity: 0.58; }

        /* Energy footer */
        .energy-row {
          display: flex;
          gap: 8px;
        }
        .energy-row[hidden] { display: none; }
        .energy-chip {
          flex: 1 1 0;
          min-width: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          padding: 7px 6px;
          border-radius: 13px;
          border: 1px solid rgba(255, 255, 255, 0.06);
          background: rgba(255, 255, 255, 0.03);
          color: rgba(255, 255, 255, 0.55);
          font-family: inherit;
          font-size: 10.5px;
          letter-spacing: 0.2px;
          white-space: nowrap;
          overflow: hidden;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease;
        }
        .energy-chip[hidden] { display: none; }
        .energy-chip:hover { background: rgba(255, 255, 255, 0.06); border-color: rgba(251, 191, 36, 0.22); }
        .energy-chip ha-icon {
          --mdc-icon-size: 13px;
          width: 13px;
          height: 13px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          color: rgba(253, 230, 138, 0.8);
        }
        .energy-label { color: rgba(255, 255, 255, 0.5); flex-shrink: 0; }
        .energy-val {
          color: rgba(255, 255, 255, 0.88);
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .card.is-offline .stage,
        .card.is-offline .stats,
        .card.is-offline .outlets,
        .card.is-offline .energy-row { opacity: 0.5; }

        .master-btn:focus-visible,
        .stat:focus-visible,
        .outlet:focus-visible,
        .energy-chip:focus-visible {
          outline: 2px solid rgba(253, 230, 138, 0.75);
          outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          .pd-logo-main, .master-ring, .master-glyph, .master-led, .pd-wifi, .sw-body, .sw-led, .socket-glow, .socket-plate,
          .master-btn, .stat, .outlet, .energy-chip { transition: none; }
        }
      </style>
      <div class="card" data-status="none">
        <div class="header">
          <div class="identity">
            <div class="icon-badge"><ha-icon icon="mdi:power-socket"></ha-icon></div>
            <div class="title-block">
              <div class="name">--</div>
              <div class="status-line"><span class="status-dot"></span><span class="status-text">--</span></div>
            </div>
          </div>
          <button class="master-btn" type="button"${masterId ? ' data-master="1"' : ' hidden'}>
            <ha-icon icon="mdi:power"></ha-icon>
          </button>
        </div>

        <div class="stage">${svg}</div>

        <div class="stats"${PD_SENSORS.some((s) => cfg[`${s.key}_entity`]) ? '' : ' hidden'}>
          ${statsHtml}
        </div>

        <div class="outlets">${outletsHtml}</div>

        ${energyHtml}
      </div>`;

    this._rendered = true;
    const root = this.shadowRoot;
    const statRefs = {};
    for (const el of root.querySelectorAll('.stat')) {
      statRefs[el.dataset.stat] = {
        root: el,
        num: el.querySelector('.stat-num'),
        unit: el.querySelector('.stat-unit')
      };
    }
    const outletRefs = [];
    const outletGroups = [];
    for (let i = 1; i <= 3; i++) {
      const tile = root.querySelector(`.outlet[data-outlet="${i}"]`);
      outletRefs[i] = {
        root: tile,
        name: tile?.querySelector('.outlet-name'),
        state: tile?.querySelector('.outlet-state')
      };
      outletGroups[i] = root.querySelector(`.socket-group[data-outlet="${i}"]`);
    }
    this._refs = {
      card: root.querySelector('.card'),
      name: root.querySelector('.name'),
      statusText: root.querySelector('.status-text'),
      masterBtn: root.querySelector('.master-btn'),
      statsWrap: root.querySelector('.stats'),
      stats: statRefs,
      outletRefs,
      outletGroups,
      energyRow: root.querySelector('.energy-row'),
      energyChips: {
        energy: root.querySelector('.energy-chip[data-energy="energy"]'),
        cost: root.querySelector('.energy-chip[data-energy="cost"]')
      }
    };
    this._autoName = '';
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

  // Raw state of an entity, or null when it is unavailable / unknown
  _raw(entityId) {
    const s = this._state(entityId);
    return this._isUsable(s) ? s.state : null;
  }

  // Displayed state: optimistic pending value first, then the real state
  _eff(entityId) {
    if (!entityId) return null;
    const raw = this._raw(entityId);
    const s = this._state(entityId);
    const p = this._pending?.[entityId];
    if (s && p && Date.now() - p.ts < 1600) {
      if (raw === null) return null;
      return p.value;
    }
    return raw;
  }

  _nums(entityId) {
    const st = this._state(entityId);
    if (!this._isUsable(st)) return null;
    const n = parseFloat(st.state);
    return {
      value: Number.isFinite(n) ? n : null,
      unit: String(st.attributes?.unit_of_measurement || '').trim(),
      name: String(st.attributes?.friendly_name || '').trim()
    };
  }

  _fmtSensor(key, info) {
    if (!info || info.value === null) return { num: '--', unit: info?.unit || (PD_SENSORS.find((s) => s.key === key)?.unit || '') };
    const n = info.value;
    const abs = Math.abs(n);
    let text;
    if (key === 'voltage') text = abs >= 100 ? String(Math.round(n)) : n.toFixed(1);
    else if (key === 'current') text = abs >= 10 ? n.toFixed(1) : n.toFixed(2);
    else text = abs >= 100 ? String(Math.round(n)) : n.toFixed(1);
    return { num: text, unit: info.unit || (PD_SENSORS.find((s) => s.key === key)?.unit || '') };
  }

  _fmtEnergy(info) {
    if (!info || info.value === null) return '--';
    return `${info.value.toFixed(2)} ${info.unit || 'kWh'}`.trim();
  }

  _fmtCost(info) {
    if (!info || info.value === null) return '--';
    const n = info.value;
    const unitRaw = (info.unit || 'CNY').trim();
    const sym = PD_CURRENCY[unitRaw.toUpperCase()];
    const abs = Math.abs(n);
    const digits = abs >= 1 ? 2 : 3;
    const num = n.toFixed(digits);
    return sym ? `${sym}${num}` : `${num} ${unitRaw}`;
  }

  _pendingActive(id) {
    const p = this._pending?.[id];
    return !!p && Date.now() - p.ts < 1600;
  }

  _scheduleRefresh() {
    if (this._refreshTimer) clearTimeout(this._refreshTimer);
    const hasPending = Object.values(this._pending || {}).some((p) => p && Date.now() - p.ts < 1600);
    const delay = hasPending ? 1650 : 900;
    this._refreshTimer = setTimeout(() => {
      this._refreshTimer = null;
      const stillPending = Object.values(this._pending || {}).some((p) => p && Date.now() - p.ts < 1600);
      if (!stillPending) {
        // drop expired optimistic values and re-sync with the real states
        for (const k of Object.keys(this._pending || {})) {
          if (Date.now() - this._pending[k].ts >= 1600) delete this._pending[k];
        }
      }
      this._update();
      if (stillPending) this._scheduleRefresh();
    }, delay);
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------
  _openMoreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent('hass-more-info', {
      detail: { entityId },
      bubbles: true,
      composed: true
    }));
  }

  _toggleEntity(id) {
    if (!id || !this._hass) return;
    const cfg = this._config || {};
    const masterId = String(cfg.master_entity || '').trim();
    const cur = this._eff(id);
    if (cur === null) return;
    if (id !== masterId) {
      const m = this._eff(masterId);
      if (masterId && m !== null && m !== 'on') return; // master is off -> outlets are unpowered
    }
    const next = cur === 'on' ? 'off' : 'on';
    this._pending[id] = { value: next, ts: Date.now() };
    this._update();
    this._scheduleRefresh();
    const domain = String(id).split('.')[0] || 'switch';
    const service = next === 'on' ? 'turn_on' : 'turn_off';
    try {
      const call = this._hass.callService(domain, service, { entity_id: id });
      if (call && typeof call.catch === 'function') {
        call.catch(() => {
          delete this._pending[id];
          this._update();
        });
      }
    } catch (e) {
      delete this._pending[id];
      this._update();
    }
  }

  // ---------------------------------------------------------------------------
  // Update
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
    const setAttr = (el, name, value) => {
      if (el && el.getAttribute(name) !== value) el.setAttribute(name, value);
    };

    const masterId = String(cfg.master_entity || '').trim();
    const masterState = this._state(masterId);
    const masterUsable = this._isUsable(masterState);
    const masterEff = masterId ? this._eff(masterId) : null;
    const masterOn = masterUsable && masterEff === 'on';
    const hasMaster = !!masterId;

    const outlets = this._outlets().map((o) => {
      const st = this._state(o.entity);
      const usable = this._isUsable(st);
      const eff = o.entity ? this._eff(o.entity) : null;
      return { ...o, state: st, usable, eff };
    });

    // Connectivity: any configured entity existing & usable?
    const configuredIds = [
      masterId,
      ...outlets.map((o) => o.entity),
      cfg.power_entity, cfg.current_entity, cfg.voltage_entity, cfg.energy_entity, cfg.cost_entity
    ].map((v) => String(v || '').trim()).filter(Boolean);
    const existingIds = configuredIds.filter((id) => !!this._state(id));
    const anyUsable = existingIds.some((id) => this._isUsable(this._state(id)));
    const configured = existingIds.length > 0;
    const offline = configured && !anyUsable;

    const powered = hasMaster ? masterOn : (configured && !offline);

    // Outlet effective powered state
    const outletsBlocked = hasMaster && masterUsable && !masterOn;
    let onCount = 0;
    const configuredOutlets = outlets.filter((o) => !!o.entity);
    const outletViews = outlets.map((o) => {
      const masterOffBlocks = outletsBlocked && o.entity;
      const visuallyOn = o.usable && o.eff === 'on' && !masterOffBlocks;
      if (visuallyOn) onCount += 1;
      let stateLabel;
      if (!o.entity) stateLabel = '未配置';
      else if (!this._state(o.entity)) stateLabel = '未找到';
      else if (!o.usable) stateLabel = '离线';
      else if (masterOffBlocks) stateLabel = '断电';
      else stateLabel = o.eff === 'on' ? '开启' : '关闭';

      let name = o.nameOverride;
      if (!name) {
        const fn = String(o.state?.attributes?.friendly_name || '').trim();
        name = fn || `插座 ${o.index}`;
      }
      const canToggle = !!o.entity && o.usable && !masterOffBlocks;
      return { ...o, name, stateLabel, visuallyOn, canToggle, masterOffBlocks };
    });

    // Status
    let statusKey = 'none';
    let statusText = '未配置实体';
    if (configured) {
      if (offline) {
        statusKey = 'offline';
        statusText = '设备离线';
      } else if (hasMaster) {
        if (!masterUsable) {
          statusKey = 'off';
          statusText = '总开关不可用';
        } else if (!masterOn) {
          statusKey = 'off';
          statusText = '总开关关 · 全部断电';
        } else {
          statusKey = 'on';
          statusText = configuredOutlets.length
            ? `总开关开 · ${onCount}/${configuredOutlets.length} 插座开启`
            : '总开关开';
        }
      } else {
        statusKey = onCount > 0 ? 'on' : 'off';
        statusText = configuredOutlets.length ? `${onCount}/${configuredOutlets.length} 插座开启` : '已连接';
      }
    }
    card.dataset.status = statusKey;
    card.classList.toggle('is-powered', powered && !offline);
    card.classList.toggle('is-offline', offline);

    // Title (config name, else derived from the master friendly name)
    let title = String(cfg.name || '').trim();
    if (!title && !this._autoName) {
      const fn = String(masterState?.attributes?.friendly_name || '').trim();
      const derived = fn.replace(/\s*(总开关|主开关|总控|master(\s*switch)?)$/i, '').trim();
      if (derived) this._autoName = derived;
    }
    if (!title) title = this._autoName || '斐讯 zDC1 排插';
    setText(refs.name, title);
    setText(refs.statusText, statusText);
    if (refs.name && refs.name.title !== title) refs.name.title = title;

    // Master button
    const mb = refs.masterBtn;
    if (mb) {
      if (mb.hidden !== !hasMaster) mb.hidden = !hasMaster;
      mb.classList.toggle('on', masterOn);
      if (mb.disabled !== (hasMaster && !masterUsable)) mb.disabled = hasMaster && !masterUsable;
      let tip = '总开关';
      if (!hasMaster) tip = '未配置总开关';
      else if (!masterUsable) tip = '总开关不可用';
      else tip = masterOn ? '总开关：开（点按关闭，长按查看详情）' : '总开关：关（点按打开，长按查看详情）';
      if (mb.title !== tip) mb.title = tip;
      setAttr(mb, 'aria-label', masterOn ? '关闭总开关' : '打开总开关');
      setAttr(mb, 'aria-pressed', masterOn ? 'true' : 'false');
    }

    // Outlets (tiles + artwork sockets)
    for (const v of outletViews) {
      const tile = refs.outletRefs?.[v.index];
      const group = refs.outletGroups?.[v.index];
      if (tile?.root) {
        const root = tile.root;
        if (root.hidden) root.hidden = false;
        root.classList.toggle('on', v.visuallyOn);
        root.classList.toggle('is-unconfigured', !v.entity);
        root.classList.toggle('is-offline', !!v.entity && !v.usable);
        root.classList.toggle('is-blocked', !!v.masterOffBlocks);
        const disabled = !v.canToggle;
        if (root.disabled !== disabled) root.disabled = disabled;
        let tip;
        if (!v.entity) tip = `插座 ${v.index}：未配置`;
        else if (!this._state(v.entity)) tip = `插座 ${v.index}：实体不存在`;
        else if (!v.usable) tip = `${v.name}：实体不可用`;
        else if (v.masterOffBlocks) tip = `${v.name}：总开关已关闭（全部断电）`;
        else tip = `${v.name} · ${v.stateLabel}（点按切换，长按查看详情）`;
        if (root.title !== tip) root.title = tip;
        setAttr(root, 'aria-label', `${v.name} ${v.stateLabel}`);
        setAttr(root, 'aria-pressed', v.visuallyOn ? 'true' : 'false');
      }
      setText(tile?.name, v.name);
      setText(tile?.state, v.stateLabel);
      if (group) {
        group.classList.toggle('on', v.visuallyOn);
        group.classList.toggle('is-unconfigured', !v.entity);
        group.classList.toggle('is-blocked', !!v.masterOffBlocks && !v.visuallyOn);
        if (v.entity) setAttr(group, 'data-toggle-entity', v.entity);
      }
    }

    // Stat tiles
    let anyStat = false;
    for (const s of PD_SENSORS) {
      const id = String(cfg[`${s.key}_entity`] || '').trim();
      const stRef = refs.stats?.[s.key];
      if (!stRef) continue;
      if (stRef.root) {
        if (stRef.root.hidden !== !id) stRef.root.hidden = !id;
        const isOff = !!id && !!this._state(id) && !this._isUsable(this._state(id));
        stRef.root.classList.toggle('is-offline', isOff || !this._state(id));
        const st = this._state(id);
        const tip = st
          ? `${st.attributes?.friendly_name || s.label}（点按查看历史详情）`
          : (id ? `${s.label}传感器（实体不存在）` : `${s.label}传感器（未配置）`);
        if (stRef.root.title !== tip) stRef.root.title = tip;
      }
      if (id) anyStat = true;
      const info = this._nums(id);
      const fmt = this._fmtSensor(s.key, info);
      setText(stRef.num, fmt.num);
      setText(stRef.unit, fmt.unit);
    }
    if (refs.statsWrap && refs.statsWrap.hidden !== !anyStat) refs.statsWrap.hidden = !anyStat;

    // Energy footer
    const energyId = String(cfg.energy_entity || '').trim();
    const costId = String(cfg.cost_entity || '').trim();
    if (refs.energyRow) {
      const show = !!energyId || !!costId;
      if (refs.energyRow.hidden !== !show) refs.energyRow.hidden = !show;
    }
    const eChip = refs.energyChips?.energy;
    if (eChip) {
      if (eChip.hidden !== !energyId) eChip.hidden = !energyId;
      const info = this._nums(energyId);
      setText(eChip.querySelector('.energy-val'), energyId ? this._fmtEnergy(info) : '--');
      const tip = info?.name ? `${info.name}（点按查看详情）` : '累计用电量（总用电，点按查看详情）';
      if (eChip.title !== tip) eChip.title = tip;
    }
    const cChip = refs.energyChips?.cost;
    if (cChip) {
      if (cChip.hidden !== !costId) cChip.hidden = !costId;
      const info = this._nums(costId);
      setText(cChip.querySelector('.energy-val'), costId ? this._fmtCost(info) : '--');
      const tip = info?.name ? `${info.name}（点按查看详情）` : '电费（点按查看详情）';
      if (cChip.title !== tip) cChip.title = tip;
    }
  }
}

customElements.define('prism-dc1', PrismDc1Card);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'prism-dc1',
  name: 'Prism 斐讯 zDC1 排插',
  preview: true,
  description: '斐讯 DC1 智能排插：白色插排手绘外观，三路插座独立开关 + 指示灯、总开关、4 个 USB 口、功率 / 电流 / 电压与用电统计（全部中文界面）'
});
