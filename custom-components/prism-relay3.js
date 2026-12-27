/**
 * Prism Relay3 Card
 * 3-channel in-wall relay module (3路开关模块, qlwz ESP8266 firmware,
 * e.g. hostname relay_f8c674).  Styled after prism-dc1: dark warm card, a
 * white hardware illustration in the centre with three clickable channel bays
 * (pill switch + LED + screw-terminal block, each in its own accent colour)
 * and three channel tiles below.
 *
 * Entity options (defaults match the HA MQTT light entities of relay_f8c674):
 *   name              - card title (default derived from the first channel, else "3路开关")
 *   channel_1_entity  - channel 1 (light.relay_f8c674_l1, NUC散热)
 *   channel_1_name    - optional label override
 *   channel_1_color   - optional accent colour (default #fb923c)
 *   channel_2_entity / channel_2_name / channel_2_color   (default #34d399)
 *   channel_3_entity / channel_3_name / channel_3_color   (default #60a5fa)
 *
 * Interactions: tap a channel bay in the artwork or its tile below to toggle
 * the channel (light.turn_on / light.turn_off for light.* entities, or
 * switch.turn_on / switch.turn_off), long-press (600 ms) to open the
 * entity's more-info dialog.
 */

const PR_ACCENT = '#fbbf24';
const PR_COLORS = ['#fb923c', '#34d399', '#60a5fa'];

const prEsc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function prNormalizeHex(v, fallback) {
  let s = String(v ?? '').trim();
  if (!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s)) return fallback;
  if (s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
  return s.toLowerCase();
}

