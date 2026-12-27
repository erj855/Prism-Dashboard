/**
 * Prism PVE Card
 * Proxmox VE node card for a fanless-style mini PC / soft router (dark slate
 * chassis in three-quarter view, like the reference hardware photos): finned
 * heatsink top with a recessed 7-blade fan that spins with the real fan speed,
 * left side vent + embossed PVE wordmark and a front I/O panel with four
 * 2.5G Ethernet ports (ETH3..ETH0), DC-12V jack, COM port and status LEDs.
 * Below the artwork: node CPU / memory / storage / temperature tiles, an
 * auto-discovered guest list (QEMU VMs + LXC containers) and a separate PWM fan
 * control panel at the bottom (toggle + speed slider + RPM readout).
 *
 * Entity options (defaults match the proxmoxve_custom entities in the home HA
 * instance, node "pve"):
 *   name                 - card title (default PVE 服务器)
 *   node_entity          - node running binary sensor (binary_sensor.node_pve_status)
 *   status_entity        - node status sensor, online/offline (sensor.wang_luo_node_pve_status)
 *   version_entity       - PVE version (sensor.wang_luo_node_pve_version)
 *   uptime_entity        - last boot timestamp (sensor.node_pve_last_boot)
 *   cpu_entity           - CPU usage % (sensor.node_pve_cpu_used)
 *   memory_entity        - memory usage % (sensor.node_pve_memory_used_percentage)
 *   memory_used_entity   - memory used GB (sensor.node_pve_memory_used)
 *   memory_free_entity   - memory free GB (sensor.node_pve_memory_free)
 *   disk_entity          - storage usage % (sensor.node_pve_disk_used_percentage)
 *   disk_used_entity     - storage used GB (sensor.node_pve_disk_used)
 *   disk_free_entity     - storage free GB (sensor.node_pve_disk_free)
 *   cpu_temp_entity      - CPU temperature (sensor.pve_cpu_temp)
 *   nvme_temp_entity     - NVMe temperature (sensor.pve_nvme_temp)
 *   disk_temp_entity     - NVMe disk temperature (sensor.disk_pve_..._temperature)
 *   load_entity          - 1 min load average (sensor.wang_luo_node_pve_load_average_1_min)
 *   vm_count_entity      - running VMs (sensor.node_pve_virtual_machines_running)
 *   ct_count_entity      - running containers (sensor.node_pve_containers_running)
 *   fan_entity           - PWM fan entity, toggle + percentage (fan.esphome_fan_pwm_fan)
 *   fan_rpm_entity       - fan RPM sensor (sensor.esphome_fan_pwm_fan_rpm)
 *
 * Guests are discovered automatically from the HA state machine: every
 * binary_sensor.<qemu|lxc>_*_<id>_status entity becomes a row (running first,
 * then stopped), together with its sensor.<base>_cpu_used,
 * sensor.<base>_memory_used_percentage, sensor.wang_luo_<base>_ip_address and
 * optional button.<base>_start / button.<base>_shutdown controls.
 *
 * Interactions: tap the fan toggle or drag the speed slider to control the
 * PVE fan; tap the RPM pill, stat tiles, uptime chip or a guest row for
 * more-info; tap 启动 on a stopped guest to press button.<base>_start
 * (shutdown asks for confirmation first); the artwork opens the node more-info.
 */

const PP_ACCENT = '#2dd4bf';

const PP_DEFAULTS = {
  name: 'PVE 服务器',
  node_entity: 'binary_sensor.node_pve_status',
  status_entity: 'sensor.wang_luo_node_pve_status',
  version_entity: 'sensor.wang_luo_node_pve_version',
  uptime_entity: 'sensor.node_pve_last_boot',
  cpu_entity: 'sensor.node_pve_cpu_used',
  memory_entity: 'sensor.node_pve_memory_used_percentage',
  memory_used_entity: 'sensor.node_pve_memory_used',
  memory_free_entity: 'sensor.node_pve_memory_free',
  disk_entity: 'sensor.node_pve_disk_used_percentage',
  disk_used_entity: 'sensor.node_pve_disk_used',
  disk_free_entity: 'sensor.node_pve_disk_free',
  cpu_temp_entity: 'sensor.pve_cpu_temp',
  nvme_temp_entity: 'sensor.pve_nvme_temp',
  disk_temp_entity: 'sensor.disk_pve_lexar_ssd_nm710_1tb_dev_nvme0n1_temperature',
  load_entity: 'sensor.wang_luo_node_pve_load_average_1_min',
  vm_count_entity: 'sensor.node_pve_virtual_machines_running',
  ct_count_entity: 'sensor.node_pve_containers_running',
  fan_entity: 'fan.esphome_fan_pwm_fan',
  fan_rpm_entity: 'sensor.esphome_fan_pwm_fan_rpm'
};

const PP_TILES = [
  { key: 'cpu', icon: 'mdi:cpu-64-bit', label: 'CPU', color: '#2dd4bf' },
  { key: 'mem', icon: 'mdi:memory', label: '内存', color: '#60a5fa' },
  { key: 'disk', icon: 'mdi:harddisk', label: '存储', color: '#34d399' },
  { key: 'temp', icon: 'mdi:thermometer', label: 'CPU 温度', color: '#fbbf24' }
];

const ppEsc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const ppClamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

class PrismPveCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._config = null;
    this._rendered = false;
    this._pendingFan = null;
    this._pendingGuest = {};
    this._dragPct = null;
    this._refreshTimer = null;
    this._guestSig = '';
    this._guestRefs = {};

    this.shadowRoot.addEventListener('click', (e) => {
      const actEl = e.target.closest?.('[data-guest-act]');
      if (actEl) {
        e.stopPropagation();
        this._guestAction(actEl);
        return;
      }
      const fanBtn = e.target.closest?.('.fan-toggle');
      if (fanBtn) {
        this._toggleFan();
        return;
      }
      const infoEl = e.target.closest?.('[data-more-info]');
      if (infoEl) this._openMoreInfo(infoEl.dataset.moreInfo);
    });

    this.shadowRoot.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const g = e.target.closest?.('.guest');
      if (g && e.target === g) {
        e.preventDefault();
        g.click();
      }
    });

    this.shadowRoot.addEventListener('input', (e) => {
      if (!e.target.classList?.contains('fan-slider')) return;
      const v = Number(e.target.value);
      this._dragPct = Number.isFinite(v) ? ppClamp(Math.round(v), 0, 100) : 0;
      this._update();
    });

    this.shadowRoot.addEventListener('change', (e) => {
      if (!e.target.classList?.contains('fan-slider')) return;
      const v = Number(e.target.value);
      this._dragPct = null;
      this._setFanPct(Number.isFinite(v) ? v : 0);
    });
  }

  static getStubConfig() {
    return { ...PP_DEFAULTS };
  }

  static getConfigForm() {
    const sensorSel = { entity: { domain: ['sensor'] } };
    return {
      schema: [
        { name: 'name', label: '卡片名称（留空显示「PVE 服务器」）', selector: { text: {} } },
        {
          type: 'expandable',
          name: '',
          title: '节点状态（在线 / 版本 / 运行时间）',
          schema: [
            { name: 'node_entity', label: '节点运行状态（binary_sensor）', selector: { entity: { domain: ['binary_sensor'] } } },
            { name: 'status_entity', label: '节点在线状态（online / offline）', selector: sensorSel },
            { name: 'version_entity', label: 'PVE 版本', selector: sensorSel },
            { name: 'uptime_entity', label: '上次启动时间（运行时长）', selector: sensorSel }
          ]
        },
        {
          type: 'expandable',
          name: '',
          title: '资源监控（CPU / 内存 / 存储 / 温度）',
          schema: [
            { name: 'cpu_entity', label: 'CPU 使用率（%）', selector: sensorSel },
            { name: 'memory_entity', label: '内存使用率（%）', selector: sensorSel },
            { name: 'memory_used_entity', label: '已用内存（GB）', selector: sensorSel },
            { name: 'memory_free_entity', label: '可用内存（GB）', selector: sensorSel },
            { name: 'disk_entity', label: '存储使用率（%）', selector: sensorSel },
            { name: 'disk_used_entity', label: '已用存储（GB）', selector: sensorSel },
            { name: 'disk_free_entity', label: '可用存储（GB）', selector: sensorSel },
            { name: 'cpu_temp_entity', label: 'CPU 温度（°C）', selector: sensorSel },
            { name: 'nvme_temp_entity', label: 'NVMe 温度（°C）', selector: sensorSel },
            { name: 'disk_temp_entity', label: 'NVMe 硬盘温度（°C）', selector: sensorSel },
            { name: 'load_entity', label: '1 分钟平均负载', selector: sensorSel },
            { name: 'vm_count_entity', label: '运行中的虚拟机数量', selector: sensorSel },
            { name: 'ct_count_entity', label: '运行中的容器数量', selector: sensorSel }
          ]
        },
        {
          type: 'expandable',
          name: '',
          title: '散热风扇（底部控制区）',
          schema: [
            { name: 'fan_entity', label: '风扇实体（fan.*，留空隐藏底部风扇区）', selector: { entity: { domain: ['fan'] } } },
            { name: 'fan_rpm_entity', label: '风扇转速传感器（RPM）', selector: sensorSel }
          ]
        }
      ]
    };
  }

  setConfig(config) {
    if (!config) throw new Error('Invalid configuration');
    this._config = { ...PP_DEFAULTS, ...config };
    this._pendingFan = null;
    this._pendingGuest = {};
    this._dragPct = null;
    this._guestSig = '';
    this._guestRefs = {};
    this._rendered = false;
    if (this._hass) {
      this._render();
      this._update();
    }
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
    if (this._config && !this._rendered && this._hass) {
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
    return 13;
  }

  // ---------------------------------------------------------------------------
  // Artwork: dark slate mini PC / soft router in three-quarter view
  // (top: finned heatsink + recessed 7-blade fan + four screws; left side: vent
  // slot + embossed PVE; front: four RJ45 ports ETH3..ETH0, DC-12V, COM, three
  // status LEDs and the PVE wordmark)
  // ---------------------------------------------------------------------------
  _pveSvg(nodeId) {
    let fins = '';
    for (let i = 0; i < 20; i++) {
      const y = 8 + i * 5.12;
      fins += `<rect x="5" y="${(y - 1.6).toFixed(1)}" width="290" height="3.2" rx="1.6" fill="rgba(6,10,15,0.36)"/>`;
      fins += `<rect x="5" y="${(y - 2.5).toFixed(1)}" width="290" height="1.1" rx="0.55" fill="rgba(180,205,235,0.20)"/>`;
    }

    let blades = '';
    for (let i = 0; i < 7; i++) {
      blades += `<path d="M 0 -7 C 8 -9 22 -16 30 -30 C 33 -35 38 -33 37 -27 C 33 -12 19 -2 4 2 Z" transform="rotate(${(i * 360 / 7).toFixed(2)})"/>`;
    }

    const ethLabels = ['ETH3', 'ETH2', 'ETH1', 'ETH0'];
    const ports = ethLabels.map((label, i) => {
      const x = 30 + i * 32;
      const cx = x + 13;
      let pins = '';
      for (let k = 0; k < 8; k++) {
        pins += `<rect x="${(x + 3.6 + k * 2.75).toFixed(1)}" y="29.2" width="1.15" height="4.2" rx="0.4" fill="#d8b56a"/>`;
      }
      return `
        <g class="pp-port">
          <text x="${cx}" y="21.3" text-anchor="middle" class="pp-eth-label">${label}</text>
          <rect x="${x}" y="25.2" width="26" height="21.2" rx="1.8" fill="#0c1016" stroke="#8696aa" stroke-width="1.2"/>
          <rect x="${x + 2}" y="27.4" width="22" height="12.6" rx="0.9" fill="#05070a"/>
          ${pins}
          <path d="M ${cx - 4} 40.1 L ${cx + 4} 40.1 L ${cx + 2.6} 44.2 L ${cx - 2.6} 44.2 Z" fill="#0b0e13"/>
          <rect class="pp-lan-led link" x="${x + 3.2}" y="42.9" width="4.2" height="1.9" rx="0.95"/>
          <rect class="pp-lan-led act d${i + 1}" x="${x + 18.6}" y="42.9" width="4.2" height="1.9" rx="0.95"/>
        </g>`;
    }).join('');

    const comPins = [0, 1, 2, 3].map((k) =>
      `<rect x="${(189.6 + k * 5.4).toFixed(1)}" y="29.2" width="2" height="4.2" rx="0.5" fill="#d8b56a"/>`).join('');

    const screws = (pts, r) => pts.map(([x, y]) => `
      <g>
        <circle cx="${x}" cy="${y}" r="${r}" fill="#5d6f84" stroke="rgba(0,0,0,0.48)" stroke-width="0.8"/>
        <line x1="${x - r * 0.55}" y1="${y - r * 0.35}" x2="${x + r * 0.55}" y2="${y + r * 0.35}" stroke="#1f2833" stroke-width="1" stroke-linecap="round"/>
      </g>`).join('');

    const info = nodeId ? ` data-more-info="${ppEsc(nodeId)}"` : '';

    return `
    <svg class="pve-svg" viewBox="0 0 460 292" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="PVE 服务器主机"${info}>
      <defs>
        <linearGradient id="pp-top" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#6f8298"/>
          <stop offset="42%" stop-color="#4d5f74"/>
          <stop offset="100%" stop-color="#374555"/>
        </linearGradient>
        <linearGradient id="pp-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4d5e73"/>
          <stop offset="55%" stop-color="#303d4c"/>
          <stop offset="100%" stop-color="#212b36"/>
        </linearGradient>
        <linearGradient id="pp-side" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3a4859"/>
          <stop offset="100%" stop-color="#1b232d"/>
        </linearGradient>
        <linearGradient id="pp-top-sheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.17"/>
          <stop offset="45%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <radialGradient id="pp-well" cx="50%" cy="48%" r="62%">
          <stop offset="0%" stop-color="#1a222d"/>
          <stop offset="100%" stop-color="#090d12"/>
        </radialGradient>
        <radialGradient id="pp-hub" cx="35%" cy="30%" r="80%">
          <stop offset="0%" stop-color="#586a80"/>
          <stop offset="55%" stop-color="#232c37"/>
          <stop offset="100%" stop-color="#0d1117"/>
        </radialGradient>
        <linearGradient id="pp-bezel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#8ea1b8"/>
          <stop offset="45%" stop-color="#3d4c5e"/>
          <stop offset="100%" stop-color="#1e2833"/>
        </linearGradient>
        <linearGradient id="pp-blade" gradientUnits="userSpaceOnUse" x1="-40" y1="-40" x2="40" y2="40">
          <stop offset="0%" stop-color="#4c5d72"/>
          <stop offset="45%" stop-color="#232d39"/>
          <stop offset="100%" stop-color="#121821"/>
        </linearGradient>
        <radialGradient id="pp-floor" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.6"/>
          <stop offset="62%" stop-color="#000000" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </radialGradient>
        <clipPath id="pp-top-clip">
          <rect x="0" y="0" width="300" height="117.6" rx="11"/>
        </clipPath>
      </defs>

      <!-- ground shadow -->
      <ellipse cx="232" cy="190" rx="190" ry="34" transform="rotate(-11.7 232 190)" fill="url(#pp-floor)"/>

      <!-- left side panel: vent slot + embossed PVE -->
      <g transform="matrix(0.664 0.749 0 1 40 96)">
        <rect x="0" y="0" width="117.6" height="72" fill="url(#pp-side)"/>
        <line x1="0" y1="0.8" x2="117.6" y2="0.8" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>
        <g font-family="system-ui, -apple-system, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif" font-weight="800" font-size="21" letter-spacing="2">
          <text x="15" y="46" fill="rgba(0,0,0,0.38)" transform="translate(0.9 1.1)">PVE</text>
          <text x="15" y="46" fill="rgba(200,222,248,0.17)">PVE</text>
        </g>
        <rect x="86" y="12" width="11" height="47" rx="5.5" fill="#090d12" stroke="rgba(190,215,245,0.16)" stroke-width="1"/>
        <line x1="89.5" y1="15" x2="89.5" y2="55" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
        ${screws([[108, 8]], 2.5)}
        ${screws([[108, 64]], 2.5)}
      </g>

      <!-- top face: heatsink fins + recessed 7-blade fan -->
      <g transform="matrix(1 -0.2067 0.664 0.749 40 96)">
        <rect x="0" y="0" width="300" height="117.6" rx="11" fill="url(#pp-top)"/>
        <g clip-path="url(#pp-top-clip)">
          ${fins}
          <g transform="translate(150 58)">
            <circle r="57" fill="rgba(0,0,0,0.38)"/>
            <circle r="55" fill="url(#pp-well)" stroke="rgba(200,225,250,0.16)" stroke-width="1.2"/>
            <circle r="50.5" fill="none" stroke="url(#pp-bezel)" stroke-width="3"/>
            <circle r="46.5" fill="#0b0f15"/>
            <g class="fan-blades" fill="url(#pp-blade)" stroke="rgba(205,225,250,0.14)" stroke-width="0.6">
              <circle r="42.5" fill="none" stroke="none"/>
              ${blades}
            </g>
            <circle r="16" fill="url(#pp-hub)" stroke="rgba(255,255,255,0.10)" stroke-width="0.8"/>
            <circle r="8.5" fill="#0e131a" stroke="rgba(255,255,255,0.06)" stroke-width="0.7"/>
            <circle r="3" fill="#06080b" stroke="rgba(255,255,255,0.12)" stroke-width="0.6"/>
            <path d="M -9 -9 A 12.7 12.7 0 0 1 3 -12.6" fill="none" stroke="rgba(255,255,255,0.20)" stroke-width="1.5" stroke-linecap="round"/>
          </g>
          <rect x="0" y="0" width="300" height="117.6" fill="url(#pp-top-sheen)"/>
        </g>
        ${screws([[11, 11], [289, 11], [11, 106.6], [289, 106.6]], 2.6)}
        <rect x="0.6" y="0.6" width="298.8" height="116.4" rx="10.5" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
      </g>

      <!-- front I/O panel: 4x RJ45, DC-12V, COM, status LEDs -->
      <g transform="matrix(1 -0.2067 0 1 118 184)">
        <rect x="0" y="0" width="300" height="72" fill="url(#pp-front)"/>
        <rect x="0" y="0" width="300" height="1.6" fill="rgba(255,255,255,0.20)"/>
        <rect x="5" y="5" width="290" height="61" rx="4" fill="rgba(5,9,14,0.14)" stroke="rgba(255,255,255,0.055)" stroke-width="0.8"/>

        ${ports}

        <!-- DC-12V jack -->
        <g class="pp-dc">
          <text x="172" y="21.3" text-anchor="middle" class="pp-eth-label">DC-12V</text>
          <circle cx="172" cy="36" r="7.6" fill="#141a22" stroke="#8e9eb2" stroke-width="1.2"/>
          <circle cx="172" cy="36" r="3" fill="#0a0d12" stroke="#d8b56a" stroke-width="1"/>
        </g>

        <!-- COM port -->
        <g class="pp-com">
          <text x="199" y="21.3" text-anchor="middle" class="pp-eth-label">COM</text>
          <rect x="186" y="25.2" width="26" height="21.2" rx="1.8" fill="#0c1016" stroke="#8696aa" stroke-width="1.2"/>
          <rect x="188" y="27.4" width="22" height="12.6" rx="0.9" fill="#05070a"/>
          ${comPins}
          <path d="M 195 40.1 L 203 40.1 L 201.6 44.2 L 196.4 44.2 Z" fill="#0b0e13"/>
        </g>

        <!-- status LEDs: alert / activity / power -->
        <g class="pp-leds">
          <circle class="pp-sys-led alert" cx="228" cy="28" r="2.4"/>
          <circle class="pp-sys-led act" cx="228" cy="36" r="2.4"/>
          <circle class="pp-sys-led pwr" cx="228" cy="44" r="2.4"/>
        </g>

        <!-- wordmark -->
        <text x="290" y="38" text-anchor="end" class="pp-brand">PVE</text>

        ${screws([[10, 10], [290, 10], [10, 62], [290, 62]], 2.6)}
        <rect x="0" y="70" width="300" height="2" fill="rgba(0,0,0,0.35)"/>
      </g>

      <!-- crisp edges -->
      <line x1="118" y1="184" x2="118" y2="256" stroke="rgba(0,0,0,0.38)" stroke-width="1.4"/>
      <line x1="118" y1="184" x2="118" y2="256" stroke="rgba(255,255,255,0.10)" stroke-width="0.8" transform="translate(-1 0)"/>
    </svg>`;
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  _render() {
    if (!this._config) return;
    const cfg = this._config;
    const moreInfo = (id) => (id ? ` data-more-info="${ppEsc(id)}"` : '');
    const nodeId = String(cfg.node_entity || '').trim();
    const uptimeId = String(cfg.uptime_entity || '').trim();
    const rpmId = String(cfg.fan_rpm_entity || '').trim();

    const tileIds = {
      cpu: cfg.cpu_entity, mem: cfg.memory_entity, disk: cfg.disk_entity, temp: cfg.cpu_temp_entity
    };
    const tilesHtml = PP_TILES.map((t) => {
      const id = String(tileIds[t.key] || '').trim();
      const unit = t.key === 'temp' ? '°C' : '%';
      return `
        <button class="stat" type="button" data-stat="${t.key}" style="--sc:${t.color}"${moreInfo(id)}>
          <span class="stat-top"><ha-icon icon="${t.icon}"></ha-icon><span class="stat-label">${t.label}</span></span>
          <span class="stat-value"><span class="stat-num">--</span><span class="stat-unit">${unit}</span></span>
          <span class="stat-bar"><span class="stat-fill"></span></span>
          <span class="stat-sub">--</span>
        </button>`;
    }).join('');

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
        }
        * { box-sizing: border-box; }
        [hidden] { display: none !important; }
        .card {
          position: relative;
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 11px;
          padding: 22px 22px 20px;
          border-radius: 32px;
          overflow: hidden;
          color: #fff;
          user-select: none;
          -webkit-user-select: none;
          container-type: inline-size;
          --accent: ${PP_ACCENT};
          --spin-dur: 1.2s;
          background:
            radial-gradient(120% 78% at 50% 0%, rgba(44, 86, 94, 0.52) 0%, rgba(23, 34, 40, 0.91) 52%, rgba(13, 18, 22, 0.96) 100%);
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
        .card[data-status="ok"] .status-dot {
          background: #34d399;
          box-shadow: 0 0 8px rgba(52, 211, 153, 0.85);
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
        .guest-pill {
          flex-shrink: 0;
          display: flex;
          align-items: baseline;
          gap: 3px;
          padding: 7px 12px;
          border-radius: 18px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(255, 255, 255, 0.05);
          line-height: 1;
          font-variant-numeric: tabular-nums;
          transition: background 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease;
        }
        .pill-num {
          font-size: 19px;
          font-weight: 700;
          color: #99f6e4;
          letter-spacing: -0.3px;
        }
        .pill-label {
          font-size: 10px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.42);
          white-space: nowrap;
        }
        .guest-pill.is-zero .pill-num { color: rgba(255, 255, 255, 0.55); }
        .card[data-status="ok"] .guest-pill {
          border-color: rgba(94, 234, 212, 0.35);
          background: rgba(45, 212, 191, 0.10);
          box-shadow: 0 0 18px -8px rgba(45, 212, 191, 0.7);
        }

        /* Stage / illustration */
        .stage {
          position: relative;
          align-self: stretch;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 30px 0 0;
        }
        .stage::before {
          content: "";
          position: absolute;
          left: 50%;
          top: 54%;
          width: 100%;
          aspect-ratio: 1 / 0.72;
          max-width: 380px;
          transform: translate(-50%, -50%);
          border-radius: 50%;
          background: radial-gradient(closest-side, rgba(45, 212, 191, 0.16), transparent 72%);
          opacity: 0;
          transition: opacity 0.6s ease;
          pointer-events: none;
        }
        .is-online .stage::before { opacity: 1; }
        .pve-svg {
          position: relative;
          width: 100%;
          max-width: 352px;
          height: auto;
          display: block;
          overflow: visible;
          filter: drop-shadow(0 16px 22px rgba(0, 0, 0, 0.42));
        }
        .pve-svg[data-more-info] { cursor: pointer; }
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
          border: 1px solid rgba(94, 234, 212, 0.18);
          background: rgba(12, 26, 28, 0.55);
          color: #b7f5ea;
          font-family: inherit;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.1px;
          white-space: nowrap;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          transition: background 0.25s ease, border-color 0.25s ease;
        }
        .stage-chip:hover { background: rgba(18, 40, 42, 0.72); border-color: rgba(94, 234, 212, 0.34); }
        .stage-chip ha-icon {
          --mdc-icon-size: 14px;
          width: 14px;
          height: 14px;
          display: flex;
        }

        /* SVG state / animation */
        .pve-svg text.pp-eth-label {
          font-family: system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
          font-size: 5.3px;
          font-weight: 600;
          letter-spacing: 0.2px;
          fill: rgba(218, 230, 246, 0.74);
        }
        .pve-svg .pp-brand {
          font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
          font-size: 9.4px;
          font-weight: 800;
          letter-spacing: 1px;
          fill: rgba(206, 226, 250, 0.30);
        }
        .fan-blades {
          transform-box: fill-box;
          transform-origin: center;
          animation: ppSpin var(--spin-dur, 1.2s) linear infinite;
          animation-play-state: paused;
        }
        .card.fan-on .fan-blades { animation-play-state: running; }
        @keyframes ppSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .pp-lan-led, .pp-sys-led { transition: fill 0.4s ease, opacity 0.4s ease; }
        .pp-lan-led.link { fill: #1d4634; }
        .is-online .pp-lan-led.link { fill: #22c55e; filter: drop-shadow(0 0 1.8px rgba(34, 197, 94, 0.95)); }
        .pp-lan-led.act { fill: #4a3a1d; opacity: 0.55; }
        .is-online .pp-lan-led.act { fill: #f5b942; animation: ppBlink 1.5s steps(1, end) infinite; }
        .is-online .pp-lan-led.act.d2 { animation-delay: 0.35s; }
        .is-online .pp-lan-led.act.d3 { animation-delay: 0.7s; }
        .is-online .pp-lan-led.act.d4 { animation-delay: 1.05s; }
        .pp-sys-led.alert { fill: #4a2222; }
        .pp-sys-led.act { fill: #4a3a1d; }
        .pp-sys-led.pwr { fill: #1d4634; }
        .is-online .pp-sys-led.pwr { fill: #34d399; filter: drop-shadow(0 0 2px rgba(52, 211, 153, 0.95)); }
        .is-online .pp-sys-led.act { fill: #fbbf24; animation: ppPulse 2.4s ease-in-out infinite; }
        .is-offline .pp-sys-led.alert { fill: #f87171; filter: drop-shadow(0 0 2px rgba(248, 113, 113, 0.9)); }
        @keyframes ppBlink {
          0%, 52% { opacity: 1; }
          53%, 100% { opacity: 0.22; }
        }
        @keyframes ppPulse {
          0%, 100% { opacity: 0.35; }
          50% { opacity: 1; }
        }

        /* Stat tiles */
        .stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 8px;
        }
        .stat {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          gap: 0;
          min-width: 0;
          padding: 9px 8px 8px;
          border-radius: 16px;
          border: 1px solid rgba(255, 255, 255, 0.06);
          background: rgba(255, 255, 255, 0.04);
          color: inherit;
          font-family: inherit;
          text-align: left;
          cursor: default;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease, transform 0.12s ease, opacity 0.25s ease;
        }
        .stat[data-more-info] { cursor: pointer; }
        .stat[data-more-info]:hover { background: rgba(255, 255, 255, 0.07); border-color: rgba(45, 212, 191, 0.24); }
        .stat[data-more-info]:active { transform: scale(0.97); }
        .stat-top {
          display: flex;
          align-items: center;
          gap: 4px;
          min-width: 0;
        }
        .stat-top ha-icon {
          --mdc-icon-size: 13px;
          width: 13px;
          height: 13px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          color: var(--sc, var(--accent));
          opacity: 0.95;
        }
        .stat-label {
          font-size: 9.5px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.5);
          letter-spacing: 0.2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .stat-value {
          display: flex;
          align-items: baseline;
          gap: 1px;
          margin-top: 3px;
          line-height: 1.1;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
          min-width: 0;
        }
        .stat-num {
          font-size: 18px;
          font-weight: 700;
          letter-spacing: -0.4px;
          overflow: hidden;
          text-overflow: ellipsis;
          transition: color 0.3s ease;
        }
        .stat-unit {
          font-size: 9.5px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.45);
        }
        .stat-bar {
          display: block;
          height: 4px;
          margin-top: 6px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.09);
          overflow: hidden;
        }
        .stat-fill {
          display: block;
          height: 100%;
          width: 0%;
          border-radius: 999px;
          background: var(--sc, var(--accent));
          box-shadow: 0 0 8px -2px var(--sc, var(--accent));
          transition: width 0.5s ease, background 0.3s ease, box-shadow 0.3s ease;
        }
        .stat-sub {
          display: block;
          margin-top: 5px;
          min-height: 11px;
          font-size: 9px;
          color: rgba(255, 255, 255, 0.4);
          letter-spacing: 0.1px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          font-variant-numeric: tabular-nums;
        }
        .stat[data-level="warn"] .stat-num { color: #fbbf24; }
        .stat[data-level="warn"] .stat-fill { background: #fbbf24; box-shadow: 0 0 8px -2px #fbbf24; }
        .stat[data-level="bad"] .stat-num { color: #f87171; }
        .stat[data-level="bad"] .stat-fill { background: #f87171; box-shadow: 0 0 8px -2px #f87171; }
        .stat.is-unconfigured, .stat.is-offline { opacity: 0.45; }

        /* Guest list */
        .guests-wrap { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
        .sec-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 0 3px;
          min-width: 0;
        }
        .sec-title {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 11.5px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.58);
          letter-spacing: 0.3px;
        }
        .sec-title ha-icon {
          --mdc-icon-size: 14px;
          width: 14px;
          height: 14px;
          display: flex;
          color: var(--accent);
          opacity: 0.85;
        }
        .sec-note {
          font-size: 10.5px;
          font-weight: 600;
          color: rgba(94, 234, 212, 0.75);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .guests {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 7px;
        }
        .guest {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
          min-height: 36px;
          padding: 5px 8px;
          border-radius: 13px;
          border: 1px solid rgba(255, 255, 255, 0.06);
          background: rgba(255, 255, 255, 0.04);
          color: rgba(255, 255, 255, 0.88);
          font-family: inherit;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease, transform 0.12s ease, opacity 0.25s ease;
        }
        .guest:hover { background: rgba(255, 255, 255, 0.068); border-color: rgba(45, 212, 191, 0.22); }
        .guest:active { transform: scale(0.985); }
        .guest:focus-visible { outline: 2px solid rgba(94, 234, 212, 0.7); outline-offset: 2px; }
        .g-led {
          width: 7px;
          height: 7px;
          flex-shrink: 0;
          border-radius: 50%;
          background: #475569;
          transition: background 0.3s ease, box-shadow 0.3s ease;
        }
        .guest.is-running .g-led { background: #34d399; box-shadow: 0 0 7px rgba(52, 211, 153, 0.85); }
        .g-type {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 22px;
          height: 16px;
          border-radius: 5px;
          font-size: 8.5px;
          font-weight: 800;
          letter-spacing: 0.3px;
          line-height: 1;
        }
        .g-type.vm { color: #7dd3fc; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.3); }
        .g-type.ct { color: #c4b5fd; background: rgba(167, 139, 250, 0.15); border: 1px solid rgba(167, 139, 250, 0.3); }
        .g-name {
          font-size: 11.5px;
          font-weight: 600;
          letter-spacing: 0.1px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          min-width: 0;
          flex: 0 1 auto;
        }
        .g-id {
          flex-shrink: 0;
          font-size: 9px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.35);
          font-variant-numeric: tabular-nums;
          margin-left: -2px;
        }
        .g-metrics {
          margin-left: auto;
          flex-shrink: 0;
          display: inline-flex;
          align-items: baseline;
          gap: 3px;
          font-size: 9.5px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .g-cpu { color: #5eead4; }
        .g-dot { color: rgba(255, 255, 255, 0.25); }
        .g-mem { color: #93c5fd; }
        .g-mstate { color: rgba(255, 255, 255, 0.36); }
        .guest.is-stopped { opacity: 0.66; }
        .guest.is-unknown { opacity: 0.55; }
        .guest.is-pending .g-mstate { color: #fbbf24; }
        .guest.is-pending { border-color: rgba(251, 191, 36, 0.26); }
        .g-act {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-family: inherit;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, opacity 0.2s ease, transform 0.12s ease;
        }
        .g-act.g-start {
          height: 22px;
          padding: 0 7px;
          border-radius: 999px;
          border: 1px solid rgba(45, 212, 191, 0.42);
          background: rgba(45, 212, 191, 0.14);
          color: #99f6e4;
          font-size: 9.5px;
          font-weight: 700;
          letter-spacing: 0.3px;
        }
        .g-act.g-start:not(:disabled):hover { background: rgba(45, 212, 191, 0.28); border-color: rgba(94, 234, 212, 0.7); }
        .g-act.g-power {
          width: 22px;
          height: 22px;
          padding: 0;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.05);
          color: rgba(255, 255, 255, 0.62);
        }
        .g-act.g-power ha-icon { --mdc-icon-size: 12px; width: 12px; height: 12px; display: flex; }
        .g-act.g-power:not(:disabled):hover { background: rgba(248, 113, 113, 0.18); border-color: rgba(248, 113, 113, 0.45); color: #fca5a5; }
        .g-act:not(:disabled):active { transform: scale(0.94); }
        .g-act:disabled { opacity: 0.4; cursor: default; }
        .g-act:focus-visible { outline: 2px solid rgba(94, 234, 212, 0.7); outline-offset: 1px; }

        /* Fan control (bottom) */
        .fan-box {
          display: flex;
          flex-direction: column;
          gap: 9px;
          padding: 11px 12px 12px;
          border-radius: 18px;
          border: 1px solid rgba(255, 255, 255, 0.07);
          background: linear-gradient(160deg, rgba(45, 212, 191, 0.09), rgba(255, 255, 255, 0.035));
        }
        .fan-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          min-width: 0;
        }
        .fan-id {
          display: flex;
          align-items: center;
          gap: 7px;
          min-width: 0;
        }
        .fan-ico {
          width: 24px;
          height: 24px;
          flex-shrink: 0;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: rgba(255, 255, 255, 0.45);
          background: rgba(255, 255, 255, 0.06);
          transition: color 0.3s ease, background 0.3s ease, box-shadow 0.3s ease;
        }
        .fan-ico ha-icon { --mdc-icon-size: 15px; width: 15px; height: 15px; display: flex; }
        .card.fan-on .fan-ico {
          color: #5eead4;
          background: rgba(45, 212, 191, 0.16);
          box-shadow: 0 0 12px -4px rgba(45, 212, 191, 0.7);
        }
        .fan-name {
          flex-shrink: 0;
          font-size: 12px;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.82);
          letter-spacing: 0.2px;
        }
        .fan-state {
          font-size: 10.5px;
          color: rgba(255, 255, 255, 0.45);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          transition: color 0.25s ease;
        }
        .card.fan-on .fan-state { color: #5eead4; }
        .rpm {
          flex-shrink: 0;
          display: inline-flex;
          align-items: baseline;
          gap: 2px;
          padding: 4px 9px;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.07);
          background: rgba(255, 255, 255, 0.04);
          color: rgba(255, 255, 255, 0.5);
          font-family: inherit;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.25s ease, border-color 0.25s ease;
        }
        .rpm:hover { background: rgba(255, 255, 255, 0.075); border-color: rgba(45, 212, 191, 0.24); }
        .rpm ha-icon {
          --mdc-icon-size: 12px;
          width: 12px;
          height: 12px;
          display: inline-flex;
          align-self: center;
          margin-right: 2px;
          color: rgba(255, 255, 255, 0.4);
        }
        .rpm-num {
          font-size: 12px;
          font-weight: 700;
          color: #e2e8f0;
          font-variant-numeric: tabular-nums;
          letter-spacing: 0.1px;
        }
        .rpm-unit {
          font-size: 8.5px;
          font-weight: 700;
          color: rgba(255, 255, 255, 0.4);
          letter-spacing: 0.3px;
        }
        .fan-ctl {
          display: flex;
          align-items: center;
          gap: 11px;
        }
        .fan-toggle {
          width: 40px;
          height: 40px;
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
          transition: background 0.25s ease, color 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease, transform 0.12s ease, opacity 0.25s ease;
        }
        .fan-toggle ha-icon { --mdc-icon-size: 20px; width: 20px; height: 20px; display: flex; }
        .fan-toggle:not(:disabled):hover { background: rgba(255, 255, 255, 0.09); color: rgba(255, 255, 255, 0.85); }
        .fan-toggle:not(:disabled):active { transform: scale(0.93); }
        .fan-toggle:disabled { opacity: 0.38; cursor: default; }
        .fan-toggle.on {
          color: #0f3d3a;
          border-color: rgba(153, 246, 228, 0.85);
          background: linear-gradient(145deg, #99f6e4, #2dd4bf);
          box-shadow: 0 0 18px rgba(45, 212, 191, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.55);
        }
        .fan-toggle:focus-visible { outline: 2px solid rgba(94, 234, 212, 0.7); outline-offset: 2px; }
        .fan-slider {
          -webkit-appearance: none;
          appearance: none;
          flex: 1 1 auto;
          min-width: 0;
          height: 30px;
          margin: 0;
          padding: 0;
          background: transparent;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          --fill: 0%;
        }
        .fan-slider:focus { outline: none; }
        .fan-slider::-webkit-slider-runnable-track {
          height: 8px;
          border-radius: 999px;
          background: linear-gradient(90deg, #0ea5e9 0%, #2dd4bf var(--fill, 0%), rgba(255, 255, 255, 0.10) var(--fill, 0%), rgba(255, 255, 255, 0.10) 100%);
        }
        .fan-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 18px;
          height: 18px;
          margin-top: -5px;
          border-radius: 50%;
          background: linear-gradient(145deg, #f0fdfa, #5eead4);
          border: 2px solid #0f766e;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45), 0 0 10px rgba(45, 212, 191, 0.4);
          transition: transform 0.12s ease;
        }
        .fan-slider:hover::-webkit-slider-thumb { transform: scale(1.08); }
        .fan-slider:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 3px rgba(94, 234, 212, 0.35), 0 2px 8px rgba(0, 0, 0, 0.45); }
        .fan-slider::-moz-range-track {
          height: 8px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.10);
        }
        .fan-slider::-moz-range-progress {
          height: 8px;
          border-radius: 999px;
          background: linear-gradient(90deg, #0ea5e9, #2dd4bf);
        }
        .fan-slider::-moz-range-thumb {
          width: 15px;
          height: 15px;
          border-radius: 50%;
          background: linear-gradient(145deg, #f0fdfa, #5eead4);
          border: 2px solid #0f766e;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45), 0 0 10px rgba(45, 212, 191, 0.4);
        }
        .fan-slider:disabled { opacity: 0.4; cursor: default; }
        .fan-pct {
          flex-shrink: 0;
          min-width: 44px;
          display: inline-flex;
          align-items: baseline;
          justify-content: flex-end;
          gap: 1px;
          line-height: 1;
          font-variant-numeric: tabular-nums;
          color: rgba(255, 255, 255, 0.5);
          transition: color 0.25s ease;
        }
        .fan-pct.on { color: #99f6e4; }
        .fan-pct-num {
          font-size: 17px;
          font-weight: 700;
          letter-spacing: -0.3px;
        }
        .fan-pct-unit { font-size: 9.5px; font-weight: 600; opacity: 0.7; }

        .card.is-offline .stage,
        .card.is-offline .stats,
        .card.is-offline .guests-wrap { opacity: 0.5; }
        .card.is-offline .pve-svg { filter: drop-shadow(0 16px 22px rgba(0, 0, 0, 0.42)) saturate(0.7); }

        @container (max-width: 430px) {
          .guests { grid-template-columns: 1fr; }
        }
        @container (max-width: 380px) {
          .card { padding: 20px 16px 16px; }
          .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .stat-num { font-size: 17px; }
          .fan-name { font-size: 11.5px; }
        }
        @container (max-width: 300px) {
          .g-cpu, .g-dot { display: none; }
        }

        @media (prefers-reduced-motion: reduce) {
          .fan-blades,
          .is-online .pp-lan-led.act,
          .is-online .pp-sys-led.act { animation: none !important; }
          .card, .stat, .stat-fill, .guest, .fan-toggle, .stage-chip { transition: none; }
        }
      </style>
      <div class="card" data-status="none">
        <div class="header">
          <div class="identity">
            <div class="icon-badge"><ha-icon icon="mdi:server"></ha-icon></div>
            <div class="title-block">
              <div class="name">--</div>
              <div class="status-line"><span class="status-dot"></span><span class="status-text">--</span></div>
            </div>
          </div>
          <div class="guest-pill" title="运行中的客户机"><span class="pill-num">0</span><span class="pill-label">运行中</span></div>
        </div>

        <div class="stage">
          ${this._pveSvg(nodeId)}
          <button class="stage-chip" type="button" hidden${moreInfo(uptimeId)}>
            <ha-icon icon="mdi:clock-outline"></ha-icon><span class="chip-text"></span>
          </button>
        </div>

        <div class="stats">${tilesHtml}</div>

        <div class="guests-wrap" hidden>
          <div class="sec-head">
            <span class="sec-title"><ha-icon icon="mdi:server-network"></ha-icon>客户机</span>
            <span class="sec-note"></span>
          </div>
          <div class="guests"></div>
        </div>

        <div class="fan-box" hidden>
          <div class="fan-head">
            <div class="fan-id">
              <span class="fan-ico"><ha-icon icon="mdi:fan"></ha-icon></span>
              <span class="fan-name">散热风扇</span>
              <span class="fan-state">--</span>
            </div>
            <button class="rpm" type="button" title="风扇转速"${moreInfo(rpmId)}>
              <ha-icon icon="mdi:speedometer"></ha-icon><span class="rpm-num">--</span><span class="rpm-unit">RPM</span>
            </button>
          </div>
          <div class="fan-ctl">
            <button class="fan-toggle" type="button" aria-label="风扇开关" aria-pressed="false"><ha-icon icon="mdi:power"></ha-icon></button>
            <input class="fan-slider" type="range" min="0" max="100" step="1" value="0" aria-label="风扇转速百分比">
            <span class="fan-pct"><span class="fan-pct-num">--</span><span class="fan-pct-unit">%</span></span>
          </div>
        </div>
      </div>`;

    this._rendered = true;
    const root = this.shadowRoot;
    const statRefs = {};
    for (const el of root.querySelectorAll('.stat')) {
      statRefs[el.dataset.stat] = {
        root: el,
        num: el.querySelector('.stat-num'),
        unit: el.querySelector('.stat-unit'),
        fill: el.querySelector('.stat-fill'),
        sub: el.querySelector('.stat-sub')
      };
    }
    this._refs = {
      card: root.querySelector('.card'),
      name: root.querySelector('.name'),
      statusText: root.querySelector('.status-text'),
      pill: root.querySelector('.guest-pill'),
      pillNum: root.querySelector('.pill-num'),
      pillLabel: root.querySelector('.pill-label'),
      chip: root.querySelector('.stage-chip'),
      chipText: root.querySelector('.chip-text'),
      stats: statRefs,
      guestsWrap: root.querySelector('.guests-wrap'),
      secNote: root.querySelector('.sec-note'),
      guestsBox: root.querySelector('.guests'),
      fanBox: root.querySelector('.fan-box'),
      fanState: root.querySelector('.fan-state'),
      rpm: root.querySelector('.rpm'),
      rpmNum: root.querySelector('.rpm-num'),
      fanToggle: root.querySelector('.fan-toggle'),
      fanSlider: root.querySelector('.fan-slider'),
      fanPct: root.querySelector('.fan-pct'),
      fanPctNum: root.querySelector('.fan-pct-num')
    };
    this._guestSig = '';
    this._guestRefs = {};
    this._lastFill = null;
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  _state(entityId) {
    return (entityId && this._hass?.states?.[entityId]) || null;
  }

  _isUsable(state) {
    return !!state && state.state !== 'unavailable' && state.state !== 'unknown';
  }

  _raw(entityId) {
    const s = this._state(entityId);
    return this._isUsable(s) ? s.state : null;
  }

  _numVal(entityId) {
    const s = this._state(entityId);
    if (!this._isUsable(s)) return null;
    const n = parseFloat(s.state);
    return Number.isFinite(n) ? n : null;
  }

  _fmtPct(n) {
    if (n === null || n === undefined || !Number.isFinite(n)) return '--';
    if (Math.abs(n) >= 100) return String(Math.round(n));
    return (Math.round(n * 10) / 10).toFixed(1);
  }

  _fmtGuestPct(n) {
    if (n === null || n === undefined || !Number.isFinite(n)) return '--';
    if (Math.abs(n) >= 10) return `${Math.round(n)}%`;
    return `${(Math.round(n * 10) / 10).toFixed(1)}%`;
  }

  _fmtTemp(n) {
    if (n === null || n === undefined || !Number.isFinite(n)) return '--';
    return String(Math.round(n * 10) / 10);
  }

  _fmtGB(n) {
    return (Math.round(n * 10) / 10).toFixed(1);
  }

  _formatUptime(ms) {
    const days = Math.floor(ms / 86400000);
    const hours = Math.floor((ms % 86400000) / 3600000);
    const mins = Math.floor((ms % 3600000) / 60000);
    if (days > 0) return hours > 0 ? `${days} 天 ${hours} 小时` : `${days} 天`;
    if (hours > 0) return mins > 0 ? `${hours} 小时 ${mins} 分` : `${hours} 小时`;
    return `${Math.max(1, mins)} 分钟`;
  }

  _fanId() {
    return String(this._config?.fan_entity || '').trim();
  }

  _fanRpmId() {
    const cfgId = String(this._config?.fan_rpm_entity || '').trim();
    if (cfgId && this._state(cfgId)) return cfgId;
    const fanId = this._fanId();
    if (fanId.startsWith('fan.')) {
      const derived = `sensor.${fanId.slice(4)}_rpm`;
      if (this._state(derived)) return derived;
    }
    return cfgId;
  }

  _openMoreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent('hass-more-info', {
      detail: { entityId },
      bubbles: true,
      composed: true
    }));
  }

  // ---------------------------------------------------------------------------
  // Guest discovery (binary_sensor.<qemu|lxc>_*_<id>_status)
  // ---------------------------------------------------------------------------
  _guests() {
    const states = this._hass?.states || {};
    const out = [];
    const re = /^binary_sensor\.(qemu|lxc)_(.+)_(\d+)_status$/;
    for (const id of Object.keys(states)) {
      const m = id.match(re);
      if (!m) continue;
      const kind = m[1];
      const slug = m[2];
      const num = m[3];
      const base = `${kind}_${slug}_${num}`;
      const st = states[id];
      const fn = String(st?.attributes?.friendly_name || '');
      let name = slug;
      const nm = fn.match(/^(?:QEMU|LXC)\s+(.+?)\s*\(\d+\)/i);
      if (nm && nm[1].trim()) name = nm[1].trim();
      else if (slug.toLowerCase() === 'ha') name = 'HA';
      else name = slug.charAt(0).toUpperCase() + slug.slice(1);

      const usable = this._isUsable(st);
      const detail = states[`sensor.${base}_status`] || states[`sensor.wang_luo_${base}_status`];
      let running = null;
      if (usable) running = st.state === 'on';
      else if (detail && this._isUsable(detail)) running = detail.state === 'running';

      const cpu = this._numVal(`sensor.${base}_cpu_used`);
      const mem = this._numVal(`sensor.${base}_memory_used_percentage`);
      const ipSt = states[`sensor.wang_luo_${base}_ip_address`];
      const ip = (ipSt && this._isUsable(ipSt)) ? String(ipSt.state) : '';
      const startId = `button.${base}_start`;
      const shutdownId = `button.${base}_shutdown`;
      const canStart = running === false && this._isUsable(states[startId]);
      const canShutdown = running === true && this._isUsable(states[shutdownId]);

      out.push({
        base, kind, slug, num, name, entity: id, running, cpu, mem, ip,
        startId: canStart ? startId : '',
        shutdownId: canShutdown ? shutdownId : ''
      });
    }
    out.sort((a, b) => {
      const ra = a.running === true ? 1 : 0;
      const rb = b.running === true ? 1 : 0;
      if (ra !== rb) return rb - ra;
      return Number(a.num) - Number(b.num);
    });
    return out;
  }

  _syncGuests(guests) {
    const refs = this._refs;
    const wrap = refs.guestsWrap;
    const box = refs.guestsBox;
    if (!wrap || !box) return;
    if (!guests.length) {
      wrap.hidden = true;
      this._guestSig = '';
      this._guestRefs = {};
      return;
    }
    wrap.hidden = false;

    const sig = guests.map((g) => `${g.base}:${g.running}:${!!g.startId}:${!!g.shutdownId}`).join('|');
    if (sig !== this._guestSig) {
      this._guestSig = sig;
      box.innerHTML = guests.map((g) => {
        const act = g.startId
          ? `<button class="g-act g-start" type="button" data-guest-act="start" data-guest="${ppEsc(g.base)}" data-act-entity="${ppEsc(g.startId)}">启动</button>`
          : g.shutdownId
            ? `<button class="g-act g-power" type="button" data-guest-act="shutdown" data-guest="${ppEsc(g.base)}" data-act-entity="${ppEsc(g.shutdownId)}" title="关闭 ${ppEsc(g.name)}"><ha-icon icon="mdi:power"></ha-icon></button>`
            : '';
        return `
          <div class="guest" role="button" tabindex="0" data-guest="${ppEsc(g.base)}" data-more-info="${ppEsc(g.entity)}">
            <span class="g-led"></span>
            <span class="g-type ${g.kind === 'qemu' ? 'vm' : 'ct'}">${g.kind === 'qemu' ? 'VM' : 'CT'}</span>
            <span class="g-name">${ppEsc(g.name)}</span>
            <span class="g-id">#${ppEsc(g.num)}</span>
            <span class="g-metrics">
              <span class="g-cpu"></span><span class="g-dot">·</span><span class="g-mem"></span><span class="g-mstate"></span>
            </span>
            ${act}
          </div>`;
      }).join('');
      const map = {};
      for (const el of box.querySelectorAll('.guest')) {
        map[el.dataset.guest] = {
          root: el,
          cpu: el.querySelector('.g-cpu'),
          dot: el.querySelector('.g-dot'),
          mem: el.querySelector('.g-mem'),
          mstate: el.querySelector('.g-mstate'),
          act: el.querySelector('.g-act')
        };
      }
      this._guestRefs = map;
    }

    // Drop pending actions once the guest reached the requested state
    for (const g of guests) {
      const p = this._pendingGuest[g.base];
      if (!p) continue;
      if ((p.act === 'start' && g.running === true) || (p.act === 'shutdown' && g.running === false)) {
        delete this._pendingGuest[g.base];
      }
    }

    for (const g of guests) {
      const r = this._guestRefs[g.base];
      if (!r) continue;
      const p = this._pendingGuest[g.base];
      const running = g.running === true;
      const stopped = g.running === false;
      const unknown = g.running === null;
      r.root.classList.toggle('is-running', running);
      r.root.classList.toggle('is-stopped', stopped);
      r.root.classList.toggle('is-unknown', unknown);
      r.root.classList.toggle('is-pending', !!p);

      let mode = 'running';
      let stateText = '';
      if (p) {
        mode = 'pending';
        stateText = p.act === 'start' ? '启动中…' : '关闭中…';
      } else if (running) {
        mode = 'running';
      } else if (stopped) {
        mode = 'stopped';
        stateText = '已停止';
      } else {
        mode = 'stopped';
        stateText = '状态未知';
      }
      const showMetrics = mode === 'running';
      r.cpu.hidden = !showMetrics;
      r.dot.hidden = !showMetrics;
      r.mem.hidden = !showMetrics;
      r.mstate.hidden = showMetrics;
      if (showMetrics) {
        if (r.cpu.textContent !== this._fmtGuestPct(g.cpu)) r.cpu.textContent = this._fmtGuestPct(g.cpu);
        if (r.mem.textContent !== this._fmtGuestPct(g.mem)) r.mem.textContent = this._fmtGuestPct(g.mem);
      } else if (r.mstate.textContent !== stateText) {
        r.mstate.textContent = stateText;
      }
      if (r.act) r.act.disabled = !!p;

      const bits = [`${g.name} (${g.num})`];
      if (p) bits.push(p.act === 'start' ? '正在启动' : '正在关闭');
      else if (running) bits.push('运行中');
      else if (stopped) bits.push('已停止');
      else bits.push('状态未知');
      if (running) {
        if (g.cpu !== null) bits.push(`CPU ${this._fmtGuestPct(g.cpu)}`);
        if (g.mem !== null) bits.push(`内存 ${Math.round(g.mem)}%`);
      }
      if (g.ip) bits.push(`IP ${g.ip}`);
      bits.push('点击查看详情');
      const tip = bits.join(' · ');
      if (r.root.title !== tip) r.root.title = tip;
      const aria = `${g.kind === 'qemu' ? '虚拟机' : '容器'} ${g.name} ${g.num} ${p ? (p.act === 'start' ? '正在启动' : '正在关闭') : running ? '运行中' : stopped ? '已停止' : '状态未知'}`;
      if (r.root.getAttribute('aria-label') !== aria) r.root.setAttribute('aria-label', aria);
    }
  }

  // ---------------------------------------------------------------------------
  // Fan helpers / actions
  // ---------------------------------------------------------------------------
  _fanView() {
    const id = this._fanId();
    if (!id) return { configured: false, exists: false, usable: false, on: false, pct: 0, rawPct: null };
    const st = this._state(id);
    const exists = !!st;
    const usable = this._isUsable(st);
    const realOn = usable && st.state === 'on';
    let rawPct = null;
    if (usable) {
      const ap = st.attributes?.percentage;
      const n = Number(ap);
      if (ap !== undefined && ap !== null && Number.isFinite(n)) rawPct = ppClamp(Math.round(n), 0, 100);
    }
    let on = realOn;
    let pct = rawPct !== null ? rawPct : (realOn ? 100 : 0);
    const p = this._pendingFan;
    if (p) {
      if (realOn === p.on && (p.pct === null || (rawPct !== null && rawPct === p.pct))) {
        this._pendingFan = null;
      } else {
        on = p.on;
        pct = p.pct !== null ? p.pct : pct;
      }
    }
    if (!on) pct = 0;
    return { configured: true, exists, usable, on: usable ? on : false, pct, rawPct };
  }

  _spinDur(pct) {
    const p = ppClamp(Number(pct) || 0, 0, 100);
    return Math.round((0.55 + (1 - p / 100) * 1.9) * 100) / 100;
  }

  _toggleFan() {
    const fv = this._fanView();
    if (!fv.configured || !fv.usable || !this._hass) return;
    const id = this._fanId();
    const target = !fv.on;
    this._pendingFan = {
      on: target,
      pct: target ? (fv.rawPct && fv.rawPct > 0 ? fv.rawPct : 100) : 0,
      ts: Date.now()
    };
    this._update();
    try {
      const service = target ? 'turn_on' : 'turn_off';
      const call = this._hass.callService('fan', service, { entity_id: id });
      if (call && typeof call.catch === 'function') {
        call.catch(() => {
          this._pendingFan = null;
          this._update();
        });
      }
    } catch (e) {
      this._pendingFan = null;
      this._update();
    }
  }

  _setFanPct(pct) {
    const fv = this._fanView();
    const id = this._fanId();
    if (!fv.configured || !fv.usable || !id || !this._hass) return;
    const p = ppClamp(Math.round(Number(pct) || 0), 0, 100);
    if (p <= 0) {
      this._pendingFan = { on: false, pct: 0, ts: Date.now() };
    } else {
      this._pendingFan = { on: true, pct: p, ts: Date.now() };
    }
    this._update();
    try {
      const call = p <= 0
        ? this._hass.callService('fan', 'turn_off', { entity_id: id })
        : this._hass.callService('fan', 'set_percentage', { entity_id: id, percentage: p });
      if (call && typeof call.catch === 'function') {
        call.catch(() => {
          this._pendingFan = null;
          this._update();
        });
      }
    } catch (e) {
      this._pendingFan = null;
      this._update();
    }
  }

  _guestAction(actEl) {
    if (!actEl || actEl.disabled || !this._hass) return;
    const base = actEl.dataset.guest;
    const act = actEl.dataset.guestAct;
    const entity = actEl.dataset.actEntity;
    if (!base || !entity) return;
    if (act === 'shutdown') {
      const g = this._guests().find((x) => x.base === base);
      const label = g ? `${g.name} (${g.num})` : base;
      const ask = typeof window !== 'undefined' && typeof window.confirm === 'function';
      if (ask && !window.confirm(`确定要关闭 ${label} 吗？`)) return;
    }
    this._pendingGuest[base] = { act: act === 'shutdown' ? 'shutdown' : 'start', ts: Date.now() };
    this._update();
    try {
      const call = this._hass.callService('button', 'press', { entity_id: entity });
      if (call && typeof call.catch === 'function') {
        call.catch(() => {
          delete this._pendingGuest[base];
          this._update();
        });
      }
    } catch (e) {
      delete this._pendingGuest[base];
      this._update();
    }
  }

  _schedulePendingTimer() {
    if (this._refreshTimer) {
      clearTimeout(this._refreshTimer);
      this._refreshTimer = null;
    }
    const dues = [];
    if (this._pendingFan) dues.push(this._pendingFan.ts + 1800);
    for (const v of Object.values(this._pendingGuest || {})) dues.push(v.ts + 6000);
    if (!dues.length) return;
    const delay = Math.max(80, Math.min(...dues) - Date.now() + 40);
    this._refreshTimer = setTimeout(() => {
      this._refreshTimer = null;
      this._update();
    }, delay);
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

    const now = Date.now();
    if (this._pendingFan && now - this._pendingFan.ts >= 1800) this._pendingFan = null;
    for (const k of Object.keys(this._pendingGuest || {})) {
      if (now - this._pendingGuest[k].ts >= 6000) delete this._pendingGuest[k];
    }

    // ---- Node status
    const nodeId = String(cfg.node_entity || '').trim();
    const statusId = String(cfg.status_entity || '').trim();
    const binSt = this._state(nodeId);
    const statSt = this._state(statusId);
    const coreIds = [
      nodeId, statusId, cfg.cpu_entity, cfg.memory_entity, cfg.disk_entity,
      cfg.uptime_entity, cfg.cpu_temp_entity, cfg.version_entity
    ].map((v) => String(v || '').trim()).filter(Boolean);
    const nodeConfigured = coreIds.some((id) => !!this._state(id));
    const anyCoreUsable = coreIds.some((id) => this._isUsable(this._state(id)));
    let online = false;
    if (binSt && this._isUsable(binSt)) online = binSt.state === 'on';
    else if (statSt && this._isUsable(statSt)) online = statSt.state === 'online';
    else if (nodeConfigured) online = anyCoreUsable;
    if (statSt && this._isUsable(statSt) && statSt.state === 'offline') online = false;
    if (binSt && this._isUsable(binSt) && binSt.state === 'off') online = false;
    const offline = nodeConfigured && !online;
    const verRaw = this._raw(cfg.version_entity);

    let statusText = '未配置实体';
    if (nodeConfigured) {
      statusText = online ? (verRaw ? `节点在线 · PVE ${verRaw}` : '节点在线') : '节点离线';
    }
    card.dataset.status = !nodeConfigured ? 'none' : (online ? 'ok' : 'offline');
    card.classList.toggle('is-online', nodeConfigured && online);
    card.classList.toggle('is-offline', offline);

    const title = String(cfg.name || '').trim() || 'PVE 服务器';
    setText(refs.name, title);
    if (refs.name && refs.name.title !== title) refs.name.title = title;
    setText(refs.statusText, statusText);
    if (refs.statusText && refs.statusText.title !== statusText) refs.statusText.title = statusText;

    // ---- Uptime chip
    const upId = String(cfg.uptime_entity || '').trim();
    const upRaw = this._raw(upId);
    let upText = '';
    let upMs = NaN;
    if (upRaw) {
      upMs = Date.parse(upRaw);
      if (Number.isFinite(upMs) && now >= upMs) upText = this._formatUptime(now - upMs);
    }
    if (refs.chip) {
      if (refs.chip.hidden !== !upText) refs.chip.hidden = !upText;
      if (upText) {
        setText(refs.chipText, `已运行 ${upText}`);
        const tip = `上次启动：${new Date(upMs).toLocaleString('zh-CN', { hour12: false })}（点击查看详情）`;
        if (refs.chip.title !== tip) refs.chip.title = tip;
      }
    }

    // ---- Stat tiles
    const cpuVal = this._numVal(cfg.cpu_entity);
    const memVal = this._numVal(cfg.memory_entity);
    const diskVal = this._numVal(cfg.disk_entity);
    const tempVal = this._numVal(cfg.cpu_temp_entity);
    const memUsed = this._numVal(cfg.memory_used_entity);
    const memFree = this._numVal(cfg.memory_free_entity);
    const diskUsed = this._numVal(cfg.disk_used_entity);
    const diskFree = this._numVal(cfg.disk_free_entity);
    const loadVal = this._numVal(cfg.load_entity);
    const nvmeVal = this._numVal(cfg.nvme_temp_entity);
    const diskTempVal = this._numVal(cfg.disk_temp_entity);

    const tileView = {
      cpu: {
        entity: cfg.cpu_entity, value: cpuVal, num: this._fmtPct(cpuVal), unit: '%',
        fill: cpuVal, level: cpuVal === null ? 'none' : cpuVal >= 90 ? 'bad' : cpuVal >= 75 ? 'warn' : 'ok',
        sub: loadVal !== null ? `负载 ${loadVal >= 10 ? loadVal.toFixed(1) : loadVal.toFixed(2)}` : '实时使用率',
        label: 'CPU'
      },
      mem: {
        entity: cfg.memory_entity, value: memVal, num: this._fmtPct(memVal), unit: '%',
        fill: memVal, level: memVal === null ? 'none' : memVal >= 92 ? 'bad' : memVal >= 80 ? 'warn' : 'ok',
        sub: (memUsed !== null && memFree !== null)
          ? `${this._fmtGB(memUsed)} / ${this._fmtGB(memUsed + memFree)} GB`
          : (memUsed !== null ? `已用 ${this._fmtGB(memUsed)} GB` : '—'),
        label: '内存'
      },
      disk: {
        entity: cfg.disk_entity, value: diskVal, num: this._fmtPct(diskVal), unit: '%',
        fill: diskVal, level: diskVal === null ? 'none' : diskVal >= 90 ? 'bad' : diskVal >= 80 ? 'warn' : 'ok',
        sub: (diskUsed !== null && diskFree !== null)
          ? `${this._fmtGB(diskUsed)} / ${this._fmtGB(diskUsed + diskFree)} GB`
          : (diskUsed !== null ? `已用 ${this._fmtGB(diskUsed)} GB` : '—'),
        label: '存储'
      },
      temp: {
        entity: cfg.cpu_temp_entity, value: tempVal, num: this._fmtTemp(tempVal), unit: '°C',
        fill: tempVal, level: tempVal === null ? 'none' : tempVal >= 75 ? 'bad' : tempVal >= 62 ? 'warn' : 'ok',
        sub: nvmeVal !== null
          ? `NVMe ${this._fmtTemp(nvmeVal)}°C`
          : (diskTempVal !== null ? `硬盘 ${this._fmtTemp(diskTempVal)}°C` : '—'),
        label: 'CPU 温度'
      }
    };

    for (const t of PP_TILES) {
      const v = tileView[t.key];
      const tr = refs.stats?.[t.key];
      if (!tr) continue;
      const id = String(v.entity || '').trim();
      const st = this._state(id);
      const exists = !!st;
      const usable = exists && this._isUsable(st);
      tr.root.classList.toggle('is-unconfigured', !id);
      tr.root.classList.toggle('is-offline', !!id && !usable);
      tr.root.dataset.level = usable && v.value !== null ? v.level : 'none';
      setText(tr.num, usable && v.value !== null ? v.num : '--');
      setText(tr.unit, v.unit);
      setText(tr.sub, id ? (usable ? v.sub : '不可用') : '未配置');
      const fillPct = usable && v.value !== null ? ppClamp(v.fill, 0, 100) : 0;
      const w = `${Math.round(fillPct * 10) / 10}%`;
      if (tr.fill && tr.fill.style.width !== w) tr.fill.style.width = w;
      let tip;
      if (!id) tip = `${t.label}：未配置实体`;
      else if (!exists) tip = `${t.label}：实体不存在（${id}）`;
      else if (!usable) tip = `${t.label}：实体不可用（${st.attributes?.friendly_name || id}）`;
      else {
        const fn = st.attributes?.friendly_name || t.label;
        tip = `${fn}：${v.num}${v.unit}${t.key === 'temp' && diskTempVal !== null ? ` · 硬盘 ${this._fmtTemp(diskTempVal)}°C` : ''}（点击查看历史详情）`;
      }
      if (tr.root.title !== tip) tr.root.title = tip;
    }

    // ---- Guests + header pill
    const guests = this._guests();
    const vmNum = this._numVal(cfg.vm_count_entity);
    const ctNum = this._numVal(cfg.ct_count_entity);
    const vmRun = guests.length
      ? guests.filter((g) => g.kind === 'qemu' && g.running === true).length
      : (vmNum !== null ? Math.round(vmNum) : 0);
    const ctRun = guests.length
      ? guests.filter((g) => g.kind === 'lxc' && g.running === true).length
      : (ctNum !== null ? Math.round(ctNum) : 0);
    const runTotal = guests.length ? guests.filter((g) => g.running === true).length : (vmRun + ctRun);
    if (refs.pillNum) setText(refs.pillNum, String(runTotal));
    if (refs.pillLabel) setText(refs.pillLabel, '运行中');
    if (refs.pill) {
      refs.pill.classList.toggle('is-zero', runTotal === 0);
      const tip = guests.length || vmNum !== null || ctNum !== null
        ? `${vmRun} 台虚拟机 · ${ctRun} 个容器运行中${guests.length ? `（共 ${guests.length} 台客户机）` : ''}`
        : '未发现客户机';
      if (refs.pill.title !== tip) refs.pill.title = tip;
    }
    if (refs.secNote) {
      const note = (vmNum !== null || ctNum !== null || guests.length)
        ? `${vmRun} VM · ${ctRun} CT 运行中`
        : '';
      setText(refs.secNote, note);
    }
    this._syncGuests(guests);

    // ---- Fan control
    const fv = this._fanView();
    if (refs.fanBox) {
      if (refs.fanBox.hidden !== !fv.configured) refs.fanBox.hidden = !fv.configured;
    }
    if (!fv.configured) {
      card.classList.remove('fan-on');
      card.style.removeProperty('--spin-dur');
    } else {
      const drag = this._dragPct;
      const shownPct = drag !== null ? drag : (fv.usable ? fv.pct : 0);
      const visualOn = drag !== null ? drag > 0 : (fv.usable && fv.on);
      card.classList.toggle('fan-on', visualOn);
      const sd = this._spinDur(shownPct);
      card.style.setProperty('--spin-dur', `${sd}s`);

      const slider = refs.fanSlider;
      if (slider) {
        const disabled = !fv.usable;
        if (slider.disabled !== disabled) slider.disabled = disabled;
        if (drag === null) {
          const sv = String(Math.round(shownPct));
          if (slider.value !== sv) slider.value = sv;
        }
        const fillStr = `${ppClamp(Math.round(shownPct), 0, 100)}%`;
        if (this._lastFill !== fillStr) {
          slider.style.setProperty('--fill', fillStr);
          this._lastFill = fillStr;
        }
      }

      const tb = refs.fanToggle;
      if (tb) {
        const disabled = !fv.usable;
        if (tb.disabled !== disabled) tb.disabled = disabled;
        tb.classList.toggle('on', fv.usable && fv.on && drag === null ? true : (fv.usable && visualOn));
        let tip;
        if (!fv.exists) tip = '风扇实体不存在';
        else if (!fv.usable) tip = '风扇实体不可用';
        else tip = fv.on ? '关闭风扇' : '打开风扇';
        if (tb.title !== tip) tb.title = tip;
        setAttr(tb, 'aria-label', fv.on ? '关闭风扇' : '打开风扇');
        setAttr(tb, 'aria-pressed', fv.on ? 'true' : 'false');
      }

      let fanState;
      if (!fv.exists) fanState = '实体不存在';
      else if (!fv.usable) fanState = '不可用';
      else if (drag !== null) fanState = drag > 0 ? `拖动中 · ${drag}%` : '拖动中 · 关闭';
      else if (fv.on) fanState = `运行中 · ${Math.round(shownPct)}%`;
      else fanState = '已关闭';
      setText(refs.fanState, fanState);
      if (refs.fanState) {
        const tip = fv.exists && fv.usable
          ? `${fv.on ? '运行中' : '已关闭'} · 转速 ${Math.round(shownPct)}%（拖动滑块调节，点击电源键开关）`
          : fanState;
        if (refs.fanState.title !== tip) refs.fanState.title = tip;
      }
      if (refs.fanPct) refs.fanPct.classList.toggle('on', fv.usable && visualOn);
      setText(refs.fanPctNum, fv.usable || drag !== null ? String(Math.round(shownPct)) : '--');

      const rpmId = this._fanRpmId();
      const hasRpm = !!rpmId && !!this._state(rpmId);
      if (refs.rpm) {
        if (refs.rpm.hidden !== !hasRpm) refs.rpm.hidden = !hasRpm;
        if (hasRpm) {
          const rpm = this._numVal(rpmId);
          setText(refs.rpmNum, rpm !== null && fv.usable ? String(Math.round(rpm)) : '--');
          const rpmSt = this._state(rpmId);
          const tip = rpm !== null
            ? `${rpmSt?.attributes?.friendly_name || '风扇转速'}：${Math.round(rpm)} RPM（点击查看历史详情）`
            : '风扇转速不可用';
          if (refs.rpm.title !== tip) refs.rpm.title = tip;
        }
      }
    }

    this._schedulePendingTimer();
  }
}

customElements.define('prism-pve', PrismPveCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'prism-pve',
  name: 'Prism PVE 服务器',
  preview: true,
  description: 'Proxmox VE 节点卡片：散热鳍片 + 可旋转风扇的迷你主机插画，CPU / 内存 / 存储 / 温度监控，自动发现的虚拟机与容器列表，底部独立 PWM 风扇开关与转速滑块（全中文界面）'
});
