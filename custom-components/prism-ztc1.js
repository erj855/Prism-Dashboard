/**
 * Prism ZTC1 Card
 * Phicomm TC1 (ZTC1) smart power strip — a long white strip with six universal
 * five-hole AC outlets (each with its own pill switch + indicator), three USB
 * ports, a PHICOMM wordmark, a Wi-Fi indicator and a power LED.  The artwork
 * reacts to the live entity states and every socket in the drawing is directly
 * clickable.
 *
 * Entity options (defaults match the HA MQTT entities of the ZTC1 strip in the
 * home HA instance, device serial d0bae464105e):
 *   name              - card title (default 斐讯 ZTC1 排插)
 *   master_entity     - optional master switch (ZTC1 usually exposes none)
 *   outlet_N_entity   - outlet N switch, N = 1..6
 *                       (switch.ztc1_1_d0bae464105e .. switch.ztc1_6_d0bae464105e)
 *   outlet_N_name     - optional label override
 *   outlet_N_color    - optional accent colour (six defaults:
 *                       #fb923c #34d399 #60a5fa #f472b6 #a78bfa #2dd4bf)
 *   power_entity      - instantaneous power in W   (sensor.ztc1_power_d0bae464105e)
 *   energy_entity     - total energy in kWh        (sensor.ztc1_spent)
 *   runtime_entity    - running time text sensor   (sensor.ztc1_time_d0bae464105e)
 *
 * Interactions: tap a socket / outlet tile to toggle it, tap the master button
 * (only when master_entity is configured) to toggle the strip, long-press a
 * socket or outlet tile to open the more-info dialog of that switch, and tap
 * the power / energy / runtime tiles for their more-info dialog.
 */

const PZ_ACCENT = '#fbbf24';
const PZ_OUTLET_COUNT = 6;
const PZ_OUTLET_COLORS = ['#fb923c', '#34d399', '#60a5fa', '#f472b6', '#a78bfa', '#2dd4bf'];
const PZ_SENSORS = [
  { key: 'power', icon: 'mdi:flash', label: '瞬时功率', color: '#fbbf24', unit: 'W' },
  { key: 'energy', icon: 'mdi:lightning-bolt-outline', label: '累计用电', color: '#34d399', unit: 'kWh' },
  { key: 'runtime', icon: 'mdi:clock-outline', label: '运行时间', color: '#60a5fa', unit: '' }
];

const pzEsc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function pzNormalizeHex(v, fallback) {
  let s = String(v ?? '').trim();
  if (!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s)) return fallback;
  if (s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
  return s.toLowerCase();
}