function prRgba(hex, alpha) {
  const s = hex.replace('#', '');
  const r = parseInt(s.slice(0, 2), 16);
  const g = parseInt(s.slice(2, 4), 16);
  const b = parseInt(s.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

class PrismRelay3Card extends HTMLElement {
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
      const hit = e.target.closest?.('[data-toggle-entity]');
      if (!hit) return;
      if (this._lpFired) { this._lpFired = false; return; }
      this._toggleEntity(hit.dataset.toggleEntity);
    });

    // Long press (600 ms) on a bay / tile opens the more-info dialog
    this.shadowRoot.addEventListener('pointerdown', (e) => {
      const hit = e.target.closest?.('[data-toggle-entity]');
      if (!hit || e.button > 0) return;
      const id = hit.dataset.toggleEntity;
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
      if (e.target.closest?.('[data-toggle-entity]')) e.preventDefault();
    });
  }

  static getStubConfig() {
    return {
      name: '3路开关',
      channel_1_entity: 'light.relay_f8c674_l1',
      channel_2_entity: 'light.relay_f8c674_l2',
      channel_3_entity: 'light.relay_f8c674_l3'
    };
  }

  static getConfigForm() {
    const switchSel = { entity: { domain: ['light', 'switch', 'input_boolean', 'fan'] } };
    const channelGroup = (n) => ({
      type: 'expandable',
      name: '',
      title: `第 ${n} 路（开关 + 指示灯 + 接线端子）`,
      schema: [
        { name: `channel_${n}_entity`, label: `第 ${n} 路开关实体`, selector: switchSel },
        { name: `channel_${n}_name`, label: '显示名称（留空读取实体名称）', selector: { text: {} } },
        { name: `channel_${n}_color`, label: '强调色（十六进制，如 #fb923c）', selector: { text: {} } }
      ]
    });
    return {
      schema: [
        { name: 'name', label: '卡片名称（留空显示「3路开关」）', selector: { text: {} } },
        channelGroup(1),
        channelGroup(2),
        channelGroup(3)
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
    return 7;
  }

  // ---------------------------------------------------------------------------
  // Config helpers
  // ---------------------------------------------------------------------------
  _channelMeta(i) {
    const cfg = this._config || {};
    const defColor = PR_COLORS[i - 1] || PR_COLORS[0];
    const color = prNormalizeHex(cfg[`channel_${i}_color`], defColor);
    return {
      index: i,
      entity: String(cfg[`channel_${i}_entity`] || '').trim(),
      nameOverride: String(cfg[`channel_${i}_name`] || '').trim(),
      color,
      soft: prRgba(color, 0.18),
      line: prRgba(color, 0.55),
      glow: prRgba(color, 0.5)
    };
  }

  _channels() {
    return [this._channelMeta(1), this._channelMeta(2), this._channelMeta(3)];
  }

  // ---------------------------------------------------------------------------
  // Artwork: white 3-channel relay module in the prism-dc1 product style
  // (wordmark + Wi-Fi on the left, three channel bays with a pill switch,
  // status LED and a two-screw terminal plate)
  // ---------------------------------------------------------------------------
  _relaySvg(channels) {
    const bayStart = 132;
    const bayW = 100;
    const plateW = 84;

    const glows = channels.map((c) => `
        <radialGradient id="pr-glow-${c.index}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${c.color}" stop-opacity="0.46"/>
          <stop offset="68%" stop-color="${c.color}" stop-opacity="0.12"/>
          <stop offset="100%" stop-color="${c.color}" stop-opacity="0"/>
        </radialGradient>`).join('');

    const bays = channels.map((c) => {
      const x0 = bayStart + (c.index - 1) * bayW;
      const cx = x0 + bayW / 2;
      const px = x0 + (bayW - plateW) / 2;
      const t = c.entity;
      return `
      <g class="bay" data-ch="${c.index}"${t ? ` data-toggle-entity="${prEsc(t)}"` : ''} style="--cc:${c.color}">
        <rect class="bay-switch" x="${cx - 17}" y="55" width="34" height="17" rx="8.5" fill="url(#pr-switch)" stroke="rgba(15,23,42,0.14)" stroke-width="1"/>
        <rect class="bay-led" x="${cx - 9}" y="61.2" width="18" height="4.6" rx="2.3" fill="#b6bdc9"/>
        <rect class="bay-plate" x="${px}" y="80" width="${plateW}" height="54" rx="11" fill="url(#pr-plate)" stroke="rgba(15,23,42,0.10)" stroke-width="1"/>
        <rect class="bay-glow" x="${px}" y="80" width="${plateW}" height="54" rx="11" fill="url(#pr-glow-${c.index})"/>
        <g class="bay-screws">
          <circle cx="${cx - 17}" cy="101" r="9" fill="url(#pr-screw)" stroke="rgba(15,23,42,0.18)" stroke-width="0.8"/>
          <rect x="${cx - 24.2}" y="99.6" width="14.4" height="2.8" rx="1.4" fill="#5b6472" transform="rotate(35 ${cx - 17} 101)"/>
          <circle cx="${cx + 17}" cy="101" r="9" fill="url(#pr-screw)" stroke="rgba(15,23,42,0.18)" stroke-width="0.8"/>
          <rect x="${cx + 9.8}" y="99.6" width="14.4" height="2.8" rx="1.4" fill="#5b6472" transform="rotate(-35 ${cx + 17} 101)"/>
        </g>
        <rect class="bay-bar" x="${cx - 18}" y="119" width="36" height="4.6" rx="2.3" fill="#cfd5df"/>
        <text class="bay-num" x="${px + 12}" y="92.5" text-anchor="middle">${c.index}</text>
        <rect class="bay-hit" x="${x0 + 4}" y="48" width="${bayW - 8}" height="92" rx="14" fill="transparent" pointer-events="all"/>
      </g>`;
    }).join('');

    return `
    <svg class="relay-svg" viewBox="0 0 460 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="3路开关模块">
      <defs>
        <radialGradient id="pr-floor" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#000" stop-opacity="0.58"/>
          <stop offset="64%" stop-color="#000" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#000" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="pr-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="46%" stop-color="#f2f3f6"/>
          <stop offset="100%" stop-color="#dadde5"/>
        </linearGradient>
        <linearGradient id="pr-edge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#c6cbd6"/>
          <stop offset="100%" stop-color="#98a0ae"/>
        </linearGradient>
        <linearGradient id="pr-sheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="pr-plate" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#eceef2"/>
          <stop offset="100%" stop-color="#dfe2e9"/>
        </linearGradient>
        <linearGradient id="pr-switch" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fdfdfe"/>
          <stop offset="100%" stop-color="#dbdee6"/>
        </linearGradient>
        <radialGradient id="pr-screw" cx="36%" cy="32%" r="76%">
          <stop offset="0%" stop-color="#f3f5f8"/>
          <stop offset="55%" stop-color="#b9c0cb"/>
          <stop offset="100%" stop-color="#7f8896"/>
        </radialGradient>
        <pattern id="pr-lines" width="6" height="6" patternUnits="userSpaceOnUse">
          <line x1="0" y1="3" x2="6" y2="3" stroke="rgba(15,23,42,0.035)" stroke-width="1"/>
        </pattern>
        <clipPath id="pr-clip">
          <rect x="36" y="46" width="398" height="96" rx="16"/>
        </clipPath>
        ${glows}
      </defs>

      <!-- floor shadow -->
      <ellipse cx="232" cy="168" rx="198" ry="11" fill="url(#pr-floor)"/>

      <!-- chassis thickness + top face -->
      <rect x="36" y="52" width="398" height="96" rx="16" fill="url(#pr-edge)"/>
      <rect x="36" y="46" width="398" height="96" rx="16" fill="url(#pr-body)" stroke="rgba(255,255,255,0.85)" stroke-width="1"/>
      <g clip-path="url(#pr-clip)">
        <rect x="36" y="46" width="398" height="96" fill="url(#pr-lines)"/>
        <rect x="36" y="46" width="398" height="38" fill="url(#pr-sheen)"/>
        <rect x="36" y="132" width="398" height="10" fill="rgba(15,23,42,0.06)"/>
      </g>
      <rect x="36.6" y="46.6" width="396.8" height="94.8" rx="15.4" fill="none" stroke="rgba(15,23,42,0.08)" stroke-width="1"/>

      <!-- wordmark + Wi-Fi indicator + device power LED -->
      <g font-family="system-ui, -apple-system, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif" font-weight="800" font-size="12" letter-spacing="1.2">
        <text class="pr-logo-shadow" x="51" y="76.6" fill="rgba(15,23,42,0.16)">3路开关</text>
        <text class="pr-logo-main" x="50.5" y="76" fill="#9aa2b0">3路开关</text>
      </g>
      <g class="pr-wifi" transform="translate(56 92)" fill="none" stroke="#a4acb9" stroke-width="1.7" stroke-linecap="round">
        <circle cx="0" cy="1.6" r="1.5" fill="#a4acb9" stroke="none"/>
        <path d="M -3.6 -1.8 A 4.9 4.9 0 0 1 3.6 -1.8"/>
        <path d="M -6.4 -4.6 A 8.6 8.6 0 0 1 6.4 -4.6"/>
      </g>
      <text x="70" y="95" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-weight="700" font-size="6.6" letter-spacing="1.1" fill="#a4acb9">RELAY MODULE</text>
      <circle class="pr-power-led" cx="114" cy="70" r="2.2" fill="#c2c8d2"/>

      <!-- three channel bays -->
      ${bays}
    </svg>`;
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  _render() {
    const cfg = this._config || {};
    const channels = this._channels();
    const svg = this._relaySvg(channels);

    const tilesHtml = channels.map((c) => {
      const attrs = c.entity ? ` data-toggle-entity="${prEsc(c.entity)}"` : '';
      return `
        <button class="channel" type="button" data-ch="${c.index}"${attrs} style="--cc:${c.color};--cc-soft:${c.soft};--cc-line:${c.line};--cc-glow:${c.glow}">
          <span class="channel-head"><span class="channel-led"></span><span class="channel-name">--</span></span>
          <span class="channel-state">--</span>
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
          --accent: ${PR_ACCENT};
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
        .is-active .icon-badge {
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
        .count-pill {
          flex-shrink: 0;
          display: flex;
          align-items: baseline;
          gap: 1px;
          padding: 7px 13px;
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
        .is-active .stage::before { opacity: 1; }
        .relay-svg {
          position: relative;
          width: 100%;
          max-width: 400px;
          height: auto;
          display: block;
          overflow: visible;
          filter: drop-shadow(0 14px 18px rgba(0, 0, 0, 0.45));
        }

        /* SVG state changes */
        .pr-logo-main, .pr-wifi, .pr-power-led, .bay-switch, .bay-led, .bay-plate, .bay-glow, .bay-bar, .bay-num {
          transition: fill 0.3s ease, stroke 0.3s ease, opacity 0.3s ease, filter 0.3s ease, stroke-width 0.3s ease;
        }
        .pr-power-led { fill: #c2c8d2; }
        .is-active .pr-logo-main { fill: #f59e0b; filter: drop-shadow(0 0 5px rgba(251, 191, 36, 0.85)); }
        .is-active .pr-logo-shadow { fill: rgba(245, 158, 11, 0.25); }
        .is-active .pr-wifi { stroke: #f59e0b; }
        .is-active .pr-wifi circle { fill: #f59e0b; }
        .is-active .pr-power-led { fill: #fbbf24; filter: drop-shadow(0 0 4px rgba(251, 191, 36, 0.95)); }

        .bay-num {
          font-family: system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
          font-size: 7.5px;
          font-weight: 700;
          fill: #a8b0bd;
        }
        .bay .bay-glow { opacity: 0; }
        .bay .bay-led { fill: #b7bec9; }
        .bay .bay-bar { fill: #cfd5df; }
        .bay.on .bay-glow { opacity: 1; }
        .bay.on .bay-switch { stroke: var(--cc); }
        .bay.on .bay-led { fill: var(--cc); filter: drop-shadow(0 0 3.5px var(--cc)); }
        .bay.on .bay-plate { stroke: var(--cc); }
        .bay.on .bay-bar { fill: var(--cc); filter: drop-shadow(0 0 3px var(--cc)); }
        .bay.on .bay-num { fill: var(--cc); }
        .bay[data-toggle-entity] { cursor: pointer; }
        .bay[data-toggle-entity]:hover .bay-plate { stroke: rgba(15, 23, 42, 0.28); }
        .bay.is-unconfigured { opacity: 0.6; }
        .bay.is-offline { opacity: 0.55; }

        /* Channel tiles */
        .channels {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
        }
        .channel {
          --cc: ${PR_ACCENT};
          --cc-soft: rgba(251, 191, 36, 0.18);
          --cc-line: rgba(251, 191, 36, 0.55);
          --cc-glow: rgba(251, 191, 36, 0.5);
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
        .channel:not(:disabled):hover { background: rgba(255, 255, 255, 0.07); border-color: rgba(255, 255, 255, 0.14); color: rgba(255, 255, 255, 0.82); }
        .channel:not(:disabled):active { transform: scale(0.97); }
        .channel:disabled { cursor: default; }
        .channel.on {
          color: #fff;
          border-color: var(--cc-line);
          background: linear-gradient(155deg, var(--cc-soft), rgba(255, 255, 255, 0.02));
          box-shadow: 0 10px 22px -14px var(--cc-glow), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .channel-head {
          display: flex;
          align-items: center;
          gap: 5px;
          max-width: 100%;
          min-width: 0;
        }
        .channel-led {
          width: 7px;
          height: 7px;
          flex-shrink: 0;
          border-radius: 50%;
          background: #4b5563;
          transition: background 0.25s ease, box-shadow 0.25s ease;
        }
        .channel-name {
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.1px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .channel-state {
          font-size: 10.5px;
          font-weight: 600;
          letter-spacing: 0.3px;
          color: rgba(255, 255, 255, 0.4);
          white-space: nowrap;
          transition: color 0.25s ease;
        }
        .channel.on .channel-led { background: var(--cc); box-shadow: 0 0 7px var(--cc-glow), 0 0 2px var(--cc); }
        .channel.on .channel-state { color: var(--cc); }
        .channel.is-unconfigured { opacity: 0.42; }
        .channel.is-offline { opacity: 0.5; }

        .card.is-offline .stage,
        .card.is-offline .channels { opacity: 0.5; }

        .channel:focus-visible {
          outline: 2px solid rgba(253, 230, 138, 0.75);
          outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          .pr-logo-main, .pr-wifi, .pr-power-led, .bay-switch, .bay-led, .bay-plate, .bay-glow, .bay-bar, .bay-num,
          .channel, .icon-badge, .count-pill { transition: none; }
        }
      </style>
      <div class="card" data-status="none">
        <div class="header">
          <div class="identity">
            <div class="icon-badge"><ha-icon icon="mdi:light-switch"></ha-icon></div>
            <div class="title-block">
              <div class="name">--</div>
              <div class="status-line"><span class="status-dot"></span><span class="status-text">--</span></div>
            </div>
          </div>
          <div class="count-pill" title="已开启路数">
            <span class="count-num">0</span><span class="count-den">/3</span>
          </div>
        </div>

        <div class="stage">${svg}</div>

        <div class="channels">${tilesHtml}</div>
      </div>`;

    this._rendered = true;
    const root = this.shadowRoot;
    const channelRefs = [];
    const bayGroups = [];
    for (let i = 1; i <= 3; i++) {
      const tile = root.querySelector(`.channel[data-ch="${i}"]`);
      channelRefs[i] = {
        root: tile,
        name: tile?.querySelector('.channel-name'),
        state: tile?.querySelector('.channel-state')
      };
      bayGroups[i] = root.querySelector(`.bay[data-ch="${i}"]`);
    }
    this._refs = {
      card: root.querySelector('.card'),
      name: root.querySelector('.name'),
      statusText: root.querySelector('.status-text'),
      countNum: root.querySelector('.count-num'),
      channelRefs,
      bayGroups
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
    const cur = this._eff(id);
    if (cur === null) return;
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

    const channels = this._channels().map((c) => {
      const st = this._state(c.entity);
      const usable = this._isUsable(st);
      const eff = c.entity ? this._eff(c.entity) : null;
      return { ...c, state: st, usable, eff };
    });

    // Connectivity: any configured entity existing & usable?
    const configuredIds = channels.map((c) => c.entity).filter(Boolean);
    const existingIds = configuredIds.filter((id) => !!this._state(id));
    const anyUsable = existingIds.some((id) => this._isUsable(this._state(id)));
    const configured = existingIds.length > 0;
    const offline = configured && !anyUsable;

    let onCount = 0;
    const channelViews = channels.map((c) => {
      const visuallyOn = c.usable && c.eff === 'on';
      if (visuallyOn) onCount += 1;
      let stateLabel;
      if (!c.entity) stateLabel = '未配置';
      else if (!this._state(c.entity)) stateLabel = '未找到';
      else if (!c.usable) stateLabel = '离线';
      else stateLabel = visuallyOn ? '开启' : '关闭';

      let name = c.nameOverride;
      if (!name) {
        const fn = String(c.state?.attributes?.friendly_name || '').trim();
        name = fn || `第 ${c.index} 路`;
      }
      return { ...c, name, stateLabel, visuallyOn, canToggle: !!c.entity && c.usable };
    });

    // Status
    let statusKey = 'none';
    let statusText = '未配置实体';
    if (configured) {
      if (offline) {
        statusKey = 'offline';
        statusText = '设备离线';
      } else {
        statusKey = onCount > 0 ? 'on' : 'off';
        if (onCount === 0) statusText = '全部关闭';
        else if (onCount === 3) statusText = '全部开启';
        else statusText = `${onCount} / 3 路开启`;
      }
    }
    card.dataset.status = statusKey;
    card.classList.toggle('is-active', configured && !offline && onCount > 0);
    card.classList.toggle('is-offline', offline);

    // Title
    const title = String(cfg.name || '').trim() || '3路开关';
    setText(refs.name, title);
    if (refs.name && refs.name.title !== title) refs.name.title = title;
    setText(refs.statusText, statusText);

    // Count pill
    setText(refs.countNum, configured && !offline ? String(onCount) : '--');

    // Channels (tiles + artwork bays)
    for (const v of channelViews) {
      const tile = refs.channelRefs?.[v.index];
      const group = refs.bayGroups?.[v.index];
      if (tile?.root) {
        const root = tile.root;
        if (root.hidden) root.hidden = false;
        root.classList.toggle('on', v.visuallyOn);
        root.classList.toggle('is-unconfigured', !v.entity);
        root.classList.toggle('is-offline', !!v.entity && (!this._state(v.entity) || !v.usable));
        const disabled = !v.canToggle;
        if (root.disabled !== disabled) root.disabled = disabled;
        let tip;
        if (!v.entity) tip = `第 ${v.index} 路：未配置`;
        else if (!this._state(v.entity)) tip = `第 ${v.index} 路：实体不存在`;
        else if (!v.usable) tip = `${v.name}：实体不可用`;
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
        group.classList.toggle('is-offline', !!v.entity && (!this._state(v.entity) || !v.usable));
        if (v.entity) setAttr(group, 'data-toggle-entity', v.entity);
      }
    }
  }
}

customElements.define('prism-relay3', PrismRelay3Card);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'prism-relay3',
  name: 'Prism 3路开关',
  preview: true,
  description: '3路开关模块（relay_f8c674）：zDC1 同款白色硬件插画，三路开关 + 指示灯 + 接线端子可直接点按，每路独立强调色、开启路数徽标与乐观状态（全部中文界面）'
});
