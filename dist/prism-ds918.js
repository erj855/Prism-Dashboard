/**
 * Prism DS918+ Card
 * Synology DiskStation DS918+ 4-bay desktop NAS card in the Prism NAS family:
 * a dark charcoal chassis in three-quarter view (front panel plus the right
 * side panel with vent slots and the embossed vertical Synology logo), four
 * wide hot-swap drive trays with vent slats and release handles, and a right
 * control column (Synology wordmark, power button, STATUS / ALERT / LAN1 /
 * LAN2 LEDs, model label and front USB 3.0 port). Below the artwork: storage
 * volume usage bar, CPU / memory / temperature / network tiles, per-drive
 * temperature chips and a fan speed mode selector. The card sizes itself to
 * its content.
 *
 * Entity options (defaults match the HA synology_dsm entities of device "xjtd";
 * replace them with the entities of your own DS918+ if you have one):
 *   name                      - card title (default 群晖 DS918+)
 *   model                     - model label (default DS918+)
 *   volume_used_sensor        - volume usage (%)          (sensor.xjtd_volume_1_volume_used)
 *   volume_used_space_sensor  - volume used space (TB)    (sensor.xjtd_volume_1_used_space)
 *   volume_total_size_sensor  - volume total size (TB)    (sensor.xjtd_volume_1_total_size)
 *   volume_status_sensor      - volume status             (sensor.xjtd_volume_1_status)
 *   cpu_sensor                - CPU utilization (%)       (sensor.xjtd_cpu_utilization_total)
 *   memory_sensor             - memory usage (%)          (sensor.xjtd_memory_usage_real)
 *   temperature_sensor        - system temperature (°C)   (sensor.xjtd_temperature)
 *   uptime_sensor             - last boot timestamp       (sensor.xjtd_last_boot)
 *   download_sensor           - download throughput       (sensor.xjtd_download_throughput)
 *   upload_sensor             - upload throughput         (sensor.xjtd_upload_throughput)
 *   fan_mode_entity           - fan speed mode select     (select.cun_chu_xjtd_fan_speed_mode)
 *   drive_prefix              - drive entity prefix       (sensor.xjtd_drive_ → <prefix><n>_status / _temperature)
 *   drive_alert_prefix        - drive alert prefix        (binary_sensor.xjtd_drive_ → <prefix><n>_exceeded_max_bad_sectors / _below_min_remaining_life)
 *   drive_count               - number of drive bays      (default 4, max 4)
 */

const PN_ACCENT = '#2dd4bf';
const PN_COLORS = {
  ok: '#34d399',
  warn: '#fbbf24',
  bad: '#f87171',
  muted: '#64748b',
  dim: '#475569'
};

const PN_DRIVE_OK = ['normal', 'healthy', 'system_partition'];
const PN_DRIVE_BAD = ['crashed', 'degraded', 'failed', 'critical', 'broken'];
const PN_DRIVE_STATUS_LABELS = {
  normal: '正常',
  healthy: '正常',
  system_partition: '系统分区',
  initializing: '初始化中',
  not_initialized: '未初始化',
  crashed: '已损毁',
  degraded: '已降级',
  failed: '故障',
  critical: '严重',
  broken: '损毁'
};
const PN_VOLUME_STATUS_LABELS = {
  normal: '正常',
  healthy: '正常',
  crashed: '已损毁',
  degraded: '已降级',
  background: '后台检查中'
};

const PN_FAN_META = {
  quiet: { label: '静音', icon: 'mdi:fan-speed-1' },
  cool: { label: '冷却', icon: 'mdi:fan-speed-2' },
  full_speed: { label: '全速', icon: 'mdi:fan-speed-3' }
};
const PN_FAN_ALIASES = {
  quiet: ['quiet', 'low', 'silent', '静音', '低速', '安静'],
  cool: ['cool', 'cooling', 'medium', '冷却', '中速', '制冷'],
  full_speed: ['full_speed', 'full-speed', 'full speed', 'full', 'max', '全速', '高速', '最大']
};