function pzRgba(hex, alpha) {
  const s = hex.replace('#', '');
  const r = parseInt(s.slice(0, 2), 16);
  const g = parseInt(s.slice(2, 4), 16);
  const b = parseInt(s.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// "98天10小时13分钟" -> "98天10小时" so the runtime tile fits on narrow cards
function pzCompactRuntime(v) {
  const s = String(v ?? '').trim();
  if (!s || s.length <= 8) return s;
  const m = s.match(/^\s*(\d+\s*天)?\s*(\d+\s*小时)?\s*(\d+\s*分钟)?\s*(\d+\s*秒)?\s*$/);
  if (m) {
    const parts = [m[1], m[2], m[3], m[4]].filter(Boolean).map((p) => p.replace(/\s+/g, ''));
    if (parts.length >= 2) {
      const out = parts[0] + parts[1];
      if (out.length <= 10) return out;
    }
    if (parts.length === 1) return parts[0];
  }
  return s.slice(0, 8) + '…';
}

class PrismZtc1Card extends HTMLElement {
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
      name: 'ZTC1 排插',
      outlet_1_entity: 'switch.ztc1_1_d0bae464105e',
      outlet_2_entity: 'switch.ztc1_2_d0bae464105e',
      outlet_3_entity: 'switch.ztc1_3_d0bae464105e',
      outlet_4_entity: 'switch.ztc1_4_d0bae464105e',
      outlet_5_entity: 'switch.ztc1_5_d0bae464105e',
      outlet_6_entity: 'switch.ztc1_6_d0bae464105e',
      power_entity: 'sensor.ztc1_power_d0bae464105e',
      energy_entity: 'sensor.ztc1_spent',
      runtime_entity: 'sensor.ztc1_time_d0bae464105e'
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
        { name: 'name', label: '卡片名称（留空显示「斐讯 ZTC1 排插」）', selector: { text: {} } },
        { name: 'master_entity', label: '总开关实体（可选，ZTC1 通常没有总控实体）', selector: switchSel },
        outletGroup(1),
        outletGroup(2),
        outletGroup(3),
        outletGroup(4),
        outletGroup(5),
        outletGroup(6),
        {
          type: 'expandable',
          name: '',
          title: '计量传感器（功率 / 累计用电 / 运行时间）',
          schema: [
            { name: 'power_entity', label: '瞬时功率传感器（W）', selector: sensorSel },
            { name: 'energy_entity', label: '累计用电传感器（kWh）', selector: sensorSel },
            { name: 'runtime_entity', label: '运行时间传感器', selector: sensorSel }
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
    return 9;
  }

  // ---------------------------------------------------------------------------
  // Config helpers
  // ---------------------------------------------------------------------------
  _masterId() {
    return String(this._config?.master_entity || '').trim();
  }

  _outletMeta(i) {
    const cfg = this._config || {};
    const defColor = PZ_OUTLET_COLORS[(i - 1) % PZ_OUTLET_COLORS.length] || PZ_OUTLET_COLORS[0];
    const color = pzNormalizeHex(cfg[`outlet_${i}_color`], defColor);
    return {
      index: i,
      entity: String(cfg[`outlet_${i}_entity`] || '').trim(),
      nameOverride: String(cfg[`outlet_${i}_name`] || '').trim(),
      color,
      soft: pzRgba(color, 0.18),
      line: pzRgba(color, 0.55),
      glow: pzRgba(color, 0.5)
    };
  }

  _outlets() {
    const list = [];
    for (let i = 1; i <= 6; i++) list.push(this._outletMeta(i));
    return list;
  }

  // ---------------------------------------------------------------------------
  // Artwork: Phicomm TC1 (ZTC1) white power strip in top-front product view
  // (PHICOMM wordmark, Wi-Fi indicator, power LED, three USB ports on the left;
  // six 5-hole sockets each with a pill switch + LED on the right)
  // ---------------------------------------------------------------------------
  _ztc1Svg(outlets, masterId) {
    const usbTongues = ['#3b82f6', '#9aa3b0', '#9aa3b0'];
    const usb = usbTongues.map((tongue, i) => {
      const x = 44 + i * 19;
      return `
      <g>
        <rect x="${x}" y="106" width="15" height="13" rx="2.8" fill="url(#pz-usb)" stroke="rgba(255,255,255,0.4)" stroke-width="0.8"/>
        <rect x="${x + 1.1}" y="107.1" width="12.8" height="3" rx="1.5" fill="rgba(0,0,0,0.28)"/>
        <rect x="${x + 3}" y="111.8" width="9" height="3" rx="1.5" fill="${tongue}"/>
      </g>`;
    }).join('');

    const glows = outlets.map((o) => `
        <radialGradient id="pz-glow-${o.index}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${o.color}" stop-opacity="0.44"/>
          <stop offset="68%" stop-color="${o.color}" stop-opacity="0.11"/>
          <stop offset="100%" stop-color="${o.color}" stop-opacity="0"/>
        </radialGradient>`).join('');

    const sockets = outlets.map((o, idx) => {
      const x = 138 + idx * 80;
      const cx = x + 37;
      const px = x + 4;
      const t = o.entity;
      return `
      <g class="socket-group" data-outlet="${o.index}"${t ? ` data-toggle-entity="${pzEsc(t)}"` : ''} style="--oc:${o.color}">
        <rect class="sw-body" x="${cx - 14}" y="66" width="28" height="13" rx="6.5" fill="url(#pz-switch)" stroke="rgba(15,23,42,0.14)" stroke-width="1"/>
        <rect class="sw-led" x="${cx - 8}" y="71.5" width="16" height="3.5" rx="1.75" fill="#b6bdc9"/>
        <rect class="socket-plate" x="${px}" y="88" width="66" height="60" rx="10" fill="url(#pz-socket)" stroke="rgba(15,23,42,0.10)" stroke-width="1"/>
        <rect class="socket-glow" x="${px}" y="88" width="66" height="60" rx="10" fill="url(#pz-glow-${o.index})"/>
        <g class="socket-holes" fill="#20242b">
          <rect x="${cx - 2.2}" y="97" width="4.4" height="10" rx="2.2"/>
          <rect x="${cx - 10.2}" y="112" width="4.4" height="12" rx="2.2" transform="rotate(30 ${cx - 8} 118)"/>
          <rect x="${cx + 5.8}" y="112" width="4.4" height="12" rx="2.2" transform="rotate(-30 ${cx + 8} 118)"/>
          <rect x="${cx - 8.2}" y="131" width="4.4" height="9" rx="2.2"/>
          <rect x="${cx + 3.8}" y="131" width="4.4" height="9" rx="2.2"/>
        </g>
        <rect class="socket-hit" x="${x + 1}" y="60" width="72" height="94" rx="13" fill="transparent" pointer-events="all"/>
      </g>`;
    }).join('');

    const masterAttr = masterId ? ` data-master="1" data-toggle-entity="${pzEsc(masterId)}"` : '';

    return `
    <svg class="ztc1-svg" viewBox="0 0 660 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="斐讯 ZTC1 智能排插">
      <defs>
        <radialGradient id="pz-floor" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#000" stop-opacity="0.58"/>
          <stop offset="64%" stop-color="#000" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#000" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="pz-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="46%" stop-color="#f2f3f6"/>
          <stop offset="100%" stop-color="#dadde5"/>
        </linearGradient>
        <linearGradient id="pz-edge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#c6cbd6"/>
          <stop offset="100%" stop-color="#98a0ae"/>
        </linearGradient>
        <linearGradient id="pz-sheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="pz-socket" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#eceef2"/>
          <stop offset="100%" stop-color="#dfe2e9"/>
        </linearGradient>
        <linearGradient id="pz-switch" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fdfdfe"/>
          <stop offset="100%" stop-color="#dbdee6"/>
        </linearGradient>
        <linearGradient id="pz-usb" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#22252c"/>
          <stop offset="100%" stop-color="#3e434e"/>
        </linearGradient>
        <pattern id="pz-lines" width="6" height="6" patternUnits="userSpaceOnUse">
          <line x1="0" y1="3" x2="6" y2="3" stroke="rgba(15,23,42,0.035)" stroke-width="1"/>
        </pattern>
        <clipPath id="pz-clip">
          <rect x="24" y="58" width="612" height="104" rx="20"/>
        </clipPath>
        ${glows}
      </defs>

      <!-- floor shadow -->
      <ellipse cx="332" cy="176" rx="296" ry="12" fill="url(#pz-floor)"/>

      <!-- power cord leaving the left end -->
      <path d="M 44 124 C 22 132 20 162 2 176" fill="none" stroke="#c3c9d3" stroke-width="6.4" stroke-linecap="round"/>
      <path d="M 44 122.4 C 24 130 22 160 4 174" fill="none" stroke="#e8eaee" stroke-width="1.8" stroke-linecap="round"/>

      <!-- chassis thickness + top face -->
      <rect x="24" y="64" width="612" height="104" rx="20" fill="url(#pz-edge)"/>
      <rect x="24" y="58" width="612" height="104" rx="20" fill="url(#pz-body)" stroke="rgba(255,255,255,0.85)" stroke-width="1"/>
      <g clip-path="url(#pz-clip)">
        <rect x="24" y="58" width="612" height="104" fill="url(#pz-lines)"/>
        <rect x="24" y="58" width="612" height="40" fill="url(#pz-sheen)"/>
        <rect x="24" y="146" width="612" height="16" fill="rgba(15,23,42,0.06)"/>
        <line x1="128" y1="66" x2="128" y2="154" stroke="rgba(15,23,42,0.06)" stroke-width="1"/>
      </g>
      <rect x="24.6" y="58.6" width="610.8" height="102.8" rx="19.4" fill="none" stroke="rgba(15,23,42,0.08)" stroke-width="1"/>

      <!-- PHICOMM wordmark + Wi-Fi indicator -->
      <g font-family="system-ui, -apple-system, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif" font-weight="800" font-size="10.5" letter-spacing="1.3">
        <text class="pz-logo-shadow" x="40.5" y="80.5" fill="rgba(15,23,42,0.16)">PHICOMM</text>
        <text class="pz-logo-main" x="40" y="80" fill="#9aa2b0">PHICOMM</text>
      </g>
      <g class="pz-wifi" transform="translate(113 72)" fill="none" stroke="#a4acb9" stroke-width="1.6" stroke-linecap="round">
        <circle cx="0" cy="1.6" r="1.5" fill="#a4acb9" stroke="none"/>
        <path d="M -3.6 -1.8 A 4.9 4.9 0 0 1 3.6 -1.8"/>
        <path d="M -6.4 -4.6 A 8.6 8.6 0 0 1 6.4 -4.6"/>
      </g>
      <text x="40" y="93" font-size="4.6" font-weight="600" letter-spacing="0.9" fill="rgba(120,130,146,0.85)" font-family="system-ui, -apple-system, sans-serif">SMART POWER STRIP</text>

      <!-- three USB ports (first one USB 3.0 with blue tongue) -->
      ${usb}

      <!-- power LED -->
      <g class="power-hit-g"${masterAttr}>
        <circle class="power-led" cx="46" cy="144" r="2" fill="#c2c8d2"/>
        <text x="52" y="146" font-size="4.6" font-weight="600" letter-spacing="0.5" fill="rgba(120,130,146,0.85)" font-family="system-ui, -apple-system, sans-serif">POWER</text>
        <circle class="power-tap" cx="60" cy="144" r="11" fill="transparent" pointer-events="all"/>
      </g>

      <!-- six AC sockets with individual pill switches -->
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
    const svg = this._ztc1Svg(outlets, masterId);

    const statsHtml = PZ_SENSORS.map((s) => {
      const id = String(cfg[`${s.key}_entity`] || '').trim();
      return `
        <button class="stat" type="button" data-stat="${s.key}" style="--sc:${s.color}"${id ? ` data-more-info="${pzEsc(id)}"` : ' hidden'}>
          <ha-icon icon="${s.icon}"></ha-icon>
          <span class="stat-value"><span class="stat-num">--</span><span class="stat-unit">${s.unit}</span></span>
          <span class="stat-label">${s.label}</span>
        </button>`;
    }).join('');

    const outletsHtml = outlets.map((o) => {
      const attrs = o.entity ? ` data-toggle-entity="${pzEsc(o.entity)}"` : '';
      return `
        <button class="outlet" type="button" data-outlet="${o.index}"${attrs} style="--oc:${o.color};--oc-soft:${o.soft};--oc-line:${o.line};--oc-glow:${o.glow}">
          <span class="outlet-head"><span class="outlet-led"></span><span class="outlet-name">--</span></span>
          <span class="outlet-state">--</span>
        </button>`;
    }).join('');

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
          container-type: inline-size;
          --accent: ${PZ_ACCENT};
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
        .header-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }
        .count-pill {
          flex-shrink: 0;
          display: flex;
          align-items: baseline;
          gap: 1px;
          padding: 7px 12px;
          border-radius: 18px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(255, 255, 255, 0.05);
          line-height: 1;
          font-variant-numeric: tabular-nums;
          transition: background 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease;
        }
        .count-num {
          font-size: 19px;
          font-weight: 700;
          color: #fef3c7;
          letter-spacing: -0.3px;
        }
        .count-den {
          font-size: 11px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.42);
        }
        .card[data-status="on"] .count-pill {
          border-color: rgba(253, 230, 138, 0.5);
          background: rgba(251, 191, 36, 0.12);
          box-shadow: 0 0 18px -8px rgba(251, 191, 36, 0.7);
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
          max-width: 520px;
          transform: translate(-50%, -50%);
          border-radius: 50%;
          background: radial-gradient(closest-side, rgba(251, 191, 36, 0.15), transparent 72%);
          opacity: 0;
          transition: opacity 0.6s ease;
          pointer-events: none;
        }
        .is-powered .stage::before { opacity: 1; }
        .ztc1-svg {
          position: relative;
          width: 100%;
          max-width: 540px;
          height: auto;
          display: block;
          overflow: visible;
          filter: drop-shadow(0 14px 18px rgba(0, 0, 0, 0.45));
        }

        /* SVG state changes */
        .pz-logo-main, .pz-wifi, .power-led, .sw-body, .sw-led, .socket-glow, .socket-plate {
          transition: fill 0.3s ease, stroke 0.3s ease, opacity 0.3s ease, filter 0.3s ease, stroke-width 0.3s ease;
        }
        .is-powered .pz-logo-main { fill: #f59e0b; filter: drop-shadow(0 0 5px rgba(251, 191, 36, 0.85)); }
        .is-powered .pz-wifi { stroke: #f59e0b; }
        .is-powered .pz-wifi circle { fill: #f59e0b; }
        .is-powered .power-led { fill: #fbbf24; filter: drop-shadow(0 0 3px rgba(251, 191, 36, 0.95)); }
        .power-hit-g[data-toggle-entity] { cursor: pointer; }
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
          justify-content: center;
          gap: 2px;
          min-width: 0;
          max-width: 100%;
          line-height: 1.15;
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
        }
        .stat-num {
          font-size: 16.5px;
          font-weight: 700;
          letter-spacing: -0.2px;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .stat[data-stat="runtime"] .stat-num {
          font-size: 13.5px;
          letter-spacing: 0;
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
        @container (max-width: 370px) {
          .stat { padding: 8px 3px 7px; }
          .stat-num { font-size: 14px; }
          .stat[data-stat="runtime"] .stat-num { font-size: 12px; }
          .stat-unit { font-size: 9px; }
          .stat-label { font-size: 9.5px; }
        }

        /* Outlet controls */
        .outlets {
          display: grid;
          grid-template-columns: repeat(6, minmax(0, 1fr));
          gap: 7px;
        }
        @container (max-width: 430px) {
          .outlets { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
        @container (max-width: 250px) {
          .outlets { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        .outlet {
          --oc: ${PZ_ACCENT};
          --oc-soft: rgba(251, 191, 36, 0.18);
          --oc-line: rgba(251, 191, 36, 0.55);
          --oc-glow: rgba(251, 191, 36, 0.5);
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
          min-width: 0;
          padding: 8px 4px 7px;
          border-radius: 15px;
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
          justify-content: center;
          gap: 4px;
          max-width: 100%;
          min-width: 0;
        }
        .outlet-led {
          width: 6px;
          height: 6px;
          flex-shrink: 0;
          border-radius: 50%;
          background: #4b5563;
          transition: background 0.25s ease, box-shadow 0.25s ease;
        }
        .outlet-name {
          font-size: 11.5px;
          font-weight: 600;
          letter-spacing: 0.05px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .outlet-state {
          font-size: 10px;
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

        .card.is-offline .stage,
        .card.is-offline .stats,
        .card.is-offline .outlets { opacity: 0.5; }

        .master-btn:focus-visible,
        .stat:focus-visible,
        .outlet:focus-visible {
          outline: 2px solid rgba(253, 230, 138, 0.75);
          outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          .pz-logo-main, .pz-wifi, .power-led, .sw-body, .sw-led, .socket-glow, .socket-plate,
          .master-btn, .stat, .outlet, .count-pill { transition: none; }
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
          <div class="header-actions">
            <button class="master-btn" type="button"${masterId ? ' data-master="1"' : ' hidden'}>
              <ha-icon icon="mdi:power"></ha-icon>
            </button>
            <div class="count-pill" title="已开启插座数">
              <span class="count-num">0</span><span class="count-den">/6</span>
            </div>
          </div>
        </div>

        <div class="stage">${svg}</div>

        <div class="stats"${PZ_SENSORS.some((s) => cfg[`${s.key}_entity`]) ? '' : ' hidden'}>
          ${statsHtml}
        </div>

        <div class="outlets">${outletsHtml}</div>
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
    for (let i = 1; i <= 6; i++) {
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
      countNum: root.querySelector('.count-num'),
      countDen: root.querySelector('.count-den'),
      statsWrap: root.querySelector('.stats'),
      stats: statRefs,
      outletRefs,
      outletGroups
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
    const def = PZ_SENSORS.find((s) => s.key === key);
    const unit = info?.unit || def?.unit || '';
    if (!info || info.value === null) return { num: '--', unit };
    const n = info.value;
    const abs = Math.abs(n);
    let text;
    if (key === 'energy') text = abs >= 1000 ? String(Math.round(n)) : abs >= 100 ? n.toFixed(1) : n.toFixed(2);
    else if (key === 'power') text = abs >= 100 ? String(Math.round(n)) : n.toFixed(1);
    else text = String(n);
    return { num: text, unit };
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
      cfg.power_entity, cfg.energy_entity, cfg.runtime_entity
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
      } else if (configuredOutlets.length) {
        if (onCount === 0) {
          statusKey = 'off';
          statusText = '全部关闭';
        } else if (onCount === configuredOutlets.length) {
          statusKey = 'on';
          statusText = '全部开启';
        } else {
          statusKey = 'on';
          statusText = `${onCount} / ${configuredOutlets.length} 路开启`;
        }
      } else {
        statusKey = 'on';
        statusText = '已连接';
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
    if (!title) title = this._autoName || '斐讯 ZTC1 排插';
    setText(refs.name, title);
    setText(refs.statusText, statusText);
    if (refs.name && refs.name.title !== title) refs.name.title = title;

    // Count pill
    setText(refs.countNum, String(onCount));
    setText(refs.countDen, `/${configuredOutlets.length || PZ_OUTLET_COUNT}`);

    // Master button (only when a master switch is configured)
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
    for (const s of PZ_SENSORS) {
      const id = String(cfg[`${s.key}_entity`] || '').trim();
      const stRef = refs.stats?.[s.key];
      if (!stRef) continue;
      if (stRef.root) {
        if (stRef.root.hidden !== !id) stRef.root.hidden = !id;
        const isOff = !!id && !!this._state(id) && !this._isUsable(this._state(id));
        stRef.root.classList.toggle('is-offline', isOff || !this._state(id));
        const st = this._state(id);
        let tip = st
          ? `${st.attributes?.friendly_name || s.label}（点按查看历史详情）`
          : (id ? `${s.label}传感器（实体不存在）` : `${s.label}传感器（未配置）`);
        if (st && s.key === 'runtime') {
          const rawTip = this._raw(id);
          if (rawTip !== null) tip = `${st.attributes?.friendly_name || s.label} · ${rawTip}（点按查看历史详情）`;
        }
        if (stRef.root.title !== tip) stRef.root.title = tip;
      }
      if (id) anyStat = true;
      if (s.key === 'runtime') {
        const raw = this._raw(id);
        setText(stRef.num, raw === null ? '--' : pzCompactRuntime(raw));
        setText(stRef.unit, '');
      } else {
        const info = this._nums(id);
        const fmt = this._fmtSensor(s.key, info);
        setText(stRef.num, fmt.num);
        setText(stRef.unit, fmt.unit);
      }
    }
    if (refs.statsWrap && refs.statsWrap.hidden !== !anyStat) refs.statsWrap.hidden = !anyStat;
  }
}

customElements.define('prism-ztc1', PrismZtc1Card);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'prism-ztc1',
  name: 'Prism 斐讯 ZTC1 排插',
  preview: true,
  description: '斐讯 TC1（ZTC1）六位智能排插：白色长条排插插画，6 路插座独立开关与指示灯、3 个 USB 口、瞬时功率 / 累计用电 / 运行时间（全部中文界面）'
});
