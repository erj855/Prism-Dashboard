/**
 * Prism 小米扫地机器人卡片（Xiaomi / Mijia robot vacuum, rockrobo.vacuum.v1）
 *
 * 白色圆形机身（顶部俯视 + 机身厚度）：激光测距传感器（LDS）塔、两颗实体按键
 * （开关键 / 回充键）与环形指示灯、尘盒盖缝线、前部碰撞缓冲条与超声波传感器窗口。
 * 插画随实时状态变化：清扫时雷达扫描光束旋转 + 环形灯青色；回充中紫色呼吸；充电中
 * 琥珀呼吸；已回充绿色常亮；已暂停琥珀常亮；故障红色闪烁；离线整体变暗。
 * 插画里的开关键 / 回充键可直接点击。
 *
 * 配置项（默认值即该 HA 实例里的实体）：
 *   entity               - 扫地机 vacuum 实体（vacuum.sao_di_ji_qi_ren）
 *   name                 - 卡片标题（留空取实体名称，默认「扫地机器人」）
 *   battery_entity       - 电池电量（%）
 *   last_area_entity     - 上次清扫面积（m²）
 *   last_duration_entity - 上次清扫时长（s）
 *   total_count_entity   - 清扫次数
 *   total_area_entity    - 累计清扫面积（m²）
 *   total_duration_entity- 累计清扫时长（s）
 *   main_brush_entity    - 主刷剩余寿命（%）
 *   side_brush_entity    - 边刷剩余寿命（%）
 *   filter_entity        - 滤网剩余寿命（%）
 *   sensor_dirty_entity  - 传感器剩余寿命（%）
 *   map_camera           - 地图摄像头（可选，实时地图嵌入卡片：宽卡片在右侧、窄卡片
 *                          自动换行到下方，每 10 秒刷新；头部地图按钮也保留）
 *
 * 布局：卡片宽 ≥ 约 700px 时「左控制区 + 右地图」横向并排；更窄时地图换行到下方。
 * 地图图片取摄像头实体的 entity_picture（含 access_token），每 10 秒带时间戳刷新。
 *
 * 交互：主按钮开始 / 暂停 / 继续，回充按钮 return_to_base，定位按钮 locate；
 * 点击吸力档位调用 vacuum.set_fan_speed；点击统计磁贴 / 耗材 / 累计 / 电池打开
 * 对应实体的 more-info；点击机器人本体打开扫地机的 more-info。
 */

const PXV_ACCENT = '#a78bfa';
const PXV_CIRC = 113.1; // 2 * PI * 18
const PXV_DEFAULT_FANS = ['Silent', 'Standard', 'Medium', 'Turbo'];
const PXV_FAN_LABELS = {
  silent: '静音', quiet: '安静', standard: '标准', medium: '中', normal: '标准',
  turbo: '强劲', max: '最大', strong: '强力', gentle: '轻柔', off: '关闭', auto: '自动'
};
const PXV_STATS = [
  { key: 'last_area', icon: 'mdi:vector-square', label: '上次面积', color: '#38bdf8' },
  { key: 'last_duration', icon: 'mdi:timer-outline', label: '上次时长', color: '#a78bfa' },
  { key: 'total_count', icon: 'mdi:counter', label: '清扫次数', color: '#34d399' }
];
const PXV_PARTS = [
  { key: 'main_brush', icon: 'mdi:brush', label: '主刷' },
  { key: 'side_brush', icon: 'mdi:fan', label: '边刷' },
  { key: 'filter', icon: 'mdi:air-filter', label: '滤网' },
  { key: 'sensor_dirty', icon: 'mdi:radar', label: '传感' }
];
const PXV_TOTALS = [
  { key: 'total_area', icon: 'mdi:ruler-square', label: '累计面积' },
  { key: 'total_duration', icon: 'mdi:clock-outline', label: '累计时长' }
];

const pxvEsc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

class PrismXiaomiVacuumCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._config = null;
    this._rendered = false;
    this._pending = { state: null, fan: null };
    this._refreshTimer = null;
    this._mapTimer = null;
    this._mapUsable = null;
    this._fanSig = '';

    this.shadowRoot.addEventListener('click', (e) => {
      const act = e.target.closest?.('[data-act]');
      if (act) {
        this._act(act.dataset.act);
        return;
      }
      const fan = e.target.closest?.('[data-fan]');
      if (fan) {
        this._setFan(fan.dataset.fan);
        return;
      }
      const info = e.target.closest?.('[data-more-info]');
      if (info) this._openMoreInfo(info.dataset.moreInfo);
    });
  }

  static getStubConfig() {
    return {
      name: '',
      entity: 'vacuum.sao_di_ji_qi_ren',
      battery_entity: 'sensor.ban_gong_shi_sao_di_ji_qi_ren_battery',
      last_area_entity: 'sensor.sao_di_ji_qi_ren_last_clean_area',
      last_duration_entity: 'sensor.sao_di_ji_qi_ren_last_clean_duration',
      total_count_entity: 'sensor.sao_di_ji_qi_ren_total_clean_count',
      total_area_entity: 'sensor.sao_di_ji_qi_ren_total_clean_area',
      total_duration_entity: 'sensor.sao_di_ji_qi_ren_total_duration',
      main_brush_entity: 'sensor.template_vacuum_mainbrush',
      side_brush_entity: 'sensor.template_vacuum_sidebrush',
      filter_entity: 'sensor.template_vacuum_filter',
      sensor_dirty_entity: 'sensor.template_vacuum_sensors',
      map_camera: 'camera.xiaomi_cloud_map_extractor'
    };
  }

  static getConfigForm() {
    const sensorSel = { entity: { domain: ['sensor'] } };
    return {
      schema: [
        { name: 'name', label: '卡片名称（留空读取扫地机实体名称）', selector: { text: {} } },
        { name: 'entity', label: '扫地机实体（vacuum）', selector: { entity: { domain: ['vacuum'] } } },
        { name: 'map_camera', label: '地图摄像头（可选，实时地图嵌入卡片右侧，每 10 秒刷新）', selector: { entity: { domain: ['camera', 'image'] } } },
        {
          type: 'expandable',
          name: '',
          title: '电池与清扫统计',
          schema: [
            { name: 'battery_entity', label: '电池电量（%）', selector: sensorSel },
            { name: 'last_area_entity', label: '上次清扫面积（m²）', selector: sensorSel },
            { name: 'last_duration_entity', label: '上次清扫时长（秒）', selector: sensorSel },
            { name: 'total_count_entity', label: '清扫次数', selector: sensorSel },
            { name: 'total_area_entity', label: '累计清扫面积（m²）', selector: sensorSel },
            { name: 'total_duration_entity', label: '累计清扫时长（秒）', selector: sensorSel }
          ]
        },
        {
          type: 'expandable',
          name: '',
          title: '耗材寿命（百分比传感器）',
          schema: [
            { name: 'main_brush_entity', label: '主刷剩余寿命（%）', selector: sensorSel },
            { name: 'side_brush_entity', label: '边刷剩余寿命（%）', selector: sensorSel },
            { name: 'filter_entity', label: '滤网剩余寿命（%）', selector: sensorSel },
            { name: 'sensor_dirty_entity', label: '传感器剩余寿命（%）', selector: sensorSel }
          ]
        }
      ]
    };
  }

  setConfig(config) {
    if (!config) throw new Error('Invalid configuration');
    this._config = { ...config };
    this._pending = { state: null, fan: null };
    this._autoName = '';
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
    if (!this._mapTimer) {
      this._mapTimer = setInterval(() => this._refreshMap(), 10000);
    }
    this._refreshMap();
  }

  disconnectedCallback() {
    if (this._refreshTimer) {
      clearTimeout(this._refreshTimer);
      this._refreshTimer = null;
    }
    if (this._mapTimer) {
      clearInterval(this._mapTimer);
      this._mapTimer = null;
    }
  }

  getCardSize() {
    return 10;
  }

  // ---------------------------------------------------------------------------
  // 插画：白色圆形扫地机器人（顶部俯视 + 机身厚度）
  // ---------------------------------------------------------------------------
  _vacSvg(entityId) {
    const info = entityId ? ` data-more-info="${pxvEsc(entityId)}"` : '';
    return `
    <svg class="vac-svg" viewBox="0 0 420 292" role="img" aria-label="小米扫地机器人"${info}>
      <defs>
        <radialGradient id="pxv-body" cx="36%" cy="26%" r="82%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="42%" stop-color="#f4f6f9"/>
          <stop offset="78%" stop-color="#e3e8ef"/>
          <stop offset="100%" stop-color="#ccd4e0"/>
        </radialGradient>
        <linearGradient id="pxv-side" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#d6dde7"/>
          <stop offset="55%" stop-color="#a8b3c3"/>
          <stop offset="100%" stop-color="#7c8799"/>
        </linearGradient>
        <radialGradient id="pxv-metal" cx="40%" cy="32%" r="80%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="52%" stop-color="#cdd6e0"/>
          <stop offset="100%" stop-color="#8b97a8"/>
        </radialGradient>
        <radialGradient id="pxv-glass" cx="38%" cy="32%" r="78%">
          <stop offset="0%" stop-color="#44546b"/>
          <stop offset="55%" stop-color="#1d2838"/>
          <stop offset="100%" stop-color="#0a1018"/>
        </radialGradient>
        <linearGradient id="pxv-btn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="100%" stop-color="#e9edf3"/>
        </linearGradient>
        <filter id="pxv-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6"/>
        </filter>
        <filter id="pxv-blur-s" x="-60%" y="-80%" width="220%" height="260%">
          <feGaussianBlur stdDeviation="4"/>
        </filter>
      </defs>

      <!-- 地面阴影 -->
      <ellipse cx="210" cy="266" rx="126" ry="16" fill="rgba(0,0,0,0.55)" filter="url(#pxv-blur)"/>

      <!-- 机身侧壁（厚度） -->
      <circle cx="210" cy="161" r="106" fill="url(#pxv-side)"/>
      <!-- 顶面 -->
      <circle cx="210" cy="147" r="106" fill="url(#pxv-body)"/>
      <circle cx="210" cy="147" r="105.3" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="1.2"/>
      <circle cx="210" cy="147" r="99" fill="none" stroke="rgba(100,116,139,0.14)" stroke-width="1"/>

      <!-- 尘盒盖缝线 -->
      <path d="M 129.2 117.6 A 86 86 0 0 1 290.8 117.6" fill="none" stroke="rgba(100,116,139,0.28)" stroke-width="1.2" stroke-linecap="round"/>

      <!-- 前部碰撞缓冲条 + 超声波传感器窗口 -->
      <path d="M 122.1 188 A 97 97 0 0 0 297.9 188" fill="none" stroke="#e8ecf2" stroke-width="15" stroke-linecap="butt"/>
      <path d="M 129.3 184.6 A 89 89 0 0 0 290.7 184.6" fill="none" stroke="rgba(100,116,139,0.30)" stroke-width="1"/>
      <rect x="187" y="239" width="46" height="8" rx="4" fill="#1d2532" opacity="0.86"/>
      <rect x="191.5" y="241.7" width="15" height="2.6" rx="1.3" fill="rgba(125,211,252,0.55)"/>

      <!-- LDS 激光测距传感器塔 -->
      <ellipse cx="212" cy="125" rx="35" ry="10" fill="rgba(15,23,42,0.24)" filter="url(#pxv-blur-s)"/>
      <circle cx="210" cy="96" r="37" fill="#dfe5ec" stroke="rgba(255,255,255,0.9)" stroke-width="1"/>
      <circle cx="210" cy="96" r="31" fill="url(#pxv-metal)"/>
      <circle cx="210" cy="96" r="31" fill="none" stroke="rgba(15,23,42,0.22)" stroke-width="0.8"/>
      <circle cx="210" cy="96" r="23" fill="url(#pxv-glass)"/>
      <circle class="lds-ring" cx="210" cy="96" r="21.5" fill="none" stroke="rgba(125,211,252,0.5)" stroke-width="1.2" stroke-dasharray="2.5 5"/>
      <g class="lds-beam">
        <path d="M 210 96 L 210 73.5 A 22.5 22.5 0 0 1 229.4 86.6 Z" fill="rgba(125,211,252,0.42)"/>
        <line x1="210" y1="96" x2="210" y2="73.5" stroke="#93c5fd" stroke-width="1.4" stroke-linecap="round"/>
      </g>
      <circle cx="210" cy="96" r="4.4" fill="#9aa6b6"/>
      <circle cx="210" cy="96" r="1.7" fill="#e2e8f0"/>

      <!-- 米家字标 -->
      <text x="210" y="158" text-anchor="middle" font-size="11" font-weight="600" letter-spacing="4" fill="#8a95a8" opacity="0.9">米家</text>

      <!-- 按键区 + 环形指示灯 -->
      <g class="btn-pill">
        <rect x="148" y="170" width="124" height="56" rx="28" fill="#edf0f5" stroke="rgba(100,116,139,0.28)" stroke-width="1"/>
        <rect x="152.5" y="174.5" width="115" height="47" rx="23.5" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="1"/>
        <rect class="led-ring" x="146" y="168" width="128" height="60" rx="30" fill="none" stroke-width="3" stroke-linecap="round"/>
      </g>

      <!-- 开关键（开始 / 暂停） -->
      <g class="vr-btn" data-act="toggle" role="button" aria-label="开始或暂停清扫">
        <title>点按：开始 / 暂停清扫</title>
        <circle cx="180" cy="198" r="20" fill="url(#pxv-btn)" stroke="rgba(100,116,139,0.32)" stroke-width="1"/>
        <path d="M 171.8 193.3 A 9.5 9.5 0 1 0 188.2 193.3" fill="none" stroke="#4b5a70" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="180" y1="187.2" x2="180" y2="197" stroke="#4b5a70" stroke-width="2.2" stroke-linecap="round"/>
      </g>

      <!-- 回充键 -->
      <g class="vr-btn" data-act="return" role="button" aria-label="回充">
        <title>点按：回充</title>
        <circle cx="240" cy="198" r="20" fill="url(#pxv-btn)" stroke="rgba(100,116,139,0.32)" stroke-width="1"/>
        <path d="M 232.6 197.4 L 240 190.6 L 247.4 197.4" fill="none" stroke="#4b5a70" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="M 234.9 196.3 V 204.8 H 245.1 V 196.3" fill="none" stroke="#4b5a70" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
      </g>
    </svg>`;
  }

  // ---------------------------------------------------------------------------
  // 渲染
  // ---------------------------------------------------------------------------
  _render() {
    const cfg = this._config || {};
    const entityId = String(cfg.entity || '').trim();
    const battId = String(cfg.battery_entity || '').trim();
    const mapId = String(cfg.map_camera || '').trim();

    const fans = this._fanList();
    const fansHtml = fans.map((v) => `<button class="fan-opt" type="button" data-fan="${pxvEsc(v)}">${pxvEsc(this._fanLabel(v))}</button>`).join('');

    const statsHtml = PXV_STATS.map((s) => {
      const id = String(cfg[`${s.key}_entity`] || '').trim();
      return `
      <button class="stat" type="button" data-stat="${s.key}"${id ? ` data-more-info="${pxvEsc(id)}"` : ''} style="--sc:${s.color}">
        <ha-icon icon="${s.icon}"></ha-icon>
        <span class="stat-value"><span class="stat-num">--</span><span class="stat-unit"></span></span>
        <span class="stat-label">${s.label}</span>
      </button>`;
    }).join('');

    const partsHtml = PXV_PARTS.map((p) => {
      const id = String(cfg[`${p.key}_entity`] || '').trim();
      return `
      <button class="part" type="button" data-part="${p.key}"${id ? ` data-more-info="${pxvEsc(id)}"` : ''}>
        <span class="part-head"><ha-icon icon="${p.icon}"></ha-icon><span class="part-name">${p.label}</span><span class="part-val">--</span></span>
        <span class="part-bar"><span class="part-fill"></span></span>
      </button>`;
    }).join('');

    const totalsHtml = PXV_TOTALS.map((t) => {
      const id = String(cfg[`${t.key}_entity`] || '').trim();
      return `<button class="total-chip" type="button" data-total="${t.key}"${id ? ` data-more-info="${pxvEsc(id)}"` : ' hidden'}>
        <ha-icon icon="${t.icon}"></ha-icon><span class="total-label">${t.label}</span><span class="total-val">--</span>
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
          --accent: ${PXV_ACCENT};
          --led: #64748b;
          --led-glow: transparent;
          background:
            radial-gradient(120% 78% at 50% 0%, rgba(66, 52, 110, 0.58) 0%, rgba(27, 25, 44, 0.92) 52%, rgba(15, 15, 26, 0.97) 100%);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.07);
          box-shadow: 0 20px 40px -10px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.06);
        }

        /* 状态灯色 */
        .card[data-vac="cleaning"] { --led: #38bdf8; --led-glow: rgba(56, 189, 248, 0.8); }
        .card[data-vac="paused"] { --led: #fbbf24; --led-glow: rgba(251, 191, 36, 0.65); }
        .card[data-vac="returning"] { --led: #a78bfa; --led-glow: rgba(167, 139, 250, 0.8); }
        .card[data-vac="charging"] { --led: #fbbf24; --led-glow: rgba(251, 191, 36, 0.8); }
        .card[data-vac="full"], .card[data-vac="docked"] { --led: #34d399; --led-glow: rgba(52, 211, 153, 0.75); }
        .card[data-vac="idle"] { --led: #e2e8f0; --led-glow: rgba(226, 232, 240, 0.55); }
        .card[data-vac="error"] { --led: #f87171; --led-glow: rgba(248, 113, 113, 0.85); }
        .card[data-vac="offline"], .card[data-vac="none"] { --led: #64748b; --led-glow: transparent; }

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
          color: #ddd0ff;
          background: linear-gradient(145deg, #342c55, #201b34);
          box-shadow: 3px 3px 6px rgba(0, 0, 0, 0.4), -2px -2px 4px rgba(255, 255, 255, 0.03), inset 1px 1px 2px rgba(0, 0, 0, 0.1);
          transition: color 0.3s ease, box-shadow 0.3s ease;
        }
        .icon-badge ha-icon {
          --mdc-icon-size: 24px;
          width: 24px;
          height: 24px;
          display: flex;
          align-items: center;
          justify-content: center;
          filter: drop-shadow(0 0 5px rgba(167, 139, 250, 0.3));
        }
        .is-working .icon-badge {
          color: #f5f3ff;
          box-shadow: 3px 3px 6px rgba(0, 0, 0, 0.4), 0 0 16px rgba(167, 139, 250, 0.3), inset 1px 1px 2px rgba(0, 0, 0, 0.1);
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
        .card[data-vac="cleaning"] .status-dot { background: #38bdf8; box-shadow: 0 0 8px rgba(56, 189, 248, 0.85); }
        .card[data-vac="paused"] .status-dot { background: #fbbf24; box-shadow: 0 0 8px rgba(251, 191, 36, 0.8); }
        .card[data-vac="returning"] .status-dot { background: #a78bfa; box-shadow: 0 0 8px rgba(167, 139, 250, 0.85); }
        .card[data-vac="charging"] .status-dot { background: #fbbf24; box-shadow: 0 0 8px rgba(251, 191, 36, 0.85); }
        .card[data-vac="full"] .status-dot,
        .card[data-vac="docked"] .status-dot { background: #34d399; box-shadow: 0 0 8px rgba(52, 211, 153, 0.8); }
        .card[data-vac="idle"] .status-dot { background: #e2e8f0; box-shadow: 0 0 8px rgba(226, 232, 240, 0.6); }
        .card[data-vac="error"] .status-dot { background: #f87171; box-shadow: 0 0 8px rgba(248, 113, 113, 0.85); }
        .card[data-vac="offline"] .status-dot { background: #f87171; box-shadow: 0 0 8px rgba(248, 113, 113, 0.6); }
        .status-text {
          font-size: 11.5px;
          color: rgba(255, 255, 255, 0.55);
          letter-spacing: 0.2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .header-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
        .map-btn {
          width: 38px;
          height: 38px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.09);
          background: rgba(255, 255, 255, 0.05);
          color: rgba(255, 255, 255, 0.55);
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, color 0.25s ease, border-color 0.25s ease, transform 0.12s ease;
        }
        .map-btn[hidden] { display: none; }
        .map-btn ha-icon { --mdc-icon-size: 19px; width: 19px; height: 19px; display: flex; align-items: center; justify-content: center; }
        .map-btn:hover { background: rgba(255, 255, 255, 0.09); color: rgba(255, 255, 255, 0.85); border-color: rgba(167, 139, 250, 0.35); }
        .map-btn:active { transform: scale(0.93); }

        /* 主体分栏：宽卡片左侧控制区 + 右侧实时地图；窄卡片自动换行堆叠 */
        .content {
          display: flex;
          flex-wrap: wrap;
          gap: 14px;
          align-items: stretch;
        }
        .main {
          flex: 1 1 340px;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .map-panel {
          flex: 1 1 300px;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 8px;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .map-panel[hidden] { display: none; }
        .map-head {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 0 2px;
          min-width: 0;
        }
        .map-head ha-icon {
          --mdc-icon-size: 15px;
          width: 15px;
          height: 15px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          color: rgba(196, 181, 253, 0.85);
        }
        .map-title {
          font-size: 11.5px;
          font-weight: 600;
          letter-spacing: 0.2px;
          color: rgba(255, 255, 255, 0.62);
          white-space: nowrap;
        }
        .map-live {
          margin-left: auto;
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 10px;
          color: rgba(255, 255, 255, 0.42);
          white-space: nowrap;
        }
        .map-live::before {
          content: "";
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #34d399;
          box-shadow: 0 0 6px rgba(52, 211, 153, 0.8);
        }
        .map-panel.is-offline .map-live::before { background: #64748b; box-shadow: none; }
        .map-frame {
          position: relative;
          flex: 1 1 auto;
          min-height: 280px;
          aspect-ratio: 310 / 347;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 20px;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.07);
          background: #135794; /* 与小米云地图底色一致，contain 留白无缝 */
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 10px 24px -14px rgba(0, 0, 0, 0.6);
          transition: border-color 0.25s ease;
        }
        .map-panel:hover .map-frame { border-color: rgba(167, 139, 250, 0.38); }
        .map-img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: contain;
          opacity: 0;
          transition: opacity 0.35s ease;
          pointer-events: none;
        }
        .map-frame.is-ready .map-img { opacity: 1; }
        .map-panel.is-offline .map-img { opacity: 0.35; }
        .map-ph {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 12px;
          text-align: center;
          font-size: 11.5px;
          color: rgba(255, 255, 255, 0.7);
          pointer-events: none;
        }
        .map-frame.is-ready .map-ph { display: none; }

        .batt {
          position: relative;
          width: 44px;
          height: 44px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          --bc: rgba(148, 163, 184, 0.9);
        }
        .batt[data-more-info] { cursor: pointer; -webkit-tap-highlight-color: transparent; }
        .batt svg { position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-90deg); }
        .batt circle { fill: none; stroke-width: 3.6; }
        .batt-track { stroke: rgba(255, 255, 255, 0.1); }
        .batt-fill {
          stroke: var(--bc);
          stroke-linecap: round;
          stroke-dasharray: ${PXV_CIRC};
          stroke-dashoffset: ${PXV_CIRC};
          transition: stroke-dashoffset 0.5s ease, stroke 0.3s ease;
          filter: drop-shadow(0 0 4px var(--bc));
        }
        .batt.charging .batt-fill { animation: pxv-breathe 1.8s ease-in-out infinite; }
        .batt-num {
          font-size: 12.5px;
          font-weight: 700;
          letter-spacing: -0.2px;
          font-variant-numeric: tabular-nums;
        }

        /* 插画舞台 */
        .stage {
          position: relative;
          align-self: stretch;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 2px 0 0;
        }
        .stage::before {
          content: "";
          position: absolute;
          left: 50%;
          top: 56%;
          width: 100%;
          aspect-ratio: 1 / 0.62;
          max-width: 400px;
          transform: translate(-50%, -50%);
          border-radius: 50%;
          background: radial-gradient(closest-side, rgba(167, 139, 250, 0.2), transparent 72%);
          opacity: 0;
          transition: opacity 0.6s ease;
          pointer-events: none;
        }
        .card[data-vac="cleaning"] .stage::before,
        .card[data-vac="returning"] .stage::before { opacity: 1; }
        .vac-svg {
          position: relative;
          width: 100%;
          max-width: 400px;
          height: auto;
          display: block;
          overflow: visible;
          filter: drop-shadow(0 16px 18px rgba(0, 0, 0, 0.45));
          cursor: pointer;
        }

        /* SVG 状态动画 */
        .led-ring {
          stroke: var(--led);
          filter: drop-shadow(0 0 4px var(--led-glow));
          transition: stroke 0.3s ease;
        }
        .lds-beam { opacity: 0; transform-origin: 210px 96px; }
        .lds-ring { opacity: 0; transform-origin: 210px 96px; transition: opacity 0.4s ease; }
        .card[data-vac="cleaning"] .lds-beam { opacity: 1; animation: pxv-scan 1.8s linear infinite; }
        .card[data-vac="cleaning"] .lds-ring { opacity: 1; }
        .card[data-vac="cleaning"] .led-ring { animation: pxv-breathe 1.8s ease-in-out infinite; }
        .card[data-vac="charging"] .led-ring { animation: pxv-breathe 2s ease-in-out infinite; }
        .card[data-vac="returning"] .led-ring { animation: pxv-breathe 1.1s ease-in-out infinite; }
        .card[data-vac="error"] .led-ring { animation: pxv-blink 0.8s steps(2, start) infinite; }
        .card[data-vac="cleaning"] .status-dot { animation: pxv-breathe 1.8s ease-in-out infinite; }
        .vr-btn { cursor: pointer; -webkit-tap-highlight-color: transparent; }
        .vr-btn circle { transition: stroke 0.2s ease, filter 0.2s ease; }
        .vr-btn:hover circle { stroke: rgba(167, 139, 250, 0.9); filter: drop-shadow(0 0 5px rgba(167, 139, 250, 0.55)); }

        /* 操作按钮 */
        .actions { display: flex; gap: 8px; }
        .act-btn {
          flex: 1 1 0;
          min-width: 0;
          height: 44px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 0 10px;
          border-radius: 15px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(255, 255, 255, 0.05);
          color: rgba(255, 255, 255, 0.84);
          font-family: inherit;
          font-size: 13px;
          font-weight: 600;
          letter-spacing: 0.2px;
          white-space: nowrap;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease, transform 0.12s ease, opacity 0.25s ease;
        }
        .act-btn[hidden] { display: none; }
        .act-btn ha-icon { --mdc-icon-size: 18px; width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .act-btn:not(:disabled):hover { background: rgba(255, 255, 255, 0.09); border-color: rgba(167, 139, 250, 0.32); }
        .act-btn:not(:disabled):active { transform: scale(0.97); }
        .act-btn:disabled { opacity: 0.4; cursor: default; }
        .act-btn.primary {
          color: #1b1035;
          border-color: rgba(221, 214, 254, 0.7);
          background: linear-gradient(145deg, #ddd6fe, #a78bfa);
          box-shadow: 0 8px 20px -10px rgba(139, 92, 246, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.45);
        }
        .act-btn.primary:not(:disabled):hover { filter: brightness(1.06); background: linear-gradient(145deg, #e9e3ff, #b29cfb); }
        .act-btn.primary ha-icon { filter: drop-shadow(0 1px 1px rgba(27, 16, 53, 0.25)); }
        .icon-btn {
          width: 44px;
          flex: 0 0 44px;
          height: 44px;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0;
          border-radius: 15px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(255, 255, 255, 0.05);
          color: rgba(255, 255, 255, 0.7);
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease, color 0.25s ease, transform 0.12s ease, opacity 0.25s ease;
        }
        .icon-btn[hidden] { display: none; }
        .icon-btn ha-icon { --mdc-icon-size: 21px; width: 21px; height: 21px; display: flex; align-items: center; justify-content: center; }
        .icon-btn:not(:disabled):hover { background: rgba(255, 255, 255, 0.09); border-color: rgba(167, 139, 250, 0.32); color: #fff; }
        .icon-btn:not(:disabled):active { transform: scale(0.94); }
        .icon-btn:disabled { opacity: 0.4; cursor: default; }

        /* 吸力档位 */
        .fan-row { display: flex; align-items: center; gap: 8px; }
        .fan-row[hidden] { display: none; }
        .fan-label {
          display: flex;
          align-items: center;
          gap: 4px;
          flex-shrink: 0;
          font-size: 10.5px;
          color: rgba(255, 255, 255, 0.45);
          letter-spacing: 0.2px;
        }
        .fan-label ha-icon { --mdc-icon-size: 14px; width: 14px; height: 14px; display: flex; align-items: center; justify-content: center; color: rgba(196, 181, 253, 0.8); }
        .seg {
          flex: 1 1 auto;
          display: flex;
          gap: 3px;
          padding: 3px;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.05);
          min-width: 0;
        }
        .fan-opt {
          flex: 1 1 0;
          min-width: 0;
          padding: 6px 2px;
          border-radius: 11px;
          border: 1px solid transparent;
          background: transparent;
          color: rgba(255, 255, 255, 0.55);
          font-family: inherit;
          font-size: 11.5px;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, color 0.25s ease, box-shadow 0.25s ease, opacity 0.25s ease;
        }
        .fan-opt:not(:disabled):hover { color: rgba(255, 255, 255, 0.85); background: rgba(255, 255, 255, 0.05); }
        .fan-opt.active {
          color: #1b1035;
          background: linear-gradient(150deg, #ddd6fe, #a78bfa);
          box-shadow: 0 4px 12px -5px rgba(167, 139, 250, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.4);
        }
        .fan-opt:disabled { opacity: 0.45; cursor: default; }

        /* 统计磁贴 */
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
        .stat:hover { background: rgba(255, 255, 255, 0.07); border-color: rgba(167, 139, 250, 0.28); }
        .stat:active { transform: scale(0.97); }
        .stat.is-offline { opacity: 0.5; }
        .stat ha-icon { --mdc-icon-size: 15px; width: 15px; height: 15px; display: flex; align-items: center; justify-content: center; color: var(--sc, var(--accent)); opacity: 0.9; }
        .stat-value { display: flex; align-items: baseline; gap: 2px; line-height: 1.15; white-space: nowrap; font-variant-numeric: tabular-nums; }
        .stat-num { font-size: 16.5px; font-weight: 700; letter-spacing: -0.2px; }
        .stat-unit { font-size: 10px; font-weight: 600; color: rgba(255, 255, 255, 0.45); }
        .stat-label { font-size: 10px; color: rgba(255, 255, 255, 0.45); letter-spacing: 0.2px; white-space: nowrap; }

        /* 耗材寿命 */
        .parts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 8px; }
        .parts[hidden] { display: none; }
        .part {
          display: flex;
          flex-direction: column;
          gap: 5px;
          min-width: 0;
          padding: 8px 10px 8px;
          border-radius: 14px;
          border: 1px solid rgba(255, 255, 255, 0.06);
          background: rgba(255, 255, 255, 0.035);
          color: inherit;
          font-family: inherit;
          text-align: left;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease, opacity 0.25s ease;
        }
        .part[hidden] { display: none; }
        .part:hover { background: rgba(255, 255, 255, 0.07); border-color: rgba(167, 139, 250, 0.26); }
        .part.is-offline { opacity: 0.45; }
        .part-head { display: flex; align-items: center; gap: 5px; min-width: 0; }
        .part-head ha-icon { --mdc-icon-size: 13px; width: 13px; height: 13px; display: flex; align-items: center; justify-content: center; color: rgba(255, 255, 255, 0.45); flex-shrink: 0; }
        .part-name { font-size: 11px; font-weight: 600; color: rgba(255, 255, 255, 0.66); letter-spacing: 0.1px; white-space: nowrap; }
        .part-val { margin-left: auto; font-size: 11.5px; font-weight: 700; font-variant-numeric: tabular-nums; color: #fff; white-space: nowrap; }
        .part-bar { display: block; height: 4px; border-radius: 2px; background: rgba(255, 255, 255, 0.08); overflow: hidden; }
        .part-fill { display: block; height: 100%; width: 0%; border-radius: 2px; background: #94a3b8; transition: width 0.45s ease, background 0.3s ease; }
        .part.good { --pc: #34d399; }
        .part.warn { --pc: #fbbf24; }
        .part.low { --pc: #f87171; }
        .part.good .part-fill, .part.warn .part-fill, .part.low .part-fill { background: var(--pc); box-shadow: 0 0 8px -2px var(--pc); }
        .part.good .part-val { color: #6ee7b7; }
        .part.warn .part-val { color: #fcd34d; }
        .part.low .part-val { color: #fca5a5; }

        /* 累计信息 */
        .totals { display: flex; gap: 8px; }
        .totals[hidden] { display: none; }
        .total-chip {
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
          white-space: nowrap;
          overflow: hidden;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease, opacity 0.25s ease;
        }
        .total-chip[hidden] { display: none; }
        .total-chip:hover { background: rgba(255, 255, 255, 0.06); border-color: rgba(167, 139, 250, 0.24); }
        .total-chip ha-icon { --mdc-icon-size: 13px; width: 13px; height: 13px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: rgba(196, 181, 253, 0.85); }
        .total-label { color: rgba(255, 255, 255, 0.5); flex-shrink: 0; }
        .total-val { color: rgba(255, 255, 255, 0.88); font-weight: 700; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; }

        .card.is-offline .stage,
        .card.is-offline .stats,
        .card.is-offline .parts,
        .card.is-offline .totals,
        .card.is-offline .fan-row { opacity: 0.5; }

        .map-btn:focus-visible,
        .batt:focus-visible,
        .act-btn:focus-visible,
        .icon-btn:focus-visible,
        .fan-opt:focus-visible,
        .stat:focus-visible,
        .part:focus-visible,
        .total-chip:focus-visible { outline: 2px solid rgba(221, 214, 254, 0.75); outline-offset: 2px; }

        @keyframes pxv-scan { to { transform: rotate(360deg); } }
        @keyframes pxv-breathe { 0%, 100% { opacity: 0.35; } 50% { opacity: 1; } }
        @keyframes pxv-blink { 50% { opacity: 0.15; } }

        @media (max-width: 340px) {
          .card { padding: 18px 14px 14px; border-radius: 26px; gap: 9px; }
          .name { font-size: 15px; }
          .act-btn { font-size: 12.5px; height: 42px; }
          .icon-btn { width: 42px; flex-basis: 42px; height: 42px; }
          .stat-num { font-size: 15.5px; }
          .part { padding: 7px 8px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .lds-beam, .lds-ring, .led-ring, .batt-fill, .status-dot { animation: none !important; }
          .card * { transition: none !important; }
        }
      </style>

      <div class="card" data-vac="none">
        <div class="header">
          <div class="identity">
            <div class="icon-badge"><ha-icon icon="mdi:robot-vacuum"></ha-icon></div>
            <div class="title-block">
              <div class="name">--</div>
              <div class="status-line"><span class="status-dot"></span><span class="status-text">--</span></div>
            </div>
          </div>
          <div class="header-right">
            <button class="map-btn" type="button"${mapId ? ` data-more-info="${pxvEsc(mapId)}"` : ' hidden'} title="查看地图" aria-label="查看地图"><ha-icon icon="mdi:map-outline"></ha-icon></button>
            <div class="batt"${battId ? ` data-more-info="${pxvEsc(battId)}"` : ''} role="img">
              <svg viewBox="0 0 44 44" aria-hidden="true">
                <circle class="batt-track" cx="22" cy="22" r="18"></circle>
                <circle class="batt-fill" cx="22" cy="22" r="18"></circle>
              </svg>
              <span class="batt-num">--</span>
            </div>
          </div>
        </div>

        <div class="content">
          <div class="main">
            <div class="stage">${this._vacSvg(entityId)}</div>

            <div class="actions">
              <button class="act-btn primary" type="button" data-act="toggle">
                <ha-icon icon="mdi:play"></ha-icon><span class="act-label">开始清扫</span>
              </button>
              <button class="act-btn" type="button" data-act="return"${entityId ? '' : ' hidden'}>
                <ha-icon icon="mdi:home"></ha-icon><span class="act-label">回充</span>
              </button>
              <button class="icon-btn" type="button" data-act="locate" title="找到机器人（发声定位）" aria-label="找到机器人"${entityId ? '' : ' hidden'}>
                <ha-icon icon="mdi:map-marker-radius"></ha-icon>
              </button>
            </div>

            <div class="fan-row"${fans.length ? '' : ' hidden'}>
              <div class="fan-label"><ha-icon icon="mdi:fan"></ha-icon><span>吸力</span></div>
              <div class="seg">${fansHtml}</div>
            </div>

            <div class="stats" hidden>${statsHtml}</div>

            <div class="parts" hidden>${partsHtml}</div>

            <div class="totals" hidden>${totalsHtml}</div>
          </div>

          <div class="map-panel"${mapId ? ` data-more-info="${pxvEsc(mapId)}"` : ' hidden'} title="扫地机地图（点按查看详情）">
            <div class="map-head">
              <ha-icon icon="mdi:map-outline"></ha-icon>
              <span class="map-title">扫地机地图</span>
              <span class="map-live">实时刷新</span>
            </div>
            <div class="map-frame">
              <img class="map-img" alt="扫地机地图" draggable="false">
              <div class="map-ph">正在加载地图…</div>
            </div>
          </div>
        </div>
      </div>`;

    this._rendered = true;
    this._fanSig = fans.join('|');
    const root = this.shadowRoot;
    const statRefs = {};
    for (const el of root.querySelectorAll('.stat')) {
      statRefs[el.dataset.stat] = {
        root: el,
        num: el.querySelector('.stat-num'),
        unit: el.querySelector('.stat-unit')
      };
    }
    const partRefs = {};
    for (const el of root.querySelectorAll('.part')) {
      partRefs[el.dataset.part] = {
        root: el,
        val: el.querySelector('.part-val'),
        fill: el.querySelector('.part-fill')
      };
    }
    const totalRefs = {};
    for (const el of root.querySelectorAll('.total-chip')) {
      totalRefs[el.dataset.total] = {
        root: el,
        val: el.querySelector('.total-val')
      };
    }
    const primary = root.querySelector('.act-btn.primary');
    this._refs = {
      card: root.querySelector('.card'),
      name: root.querySelector('.name'),
      statusText: root.querySelector('.status-text'),
      mapBtn: root.querySelector('.map-btn'),
      batt: root.querySelector('.batt'),
      battNum: root.querySelector('.batt-num'),
      battFill: root.querySelector('.batt-fill'),
      primaryBtn: primary,
      primaryIcon: primary?.querySelector('ha-icon'),
      primaryLabel: primary?.querySelector('.act-label'),
      returnBtn: root.querySelector('.act-btn[data-act="return"]'),
      locateBtn: root.querySelector('.icon-btn[data-act="locate"]'),
      fans: [...root.querySelectorAll('.fan-opt')],
      fanRow: root.querySelector('.fan-row'),
      statsWrap: root.querySelector('.stats'),
      stats: statRefs,
      partsWrap: root.querySelector('.parts'),
      parts: partRefs,
      totalsWrap: root.querySelector('.totals'),
      totals: totalRefs,
      mapPanel: root.querySelector('.map-panel'),
      mapFrame: root.querySelector('.map-frame'),
      mapImg: root.querySelector('.map-img'),
      mapPh: root.querySelector('.map-ph')
    };
    this._autoName = this._autoName || '';

    // 地图图片加载状态
    this._mapUsable = null;
    const mapImgEl = this._refs.mapImg;
    if (mapImgEl) {
      mapImgEl.addEventListener('load', () => {
        if (!mapImgEl.getAttribute('src')) return;
        const mapIdNow = String(this._config?.map_camera || '').trim();
        const stNow = this._state(mapIdNow);
        if (!this._isUsable(stNow)) return; // 离线/缺失时不要把占位盖掉
        this._refs.mapFrame?.classList.add('is-ready');
        if (this._refs.mapPh) this._refs.mapPh.textContent = '正在加载地图…';
      });
      mapImgEl.addEventListener('error', () => {
        if (!mapImgEl.getAttribute('src')) return;
        this._refs.mapFrame?.classList.remove('is-ready');
        if (this._refs.mapPh) this._refs.mapPh.textContent = '地图加载失败，稍后自动重试';
      });
    }
    this._refreshMap();
  }

  // ---------------------------------------------------------------------------
  // 状态辅助
  // ---------------------------------------------------------------------------
  _state(entityId) {
    return (entityId && this._hass?.states?.[entityId]) || null;
  }

  _isUsable(state) {
    return !!state && state.state !== 'unavailable' && state.state !== 'unknown';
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

  _fanList() {
    const entityId = String(this._config?.entity || '').trim();
    const st = this._state(entityId);
    const list = st?.attributes?.fan_speed_list;
    if (Array.isArray(list) && list.length) return list.map((v) => String(v));
    return PXV_DEFAULT_FANS.slice();
  }

  _fanLabel(raw) {
    const s = String(raw ?? '').trim();
    return PXV_FAN_LABELS[s.toLowerCase()] || s;
  }

  _effVac(raw) {
    const p = this._pending.state;
    if (!p) return raw;
    if (Date.now() - p.ts > 6000 || (raw !== null && raw !== p.from)) {
      this._pending.state = null;
      return raw;
    }
    return p.to;
  }

  _effFan(raw) {
    const p = this._pending.fan;
    if (!p) return raw;
    if (Date.now() - p.ts > 6000 || (raw && raw !== p.from)) {
      this._pending.fan = null;
      return raw;
    }
    return p.to;
  }

  _hasPending() {
    const now = Date.now();
    return Object.values(this._pending).some((p) => p && now - p.ts < 6000);
  }

  _scheduleRefresh() {
    if (this._refreshTimer) clearTimeout(this._refreshTimer);
    this._refreshTimer = setTimeout(() => {
      this._refreshTimer = null;
      this._update();
      if (this._hasPending()) this._scheduleRefresh();
    }, 1400);
  }

  _fmtStat(key, info) {
    if (!info || info.value === null) return { num: '--', unit: '' };
    const v = info.value;
    if (key === 'last_area') {
      const num = Math.abs(v) >= 1000 ? String(Math.round(v)) : v.toFixed(1);
      return { num, unit: info.unit || 'm²' };
    }
    if (key === 'last_duration') {
      if (Math.abs(v) >= 3600) return { num: (v / 3600).toFixed(1), unit: '小时' };
      return { num: (v / 60).toFixed(1), unit: '分' };
    }
    if (key === 'total_count') return { num: String(Math.round(v)), unit: '次' };
    return { num: String(v), unit: info.unit || '' };
  }

  _fmtTotal(key, info) {
    if (!info || info.value === null) return '--';
    const v = info.value;
    if (key === 'total_area') {
      const num = Math.abs(v) >= 1000 ? String(Math.round(v)) : v.toFixed(1);
      return `${num} ${info.unit || 'm²'}`;
    }
    if (key === 'total_duration') {
      if (v >= 3600) {
        const h = v / 3600;
        return `${h >= 100 ? Math.round(h) : h.toFixed(1)} 小时`;
      }
      return `${Math.round(v / 60)} 分钟`;
    }
    return String(v);
  }

  // ---------------------------------------------------------------------------
  // 动作
  // ---------------------------------------------------------------------------
  _openMoreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent('hass-more-info', {
      detail: { entityId },
      bubbles: true,
      composed: true
    }));
  }

  _act(action) {
    if (!this._hass) return;
    const entityId = String(this._config?.entity || '').trim();
    if (!entityId) return;
    const st = this._state(entityId);
    if (!this._isUsable(st)) return;
    const raw = String(st.state || '').toLowerCase();
    const eff = this._effVac(raw);
    if (action === 'toggle') {
      if (eff === 'cleaning' || eff === 'returning') this._vacuumCall(entityId, 'pause', raw, 'paused');
      else this._vacuumCall(entityId, 'start', raw, 'cleaning');
    } else if (action === 'return') {
      if (eff === 'docked' || eff === 'returning') return;
      this._vacuumCall(entityId, 'return_to_base', raw, 'returning');
    } else if (action === 'locate') {
      try {
        const res = this._hass.callService('vacuum', 'locate', { entity_id: entityId });
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch (e) { /* ignore */ }
    }
  }

  _vacuumCall(entityId, service, fromRaw, to) {
    this._pending.state = { from: fromRaw, to, ts: Date.now() };
    this._update();
    this._scheduleRefresh();
    try {
      const res = this._hass.callService('vacuum', service, { entity_id: entityId });
      if (res && typeof res.catch === 'function') {
        res.catch(() => {
          this._pending.state = null;
          this._update();
        });
      }
    } catch (e) {
      this._pending.state = null;
      this._update();
    }
  }

  _setFan(val) {
    if (!this._hass) return;
    const entityId = String(this._config?.entity || '').trim();
    if (!entityId) return;
    const st = this._state(entityId);
    if (!this._isUsable(st)) return;
    const rawFan = String(st.attributes?.fan_speed || '');
    const effFan = this._effFan(rawFan);
    if (val === effFan) return;
    this._pending.fan = { from: rawFan, to: val, ts: Date.now() };
    this._update();
    this._scheduleRefresh();
    try {
      const res = this._hass.callService('vacuum', 'set_fan_speed', { entity_id: entityId, fan_speed: val });
      if (res && typeof res.catch === 'function') {
        res.catch(() => {
          this._pending.fan = null;
          this._update();
        });
      }
    } catch (e) {
      this._pending.fan = null;
      this._update();
    }
  }

  // ---------------------------------------------------------------------------
  // 地图摄像头（实时图片，每 10 秒刷新）
  // ---------------------------------------------------------------------------
  _refreshMap() {
    if (!this._rendered || !this._config || !this.shadowRoot) return;
    const refs = this._refs;
    if (!refs || !refs.mapPanel || refs.mapPanel.hidden) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const mapId = String(this._config.map_camera || '').trim();
    if (!mapId) return;
    const st = this._state(mapId);
    const usable = this._isUsable(st);
    refs.mapPanel.classList.toggle('is-offline', !usable);
    if (!usable) {
      refs.mapFrame?.classList.remove('is-ready');
      const ph = !st ? '地图实体不存在'
        : (st.state === 'unavailable' || st.state === 'unknown') ? '地图暂不可用' : '地图暂无画面';
      if (refs.mapPh) refs.mapPh.textContent = ph;
      return;
    }
    const pic = String(st?.attributes?.entity_picture || '').trim();
    const token = String(st?.attributes?.access_token || '').trim();
    let base = pic;
    if (!base && token) base = `/api/camera_proxy/${mapId}?token=${encodeURIComponent(token)}`;
    if (!base) {
      refs.mapFrame?.classList.remove('is-ready');
      if (refs.mapPh) refs.mapPh.textContent = '地图暂无画面';
      return;
    }
    if (refs.mapPh && refs.mapFrame && !refs.mapFrame.classList.contains('is-ready')) {
      refs.mapPh.textContent = '正在加载地图…';
    }
    const url = `${base}${base.includes('?') ? '&' : '?'}t=${Date.now()}`;
    if (refs.mapImg && refs.mapImg.src !== url) refs.mapImg.src = url;
  }

  // ---------------------------------------------------------------------------
  // 更新
  // ---------------------------------------------------------------------------
  _update() {
    if (!this._rendered || !this._config || !this.shadowRoot) return;
    const sig = this._fanList().join('|');
    if (sig !== this._fanSig) this._render();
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

    const entityId = String(cfg.entity || '').trim();
    const st = this._state(entityId);
    const usable = this._isUsable(st);
    const attrs = st?.attributes || {};
    const raw = usable ? String(st.state || '').toLowerCase() : null;
    const eff = usable ? this._effVac(raw) : null;

    // 电池
    const battId = String(cfg.battery_entity || '').trim();
    const battInfo = this._nums(battId);
    let bv = battInfo && battInfo.value !== null ? battInfo.value : null;
    if (bv !== null) bv = Math.max(0, Math.min(100, bv));

    // 吸力档位
    const rawFan = usable ? String(attrs.fan_speed || '') : '';
    const effFan = this._effFan(rawFan);

    // 状态 → 文案 / 灯色 token
    let token = 'none';
    let statusText = '未配置实体';
    if (entityId) {
      if (!st) {
        token = 'offline';
        statusText = '实体不存在';
      } else if (!usable) {
        token = 'offline';
        statusText = '设备离线';
      } else {
        const fanText = effFan ? this._fanLabel(effFan) : '';
        switch (eff) {
          case 'cleaning':
            token = 'cleaning';
            statusText = fanText ? `正在清扫 · ${fanText}` : '正在清扫';
            break;
          case 'paused':
            token = 'paused';
            statusText = fanText ? `已暂停 · ${fanText}` : '已暂停';
            break;
          case 'returning':
            token = 'returning';
            statusText = '回充中';
            break;
          case 'docked':
            if (bv !== null && bv < 99) {
              token = 'charging';
              statusText = `充电中 · ${Math.round(bv)}%`;
            } else {
              token = 'full';
              statusText = bv !== null ? `已回充 · ${Math.round(bv)}%` : '已回充';
            }
            break;
          case 'idle':
            token = 'idle';
            statusText = bv !== null ? `待机 · ${Math.round(bv)}%` : '待机';
            break;
          case 'error':
            token = 'error';
            statusText = '发生故障';
            break;
          default:
            token = 'idle';
            statusText = eff ? `状态：${eff}` : '待机';
        }
      }
    }
    card.dataset.vac = token;
    const offline = token === 'offline' || token === 'none';
    card.classList.toggle('is-offline', offline);
    card.classList.toggle('is-working', token === 'cleaning' || token === 'returning' || token === 'charging');

    // 标题
    let title = String(cfg.name || '').trim();
    if (!title) {
      if (!this._autoName) {
        const fn = String(attrs.friendly_name || '').trim();
        if (fn) this._autoName = fn;
      }
      title = this._autoName || '米家扫地机器人';
    }
    setText(refs.name, title);
    setText(refs.statusText, statusText);
    if (refs.name && refs.name.title !== title) refs.name.title = title;

    // 电池环
    if (refs.batt) {
      let bc = 'rgba(148, 163, 184, 0.9)';
      if (bv !== null) bc = bv >= 50 ? '#34d399' : bv >= 20 ? '#fbbf24' : '#f87171';
      refs.batt.style.setProperty('--bc', bc);
      refs.batt.classList.toggle('charging', token === 'charging');
      let bTip;
      if (!battId) bTip = '未配置电池传感器';
      else if (bv === null) bTip = '电池电量不可用';
      else bTip = `电池电量 ${Math.round(bv)}%（点按查看详情）`;
      if (refs.batt.title !== bTip) refs.batt.title = bTip;
      setAttr(refs.batt, 'aria-label', bv === null ? '电池电量未知' : `电池电量 ${Math.round(bv)}%`);
    }
    setText(refs.battNum, bv === null ? '--' : String(Math.round(bv)));
    if (refs.battFill) {
      const off = (PXV_CIRC * (1 - (bv === null ? 0 : bv / 100))).toFixed(2);
      if (refs.battFill.style.strokeDashoffset !== off) refs.battFill.style.strokeDashoffset = off;
    }

    // 地图按钮
    const mapId = String(cfg.map_camera || '').trim();
    if (refs.mapBtn) {
      if (refs.mapBtn.hidden !== !mapId) refs.mapBtn.hidden = !mapId;
      if (mapId) {
        const mState = this._state(mapId);
        const mn = String(mState?.attributes?.friendly_name || '').trim();
        const tip = mn ? `查看地图（${mn}）` : '查看地图';
        if (refs.mapBtn.title !== tip) refs.mapBtn.title = tip;
      }
    }

    // 内嵌地图面板：显隐 + 摄像头可用性切换时立即刷新 / 显示占位
    if (refs.mapPanel) {
      if (refs.mapPanel.hidden !== !mapId) refs.mapPanel.hidden = !mapId;
      if (mapId) {
        const mapState = this._state(mapId);
        const mapUsable = this._isUsable(mapState);
        if (this._mapUsable !== mapUsable) {
          this._mapUsable = mapUsable;
          if (mapUsable) {
            this._refreshMap();
          } else {
            refs.mapPanel.classList.add('is-offline');
            refs.mapFrame?.classList.remove('is-ready');
            if (refs.mapPh) refs.mapPh.textContent = !mapState ? '地图实体不存在'
              : (mapState.state === 'unavailable' || mapState.state === 'unknown') ? '地图暂不可用' : '地图暂无画面';
          }
        }
      }
    }

    // 主按钮
    let pIcon = 'mdi:play';
    let pLabel = '开始清扫';
    let pTip = '开始清扫';
    if (token === 'cleaning' || token === 'returning') {
      pIcon = 'mdi:pause';
      pLabel = '暂停';
      pTip = '暂停清扫';
    } else if (token === 'paused') {
      pIcon = 'mdi:play';
      pLabel = '继续清扫';
      pTip = '继续清扫';
    } else if (token === 'error') {
      pIcon = 'mdi:refresh';
      pLabel = '重试清扫';
      pTip = '重试清扫';
    }
    if (refs.primaryIcon) setAttr(refs.primaryIcon, 'icon', pIcon);
    setText(refs.primaryLabel, pLabel);
    if (refs.primaryBtn) {
      const pDis = !usable;
      if (refs.primaryBtn.disabled !== pDis) refs.primaryBtn.disabled = pDis;
      const tip = !entityId ? '未配置扫地机实体' : !usable ? '扫地机不可用' : `${pTip}（短按开关键图标也可操作）`;
      if (refs.primaryBtn.title !== tip) refs.primaryBtn.title = tip;
      setAttr(refs.primaryBtn, 'aria-label', pLabel);
    }

    // 回充 / 定位
    const feats = Number(attrs.supported_features || 0);
    const hasFeat = (bit) => !feats || !!(feats & bit);
    if (refs.returnBtn) {
      const show = !!entityId && hasFeat(16);
      if (refs.returnBtn.hidden !== !show) refs.returnBtn.hidden = !show;
      const docked = eff === 'docked' || eff === 'returning';
      const rDis = !usable || docked;
      if (refs.returnBtn.disabled !== rDis) refs.returnBtn.disabled = rDis;
      const rTip = docked ? (eff === 'returning' ? '正在回充' : '已在充电座') : '回充（返回充电座）';
      if (refs.returnBtn.title !== rTip) refs.returnBtn.title = rTip;
    }
    if (refs.locateBtn) {
      const show = !!entityId && hasFeat(512);
      if (refs.locateBtn.hidden !== !show) refs.locateBtn.hidden = !show;
      const lDis = !usable;
      if (refs.locateBtn.disabled !== lDis) refs.locateBtn.disabled = lDis;
      const lTip = '找到机器人（发声定位）';
      if (refs.locateBtn.title !== lTip) refs.locateBtn.title = lTip;
    }

    // 吸力档位
    for (const btn of refs.fans || []) {
      const val = btn.dataset.fan;
      const active = !!effFan && effFan === val;
      btn.classList.toggle('active', active);
      if (btn.disabled === usable) btn.disabled = !usable;
      setAttr(btn, 'aria-pressed', active ? 'true' : 'false');
      const tip = `切换到「${this._fanLabel(val)}」吸力`;
      if (btn.title !== tip) btn.title = tip;
    }

    // 统计磁贴
    let anyStat = false;
    for (const s of PXV_STATS) {
      const id = String(cfg[`${s.key}_entity`] || '').trim();
      const stRef = refs.stats?.[s.key];
      if (!stRef) continue;
      if (id) anyStat = true;
      if (stRef.root) {
        if (stRef.root.hidden !== !id) stRef.root.hidden = !id;
        const sState = this._state(id);
        stRef.root.classList.toggle('is-offline', !!id && (!sState || !this._isUsable(sState)));
        const fn = String(sState?.attributes?.friendly_name || '').trim();
        let tip;
        if (!id) tip = `${s.label}（未配置）`;
        else if (!sState) tip = `${s.label}（实体不存在）`;
        else if (!this._isUsable(sState)) tip = `${s.label}（传感器不可用）`;
        else tip = `${fn || s.label}（点按查看历史详情）`;
        if (stRef.root.title !== tip) stRef.root.title = tip;
      }
      const info = this._nums(id);
      const fmt = this._fmtStat(s.key, info);
      setText(stRef.num, fmt.num);
      setText(stRef.unit, fmt.unit);
    }
    if (refs.statsWrap && refs.statsWrap.hidden !== !anyStat) refs.statsWrap.hidden = !anyStat;

    // 耗材
    let anyPart = false;
    for (const p of PXV_PARTS) {
      const id = String(cfg[`${p.key}_entity`] || '').trim();
      const pref = refs.parts?.[p.key];
      if (!pref) continue;
      if (id) anyPart = true;
      const info = this._nums(id);
      const val = info && info.value !== null ? Math.max(0, Math.min(100, info.value)) : null;
      if (pref.root) {
        if (pref.root.hidden !== !id) pref.root.hidden = !id;
        const pState = this._state(id);
        pref.root.classList.toggle('is-offline', !!id && (!pState || !this._isUsable(pState)));
        pref.root.classList.toggle('good', val !== null && val >= 50);
        pref.root.classList.toggle('warn', val !== null && val >= 20 && val < 50);
        pref.root.classList.toggle('low', val !== null && val < 20);
        const fn = String(pState?.attributes?.friendly_name || '').trim();
        let tip;
        if (!id) tip = `${p.label}寿命（未配置）`;
        else if (!pState) tip = `${p.label}寿命（实体不存在）`;
        else if (!this._isUsable(pState)) tip = `${p.label}寿命（传感器不可用）`;
        else tip = `${fn || p.label + '剩余寿命'}${val === null ? '' : ` ${Math.round(val)}%`}（点按查看详情）`;
        if (pref.root.title !== tip) pref.root.title = tip;
        setAttr(pref.root, 'aria-label', `${p.label}剩余寿命 ${val === null ? '未知' : Math.round(val) + '%'}`);
      }
      setText(pref.val, val === null ? '--' : `${Math.round(val)}%`);
      if (pref.fill) pref.fill.style.width = `${val === null ? 0 : val}%`;
    }
    if (refs.partsWrap && refs.partsWrap.hidden === anyPart) refs.partsWrap.hidden = !anyPart;

    // 累计信息
    let anyTotal = false;
    for (const t of PXV_TOTALS) {
      const id = String(cfg[`${t.key}_entity`] || '').trim();
      const tref = refs.totals?.[t.key];
      if (!tref) continue;
      if (id) anyTotal = true;
      if (tref.root) {
        if (tref.root.hidden !== !id) tref.root.hidden = !id;
        if (id) {
          const tState = this._state(id);
          const fn = String(tState?.attributes?.friendly_name || '').trim();
          const tTip = !tState ? `${t.label}（实体不存在）` : !this._isUsable(tState) ? `${t.label}（传感器不可用）` : `${fn || t.label}（点按查看详情）`;
          if (tref.root.title !== tTip) tref.root.title = tTip;
          setText(tref.val, this._fmtTotal(t.key, this._nums(id)));
        }
      }
    }
    if (refs.totalsWrap && refs.totalsWrap.hidden === anyTotal) refs.totalsWrap.hidden = !anyTotal;
  }
}

customElements.define('prism-xiaomi-vacuum', PrismXiaomiVacuumCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'prism-xiaomi-vacuum',
  name: 'Prism 小米扫地机器人',
  preview: true,
  description: '米家扫地机器人（rockrobo.vacuum.v1）：白色圆形机身 + LDS 激光塔 + 开关键 / 回充键环形指示灯插画，支持开始 / 暂停 / 继续 / 回充 / 定位、吸力档位、电池环、清扫统计与耗材寿命，并可内嵌实时地图摄像头（宽卡片横向并排、窄卡片自动换行；全部中文界面）'
});