class PrismDs918Card extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._config = null;
    this._rendered = false;
    this._pendingFan = null;
    this._fanSig = null;
    this._refreshTimer = null;

    // Delegated listeners live on the shadow root, so they survive re-renders
    this.shadowRoot.addEventListener('click', (e) => {
      const target = e.target;
      const fanBtn = target.closest?.('.fan-btn');
      if (fanBtn && !fanBtn.disabled) {
        this._setFan(fanBtn.dataset.option);
        return;
      }
      const infoEl = target.closest?.('[data-more-info]');
      if (infoEl) {
        this._openMoreInfo(infoEl.dataset.moreInfo);
      }
    });
  }

  static getStubConfig() {
    return {
      name: '群晖 DS918+',
      model: 'DS918+',
      volume_used_sensor: 'sensor.xjtd_volume_1_volume_used',
      volume_used_space_sensor: 'sensor.xjtd_volume_1_used_space',
      volume_total_size_sensor: 'sensor.xjtd_volume_1_total_size',
      volume_status_sensor: 'sensor.xjtd_volume_1_status',
      cpu_sensor: 'sensor.xjtd_cpu_utilization_total',
      memory_sensor: 'sensor.xjtd_memory_usage_real',
      temperature_sensor: 'sensor.xjtd_temperature',
      uptime_sensor: 'sensor.xjtd_last_boot',
      download_sensor: 'sensor.xjtd_download_throughput',
      upload_sensor: 'sensor.xjtd_upload_throughput',
      fan_mode_entity: 'select.cun_chu_xjtd_fan_speed_mode',
      drive_prefix: 'sensor.xjtd_drive_',
      drive_alert_prefix: 'binary_sensor.xjtd_drive_',
      drive_count: 4
    };
  }

  static getConfigForm() {
    const sensorSel = { entity: { domain: ['sensor'] } };
    return {
      schema: [
        { name: 'name', label: '卡片名称', selector: { text: {} } },
        { name: 'model', label: '型号标签（状态行前缀）', selector: { text: {} } },
        { name: 'volume_used_sensor', label: '存储卷使用率（%）', selector: sensorSel },
        { name: 'volume_used_space_sensor', label: '存储卷已用空间', selector: sensorSel },
        { name: 'volume_total_size_sensor', label: '存储卷总空间', selector: sensorSel },
        { name: 'volume_status_sensor', label: '存储卷状态', selector: sensorSel },
        { name: 'cpu_sensor', label: 'CPU 利用率（%）', selector: sensorSel },
        { name: 'memory_sensor', label: '内存用量（%）', selector: sensorSel },
        { name: 'temperature_sensor', label: '系统温度（°C）', selector: sensorSel },
        { name: 'uptime_sensor', label: '最近启动时间（uptime）', selector: sensorSel },
        { name: 'download_sensor', label: '下载吞吐量', selector: sensorSel },
        { name: 'upload_sensor', label: '上传吞吐量', selector: sensorSel },
        { name: 'fan_mode_entity', label: '风扇模式（select.*）', selector: { entity: { domain: ['select'] } } },
        { name: 'drive_prefix', label: '硬盘实体前缀（如 sensor.xjtd_drive_）', selector: { text: {} } },
        { name: 'drive_alert_prefix', label: '硬盘告警实体前缀（如 binary_sensor.xjtd_drive_）', selector: { text: {} } },
        { name: 'drive_count', label: '硬盘位数量（DS918+ 最多 4）', selector: { number: { min: 0, max: 4, step: 1, mode: 'box' } } }
      ]
    };
  }

  setConfig(config) {
    if (!config) throw new Error('Invalid configuration');
    this._config = {
      name: '群晖 DS918+',
      model: 'DS918+',
      drive_count: 4,
      ...config
    };
    this._pendingFan = null;
    this._fanSig = null;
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
    return 9;
  }

  // ---------------------------------------------------------------------------
  // Artwork: Synology DS918+ 4-bay chassis in three-quarter view
  // (front panel with four wide hot-swap trays in a metallic bay frame — vent
  // slats, LED, number, release handle — a right control column with Synology
  // wordmark, power button, STATUS / ALERT / LAN1 / LAN2 LEDs, model label and
  // front USB 3.0 port, the right side panel with vent slots and the embossed
  // vertical Synology logo, feet and a floor shadow)
  // ---------------------------------------------------------------------------
  _nasSvg(modelLabel) {
    const FX = 16, FY = 64, FW = 356, FH = 230;
    const model = String(modelLabel || 'DS918+').replace(/[&<>"']/g, '');
    const d = (v) => (+v).toFixed(1);

    // Four wider hot-swap trays on the left; control column on the right
    const trayX0 = 34, trayW = 54, trayGap = 6, trayY = 32, trayH = 168;
    const ledY = trayY + 12;
    let bays = '', bayLeds = '';
    for (let i = 0; i < 4; i++) {
      const x = trayX0 + i * (trayW + trayGap);
      const cx = x + trayW / 2;
      let slats = '';
      for (let k = 0; k < 8; k++) {
        const sy = trayY + 34 + k * 9.4;
        slats += `<rect x="${d(cx - 12)}" y="${d(sy)}" width="24" height="2.6" rx="1.3" fill="rgba(0,0,0,0.48)"/>`;
        slats += `<rect x="${d(cx - 12)}" y="${d(sy + 2.9)}" width="24" height="1.1" rx="0.55" fill="rgba(255,255,255,0.055)"/>`;
      }
      bays += `
        <g class="bay">
          <rect x="${d(x)}" y="${trayY}" width="${trayW}" height="${trayH}" rx="5" fill="url(#pn-tray)" stroke="rgba(255,255,255,0.07)" stroke-width="0.8"/>
          <rect x="${d(x + 1.4)}" y="${trayY + 2}" width="1.4" height="${trayH - 4}" rx="0.7" fill="rgba(255,255,255,0.09)"/>
          <rect x="${d(x + trayW - 2.8)}" y="${trayY + 2}" width="1.3" height="${trayH - 4}" rx="0.65" fill="rgba(0,0,0,0.45)"/>
          <rect x="${d(cx - 12.5)}" y="${trayY + 27}" width="25" height="91" rx="4" fill="url(#pn-tray-in)" stroke="rgba(255,255,255,0.06)" stroke-width="0.7"/>
          ${slats}
          <text x="${d(cx)}" y="${d(trayY + 23)}" text-anchor="middle" font-size="6" font-weight="700" letter-spacing="0.3" fill="rgba(170,180,194,0.6)" font-family="system-ui, -apple-system, sans-serif">${i + 1}</text>
          <line x1="${d(cx - 18)}" y1="${d(trayY + trayH - 40)}" x2="${d(cx + 18)}" y2="${d(trayY + trayH - 40)}" stroke="rgba(0,0,0,0.55)" stroke-width="1.3" stroke-linecap="round"/>
          <rect x="${d(cx - 17)}" y="${d(trayY + trayH - 33)}" width="34" height="16" rx="4" fill="#14171b" stroke="rgba(255,255,255,0.09)" stroke-width="0.7"/>
          <rect x="${d(cx - 11)}" y="${d(trayY + trayH - 29.4)}" width="22" height="3.2" rx="1.6" fill="rgba(255,255,255,0.13)"/>
          <path d="M ${d(cx - 5)} ${d(trayY + trayH - 21.6)} L ${d(cx)} ${d(trayY + trayH - 24.8)} L ${d(cx + 5)} ${d(trayY + trayH - 21.6)} Z" fill="rgba(0,0,0,0.55)"/>
        </g>`;
      bayLeds += `<circle class="bay-led" data-bay="${i + 1}" cx="${d(cx)}" cy="${d(ledY)}" r="2.1" fill="#64748b"/>`;
    }

    // Right control column: Synology wordmark, power, LEDs, model, USB 3.0
    const CCX = 319, PCY = 61;
    const label = (x, y, text) => `<text x="${x}" y="${y}" font-size="5.2" font-weight="600" letter-spacing="0.35" fill="rgba(170,180,194,0.74)" font-family="system-ui, -apple-system, sans-serif">${text}</text>`;
    const ledRow = (cls, cy, text) => `<circle class="${cls}" cx="300" cy="${cy}" r="2.1" fill="#64748b"/>` + label(306, cy + 1.9, text);

    // Side ventilation slots (follow the perspective slope of the side panel)
    let sideVents = '';
    for (let r = 0; r < 5; r++) {
      const y = 88 + r * 4.8;
      sideVents += `<path d="M 380 ${d(y)} L 417 ${d(y + 11)}" stroke="rgba(0,0,0,0.5)" stroke-width="2.3" stroke-linecap="round"/>`;
      sideVents += `<path d="M 380 ${d(y + 1.8)} L 417 ${d(y + 12.8)}" stroke="rgba(255,255,255,0.05)" stroke-width="0.9" stroke-linecap="round"/>`;
    }

    return `
    <svg class="nas-svg" viewBox="0 0 460 334" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="群晖 DS918+">
      <defs>
        <radialGradient id="pn-floor" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#000" stop-opacity="0.62"/>
          <stop offset="64%" stop-color="#000" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="#000" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="pn-front" x1="0" y1="0" x2="0.75" y2="1">
          <stop offset="0%" stop-color="#3c424a"/>
          <stop offset="42%" stop-color="#2a2f36"/>
          <stop offset="100%" stop-color="#1b1f24"/>
        </linearGradient>
        <linearGradient id="pn-strip" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.07"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="pn-topsheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="pn-botshade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0.42"/>
        </linearGradient>
        <linearGradient id="pn-side" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#1f2328"/>
          <stop offset="48%" stop-color="#14171b"/>
          <stop offset="100%" stop-color="#0c0e11"/>
        </linearGradient>
        <linearGradient id="pn-frame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#5b626b"/>
          <stop offset="46%" stop-color="#3e444c"/>
          <stop offset="100%" stop-color="#2b3037"/>
        </linearGradient>
        <linearGradient id="pn-tray" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3a4048"/>
          <stop offset="46%" stop-color="#2c3138"/>
          <stop offset="100%" stop-color="#23272d"/>
        </linearGradient>
        <linearGradient id="pn-tray-in" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2f353d"/>
          <stop offset="100%" stop-color="#262b32"/>
        </linearGradient>
        <radialGradient id="pn-pw" cx="38%" cy="30%" r="82%">
          <stop offset="0%" stop-color="#3d444e"/>
          <stop offset="55%" stop-color="#262b32"/>
          <stop offset="100%" stop-color="#161a1e"/>
        </radialGradient>
        <linearGradient id="pn-usb" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4a86ea"/>
          <stop offset="60%" stop-color="#2563eb"/>
          <stop offset="100%" stop-color="#1a45a0"/>
        </linearGradient>
        <clipPath id="pn-side-clip">
          <path d="M 366 62 L 420 80 Q 430 83 430 95 L 430 253 Q 430 264 419 268 L 366 294 Z"/>
        </clipPath>
        <clipPath id="pn-front-clip">
          <rect x="0" y="0" width="${FW}" height="${FH}" rx="14"/>
        </clipPath>
      </defs>

      <!-- floor shadow -->
      <ellipse cx="226" cy="309" rx="218" ry="10" fill="url(#pn-floor)"/>

      <!-- base skirt + rubber feet -->
      <path d="M 26 288 L 368 288 L 428 260 L 428 271 L 366 302 L 26 302 Z" fill="#0a0b0d"/>
      <rect x="52" y="297" width="44" height="9" rx="3" fill="#050607"/>
      <rect x="144" y="297" width="44" height="9" rx="3" fill="#050607"/>
      <rect x="236" y="297" width="44" height="9" rx="3" fill="#050607"/>
      <rect x="322" y="297" width="44" height="9" rx="3" fill="#050607"/>
      <path d="M 384 291 L 424 273 L 424 279 L 384 297 Z" fill="#050607"/>

      <!-- right side panel with vent slots + embossed Synology logo -->
      <path d="M 366 62 L 420 80 Q 430 83 430 95 L 430 253 Q 430 264 419 268 L 366 294 Z" fill="url(#pn-side)" stroke="rgba(255,255,255,0.07)" stroke-width="1"/>
      <g clip-path="url(#pn-side-clip)">
        ${sideVents}
        <path d="M 370 66 L 419 82" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1.4" stroke-linecap="round"/>
        <g transform="translate(404 190) rotate(90)" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="700" font-size="27" letter-spacing="1.2">
          <text x="-0.8" y="-0.8" fill="rgba(255,255,255,0.05)">Synology</text>
          <text x="0.8" y="0.8" fill="rgba(0,0,0,0.5)">Synology</text>
          <text x="0" y="0" fill="rgba(255,255,255,0.042)">Synology</text>
        </g>
      </g>

      <!-- front panel -->
      <g transform="translate(${FX} ${FY})">
        <rect x="0" y="0" width="${FW}" height="${FH}" rx="14" fill="url(#pn-front)"/>
        <g clip-path="url(#pn-front-clip)">
          <rect x="0" y="0" width="${FW}" height="34" fill="url(#pn-strip)"/>
          <rect x="0" y="0" width="${FW}" height="8" fill="url(#pn-topsheen)"/>
          <rect x="0" y="${FH - 28}" width="${FW}" height="28" fill="url(#pn-botshade)"/>
        </g>
        <rect x="0.7" y="0.7" width="${FW - 1.4}" height="${FH - 1.4}" rx="13.4" fill="none" stroke="rgba(255,255,255,0.11)" stroke-width="1.1"/>
        <line x1="16" y1="2.4" x2="${FW - 16}" y2="2.4" stroke="rgba(255,255,255,0.2)" stroke-width="1" stroke-linecap="round"/>

        <!-- bay frame + recessed cavity -->
        <rect x="22" y="20" width="258" height="192" rx="13" fill="url(#pn-frame)" stroke="rgba(255,255,255,0.09)" stroke-width="1"/>
        <rect x="23.4" y="21.4" width="255.2" height="189.2" rx="11.8" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="1"/>
        <rect x="28" y="26" width="246" height="180" rx="8" fill="#0a0c0f"/>
        <rect x="28" y="26" width="246" height="180" rx="8" fill="none" stroke="rgba(0,0,0,0.65)" stroke-width="1.4"/>

        <!-- four drive trays + LEDs -->
        ${bays}
        <rect x="28" y="200" width="246" height="4" fill="#050607"/>
        ${bayLeds}

        <!-- right control column -->
        <text x="${CCX}" y="39" text-anchor="middle" font-size="9" font-weight="700" letter-spacing="0.5" fill="rgba(232,238,244,0.92)" font-family="system-ui, -apple-system, sans-serif">Synology<tspan dx="0.4" dy="-3.6" font-size="3.6" letter-spacing="0.1" font-weight="600">®</tspan></text>

        <rect class="power-ring" x="301" y="47" width="36" height="28" rx="7" fill="none" stroke="rgba(45,212,191,0.7)" stroke-width="1.3"/>
        <rect x="303" y="49" width="32" height="24" rx="5.5" fill="url(#pn-pw)" stroke="rgba(255,255,255,0.14)" stroke-width="0.9"/>
        <path d="M ${CCX + 2.4} ${PCY - 3.9} A 5 5 0 1 1 ${CCX - 2.4} ${PCY - 3.9}" fill="none" stroke="rgba(214,228,242,0.86)" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="${CCX}" y1="${PCY - 6.1}" x2="${CCX}" y2="${PCY - 0.6}" stroke="rgba(214,228,242,0.86)" stroke-width="1.5" stroke-linecap="round"/>

        ${ledRow('sys-led', 93, 'STATUS')}
        ${ledRow('alert-led', 109, 'ALERT')}
        ${ledRow('lan-led', 125, 'LAN1')}
        ${ledRow('lan-led lan2', 141, 'LAN2')}

        <text x="${CCX}" y="169" text-anchor="middle" font-size="9.4" font-weight="700" letter-spacing="0.7" fill="rgba(208,216,226,0.88)" font-family="system-ui, -apple-system, sans-serif">${model}</text>
        <line x1="292" y1="176" x2="346" y2="176" stroke="rgba(255,255,255,0.09)" stroke-width="1"/>

        <!-- front USB 3.0 port -->
        <rect x="304" y="184" width="30" height="11" rx="2.4" fill="#0f1114" stroke="rgba(255,255,255,0.14)" stroke-width="0.8"/>
        <rect x="307.4" y="186.6" width="23.2" height="5.8" rx="1.1" fill="url(#pn-usb)"/>
        <rect x="310" y="188" width="10" height="1.6" rx="0.5" fill="rgba(255,255,255,0.24)"/>
        <text x="${CCX}" y="204.6" text-anchor="middle" font-size="4.8" font-weight="600" letter-spacing="0.35" fill="rgba(170,180,194,0.66)" font-family="system-ui, -apple-system, sans-serif">USB 3.0</text>
      </g>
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

  _driveCount() {
    const raw = Number(this._config?.drive_count);
    if (!Number.isFinite(raw)) return 4;
    return Math.max(0, Math.min(4, Math.round(raw)));
  }

  _render() {
    if (!this._config) return;
    const cfg = this._config;
    const moreInfo = (id) => (id ? ` data-more-info="${this._esc(id)}"` : '');
    const driveCount = cfg.drive_prefix ? this._driveCount() : 0;
    let drivesHtml = '';
    for (let i = 1; i <= driveCount; i++) {
      drivesHtml += `
        <button class="drive" type="button" data-idx="${i}"${moreInfo(`${cfg.drive_prefix}${i}_status`)}>
          <span class="drive-led"></span>
          <span class="drive-name">盘 ${i}</span>
          <span class="drive-temp">--</span>
        </button>`;
    }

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
          gap: 12px;
          padding: 22px 22px 20px;
          border-radius: 32px;
          overflow: hidden;
          color: #fff;
          user-select: none;
          --accent: ${PN_ACCENT};
          --vol-color: #34d399;
          --vol-soft: rgba(52, 211, 153, 0.2);
          background:
            radial-gradient(120% 78% at 50% 0%, rgba(44, 82, 88, 0.5) 0%, rgba(24, 34, 40, 0.9) 52%, rgba(15, 20, 24, 0.96) 100%);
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
        }
        .bottom {
          align-self: stretch;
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
          color: #86e5d8;
          background: linear-gradient(145deg, #26333a, #1c262c);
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
          filter: drop-shadow(0 0 5px rgba(45, 212, 191, 0.25));
        }
        .is-online .icon-badge {
          color: #a7f3e8;
          box-shadow: 3px 3px 6px rgba(0, 0, 0, 0.4), 0 0 16px rgba(45, 212, 191, 0.26), inset 1px 1px 2px rgba(0, 0, 0, 0.1);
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
          flex-shrink: 0;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.28);
          transition: background 0.3s ease, box-shadow 0.3s ease;
        }
        .card[data-status="ok"] .status-dot {
          background: #34d399;
          box-shadow: 0 0 8px rgba(52, 211, 153, 0.85);
        }
        .card[data-status="warn"] .status-dot {
          background: #fbbf24;
          box-shadow: 0 0 8px rgba(251, 191, 36, 0.8);
        }
        .status-text {
          font-size: 11.5px;
          color: rgba(255, 255, 255, 0.55);
          letter-spacing: 0.2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .usage-now {
          text-align: right;
          flex-shrink: 0;
          line-height: 1;
          transition: opacity 0.3s ease;
        }
        .usage-value {
          display: flex;
          justify-content: flex-end;
          align-items: baseline;
          gap: 2px;
          font-variant-numeric: tabular-nums;
        }
        .usage-pct {
          font-size: 30px;
          font-weight: 700;
          letter-spacing: -0.8px;
          color: var(--vol-color);
          transition: color 0.4s ease;
          text-shadow: 0 0 18px var(--vol-soft);
        }
        .usage-unit {
          font-size: 11px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.45);
        }
        .usage-caption {
          display: block;
          margin-top: 5px;
          font-size: 10px;
          color: rgba(255, 255, 255, 0.45);
          letter-spacing: 0.4px;
          white-space: nowrap;
          transition: color 0.3s ease;
        }

        /* Stage / illustration */
        .stage {
          position: relative;
          align-self: stretch;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 34px 0 2px;
        }
        .stage::before {
          content: "";
          position: absolute;
          left: 50%;
          top: 52%;
          width: 100%;
          aspect-ratio: 1 / 0.8;
          max-width: 360px;
          transform: translate(-50%, -50%);
          border-radius: 50%;
          background: radial-gradient(closest-side, rgba(45, 212, 191, 0.16), transparent 72%);
          opacity: 0;
          transition: opacity 0.6s ease;
          pointer-events: none;
        }
        .is-online .stage::before { opacity: 1; }
        .nas-svg {
          position: relative;
          width: 100%;
          max-width: 340px;
          height: auto;
          display: block;
          overflow: visible;
          filter: drop-shadow(0 16px 22px rgba(0, 0, 0, 0.42));
        }
        .stage-chip {
          position: absolute;
          top: 2px;
          left: 2px;
          z-index: 2;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 5px 9px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 600;
          color: #b7f5ea;
          background: rgba(12, 26, 28, 0.55);
          border: 1px solid rgba(94, 234, 212, 0.18);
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
        .power-ring, .sys-led, .alert-led, .lan-led { transition: opacity 0.4s ease, stroke 0.4s ease, fill 0.4s ease; }
        .is-online .power-ring { animation: pnBreath 3.2s ease-in-out infinite; }
        .is-online .lan-led { animation: pnBlink 1.6s steps(1, end) infinite; }
        .is-online .lan-led.lan2 { animation-delay: 0.4s; }
        .is-online .lan-led.lan3 { animation-delay: 0.8s; }
        .is-online .lan-led.lan4 { animation-delay: 1.2s; }
        @keyframes pnBreath {
          0%, 100% { opacity: 0.22; }
          50% { opacity: 0.9; }
        }
        @keyframes pnBlink {
          0%, 55% { opacity: 1; }
          56%, 100% { opacity: 0.25; }
        }

        /* Storage volume */
        .volume {
          display: block;
          width: 100%;
          margin-top: 2px;
          padding: 10px 14px 11px;
          border-radius: 18px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.07);
          color: inherit;
          font-family: inherit;
          text-align: left;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: border-color 0.25s ease, background 0.25s ease;
        }
        .volume:hover { border-color: rgba(45, 212, 191, 0.28); background: rgba(255, 255, 255, 0.055); }
        .volume[hidden] { display: none; }
        .usage-now[hidden] { display: none; }
        .volume-head {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          margin-bottom: 7px;
          font-size: 11.5px;
          letter-spacing: 0.3px;
        }
        .volume-title { color: rgba(255, 255, 255, 0.62); }
        .volume-space {
          color: rgba(255, 255, 255, 0.45);
          font-size: 10.5px;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .volume-bar {
          display: block;
          height: 6px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.09);
          overflow: hidden;
        }
        .volume-fill {
          display: block;
          height: 100%;
          width: 0%;
          border-radius: 999px;
          background: linear-gradient(90deg, #0ea5e9, var(--vol-color, #34d399));
          transition: width 0.5s ease;
        }

        /* Stat tiles */
        .stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 8px;
          margin-top: 8px;
        }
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
          transition: background 0.25s ease, border-color 0.25s ease, transform 0.12s ease;
        }
        .stat:hover { background: rgba(255, 255, 255, 0.07); border-color: rgba(45, 212, 191, 0.22); }
        .stat:active { transform: scale(0.97); }
        .stat ha-icon {
          --mdc-icon-size: 16px;
          width: 16px;
          height: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--accent);
          opacity: 0.85;
        }
        .stat-value {
          font-size: 15.5px;
          font-weight: 700;
          letter-spacing: -0.2px;
          line-height: 1.15;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
          transition: color 0.3s ease;
        }
        .stat-label {
          max-width: 100%;
          font-size: 10px;
          color: rgba(255, 255, 255, 0.45);
          letter-spacing: 0.2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* Drive chips */
        .drives {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 6px;
          margin-top: 8px;
        }
        .drives[hidden] { display: none; }
        .drive {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
          min-height: 29px;
          padding: 0 8px;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.055);
          background: rgba(255, 255, 255, 0.035);
          color: rgba(255, 255, 255, 0.72);
          font-family: inherit;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.2px;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease, transform 0.12s ease, opacity 0.25s ease;
        }
        .drive:hover { background: rgba(255, 255, 255, 0.065); border-color: rgba(45, 212, 191, 0.22); }
        .drive:active { transform: scale(0.97); }
        .drive-led {
          width: 7px;
          height: 7px;
          flex-shrink: 0;
          border-radius: 50%;
          background: #34d399;
          box-shadow: 0 0 6px rgba(52, 211, 153, 0.75);
          transition: background 0.3s ease, box-shadow 0.3s ease;
        }
        .drive-name {
          flex: 1 1 auto;
          text-align: left;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .drive-temp {
          font-variant-numeric: tabular-nums;
          font-weight: 700;
          color: rgba(255, 255, 255, 0.85);
          white-space: nowrap;
        }
        .drive[data-level="muted"] { opacity: 0.55; }
        .drive[data-level="muted"] .drive-led { background: #475569; box-shadow: none; }
        .drive[data-level="warn"] .drive-led { background: #fbbf24; box-shadow: 0 0 6px rgba(251, 191, 36, 0.8); }
        .drive[data-level="warn"] .drive-temp { color: #fbbf24; }
        .drive[data-level="bad"] { border-color: rgba(248, 113, 113, 0.35); }
        .drive[data-level="bad"] .drive-led { background: #f87171; box-shadow: 0 0 7px rgba(248, 113, 113, 0.9); }
        .drive[data-level="bad"] .drive-temp { color: #f87171; }

        /* Fan speed mode */
        .fan { margin-top: 8px; }
        .fan[hidden] { display: none; }
        .fan-head {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          margin-bottom: 5px;
          font-size: 11.5px;
          letter-spacing: 0.3px;
        }
        .fan-title { color: rgba(255, 255, 255, 0.55); padding-left: 4px; }
        .fan-hint { font-size: 10.5px; font-weight: 600; color: var(--accent); }
        .fan-hint:empty { display: none; }
        .fan-modes {
          display: grid;
          grid-auto-flow: column;
          grid-auto-columns: minmax(0, 1fr);
          gap: 6px;
          padding: 4px;
          border-radius: 20px;
          background: rgba(255, 255, 255, 0.045);
          border: 1px solid rgba(255, 255, 255, 0.07);
        }
        .fan-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          min-width: 0;
          min-height: 35px;
          padding: 4px;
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
        .fan-btn ha-icon {
          --mdc-icon-size: 17px;
          width: 17px;
          height: 17px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .fan-btn span {
          line-height: 1.1;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .fan-btn:not(:disabled):hover { background: rgba(255, 255, 255, 0.07); color: rgba(255, 255, 255, 0.85); }
        .fan-btn:not(:disabled):active { transform: scale(0.96); }
        .fan-btn:disabled { opacity: 0.4; cursor: default; }
        .fan-btn.active {
          color: #ccfbf1;
          border-color: rgba(45, 212, 191, 0.5);
          background: linear-gradient(150deg, rgba(45, 212, 191, 0.28), rgba(45, 212, 191, 0.07));
          box-shadow: 0 6px 16px -8px rgba(45, 212, 191, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .fan-btn.active ha-icon { color: #5eead4; filter: drop-shadow(0 0 6px rgba(45, 212, 191, 0.45)); }

        .card.is-offline .stage,
        .card.is-offline .volume,
        .card.is-offline .stats,
        .card.is-offline .drives,
        .card.is-offline .fan,
        .card.is-offline .usage-now { opacity: 0.5; }

        .volume:focus-visible,
        .stat:focus-visible,
        .drive:focus-visible,
        .fan-btn:focus-visible {
          outline: 2px solid rgba(94, 234, 212, 0.7);
          outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          .is-online .power-ring,
          .is-online .lan-led {
            animation: none;
          }
          .is-online .power-ring { opacity: 0.7; }
        }
      </style>
      <div class="card" data-status="offline">
        <div class="header">
          <div class="identity">
            <div class="icon-badge"><ha-icon icon="mdi:nas"></ha-icon></div>
            <div class="title-block">
              <div class="name"></div>
              <div class="status-line"><span class="status-dot"></span><span class="status-text">--</span></div>
            </div>
          </div>
          <div class="usage-now">
            <div class="usage-value"><span class="usage-pct">--</span><span class="usage-unit">%</span></div>
            <div class="usage-label"><span class="usage-caption">存储卷</span></div>
          </div>
        </div>

        <div class="stage">
          ${this._nasSvg(cfg.model)}
          <div class="stage-chip" hidden><ha-icon icon="mdi:clock-outline"></ha-icon><span class="chip-text"></span></div>
        </div>

        <div class="bottom">
          <button class="volume" type="button"${moreInfo(cfg.volume_used_sensor)}>
            <span class="volume-head">
              <span class="volume-title">${this._esc(cfg.volume_name || '存储卷 1')}</span>
              <span class="volume-space"></span>
            </span>
            <span class="volume-bar"><span class="volume-fill"></span></span>
          </button>

          <div class="stats">
            <button class="stat" type="button"${moreInfo(cfg.cpu_sensor)}>
              <ha-icon icon="mdi:cpu-64-bit"></ha-icon>
              <span class="stat-value" data-k="cpu">--</span>
              <span class="stat-label">CPU</span>
            </button>
            <button class="stat" type="button"${moreInfo(cfg.memory_sensor)}>
              <ha-icon icon="mdi:memory"></ha-icon>
              <span class="stat-value" data-k="mem">--</span>
              <span class="stat-label">内存</span>
            </button>
            <button class="stat" type="button"${moreInfo(cfg.temperature_sensor)}>
              <ha-icon icon="mdi:thermometer"></ha-icon>
              <span class="stat-value" data-k="temp">--</span>
              <span class="stat-label">系统温度</span>
            </button>
            <button class="stat" type="button"${moreInfo(cfg.download_sensor || cfg.upload_sensor)}>
              <ha-icon icon="mdi:swap-vertical"></ha-icon>
              <span class="stat-value" data-k="down">--</span>
              <span class="stat-label" data-k="net-label">网络</span>
            </button>
          </div>

          <div class="drives"${driveCount ? '' : ' hidden'}>
            ${drivesHtml}
          </div>

          <div class="fan"${cfg.fan_mode_entity ? '' : ' hidden'}>
            <div class="fan-head"><span class="fan-title">风扇模式</span><span class="fan-hint"></span></div>
            <div class="fan-modes" role="group" aria-label="风扇模式"></div>
          </div>
        </div>
      </div>`;

    this._rendered = true;
    const root = this.shadowRoot;
    const statRefs = {};
    for (const el of root.querySelectorAll('.stat')) {
      const value = el.querySelector('.stat-value');
      statRefs[value?.dataset.k] = { root: el, value, label: el.querySelector('.stat-label') };
    }
    const driveRefs = [];
    for (const el of root.querySelectorAll('.drive')) {
      driveRefs.push({
        root: el,
        led: el.querySelector('.drive-led'),
        name: el.querySelector('.drive-name'),
        temp: el.querySelector('.drive-temp')
      });
    }
    const driveCount2 = driveRefs.length;
    const bayLeds = Array.from(root.querySelectorAll('.bay-led'));
    this._refs = {
      card: root.querySelector('.card'),
      name: root.querySelector('.name'),
      statusText: root.querySelector('.status-text'),
      usageNow: root.querySelector('.usage-now'),
      usagePct: root.querySelector('.usage-pct'),
      usageUnit: root.querySelector('.usage-unit'),
      usageCaption: root.querySelector('.usage-caption'),
      stageChip: root.querySelector('.stage-chip'),
      chipText: root.querySelector('.chip-text'),
      volume: root.querySelector('.volume'),
      volumeTitle: root.querySelector('.volume-title'),
      volumeSpace: root.querySelector('.volume-space'),
      volumeFill: root.querySelector('.volume-fill'),
      stats: statRefs,
      drivesWrap: root.querySelector('.drives'),
      drives: driveRefs,
      bayLeds,
      sysLed: root.querySelector('.sys-led'),
      alertLed: root.querySelector('.alert-led'),
      lanLeds: Array.from(root.querySelectorAll('.lan-led')),
      powerRing: root.querySelector('.power-ring'),
      fanWrap: root.querySelector('.fan'),
      fanHint: root.querySelector('.fan-hint'),
      fanModes: root.querySelector('.fan-modes'),
      fanBtns: []
    };
    this._bayCount = Math.min(driveCount2, bayLeds.length);
    this._fanSig = null;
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

  _num(id) {
    const state = this._state(id);
    if (!this._isUsable(state)) return NaN;
    const n = parseFloat(state.state);
    return Number.isFinite(n) ? n : NaN;
  }

  _fmtNum(v) {
    if (!Number.isFinite(v)) return '--';
    return Number.isInteger(v) ? String(v) : String(parseFloat(v.toFixed(1)));
  }

  _fmtSpace(v) {
    if (!Number.isFinite(v)) return '--';
    return String(parseFloat(v.toFixed(2)));
  }

  // Throughput in kB/s → compact label (K = kB/s, M = MB/s, G = GB/s)
  _fmtRate(kbps) {
    if (!Number.isFinite(kbps)) return '--';
    const v = Math.max(0, kbps);
    if (v < 0.05) return '0K';
    if (v >= 1048576) {
      const g = v / 1048576;
      return `${g >= 10 ? Math.round(g) : g.toFixed(1)}G`;
    }
    if (v >= 1024) {
      const m = v / 1024;
      return `${m >= 10 ? Math.round(m) : m.toFixed(1)}M`;
    }
    if (v >= 100) return `${Math.round(v)}K`;
    return `${v.toFixed(1)}K`;
  }

  _rateKb(entityId) {
    const state = this._state(entityId);
    if (!this._isUsable(state)) return NaN;
    const n = parseFloat(state.state);
    if (!Number.isFinite(n)) return NaN;
    const unit = String(state.attributes?.unit_of_measurement || 'kB/s').trim().toLowerCase().replace(/\s+/g, '');
    if (unit === 'b/s' || unit === 'byte/s' || unit === 'bytes/s') return n / 1000;
    if (unit === 'mb/s' || unit === 'mbyte/s') return n * 1000;
    if (unit === 'gb/s') return n * 1000 * 1000;
    return n;
  }

  _fmtUptime(iso) {
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return '';
    let mins = Math.max(0, Math.floor((Date.now() - t) / 60000));
    const days = Math.floor(mins / 1440);
    mins -= days * 1440;
    const hours = Math.floor(mins / 60);
    const rem = mins % 60;
    if (days > 0) return `已运行 ${days} 天 ${hours} 小时`;
    if (hours > 0) return `已运行 ${hours} 小时 ${rem} 分`;
    return `已运行 ${rem} 分钟`;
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

  _drivesInfo() {
    const cfg = this._config || {};
    const prefix = cfg.drive_prefix;
    const alertPrefix = cfg.drive_alert_prefix;
    const count = prefix ? this._driveCount() : 0;
    const list = [];
    const bad = [];
    const warn = [];
    if (!prefix || count <= 0) return { list, bad, warn };

    for (let i = 1; i <= count; i++) {
      const statusId = `${prefix}${i}_status`;
      const tempId = `${prefix}${i}_temperature`;
      const statusState = this._state(statusId);
      const tempState = this._state(tempId);
      const statusRaw = this._isUsable(statusState) ? String(statusState.state).trim().toLowerCase() : '';
      const temp = this._isUsable(tempState) ? parseFloat(tempState.state) : NaN;
      let alert = false;
      if (alertPrefix) {
        for (const suffix of ['_exceeded_max_bad_sectors', '_below_min_remaining_life']) {
          const b = this._state(`${alertPrefix}${i}${suffix}`);
          if (this._isUsable(b) && b.state === 'on') alert = true;
        }
      }
      let level;
      if (!this._isUsable(statusState)) level = 'muted';
      else if (alert || PN_DRIVE_BAD.includes(statusRaw)) level = 'bad';
      else if (!PN_DRIVE_OK.includes(statusRaw)) level = 'warn';
      else level = 'ok';
      if (level === 'ok' && Number.isFinite(temp)) {
        if (temp >= 55) level = 'bad';
        else if (temp >= 45) level = 'warn';
      }
      if (level === 'bad') bad.push(i);
      else if (level === 'warn') warn.push(i);
      list.push({ i, statusId, tempId, statusRaw, temp, alert, level });
    }
    return { list, bad, warn };
  }

  _fanMeta(raw) {
    const key = String(raw ?? '').trim().toLowerCase();
    for (const k of Object.keys(PN_FAN_ALIASES)) {
      if (PN_FAN_ALIASES[k].includes(key)) return { key: k, ...PN_FAN_META[k] };
    }
    return { key, label: String(raw ?? '').trim() || '模式', icon: 'mdi:fan' };
  }

  _fanInfo() {
    const cfg = this._config || {};
    const id = cfg.fan_mode_entity;
    const state = this._state(id);
    const usable = this._isUsable(state);
    const attrs = state?.attributes || {};
    const options = Array.isArray(attrs.options) ? attrs.options.slice() : [];
    const current = this._pendingActive(this._pendingFan) ? this._pendingFan.value : (usable ? state.state : null);
    return {
      id,
      state,
      usable,
      options,
      current,
      domain: id ? id.split('.')[0] : ''
    };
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

  _setFan(option) {
    const id = this._config?.fan_mode_entity;
    if (!id || option == null) return;
    const domain = id.split('.')[0];
    if (domain !== 'select') return;
    this._pendingFan = { value: option, ts: Date.now() };
    this._update();
    this._scheduleRefresh();
    try {
      const call = this._hass?.callService?.('select', 'select_option', { entity_id: id, option });
      if (call && typeof call.catch === 'function') call.catch(() => {});
    } catch (e) {
      // ignore service errors, the pending state times out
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
    const setVar = (name, value) => {
      if (card.style.getPropertyValue(name) !== value) card.style.setProperty(name, value);
    };

    // Connectivity: primary sensors decide online / offline / unconfigured
    const primaryIds = [cfg.volume_used_sensor, cfg.cpu_sensor, cfg.temperature_sensor].filter(Boolean);
    const primaryStates = primaryIds.map((id) => this._state(id));
    const configured = primaryIds.length > 0 && primaryStates.some((s) => !!s);
    const offline = configured && primaryStates.every((s) => !this._isUsable(s));

    // Volume
    const volPctRaw = this._num(cfg.volume_used_sensor);
    const hasVol = Number.isFinite(volPctRaw);
    const volPct = hasVol ? Math.max(0, Math.min(100, volPctRaw)) : NaN;
    const volStatusState = this._state(cfg.volume_status_sensor);
    const volStatusRaw = this._isUsable(volStatusState) ? String(volStatusState.state).trim().toLowerCase() : '';
    const volStatusLabel = volStatusRaw ? (PN_VOLUME_STATUS_LABELS[volStatusRaw] || volStatusRaw) : '';
    const volWarn = !!volStatusRaw && volStatusRaw !== 'normal' && volStatusRaw !== 'healthy';
    const volColor = !hasVol ? '#94a3b8' : (volPct >= 90 ? PN_COLORS.bad : (volPct >= 80 ? PN_COLORS.warn : PN_COLORS.ok));
    const volSoft = !hasVol ? 'rgba(148, 163, 184, 0.16)' : (volPct >= 90 ? 'rgba(248, 113, 113, 0.24)' : (volPct >= 80 ? 'rgba(251, 191, 36, 0.22)' : 'rgba(52, 211, 153, 0.2)'));

    // Drives
    const drivesInfo = this._drivesInfo();
    const driveIssue = drivesInfo.bad.length > 0 || drivesInfo.warn.length > 0;

    // Overall status
    let statusKey = 'ok';
    if (!configured) statusKey = 'none';
    else if (offline) statusKey = 'offline';
    else if (volWarn || driveIssue) statusKey = 'warn';
    card.classList.toggle('is-online', statusKey === 'ok' || statusKey === 'warn');
    card.classList.toggle('is-offline', statusKey === 'none' || statusKey === 'offline');
    if (card.dataset.status !== statusKey) card.dataset.status = statusKey;

    const model = String(cfg.model || '').trim();
    const prefix = model ? `${model} · ` : '';
    let statusText = '未配置';
    if (configured) {
      if (offline) statusText = '设备离线';
      else if (volWarn) statusText = `${prefix}存储卷${volStatusLabel || '异常'}`;
      else if (drivesInfo.bad.length) statusText = `${prefix}磁盘 ${drivesInfo.bad.join('、')} 异常`;
      else if (drivesInfo.warn.length) statusText = `${prefix}磁盘 ${drivesInfo.warn.join('、')} 注意`;
      else statusText = `${prefix}运行正常`;
    }
    setText(refs.name, cfg.name || '群晖 DS918+');
    setText(refs.statusText, statusText);

    // Volume readout (header) + bar
    if (refs.usageNow) {
      const showUsage = !!cfg.volume_used_sensor;
      if (refs.usageNow.hidden === showUsage) refs.usageNow.hidden = !showUsage;
    }
    setText(refs.usagePct, hasVol ? this._fmtNum(volPct) : '--');
    if (refs.usageUnit) {
      const unit = hasVol ? '%' : '';
      setText(refs.usageUnit, unit);
      if (refs.usageUnit.hidden !== !hasVol) refs.usageUnit.hidden = !hasVol;
    }
    setText(refs.usageCaption, volStatusLabel ? `存储卷 · ${volStatusLabel}` : '存储卷');
    if (refs.usageCaption) {
      const capColor = volWarn ? PN_COLORS.warn : '';
      if (refs.usageCaption.dataset.color !== capColor) {
        refs.usageCaption.dataset.color = capColor;
        refs.usageCaption.style.color = capColor;
      }
    }
    setVar('--vol-color', volColor);
    setVar('--vol-soft', volSoft);
    if (refs.volume) {
      const showVol = !!cfg.volume_used_sensor;
      if (refs.volume.hidden !== !showVol) refs.volume.hidden = !showVol;
      setAttr(refs.volume, 'aria-label', `存储卷 ${hasVol ? this._fmtNum(volPct) + '%' : ''}`);
      const tip = volStatusLabel ? `存储卷 ${volStatusLabel}` : '存储卷';
      if (refs.volume.title !== tip) refs.volume.title = tip;
    }
    if (refs.volumeFill) {
      const w = hasVol ? `${volPct.toFixed(1)}%` : '0%';
      if (refs.volumeFill.style.width !== w) refs.volumeFill.style.width = w;
    }
    if (refs.volumeSpace) {
      const used = this._num(cfg.volume_used_space_sensor);
      const total = this._num(cfg.volume_total_size_sensor);
      const unitState = this._state(cfg.volume_total_size_sensor) || this._state(cfg.volume_used_space_sensor);
      const unit = unitState?.attributes?.unit_of_measurement || 'TB';
      let spaceText = '';
      if (Number.isFinite(used) && Number.isFinite(total)) spaceText = `${this._fmtSpace(used)} / ${this._fmtSpace(total)} ${unit}`;
      else if (Number.isFinite(used)) spaceText = `${this._fmtSpace(used)} ${unit}`;
      else if (Number.isFinite(total)) spaceText = `${this._fmtSpace(total)} ${unit}`;
      setText(refs.volumeSpace, spaceText);
      if (refs.volumeSpace.hidden !== !spaceText) refs.volumeSpace.hidden = !spaceText;
    }

    // Stat tiles
    const setStat = (key, text, color, tip) => {
      const ref = refs.stats?.[key];
      if (!ref) return;
      setText(ref.value, text);
      if (ref.value && ref.value.dataset.color !== color) {
        ref.value.dataset.color = color;
        ref.value.style.color = color;
      }
      if (ref.root && tip && ref.root.title !== tip) ref.root.title = tip;
    };
    const cpu = this._num(cfg.cpu_sensor);
    setStat('cpu',
      Number.isFinite(cpu) ? `${this._fmtNum(cpu)}%` : '--',
      !Number.isFinite(cpu) ? '' : (cpu >= 90 ? PN_COLORS.bad : (cpu >= 70 ? PN_COLORS.warn : '')),
      'CPU 利用率（总计）');
    const mem = this._num(cfg.memory_sensor);
    setStat('mem',
      Number.isFinite(mem) ? `${this._fmtNum(mem)}%` : '--',
      !Number.isFinite(mem) ? '' : (mem >= 95 ? PN_COLORS.bad : (mem >= 80 ? PN_COLORS.warn : '')),
      '内存用量（实际）');
    const tempState = this._state(cfg.temperature_sensor);
    const temp = this._num(cfg.temperature_sensor);
    const tempUnit = tempState?.attributes?.unit_of_measurement || '°C';
    setStat('temp',
      Number.isFinite(temp) ? `${this._fmtNum(temp)}${tempUnit}` : '--',
      !Number.isFinite(temp) ? '' : (temp >= 55 ? PN_COLORS.bad : (temp >= 45 ? PN_COLORS.warn : '')),
      '系统温度');
    const down = this._rateKb(cfg.download_sensor);
    const up = this._rateKb(cfg.upload_sensor);
    const hasNet = Number.isFinite(down) || Number.isFinite(up);
    const downText = hasNet ? `↓ ${this._fmtRate(down)}` : '--';
    setStat('down', downText, '', hasNet
      ? `下行 ${Number.isFinite(down) ? this._fmtRate(down) + 'B/s' : '--'} · 上行 ${Number.isFinite(up) ? this._fmtRate(up) + 'B/s' : '--'}`
      : '网络吞吐量');
    const netLabel = refs.stats?.['down']?.label;
    setText(netLabel, Number.isFinite(up) ? `网络 ↑${this._fmtRate(up)}` : '网络');

    // Uptime chip
    const uptimeState = this._state(cfg.uptime_sensor);
    const uptimeText = configured && !offline && this._isUsable(uptimeState) ? this._fmtUptime(uptimeState.state) : '';
    if (refs.stageChip) {
      const showChip = !!uptimeText;
      if (refs.stageChip.hidden === showChip) refs.stageChip.hidden = !showChip;
      setText(refs.chipText, uptimeText);
    }

    // SVG LEDs
    const ledColor = (level) => {
      if (!configured || offline) return PN_COLORS.dim;
      if (level === 'ok') return PN_COLORS.ok;
      if (level === 'warn') return PN_COLORS.warn;
      if (level === 'bad') return PN_COLORS.bad;
      return PN_COLORS.muted;
    };
    const ledGlow = (level) => {
      if (level === 'ok') return 'drop-shadow(0 0 4px rgba(52, 211, 153, 0.85))';
      if (level === 'warn') return 'drop-shadow(0 0 4px rgba(251, 191, 36, 0.85))';
      if (level === 'bad') return 'drop-shadow(0 0 5px rgba(248, 113, 113, 0.95))';
      return 'none';
    };
    const hasDrivePrefix = !!cfg.drive_prefix;
    const paintLed = (el, color, glow) => {
      if (!el) return;
      if (el.dataset.color !== color) {
        el.dataset.color = color;
        el.style.fill = color;
      }
      if (el.dataset.glow !== glow) {
        el.dataset.glow = glow;
        el.style.filter = glow;
      }
    };
    for (let i = 0; i < refs.bayLeds.length; i++) {
      const info = drivesInfo.list[i];
      if (!hasDrivePrefix || !info) {
        paintLed(refs.bayLeds[i], configured && !offline ? PN_COLORS.muted : PN_COLORS.dim, 'none');
      } else {
        paintLed(refs.bayLeds[i], ledColor(info.level), ledGlow(info.level));
      }
    }
    const sysLedColor = !configured || offline ? PN_COLORS.dim : (statusKey === 'warn' ? PN_COLORS.warn : PN_COLORS.ok);
    paintLed(refs.sysLed, sysLedColor, statusKey === 'ok' ? ledGlow('ok') : (statusKey === 'warn' ? ledGlow('warn') : 'none'));
    const lanColor = !configured || offline ? PN_COLORS.dim : PN_COLORS.ok;
    for (const el of refs.lanLeds || []) paintLed(el, lanColor, 'none');
    paintLed(refs.alertLed, !configured || offline ? '#2b3138' : (statusKey === 'warn' ? PN_COLORS.warn : '#3a3f46'), statusKey === 'warn' ? ledGlow('warn') : 'none');
    paintLed(refs.powerRing, !configured || offline ? 'rgba(100, 116, 139, 0.55)' : 'rgba(45, 212, 191, 0.7)', 'none');

    // Drive chips
    for (let idx = 0; idx < refs.drives.length; idx++) {
      const ref = refs.drives[idx];
      const info = drivesInfo.list[idx];
      const level = (!configured || offline) ? 'muted' : (info ? info.level : 'muted');
      if (ref.root.dataset.level !== level) ref.root.dataset.level = level;
      const hasTemp = info && Number.isFinite(info.temp);
      setText(ref.temp, hasTemp ? `${this._fmtNum(info.temp)}°` : '--');
      const statusLabel = info && info.statusRaw ? (PN_DRIVE_STATUS_LABELS[info.statusRaw] || info.statusRaw) : '离线';
      const tip = info
        ? `盘 ${info.i} · ${statusLabel}${hasTemp ? ` · ${this._fmtNum(info.temp)}°C` : ''}${info.alert ? ' · 存在告警' : ''}`
        : `盘 ${idx + 1}`;
      if (ref.root.title !== tip) ref.root.title = tip;
    }

    // Fan speed mode (built lazily from the entity's option list)
    const fanInfo = this._fanInfo();
    const fanConfigured = !!cfg.fan_mode_entity;
    if (refs.fanWrap) {
      if (refs.fanWrap.hidden !== !fanConfigured) refs.fanWrap.hidden = !fanConfigured;
    }
    const fanSig = `${fanConfigured}::${fanInfo.usable}::${fanInfo.options.join('|')}`;
    if (this._fanSig !== fanSig) {
      this._fanSig = fanSig;
      const wrap = refs.fanModes;
      if (!wrap) {
        refs.fanBtns = [];
      } else if (!fanConfigured || !fanInfo.options.length) {
        wrap.innerHTML = '';
        refs.fanBtns = [];
        if (refs.fanWrap) refs.fanWrap.hidden = true;
      } else {
        wrap.innerHTML = fanInfo.options.map((raw) => {
          const meta = this._fanMeta(raw);
          return `<button class="fan-btn" data-option="${this._esc(raw)}" type="button" aria-pressed="false"><ha-icon icon="${meta.icon}"></ha-icon><span>${this._esc(meta.label)}</span></button>`;
        }).join('');
        refs.fanBtns = Array.from(wrap.querySelectorAll('.fan-btn'));
      }
    }
    const curKey = fanInfo.current !== null ? this._fanMeta(fanInfo.current).key : '';
    for (const btn of refs.fanBtns || []) {
      const active = fanInfo.usable && !!curKey && this._fanMeta(btn.dataset.option).key === curKey;
      if (btn.classList.contains('active') !== active) btn.classList.toggle('active', active);
      setAttr(btn, 'aria-pressed', active ? 'true' : 'false');
      if (btn.disabled !== !fanInfo.usable) btn.disabled = !fanInfo.usable;
      const meta = this._fanMeta(btn.dataset.option);
      const hint = fanInfo.usable ? (active ? `当前：${meta.label}` : `切换到${meta.label}`) : (fanInfo.state ? '实体离线' : '实体未找到');
      if (btn.title !== hint) btn.title = hint;
    }
    setText(refs.fanHint, fanConfigured && fanInfo.usable && curKey ? this._fanMeta(fanInfo.current).label : '');
  }
}

customElements.define('prism-ds918', PrismDs918Card);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'prism-ds918',
  name: 'Prism DS918+',
  preview: true,
  description: '群晖 DS918+ 四盘位 NAS 卡片（四分之三视角、侧面散热孔与 Synology Logo）：四盘位状态灯、存储卷用量、CPU / 内存 / 温度 / 网络瓦片、硬盘温度与风扇模式'
});
