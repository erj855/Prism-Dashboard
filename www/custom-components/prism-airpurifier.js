/**
 * Prism Air Purifier Card
 * Xiaomi Mi Air Purifier 2 style card: box-shaped white body artwork (front,
 * side and top faces) with a square perspective grille, live PM2.5 reading with AQI colour, power + mode control
 * (自动 / 睡眠 / 最爱), favorite fan level, indicator light / buzzer / child
 * lock quick toggles and a filter life bar.
 *
 * Entity options:
 *   fan_entity          - fan.* (power + preset_mode) or select.* (mode only,
 *                         pair it with power_switch) (required)
 *   power_switch        - switch.* / input_boolean.* power switch, used when
 *                         fan_entity is a select.* or when there is no fan.*
 *   favorite_level      - number.* / input_number.* favorite fan level (0-10)
 *   pm25_sensor         - PM2.5 concentration sensor
 *   temperature_sensor  - optional ambient temperature sensor
 *   humidity_sensor     - optional ambient humidity sensor
 *   indicator_light     - optional light.* / switch.* indicator light
 *   alarm_switch        - optional switch.* / input_boolean.* buzzer
 *   child_lock_switch   - optional switch.* / input_boolean.* child lock
 *   filter_life_sensor  - optional filter life remaining (%)
 *   filter_used_sensor  - optional filter used time (h)
 */

const PA_AQI_LEVELS = [
  { max: 35, key: 'excellent', label: '优', color: '#34d399', soft: 'rgba(52, 211, 153, 0.22)' },
  { max: 75, key: 'good', label: '良', color: '#a3e635', soft: 'rgba(163, 230, 53, 0.20)' },
  { max: 115, key: 'light', label: '轻度污染', color: '#fbbf24', soft: 'rgba(251, 191, 36, 0.20)' },
  { max: 150, key: 'moderate', label: '中度污染', color: '#fb923c', soft: 'rgba(251, 146, 60, 0.22)' },
  { max: 250, key: 'heavy', label: '重度污染', color: '#f87171', soft: 'rgba(248, 113, 113, 0.24)' },
  { max: Infinity, key: 'severe', label: '严重污染', color: '#c084fc', soft: 'rgba(192, 132, 252, 0.24)' }
];

const PA_MODE_META = {
  auto: { label: '自动', icon: 'mdi:autorenew' },
  sleep: { label: '睡眠', icon: 'mdi:power-sleep' },
  favorite: { label: '最爱', icon: 'mdi:heart' }
};

const PA_MODE_ALIASES = {
  auto: ['auto', 'auto mode', '自动', '自动模式'],
  sleep: ['sleep', 'silent', 'night', '静音', '睡眠', '睡眠模式'],
  favorite: ['favorite', 'favourite', 'favorite mode', '最爱', '喜爱', '最爱模式']
};

class PrismAirPurifierCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._config = null;
    this._rendered = false;
    this._draggingFav = false;
    this._pendingPower = null;
    this._pendingMode = null;
    this._pendingFav = null;
    this._modesSig = null;
    this._refreshTimer = null;

    // Delegated listeners live on the shadow root, so they survive re-renders
    this.shadowRoot.addEventListener('click', (e) => {
      const target = e.target;
      if (target.closest?.('.power-btn') || target.closest?.('.svg-power')) {
        this._togglePower();
        return;
      }
      const modeBtn = target.closest?.('.mode-btn');
      if (modeBtn && !modeBtn.disabled) {
        this._setMode(modeBtn.dataset.mode);
        return;
      }
      const favBtn = target.closest?.('.fav-btn');
      if (favBtn && !favBtn.disabled) {
        this._stepFav(parseInt(favBtn.dataset.dir, 10));
        return;
      }
      const tile = target.closest?.('.toggle-tile');
      if (tile && !tile.disabled) {
        this._toggleTile(tile.dataset.key);
      }
    });
    this.shadowRoot.addEventListener('input', (e) => {
      if (e.target.classList?.contains('fav-slider') && !e.target.disabled) {
        this._draggingFav = true;
        this._previewFav(e.target.value);
      }
    });
    this.shadowRoot.addEventListener('change', (e) => {
      if (e.target.classList?.contains('fav-slider')) {
        this._draggingFav = false;
        this._setFavLevel(e.target.value);
      }
    });
  }

  static getStubConfig() {
    return {
      name: '空气净化器2',
      fan_entity: 'fan.zhimi_m1_fb1f_air_purifier',
      favorite_level: 'number.zhimi_m1_fb1f_favorite_fan_level',
      pm25_sensor: 'sensor.zhimi_m1_fb1f_pm25_density',
      temperature_sensor: 'sensor.zhimi_m1_fb1f_indoor_temperature',
      humidity_sensor: 'sensor.zhimi_m1_fb1f_relative_humidity',
      indicator_light: 'light.zhimi_m1_fb1f_indicator_light',
      alarm_switch: 'switch.zhimi_m1_fb1f_alarm',
      child_lock_switch: 'switch.zhimi_m1_fb1f_physical_control_locked',
      filter_life_sensor: 'sensor.zhimi_m1_fb1f_filter_life_level',
      filter_used_sensor: 'sensor.zhimi_m1_fb1f_filter_used_time'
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
          name: 'fan_entity',
          label: '风扇 / 模式实体（fan.* 含电源与预设模式；或 select.* 仅模式，需配合电源开关）',
          selector: { entity: { domain: ['fan', 'select'] } }
        },
        {
          name: 'power_switch',
          label: '电源开关（可选；fan_entity 为 select.* 或缺少开关时使用）',
          selector: { entity: { domain: ['switch', 'input_boolean'] } }
        },
        {
          name: 'favorite_level',
          label: '最爱挡风速（number.* / input_number.*，可选）',
          selector: { entity: { domain: ['number', 'input_number'] } }
        },
        {
          name: 'pm25_sensor',
          label: 'PM2.5 传感器',
          selector: { entity: { domain: ['sensor'] } }
        },
        {
          name: 'temperature_sensor',
          label: '温度传感器（可选）',
          selector: { entity: { domain: ['sensor'] } }
        },
        {
          name: 'humidity_sensor',
          label: '湿度传感器（可选）',
          selector: { entity: { domain: ['sensor'] } }
        },
        {
          name: 'indicator_light',
          label: '指示灯（light.* / switch.*，可选）',
          selector: { entity: { domain: ['light', 'switch', 'input_boolean'] } }
        },
        {
          name: 'alarm_switch',
          label: '提示音开关（可选）',
          selector: { entity: { domain: ['switch', 'input_boolean'] } }
        },
        {
          name: 'child_lock_switch',
          label: '童锁 / 物理控制锁开关（可选）',
          selector: { entity: { domain: ['switch', 'input_boolean'] } }
        },
        {
          name: 'filter_life_sensor',
          label: '滤芯剩余寿命传感器（%，可选）',
          selector: { entity: { domain: ['sensor'] } }
        },
        {
          name: 'filter_used_sensor',
          label: '滤芯已用时间传感器（h，可选）',
          selector: { entity: { domain: ['sensor'] } }
        }
      ]
    };
  }

  setConfig(config) {
    if (!config) throw new Error('Invalid configuration');
    this._config = {
      name: '空气净化器2',
      ...config
    };
    this._pendingPower = null;
    this._pendingMode = null;
    this._pendingFav = null;
    this._modesSig = null;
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
  }

  getCardSize() {
    return 11;
  }

  // ---------------------------------------------------------------------------
  // Artwork: box-shaped white body (front / side / top), square top grille, LED
  // ---------------------------------------------------------------------------
  _purifierSvg() {
    // Box-shaped body: front face on the left, receding right face, top face
    const X0 = 87;            // front face left
    const X1 = 265;           // front face right
    const YT = 126;           // front face top
    const YB = 438;           // front face bottom
    const DX = 48;            // depth vector (right + up)
    const DY = -40;
    const TY = YT + DY;       // back edge of the top face
    const K = DX / (YT - TY); // horizontal shift per vertical unit (perspective)
    const skewM = `matrix(1 0 ${(-K).toFixed(4)} 1 ${(K * YT).toFixed(2)} 0)`;
    // plan (flat top-down) coordinates -> screen coordinates
    const P = (x, y) => [x + (YT - y) * K, y];

    // Polygon path with rounded corners
    const roundPoly = (pts, r) => {
      const n = pts.length;
      const seg = (a, b) => {
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const l = Math.hypot(dx, dy) || 1;
        return [dx / l, dy / l];
      };
      let d = '';
      for (let i = 0; i < n; i++) {
        const p = pts[i], pv = pts[(i - 1 + n) % n], nx = pts[(i + 1) % n];
        const v1 = seg(p, pv), v2 = seg(p, nx);
        const a = [p[0] + v1[0] * r, p[1] + v1[1] * r];
        const b = [p[0] + v2[0] * r, p[1] + v2[1] * r];
        d += `${i ? 'L' : 'M'} ${a[0].toFixed(1)} ${a[1].toFixed(1)} Q ${p[0].toFixed(1)} ${p[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)} `;
      }
      return d + 'Z';
    };

    const frontPath = `M ${X0} ${YT + 7} Q ${X0} ${YT} ${X0 + 7} ${YT} L ${X1 - 7} ${YT} Q ${X1} ${YT} ${X1} ${YT + 7} L ${X1} ${YB - 16} Q ${X1} ${YB} ${X1 - 16} ${YB} L ${X0 + 16} ${YB} Q ${X0} ${YB} ${X0} ${YB - 16} Z`;
    const sidePath = `M ${X1} ${YT} L ${X1 + DX} ${TY} L ${X1 + DX} ${YB - 52} Q ${X1 + DX} ${YB - 42} ${X1 + DX - 8} ${YB - 36} L ${X1} ${YB} Z`;
    const topPath = roundPoly([[X0, YT], [X1, YT], [X1 + DX, TY], [X0 + DX, TY]], 6);

    // Square grille on the top face, expressed in plan coordinates
    const GX0 = 92, GX1 = 254, GY0 = 90, GY1 = 117.5;
    const grillePath = roundPoly([[GX0, GY0], [GX1, GY0], [GX1, GY1], [GX0, GY1]], 8);

    // Mesh lines clipped to the grille
    let mesh = '';
    for (let x = GX0 + 6; x <= GX1 - 6; x += 6) {
      mesh += `<line x1="${x}" y1="${GY0 + 2.6}" x2="${x}" y2="${GY1 - 2.6}"/>`;
    }
    for (let y = GY0 + 4.6; y <= GY1 - 4.6; y += 4.6) {
      mesh += `<line x1="${GX0 + 2.6}" y1="${y.toFixed(1)}" x2="${GX1 - 2.6}" y2="${y.toFixed(1)}"/>`;
    }

    // Hub + power button centred on the optical axis
    const [HCX, HCY] = P((GX0 + GX1) / 2, (GY0 + GY1) / 2);
    const PWX = 200;
    const PWY = 122;

    // Rising airflow streams above the outlet
    const airPath = (x, y0, segs) => {
      let d = `M ${x} ${y0}`;
      for (let i = 0; i < segs; i++) d += ' c -7 -8 7 -14 0 -22';
      return d;
    };

    const perfX = X0, perfW = X1 - X0, perfY = 284, perfH = YB - perfY;

    return `
    <svg class="purifier-svg" viewBox="0 0 400 456" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="空气净化器">
      <defs>
        <radialGradient id="pa-floor" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#000" stop-opacity="0.55"/>
          <stop offset="70%" stop-color="#000" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#000" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="pa-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#e4e9ef"/>
          <stop offset="8%" stop-color="#f5f7fa"/>
          <stop offset="28%" stop-color="#ffffff"/>
          <stop offset="62%" stop-color="#ffffff"/>
          <stop offset="88%" stop-color="#eef1f6"/>
          <stop offset="100%" stop-color="#d6dde6"/>
        </linearGradient>
        <linearGradient id="pa-side-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#dbe2ea"/>
          <stop offset="45%" stop-color="#bfc9d5"/>
          <stop offset="100%" stop-color="#9daab8"/>
        </linearGradient>
        <linearGradient id="pa-top" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="55%" stop-color="#f3f6f9"/>
          <stop offset="100%" stop-color="#d7dfe8"/>
        </linearGradient>
        <linearGradient id="pa-grille" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#b5c0cb"/>
          <stop offset="55%" stop-color="#ccd4dd"/>
          <stop offset="100%" stop-color="#e0e6ed"/>
        </linearGradient>
        <radialGradient id="pa-hub" cx="38%" cy="30%" r="78%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="55%" stop-color="#e9edf2"/>
          <stop offset="100%" stop-color="#c6ced8"/>
        </radialGradient>
        <linearGradient id="pa-streak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>
          <stop offset="70%" stop-color="#ffffff" stop-opacity="0.25"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="pa-lshade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#6c7a8c" stop-opacity="0.26"/>
          <stop offset="100%" stop-color="#6c7a8c" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="pa-rshade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#6c7a8c" stop-opacity="0"/>
          <stop offset="100%" stop-color="#6c7a8c" stop-opacity="0.32"/>
        </linearGradient>
        <pattern id="pa-perf" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="1.3" fill="rgba(140, 152, 168, 0.72)"/>
        </pattern>
        <linearGradient id="pa-perf-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#000"/>
          <stop offset="14%" stop-color="#000" stop-opacity="0.5"/>
          <stop offset="42%" stop-color="#fff"/>
          <stop offset="100%" stop-color="#fff"/>
        </linearGradient>
        <mask id="pa-perf-mask">
          <rect x="${perfX}" y="${perfY}" width="${perfW}" height="${perfH}" fill="url(#pa-perf-fade)"/>
        </mask>
        <clipPath id="pa-front-clip">
          <path d="${frontPath}"/>
        </clipPath>
        <clipPath id="pa-grille-clip" clipPathUnits="userSpaceOnUse">
          <path d="${grillePath}"/>
        </clipPath>
        <radialGradient id="pa-hub-shade" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#000" stop-opacity="0.10"/>
          <stop offset="100%" stop-color="#000" stop-opacity="0"/>
        </radialGradient>
      </defs>

      <!-- airflow above the outlet -->
      <g class="airflow" fill="none" stroke="var(--air-color, #7dd3fc)" stroke-width="3" stroke-linecap="round">
        <path d="${airPath(146, 86, 2)}"/>
        <path d="${airPath(173, 80, 3)}" opacity="0.92"/>
        <path d="${airPath(200, 76, 3)}" opacity="0.92"/>
        <path d="${airPath(227, 80, 3)}" opacity="0.92"/>
        <path d="${airPath(254, 86, 2)}"/>
      </g>

      <!-- floor shadow -->
      <ellipse cx="200" cy="444" rx="128" ry="14" fill="url(#pa-floor)"/>

      <!-- right side face -->
      <path d="${sidePath}" fill="url(#pa-side-grad)"/>
      <path d="M ${X1} ${YT} L ${X1 + DX} ${TY}" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="1.4"/>
      <path d="${sidePath}" fill="none" stroke="rgba(84,98,116,0.34)" stroke-width="1.2" stroke-linejoin="round"/>

      <!-- top face -->
      <path d="${topPath}" fill="url(#pa-top)" stroke="rgba(255,255,255,0.9)" stroke-width="1.6"/>

      <!-- square grille in perspective -->
      <g transform="${skewM}">
        <g clip-path="url(#pa-grille-clip)">
          <path d="${grillePath}" fill="url(#pa-grille)"/>
          <g class="grille-slits" stroke="rgba(86, 100, 118, 0.55)" stroke-width="0.9" stroke-linecap="round">
            ${mesh}
          </g>
        </g>
        <path d="${grillePath}" fill="none" stroke="rgba(110,124,142,0.5)" stroke-width="1.4"/>
      </g>

      <!-- centre hub with MI mark -->
      <ellipse cx="${HCX.toFixed(1)}" cy="${HCY.toFixed(1)}" rx="30" ry="14.5" fill="url(#pa-hub-shade)"/>
      <ellipse cx="${HCX.toFixed(1)}" cy="${HCY.toFixed(1)}" rx="27" ry="13" fill="url(#pa-hub)" stroke="rgba(255,255,255,0.8)" stroke-width="1.2"/>
      <ellipse cx="${HCX.toFixed(1)}" cy="${HCY.toFixed(1)}" rx="27" ry="13" fill="none" stroke="rgba(110,124,142,0.38)" stroke-width="1"/>
      <text x="${HCX.toFixed(1)}" y="${(HCY + 3.4).toFixed(1)}" text-anchor="middle" font-size="7.6" font-weight="800" letter-spacing="0.6" fill="#8a96a5" font-family="system-ui, -apple-system, sans-serif">MI</text>

      <!-- top power button (clickable) -->
      <g class="svg-power">
        <ellipse cx="${PWX}" cy="${PWY}" rx="24" ry="6" fill="transparent"/>
        <ellipse cx="${PWX}" cy="${PWY}" rx="11" ry="3.2" fill="url(#pa-hub)" stroke="rgba(110,124,142,0.55)" stroke-width="1"/>
        <ellipse cx="${PWX}" cy="${PWY - 0.1}" rx="5.8" ry="1.7" fill="none" stroke="rgba(110,124,142,0.45)" stroke-width="0.9"/>
      </g>

      <!-- front face -->
      <path d="${frontPath}" fill="url(#pa-body)"/>

      <!-- front details clipped to the body silhouette -->
      <g clip-path="url(#pa-front-clip)">
        <rect x="${perfX}" y="${perfY}" width="${perfW}" height="${perfH}" fill="url(#pa-perf)" mask="url(#pa-perf-mask)"/>
        <rect x="${X0}" y="${YT}" width="15" height="${YB - YT}" fill="url(#pa-lshade)"/>
        <rect x="${X1 - 32}" y="${YT}" width="32" height="${YB - YT}" fill="url(#pa-rshade)"/>
        <rect x="98" y="${YT + 6}" width="12" height="298" rx="6" fill="url(#pa-streak)" opacity="0.88"/>
        <rect x="114" y="${YT + 6}" width="4" height="304" rx="2" fill="url(#pa-streak)" opacity="0.7"/>
        <!-- chamfer lines -->
        <path d="M ${X0 + 12} ${YT + 8} L ${X0 + 12} ${YB - 8}" fill="none" stroke="rgba(140,154,172,0.42)" stroke-width="1"/>
        <path d="M ${X1 - 12} ${YT + 8} L ${X1 - 12} ${YB - 8}" fill="none" stroke="rgba(140,154,172,0.45)" stroke-width="1"/>
        <!-- base trim -->
        <path d="M ${X0} ${YB - 14} Q 176 ${YB - 7} ${X1} ${YB - 14}" fill="none" stroke="rgba(96,110,128,0.28)" stroke-width="1.6"/>
      </g>
      <path d="${frontPath}" fill="none" stroke="rgba(90,104,122,0.24)" stroke-width="1.4"/>

      <!-- front indicator LED (AQI colour) -->
      <g class="led" transform="translate(176 156)">
        <circle class="led-halo" r="11"/>
        <circle class="led-ring" r="7" fill="none" stroke-width="1.2"/>
        <circle class="led-core" r="2.8"/>
      </g>
      <text class="led-label" x="176" y="173" text-anchor="middle" font-size="6.2" font-weight="600" letter-spacing="1.4" fill="rgba(120,134,152,0.75)" font-family="system-ui, -apple-system, sans-serif">PM2.5</text>
    </svg>`;
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------
  _esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  _toggleList() {
    const cfg = this._config || {};
    return [
      { key: 'light', label: '指示灯', id: cfg.indicator_light, iconOn: 'mdi:lightbulb', iconOff: 'mdi:lightbulb-outline' },
      { key: 'alarm', label: '提示音', id: cfg.alarm_switch, iconOn: 'mdi:volume-high', iconOff: 'mdi:volume-off' },
      { key: 'lock', label: '童锁', id: cfg.child_lock_switch, iconOn: 'mdi:lock', iconOff: 'mdi:lock-open-variant' }
    ].filter((t) => !!t.id);
  }

  _render() {
    if (!this._config) return;
    const cfg = this._config;
    const toggles = this._toggleList();
    const favEnabled = !!cfg.favorite_level;
    const filterEnabled = !!cfg.filter_life_sensor;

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
          --aqi: #94a3b8;
          --aqi-soft: rgba(148, 163, 184, 0.16);
          --air-color: #7dd3fc;
          --air-op: 0.8;
          --air-dur: 1.8s;
          background:
            radial-gradient(120% 78% at 50% 0%, rgba(56, 78, 102, 0.55) 0%, rgba(28, 36, 46, 0.88) 52%, rgba(18, 22, 28, 0.95) 100%);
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
          margin-bottom: 2px;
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
          color: #9bd8f5;
          background: linear-gradient(145deg, #2a353f, #1f272f);
          box-shadow: 3px 3px 6px rgba(0, 0, 0, 0.4), -2px -2px 4px rgba(255, 255, 255, 0.03), inset 1px 1px 2px rgba(0, 0, 0, 0.1);
          transition: color 0.3s ease, box-shadow 0.3s ease;
        }
        .icon-badge ha-icon {
          --mdc-icon-size: 22px;
          width: 22px;
          height: 22px;
          display: flex;
          align-items: center;
          justify-content: center;
          filter: drop-shadow(0 0 5px rgba(125, 211, 252, 0.25));
        }
        .is-on .icon-badge {
          color: #bae6fd;
          box-shadow: 3px 3px 6px rgba(0, 0, 0, 0.4), 0 0 16px rgba(56, 189, 248, 0.28), inset 1px 1px 2px rgba(0, 0, 0, 0.1);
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
        .card[data-status="on"] .status-dot {
          background: #38bdf8;
          box-shadow: 0 0 8px rgba(56, 189, 248, 0.85);
        }
        .status-text {
          font-size: 11.5px;
          color: rgba(255, 255, 255, 0.55);
          letter-spacing: 0.2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .pm-now {
          text-align: right;
          flex-shrink: 0;
          line-height: 1;
          transition: opacity 0.3s ease;
        }
        .pm-now-value {
          display: flex;
          justify-content: flex-end;
          align-items: baseline;
          gap: 3px;
          font-variant-numeric: tabular-nums;
        }
        .pm-value {
          font-size: 30px;
          font-weight: 700;
          letter-spacing: -0.8px;
          color: var(--aqi);
          transition: color 0.4s ease;
          text-shadow: 0 0 18px var(--aqi-soft);
        }
        .pm-unit {
          font-size: 10.5px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.45);
        }
        .pm-now-label {
          margin-top: 5px;
          font-size: 10px;
          color: rgba(255, 255, 255, 0.45);
          letter-spacing: 0.4px;
          white-space: nowrap;
        }
        .aqi-level { color: var(--aqi); font-weight: 600; }

        /* Stage / illustration */
        .stage {
          position: relative;
          align-self: center;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 2px 0;
        }
        .stage::before {
          content: "";
          position: absolute;
          left: 50%;
          top: 52%;
          width: 78%;
          aspect-ratio: 1 / 1;
          max-width: 300px;
          transform: translate(-50%, -50%);
          border-radius: 50%;
          background: radial-gradient(closest-side, var(--aqi-soft), transparent 72%);
          opacity: 0;
          transition: opacity 0.6s ease;
          pointer-events: none;
        }
        .is-on .stage::before { opacity: 1; }
        .purifier-svg {
          position: relative;
          width: min(100%, 244px);
          height: auto;
          display: block;
          overflow: visible;
          /* nudge the artwork up so the tower body (not the airflow above it) sits on the card centre */
          transform: translateY(-7.7%);
          filter: drop-shadow(0 16px 22px rgba(0, 0, 0, 0.42));
        }
        .stage-chip {
          position: absolute;
          top: 82px;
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
          background: rgba(18, 28, 38, 0.55);
          border: 1px solid rgba(140, 200, 255, 0.18);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          white-space: nowrap;
        }
        .stage-chip[hidden] { display: none; }
        .stage-chip ha-icon {
          --mdc-icon-size: 14px;
          width: 14px;
          height: 14px;
          display: flex;
        }

        /* SVG state animations */
        .airflow { opacity: 0; transition: opacity 0.5s ease; }
        .airflow path { stroke-dasharray: 10 15; }
        .is-on .airflow { opacity: var(--air-op, 0.8); }
        .is-on .airflow path { animation: paAir var(--air-dur, 1.8s) linear infinite; }
        @keyframes paAir { to { stroke-dashoffset: -50; } }

        .led-halo { fill: var(--aqi); opacity: 0; transition: opacity 0.4s ease; }
        .led-ring { stroke: rgba(150, 163, 180, 0.55); opacity: 0.6; transition: stroke 0.4s ease, opacity 0.4s ease; }
        .led-core { fill: rgba(146, 160, 178, 0.65); transition: fill 0.4s ease; }
        .is-on .led-halo { opacity: 0.26; animation: paLed 2.4s ease-in-out infinite; }
        .is-on .led-ring { stroke: var(--aqi); opacity: 1; }
        .is-on .led-core { fill: var(--aqi); }
        @keyframes paLed {
          0%, 100% { opacity: 0.16; }
          50% { opacity: 0.36; }
        }
        .svg-power { cursor: pointer; -webkit-tap-highlight-color: transparent; outline: none; }
        .svg-power:hover ellipse:nth-of-type(2) { stroke: rgba(56, 189, 248, 0.85); }
        .is-on .svg-power ellipse:nth-of-type(2) { stroke: rgba(125, 211, 252, 0.8); }
        .grille-slits line { transition: stroke 0.4s ease; }
        .is-on .grille-slits line { stroke: rgba(72, 88, 108, 0.7); }
        .led-label { transition: fill 0.4s ease; }
        .is-on .led-label { fill: rgba(150, 170, 190, 0.85); }

        /* Power + mode controls */
        .controls {
          display: flex;
          align-items: stretch;
          gap: 9px;
          margin-top: 4px;
        }
        .bottom > .controls:first-child { margin-top: 0; }
        .power-btn {
          width: 50px;
          height: 50px;
          flex-shrink: 0;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.10);
          background: linear-gradient(145deg, #2e343d, #1f242b);
          color: rgba(255, 255, 255, 0.58);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          box-shadow: 3px 3px 7px rgba(0, 0, 0, 0.38), -1px -1px 3px rgba(255, 255, 255, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.06);
          transition: color 0.25s ease, background 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease, transform 0.12s ease;
        }
        .power-btn ha-icon {
          --mdc-icon-size: 23px;
          width: 23px;
          height: 23px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .power-btn:not(:disabled):hover { color: #e0f2fe; border-color: rgba(125, 211, 252, 0.4); }
        .power-btn:not(:disabled):active { transform: scale(0.94); }
        .power-btn:disabled { opacity: 0.4; cursor: default; }
        .is-on .power-btn {
          color: #e0f2fe;
          border-color: rgba(56, 189, 248, 0.55);
          background: linear-gradient(150deg, rgba(56, 189, 248, 0.34), rgba(56, 189, 248, 0.10));
          box-shadow: 0 6px 18px -8px rgba(56, 189, 248, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.10);
        }
        .modes {
          flex: 1;
          min-width: 0;
          display: grid;
          grid-auto-flow: column;
          grid-auto-columns: minmax(0, 1fr);
          gap: 7px;
          padding: 4px;
          border-radius: 20px;
          background: rgba(255, 255, 255, 0.045);
          border: 1px solid rgba(255, 255, 255, 0.07);
        }
        .modes[hidden] { display: none; }
        .mode-btn {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 3px;
          min-height: 42px;
          padding: 5px 4px;
          border-radius: 16px;
          border: 1px solid transparent;
          background: transparent;
          color: rgba(255, 255, 255, 0.55);
          font-family: inherit;
          font-size: 11.5px;
          font-weight: 600;
          letter-spacing: 0.3px;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease, transform 0.12s ease;
        }
        .mode-btn ha-icon {
          --mdc-icon-size: 18px;
          width: 18px;
          height: 18px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .mode-btn span {
          line-height: 1.1;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100%;
        }
        .mode-btn:not(:disabled):hover { background: rgba(255, 255, 255, 0.07); color: rgba(255, 255, 255, 0.85); }
        .mode-btn:not(:disabled):active { transform: scale(0.96); }
        .mode-btn:disabled { opacity: 0.4; cursor: default; }
        .mode-btn.active {
          color: #e0f2fe;
          border-color: rgba(56, 189, 248, 0.5);
          background: linear-gradient(150deg, rgba(56, 189, 248, 0.30), rgba(56, 189, 248, 0.08));
          box-shadow: 0 6px 16px -8px rgba(56, 189, 248, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .mode-btn.active ha-icon { color: #7dd3fc; filter: drop-shadow(0 0 6px rgba(56, 189, 248, 0.45)); }
        .card:not(.is-on) .modes { opacity: 0.72; transition: opacity 0.3s ease; }

        /* Favorite fan level */
        .fav-control {
          margin-top: 10px;
          padding: 10px 14px 7px;
          border-radius: 18px;
          background: rgba(255, 255, 255, 0.045);
          border: 1px solid rgba(255, 255, 255, 0.07);
          transition: opacity 0.25s ease, border-color 0.25s ease;
        }
        .fav-control[hidden] { display: none; }
        .fav-control.disabled { opacity: 0.5; }
        .fav-control.is-inactive:not(.disabled) { opacity: 0.72; }
        .fav-control:not(.disabled):not(.is-inactive) { border-color: rgba(244, 114, 182, 0.32); }
        .fav-head {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          margin-bottom: 3px;
        }
        .fav-title {
          display: inline-flex;
          align-items: baseline;
          gap: 6px;
          min-width: 0;
          font-size: 11.5px;
          color: rgba(255, 255, 255, 0.62);
          letter-spacing: 0.4px;
        }
        .fav-hint {
          font-size: 10px;
          color: rgba(255, 255, 255, 0.36);
          letter-spacing: 0.2px;
        }
        .fav-hint:empty { display: none; }
        .fav-target {
          font-variant-numeric: tabular-nums;
          color: #fff;
          white-space: nowrap;
        }
        .fav-value {
          font-size: 21px;
          font-weight: 700;
          letter-spacing: -0.4px;
        }
        .fav-unit {
          font-size: 11px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.5);
          margin-left: 2px;
        }
        .fav-row {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .fav-btn {
          width: 32px;
          height: 32px;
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
        .fav-btn ha-icon {
          --mdc-icon-size: 17px;
          width: 17px;
          height: 17px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .fav-btn:not(:disabled):hover {
          color: #fbcfe8;
          border-color: rgba(244, 114, 182, 0.45);
          box-shadow: 0 0 12px rgba(244, 114, 182, 0.18);
        }
        .fav-btn:not(:disabled):active { transform: scale(0.93); }
        .fav-btn:disabled { opacity: 0.35; cursor: default; }

        input.fav-slider {
          -webkit-appearance: none;
          appearance: none;
          flex: 1;
          min-width: 0;
          height: 24px;
          margin: 0 2px;
          background: transparent;
          cursor: pointer;
          --fill: 0%;
        }
        input.fav-slider:disabled { cursor: default; opacity: 0.45; }
        input.fav-slider::-webkit-slider-runnable-track {
          height: 8px;
          border-radius: 999px;
          background: linear-gradient(90deg, #38bdf8 0%, #f472b6 var(--fill), rgba(255, 255, 255, 0.12) var(--fill), rgba(255, 255, 255, 0.12) 100%);
        }
        input.fav-slider::-webkit-slider-thumb {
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
        input.fav-slider::-webkit-slider-thumb:active { cursor: grabbing; }
        input.fav-slider::-moz-range-track {
          height: 8px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.12);
        }
        input.fav-slider::-moz-range-progress {
          height: 8px;
          border-radius: 999px;
          background: linear-gradient(90deg, #38bdf8, #f472b6);
        }
        input.fav-slider::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          border: none;
          background: radial-gradient(circle at 35% 30%, #ffffff, #dfe4ea 60%, #b9c1cb);
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5), 0 0 0 3px rgba(255, 255, 255, 0.08);
        }
        .fav-scale {
          display: flex;
          justify-content: space-between;
          margin: -1px 40px 0;
          font-size: 10px;
          color: rgba(255, 255, 255, 0.32);
          font-variant-numeric: tabular-nums;
        }

        /* Quick toggles */
        .toggles {
          display: grid;
          gap: 8px;
          margin-top: 10px;
        }
        .toggles[hidden] { display: none; }
        .toggle-tile {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 9px 4px;
          border-radius: 16px;
          border: 1px solid rgba(255, 255, 255, 0.07);
          background: rgba(255, 255, 255, 0.04);
          color: rgba(255, 255, 255, 0.55);
          font-family: inherit;
          font-size: 11.5px;
          font-weight: 600;
          letter-spacing: 0.2px;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease, transform 0.12s ease;
        }
        .toggle-tile ha-icon {
          --mdc-icon-size: 17px;
          width: 17px;
          height: 17px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .toggle-tile:not(:disabled):hover { background: rgba(255, 255, 255, 0.075); color: rgba(255, 255, 255, 0.85); }
        .toggle-tile:not(:disabled):active { transform: scale(0.96); }
        .toggle-tile:disabled { opacity: 0.4; cursor: default; }
        .toggle-tile.on {
          color: #bae6fd;
          border-color: rgba(56, 189, 248, 0.45);
          background: linear-gradient(150deg, rgba(56, 189, 248, 0.24), rgba(56, 189, 248, 0.06));
          box-shadow: 0 5px 14px -8px rgba(56, 189, 248, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .toggle-tile.on ha-icon { color: #7dd3fc; }

        /* Filter life */
        .filter {
          margin-top: 11px;
          padding: 10px 14px 11px;
          border-radius: 18px;
          background: rgba(255, 255, 255, 0.035);
          border: 1px solid rgba(255, 255, 255, 0.06);
        }
        .filter[hidden] { display: none; }
        .filter-head {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          margin-bottom: 7px;
          font-size: 11.5px;
          letter-spacing: 0.3px;
        }
        .filter-title { color: rgba(255, 255, 255, 0.55); }
        .filter-meta {
          display: inline-flex;
          align-items: baseline;
          gap: 8px;
          font-variant-numeric: tabular-nums;
        }
        .filter-used { font-size: 10px; color: rgba(255, 255, 255, 0.36); }
        .filter-used:empty { display: none; }
        .filter-value { font-size: 12.5px; font-weight: 700; color: var(--filter-color, #34d399); }
        .filter-bar {
          height: 6px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.09);
          overflow: hidden;
        }
        .filter-fill {
          height: 100%;
          width: 0%;
          border-radius: 999px;
          background: linear-gradient(90deg, #0ea5e9, var(--filter-color, #34d399));
          transition: width 0.5s ease, background 0.5s ease;
        }
        .card.is-offline .stage,
        .card.is-offline .controls,
        .card.is-offline .fav-control,
        .card.is-offline .toggles { opacity: 0.5; }

        .power-btn:focus-visible,
        .mode-btn:focus-visible,
        .fav-btn:focus-visible,
        .fav-slider:focus-visible,
        .toggle-tile:focus-visible,
        .svg-power:focus-visible {
          outline: 2px solid rgba(125, 211, 252, 0.7);
          outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          .is-on .airflow path,
          .is-on .led-halo {
            animation: none;
          }
          .is-on .led-halo { opacity: 0.28; }
        }
      </style>
      <div class="card" data-status="off">
        <div class="header">
          <div class="identity">
            <div class="icon-badge"><ha-icon icon="mdi:air-purifier"></ha-icon></div>
            <div class="title-block">
              <div class="name"></div>
              <div class="status-line"><span class="status-dot"></span><span class="status-text">--</span></div>
            </div>
          </div>
          <div class="pm-now">
            <div class="pm-now-value"><span class="pm-value">--</span><span class="pm-unit">μg/m³</span></div>
            <div class="pm-now-label"><span class="aqi-level">PM2.5</span></div>
          </div>
        </div>

        <div class="stage">
          ${this._purifierSvg()}
        </div>
        <div class="stage-chip" hidden><ha-icon icon="mdi:thermometer"></ha-icon><span class="env-text"></span></div>

        <div class="bottom">
        <div class="controls">
          <button class="power-btn" type="button" aria-label="电源"><ha-icon icon="mdi:power"></ha-icon></button>
          <div class="modes" role="group" aria-label="模式" hidden></div>
        </div>

        <div class="fav-control"${favEnabled ? '' : ' hidden'}>
          <div class="fav-head">
            <span class="fav-title">最爱挡风速<span class="fav-hint"></span></span>
            <span class="fav-target"><span class="fav-value">--</span><span class="fav-unit">挡</span></span>
          </div>
          <div class="fav-row">
            <button class="fav-btn" data-dir="-1" type="button" aria-label="降低风速"><ha-icon icon="mdi:minus"></ha-icon></button>
            <input class="fav-slider" type="range" min="0" max="10" step="1" value="1" aria-label="最爱挡风速">
            <button class="fav-btn" data-dir="1" type="button" aria-label="提高风速"><ha-icon icon="mdi:plus"></ha-icon></button>
          </div>
          <div class="fav-scale"><span class="scale-min"></span><span class="scale-max"></span></div>
        </div>

        <div class="toggles"${toggles.length ? ` style="grid-template-columns: repeat(${toggles.length}, minmax(0, 1fr))"` : ' hidden'}>
          ${toggles.map((t) => `
            <button class="toggle-tile" data-key="${t.key}" type="button" aria-pressed="false">
              <ha-icon icon="${t.iconOff}"></ha-icon><span>${this._esc(t.label)}</span>
            </button>`).join('')}
        </div>

        <div class="filter"${filterEnabled ? '' : ' hidden'}>
          <div class="filter-head">
            <span class="filter-title">滤芯寿命</span>
            <span class="filter-meta"><span class="filter-used"></span><span class="filter-value">--</span></span>
          </div>
          <div class="filter-bar"><div class="filter-fill"></div></div>
        </div>
        </div>
      </div>`;

    this._rendered = true;
    const root = this.shadowRoot;
    const toggleRefs = {};
    for (const t of toggles) {
      const el = root.querySelector(`.toggle-tile[data-key="${t.key}"]`);
      toggleRefs[t.key] = {
        root: el,
        icon: el?.querySelector('ha-icon'),
        label: el?.querySelector('span'),
        meta: t
      };
    }
    this._refs = {
      card: root.querySelector('.card'),
      name: root.querySelector('.name'),
      statusText: root.querySelector('.status-text'),
      pmValue: root.querySelector('.pm-value'),
      pmUnit: root.querySelector('.pm-unit'),
      aqiLevel: root.querySelector('.aqi-level'),
      stageChip: root.querySelector('.stage-chip'),
      envText: root.querySelector('.env-text'),
      powerBtn: root.querySelector('.power-btn'),
      modes: root.querySelector('.modes'),
      modeBtns: [],
      favControl: root.querySelector('.fav-control'),
      favHint: root.querySelector('.fav-hint'),
      favValue: root.querySelector('.fav-value'),
      favBtns: Array.from(root.querySelectorAll('.fav-btn')),
      favSlider: root.querySelector('.fav-slider'),
      favScaleMin: root.querySelector('.scale-min'),
      favScaleMax: root.querySelector('.scale-max'),
      toggles: toggleRefs,
      filter: root.querySelector('.filter'),
      filterFill: root.querySelector('.filter-fill'),
      filterValue: root.querySelector('.filter-value'),
      filterUsed: root.querySelector('.filter-used')
    };
    this._modesSig = null;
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

  _fmtNum(v) {
    if (!Number.isFinite(v)) return '--';
    return Number.isInteger(v) ? String(v) : String(parseFloat(v.toFixed(1)));
  }

  _pendingActive(p) {
    return !!p && Date.now() - p.ts < 1500;
  }

  _scheduleRefresh() {
    if (this._refreshTimer) clearTimeout(this._refreshTimer);
    this._refreshTimer = setTimeout(() => {
      this._refreshTimer = null;
      this._update();
    }, 1600);
  }

  _isFanDomain(state) {
    const id = this._config?.fan_entity;
    return !!id && id.startsWith('fan.') && !!state;
  }

  // Power entity: fan.* handles its own power, otherwise fall back to power_switch
  _powerInfo() {
    const cfg = this._config || {};
    const fanId = cfg.fan_entity;
    const swId = cfg.power_switch;
    const id = fanId && fanId.startsWith('fan.') ? fanId : swId;
    const state = this._state(id);
    const usable = this._isUsable(state);
    let on = usable && state.state === 'on';
    if (this._pendingActive(this._pendingPower)) on = this._pendingPower.value;
    return { id, domain: id ? id.split('.')[0] : '', state, usable, on };
  }

  _modeEntity() {
    const cfg = this._config || {};
    const fanId = cfg.fan_entity;
    if (fanId && (fanId.startsWith('fan.') || fanId.startsWith('select.'))) {
      return { id: fanId, domain: fanId.split('.')[0] };
    }
    return null;
  }

  _modeKey(raw) {
    const s = String(raw ?? '').trim().toLowerCase();
    for (const key of Object.keys(PA_MODE_ALIASES)) {
      if (PA_MODE_ALIASES[key].includes(s)) return key;
    }
    return s;
  }

  _modeMeta(raw) {
    const key = this._modeKey(raw);
    return PA_MODE_META[key] || { label: String(raw ?? '').trim() || '模式', icon: 'mdi:fan' };
  }

  _modesInfo() {
    const ent = this._modeEntity();
    if (!ent) return { domain: '', id: null, modes: [], current: null, usable: false };
    const state = this._state(ent.id);
    const usable = this._isUsable(state);
    const a = state?.attributes || {};
    let modes = [];
    let current = null;
    if (ent.domain === 'fan') {
      modes = Array.isArray(a.preset_modes) ? a.preset_modes.filter((m) => m !== null && m !== undefined && String(m).trim() !== '') : [];
      current = usable && a.preset_mode !== undefined && a.preset_mode !== null ? String(a.preset_mode) : null;
    } else if (ent.domain === 'select') {
      modes = Array.isArray(a.options) ? a.options.slice() : [];
      current = usable ? String(state.state) : null;
    }
    if (this._pendingActive(this._pendingMode) && modes.includes(this._pendingMode.value)) {
      current = this._pendingMode.value;
    }
    return { domain: ent.domain, id: ent.id, modes, current, usable };
  }

  _favInfo() {
    const id = this._config?.favorite_level;
    const state = this._state(id);
    const usable = this._isUsable(state);
    const a = state?.attributes || {};
    const min = this._num(a.min, 0);
    let max = this._num(a.max, 10);
    const step = this._num(a.step, 1) > 0 ? this._num(a.step, 1) : 1;
    if (max <= min) max = min + step * 10;
    let value = usable ? parseFloat(state.state) : null;
    if (!Number.isFinite(value)) value = null;
    if (this._pendingActive(this._pendingFav)) value = this._pendingFav.value;
    return { id, state, usable, min, max, step, value };
  }

  _sanitizeFav(raw, info) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return null;
    const clamped = Math.min(info.max, Math.max(info.min, n));
    const steps = Math.round((clamped - info.min) / info.step);
    return Math.min(info.max, Number((info.min + steps * info.step).toFixed(2)));
  }

  _pmLevel(value) {
    if (!Number.isFinite(value)) return null;
    return PA_AQI_LEVELS.find((l) => value <= l.max) || null;
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------
  _callPower(on, modeRaw) {
    const p = this._powerInfo();
    if (!p.id || !this._hass) return;
    if (p.domain === 'fan') {
      const payload = { entity_id: p.id };
      if (on && modeRaw) payload.preset_mode = modeRaw;
      this._hass.callService('fan', on ? 'turn_on' : 'turn_off', payload);
    } else if (p.domain === 'switch') {
      this._hass.callService('switch', on ? 'turn_on' : 'turn_off', { entity_id: p.id });
    } else {
      this._hass.callService('homeassistant', on ? 'turn_on' : 'turn_off', { entity_id: p.id });
    }
  }

  _togglePower() {
    const p = this._powerInfo();
    if (!p.id || !p.usable || !this._hass) return;
    const next = !p.on;
    this._pendingPower = { value: next, ts: Date.now() };
    this._callPower(next);
    this._scheduleRefresh();
    this._update();
  }

  _favoriteRawMode(modes) {
    return modes.find((m) => this._modeKey(m) === 'favorite') || null;
  }

  _setMode(raw, opts = {}) {
    const modesInfo = this._modesInfo();
    if (!modesInfo.id || !modesInfo.usable || !modesInfo.modes.includes(raw)) return;
    if (!this._hass) return;
    const p = this._powerInfo();
    const wasOff = !p.on;

    if (modesInfo.domain === 'fan') {
      if (wasOff) {
        this._pendingPower = { value: true, ts: Date.now() };
        this._callPower(true, raw);
      } else {
        this._hass.callService('fan', 'set_preset_mode', { entity_id: modesInfo.id, preset_mode: raw });
      }
    } else {
      // select.* entity: power it on through the switch first, then select the option
      if (wasOff && p.id && p.usable) {
        this._pendingPower = { value: true, ts: Date.now() };
        this._callPower(true);
      }
      this._hass.callService('select', 'select_option', { entity_id: modesInfo.id, option: raw });
    }

    if (!opts.keepPending) {
      this._pendingMode = { value: raw, ts: Date.now() };
      this._scheduleRefresh();
    }
    this._update();
  }

  _setFavLevel(raw) {
    const info = this._favInfo();
    if (!info.id || !info.usable || !this._hass) return;
    const v = this._sanitizeFav(raw, info);
    if (v === null) return;
    this._pendingFav = { value: v, ts: Date.now() };

    // Adjusting the favorite level implies running in Favorite mode:
    // power the purifier on and switch to the favorite preset when needed.
    const modesInfo = this._modesInfo();
    const favRaw = this._favoriteRawMode(modesInfo.modes);
    if (favRaw && modesInfo.usable) {
      const p = this._powerInfo();
      if (modesInfo.domain === 'fan') {
        if (!p.on) {
          this._pendingPower = { value: true, ts: Date.now() };
          this._callPower(true, favRaw);
        } else if (modesInfo.current !== favRaw) {
          this._hass.callService('fan', 'set_preset_mode', { entity_id: modesInfo.id, preset_mode: favRaw });
        }
      } else {
        if (!p.on && p.id && p.usable) {
          this._pendingPower = { value: true, ts: Date.now() };
          this._callPower(true);
        }
        if (modesInfo.current !== favRaw) {
          this._hass.callService('select', 'select_option', { entity_id: modesInfo.id, option: favRaw });
        }
      }
      if (modesInfo.current !== favRaw) {
        this._pendingMode = { value: favRaw, ts: Date.now() };
      }
    }

    const domain = info.id.split('.')[0];
    this._hass.callService(domain === 'input_number' ? 'input_number' : 'number', 'set_value', { entity_id: info.id, value: v });
    this._scheduleRefresh();
    this._update();
  }

  _stepFav(dir) {
    const info = this._favInfo();
    if (!info.id || !info.usable) return;
    const base = Number.isFinite(info.value) ? info.value : info.min;
    this._setFavLevel(base + dir * info.step);
  }

  _previewFav(raw) {
    if (!this._rendered || !this._refs) return;
    const info = this._favInfo();
    const v = this._sanitizeFav(raw, info);
    if (v === null) return;
    const refs = this._refs;
    if (refs.favValue) refs.favValue.textContent = this._fmtNum(v);
    const slider = refs.favSlider;
    if (slider) {
      const fill = Math.max(0, Math.min(1, (v - info.min) / (info.max - info.min))) * 100;
      slider.style.setProperty('--fill', `${fill.toFixed(1)}%`);
    }
  }

  _toggleTile(key) {
    const tile = this._toggleList().find((t) => t.key === key);
    if (!tile || !this._hass) return;
    const state = this._state(tile.id);
    if (!this._isUsable(state)) return;
    const domain = tile.id.split('.')[0];
    if (domain === 'light') {
      this._hass.callService('light', 'toggle', { entity_id: tile.id });
    } else if (domain === 'switch') {
      this._hass.callService('switch', 'toggle', { entity_id: tile.id });
    } else {
      this._hass.callService('homeassistant', 'toggle', { entity_id: tile.id });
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
    const setAttr = (el, name, value) => {
      if (el && el.getAttribute(name) !== value) el.setAttribute(name, value);
    };

    // Power / mode entities
    const modesInfo = this._modesInfo();
    const p = this._powerInfo();
    const configured = !!p.id && p.usable;
    const offline = !!p.id && !!p.state && !p.usable;
    const on = configured && p.on;
    const favInfo = this._favInfo();
    const favMode = modesInfo.modes.length ? this._modeKey(modesInfo.current) === 'favorite' : false;
    const favActive = modesInfo.modes.length ? favMode : on;

    card.classList.toggle('is-on', on);
    card.classList.toggle('is-offline', offline);
    const statusKey = offline ? 'offline' : (on ? 'on' : (p.id ? 'off' : 'none'));
    if (card.dataset.status !== statusKey) card.dataset.status = statusKey;

    // PM2.5 and AQI level
    const pmState = this._state(cfg.pm25_sensor);
    const pm = this._isUsable(pmState) ? parseFloat(pmState.state) : NaN;
    const hasPm = Number.isFinite(pm);
    const level = this._pmLevel(pm);
    if (hasPm) {
      setText(refs.pmValue, this._fmtNum(pm));
      const unit = pmState?.attributes?.unit_of_measurement || 'μg/m³';
      setText(refs.pmUnit, unit);
      setText(refs.aqiLevel, `PM2.5 · ${level ? level.label : '--'}`);
    } else {
      setText(refs.pmValue, '--');
      setText(refs.pmUnit, 'μg/m³');
      setText(refs.aqiLevel, cfg.pm25_sensor ? 'PM2.5 · 暂无' : 'PM2.5');
    }
    const aqiColor = level ? level.color : '#94a3b8';
    const aqiSoft = level ? level.soft : 'rgba(148, 163, 184, 0.16)';
    const style = card.style;
    if (style.getPropertyValue('--aqi') !== aqiColor) style.setProperty('--aqi', aqiColor);
    if (style.getPropertyValue('--aqi-soft') !== aqiSoft) style.setProperty('--aqi-soft', aqiSoft);
    if (refs.pmValue) refs.pmValue.style.opacity = hasPm || !cfg.pm25_sensor ? '1' : '0.55';

    // Status line
    let statusText = '未配置';
    if (offline) statusText = '设备离线';
    else if (configured) {
      if (!on) statusText = '已关机';
      else {
        const modeRaw = modesInfo.current;
        let meta = modeRaw !== null ? this._modeMeta(modeRaw) : null;
        let text = '运行中';
        if (meta) {
          if (this._modeKey(modeRaw) === 'favorite' && favInfo.usable && Number.isFinite(favInfo.value) && favInfo.value > 0) {
            text = `运行中 · 最爱 ${this._fmtNum(favInfo.value)} 挡`;
          } else {
            text = `运行中 · ${meta.label}`;
          }
        }
        statusText = text;
      }
    }
    setText(refs.name, cfg.name || '空气净化器2');
    setText(refs.statusText, statusText);

    // Environment chip (temperature + humidity)
    const tempState = this._state(cfg.temperature_sensor);
    const humState = this._state(cfg.humidity_sensor);
    const temp = this._isUsable(tempState) ? parseFloat(tempState.state) : NaN;
    const hum = this._isUsable(humState) ? parseFloat(humState.state) : NaN;
    const envParts = [];
    if (Number.isFinite(temp)) envParts.push(`${this._fmtNum(temp)}${tempState?.attributes?.unit_of_measurement || '°C'}`);
    if (Number.isFinite(hum)) envParts.push(`${this._fmtNum(hum)}${humState?.attributes?.unit_of_measurement || '%'}`);
    if (refs.stageChip) {
      const showEnv = envParts.length > 0;
      if (refs.stageChip.hidden === showEnv) refs.stageChip.hidden = !showEnv;
      setText(refs.envText, envParts.join('  ·  '));
    }

    // Airflow speed / strength: stronger while running, calm in Sleep mode, scales with
    // the favorite level (1..10) when in Favorite mode
    let airDur = '1.8s';
    let airOp = '0.8';
    if (on) {
      if (favMode && favInfo.usable && Number.isFinite(favInfo.value) && favInfo.value > 0) {
        const ratio = Math.max(0, Math.min(1, (favInfo.value - favInfo.min) / (favInfo.max - favInfo.min || 1)));
        airDur = `${(2.4 - ratio * 1.8).toFixed(2)}s`;
        airOp = (0.45 + ratio * 0.5).toFixed(2);
      } else if (this._modeKey(modesInfo.current) === 'sleep') {
        airDur = '3.2s';
        airOp = '0.38';
      }
      if (style.getPropertyValue('--air-dur') !== airDur) style.setProperty('--air-dur', airDur);
      if (style.getPropertyValue('--air-op') !== airOp) style.setProperty('--air-op', airOp);
    }

    // Power button
    const powerUsable = configured;
    if (refs.powerBtn) {
      if (refs.powerBtn.disabled !== !powerUsable) refs.powerBtn.disabled = !powerUsable;
      setAttr(refs.powerBtn, 'aria-pressed', on ? 'true' : 'false');
      const label = on ? '关闭电源' : '开启电源';
      setAttr(refs.powerBtn, 'aria-label', label);
      if (refs.powerBtn.title !== label) refs.powerBtn.title = label;
    }

    // Mode buttons (built lazily from the entity's preset list)
    const modeSig = `${modesInfo.domain}::${modesInfo.usable}::${modesInfo.modes.join('|')}`;
    if (this._modesSig !== modeSig) {
      this._modesSig = modeSig;
      const wrap = refs.modes;
      if (!wrap) {
        refs.modeBtns = [];
      } else if (!modesInfo.modes.length) {
        wrap.innerHTML = '';
        wrap.hidden = true;
        refs.modeBtns = [];
      } else {
        wrap.hidden = false;
        wrap.innerHTML = modesInfo.modes.map((raw) => {
          const meta = this._modeMeta(raw);
          return `<button class="mode-btn" data-mode="${this._esc(raw)}" type="button" aria-pressed="false"><ha-icon icon="${meta.icon}"></ha-icon><span>${this._esc(meta.label)}</span></button>`;
        }).join('');
        refs.modeBtns = Array.from(wrap.querySelectorAll('.mode-btn'));
      }
    }
    for (const btn of refs.modeBtns || []) {
      const active = modesInfo.usable && modesInfo.current !== null && btn.dataset.mode === modesInfo.current;
      const cls = btn.classList.contains('active');
      if (cls !== active) btn.classList.toggle('active', active);
      setAttr(btn, 'aria-pressed', active ? 'true' : 'false');
      const disabled = !modesInfo.usable;
      if (btn.disabled !== disabled) btn.disabled = disabled;
    }

    // Favorite level
    const favConfigured = !!cfg.favorite_level;
    const favUsable = favConfigured && favInfo.usable;
    if (refs.favControl) {
      if (refs.favControl.hidden === favConfigured) refs.favControl.hidden = !favConfigured;
      const inactive = favUsable && !favActive;
      if (refs.favControl.classList.contains('is-inactive') !== inactive) refs.favControl.classList.toggle('is-inactive', inactive);
      if (refs.favControl.classList.contains('disabled') !== (favConfigured && !favUsable)) {
        refs.favControl.classList.toggle('disabled', favConfigured && !favUsable);
      }
    }
    if (favConfigured) {
      setText(refs.favHint, favUsable && !favActive ? '调节时切到最爱模式' : '');
      setText(refs.favValue, Number.isFinite(favInfo.value) ? this._fmtNum(favInfo.value) : '--');
      const slider = refs.favSlider;
      if (slider) {
        const minStr = String(favInfo.min);
        const maxStr = String(favInfo.max);
        const stepStr = String(favInfo.step);
        if (slider.min !== minStr) slider.min = minStr;
        if (slider.max !== maxStr) slider.max = maxStr;
        if (slider.step !== stepStr) slider.step = stepStr;
        if (slider.disabled !== !favUsable) slider.disabled = !favUsable;
        if (!this._draggingFav) {
          const fallback = favInfo.min;
          const val = Number.isFinite(favInfo.value) ? favInfo.value : fallback;
          const valueStr = String(val);
          if (slider.value !== valueStr) slider.value = valueStr;
          const fill = Math.max(0, Math.min(1, (val - favInfo.min) / (favInfo.max - favInfo.min || 1))) * 100;
          const fillStr = `${fill.toFixed(1)}%`;
          if (slider.style.getPropertyValue('--fill') !== fillStr) slider.style.setProperty('--fill', fillStr);
        }
      }
      for (const btn of refs.favBtns || []) {
        if (btn.disabled !== !favUsable) btn.disabled = !favUsable;
      }
      setText(refs.favScaleMin, `${this._fmtNum(favInfo.min)}`);
      setText(refs.favScaleMax, `${this._fmtNum(favInfo.max)}`);
    }

    // Quick toggles
    for (const t of this._toggleList()) {
      const tr = refs.toggles?.[t.key];
      if (!tr?.root) continue;
      const st = this._state(t.id);
      const usable = this._isUsable(st);
      const tileOn = usable && st.state === 'on';
      if (tr.root.classList.contains('on') !== tileOn) tr.root.classList.toggle('on', tileOn);
      if (tr.root.disabled !== !usable) tr.root.disabled = !usable;
      setAttr(tr.root, 'aria-pressed', tileOn ? 'true' : 'false');
      const icon = tileOn ? t.iconOn : t.iconOff;
      if (tr.icon && tr.icon.getAttribute('icon') !== icon) tr.icon.setAttribute('icon', icon);
      const hint = usable ? (tileOn ? '点击关闭' : '点击开启') : (st ? '实体离线' : '实体未找到');
      if (tr.root.title !== hint) tr.root.title = hint;
    }

    // Filter life
    if (cfg.filter_life_sensor) {
      const lifeState = this._state(cfg.filter_life_sensor);
      const life = this._isUsable(lifeState) ? parseFloat(lifeState.state) : NaN;
      const hasLife = Number.isFinite(life);
      const pct = hasLife ? Math.max(0, Math.min(100, life)) : 0;
      setText(refs.filterValue, hasLife ? `${this._fmtNum(pct)}%` : '--');
      if (refs.filterFill) {
        const w = `${pct.toFixed(1)}%`;
        if (refs.filterFill.style.width !== w) refs.filterFill.style.width = w;
      }
      const color = !hasLife ? '#94a3b8' : (pct >= 50 ? '#34d399' : (pct >= 20 ? '#fbbf24' : '#f87171'));
      if (refs.filter && refs.filter.style.getPropertyValue('--filter-color') !== color) {
        refs.filter.style.setProperty('--filter-color', color);
      }
      const usedState = this._state(cfg.filter_used_sensor);
      const used = this._isUsable(usedState) ? parseFloat(usedState.state) : NaN;
      const usedUnitRaw = String(usedState?.attributes?.unit_of_measurement || 'h').trim().toLowerCase();
      const usedUnit = ({ hours: 'h', hour: 'h', h: 'h', minutes: 'min', minute: 'min', days: 'd', day: 'd' })[usedUnitRaw] || usedState?.attributes?.unit_of_measurement || 'h';
      setText(refs.filterUsed, Number.isFinite(used) ? `已用 ${this._fmtNum(used)} ${usedUnit}` : '');
    }
  }
}

customElements.define('prism-airpurifier', PrismAirPurifierCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'prism-airpurifier',
  name: 'Prism Air Purifier',
  preview: true,
  description: 'Xiaomi Mi Air Purifier 2 style card with box-shaped artwork, PM2.5 AQI colour, power / mode control, favorite fan level, quick toggles and filter life'
});
