## Custom Cards

> **🇨🇳 中文界面（简体）**：本仓库所有 Prism 卡片的界面均已汉化——可见文案（状态、统计标签、按钮、弹窗、确认框、通知）、可视化编辑器的 `label` / `title` / `description` 与下拉选项、默认名称与 `customCards` 注册名称（如「Prism 温控旋钮」「Prism 扫地机」）全部为简体中文；HA 语言为中文时日期/时间按 `zh-CN` 格式化，数字小数点使用 `.`。仅品牌名、设备型号与耗材类型保留原文。各卡片内部对实体返回的英文状态值（如 `cleaning`、`playing`、`heat`）提供中文映射表，因此无需在 HA 中重命名实体。

> **💡 Tip:** After adding the cards to Resources, you can find them in the Dashboard Editor (preview section) by searching for "prism". All Prism cards will then be displayed.

---

### prism-room

A compact room overview card with temperature, humidity, grouped entities, and status icons. Click to open a popup with all room devices grouped by type.

<img width="400" alt="prism-room" src="images/prism-room.jpg" />

**With transparent background:**

<img width="400" alt="prism-room-transparent" src="images/prism-room(nobackground).jpg" />

**Features:**
- ✅ **Compact Room Card**: Shows room icon, name, temperature, and humidity
- ✅ **Grouped Entities**: Organize lights, climate, motion sensors, media players, covers, switches, fans, and other entities in separate groups
- ✅ **Status Icons with Badges**: Shows grouped entities with badge counters (e.g., "3 lights on")
- ✅ **Unique Colors**: Each entity type has its own distinct color
- ✅ **Hide Card Background**: Optional transparent mode (show only icons and text)
- ✅ **Grouped Popup**: Click card to open popup with all entities, grouped by type
- ✅ **Two-Column Layout**: Popup displays up to 2 groups side by side (responsive)
- ✅ **Real-time Updates**: Popup updates automatically when entity states change
- ✅ **Interactive Entities**: Tap to toggle, long-press for more-info dialog
- ✅ **Neumorphism Design**: Modern neumorphism effects for all icons and buttons

**Usage:**

```yaml
type: custom:prism-room
name: "Living Room"
icon: mdi:sofa
hide_card_background: false  # Optional: true = transparent background (only icons/text)
temperature_entity: sensor.living_room_temperature
humidity_entity: sensor.living_room_humidity

# Grouped entities (displayed in popup grouped by type)
light_entities:
  - light.living_room_ceiling
  - light.living_room_floor_lamp
  - light.living_room_spots

climate_entities:
  - climate.living_room

motion_entities:
  - binary_sensor.living_room_motion

media_entities:
  - media_player.living_room_tv

cover_entities:
  - cover.living_room_blinds

switch_entities:
  - switch.living_room_outlet

fan_entities:
  - fan.living_room_fan

other_entities:
  - scene.living_room_evening
other_entities_icon: mdi:palette  # Optional: Custom icon for "Other" group
```

**Status Icon Colors:**

| Icon | Entity Type | Color | Hex |
|------|-------------|-------|-----|
| 🔥 Heating | Climate | Orange | `#fb923c` |
| 💡 Lights | Lights | Yellow | `#ffc864` |
| 🪟 Covers | Covers/Blinds | Cyan | `#22d3ee` |
| 🔌 Switches | Switches | Green | `#4ade80` |
| 🌀 Fans | Fans | Sky Blue | `#38bdf8` |
| 🚶 Motion | Motion Sensors | Indigo | `#818cf8` |
| 🎵 Media | Media Players | Purple | `#a78bfa` |
| ⚙️ Other | Other Entities | Gray | `#94a3b8` |

**Popup Groups:**

Entities are automatically grouped and displayed in the popup:
1. **Lights** (Lichter)
2. **Climate** (Heizungen)
3. **Motion Sensors** (Bewegungsmelder)
4. **Media Players** (Mediaplayer)
5. **Covers** (Rollläden)
6. **Switches** (Schalter)
7. **Fans** (Ventilatoren)
8. **Other** (Sonstige)

**Interactions:**

- **Card Click**: Opens popup with all grouped entities
- **Entity Click in Popup**: Toggles the entity (lights, switches, fans, etc.)
- **Entity Long-Press**: Opens Home Assistant's more-info dialog
- **Climate Toggle**: Switches between heat/off modes
- **Covers**: Opens/closes blinds
- **Scenes/Scripts**: Activates when clicked

**Transparent Background Mode:**

Set `hide_card_background: true` to remove the glassmorphism background and display only the content (icon, name, status icons). Perfect for minimalist dashboards or when embedding the card in a colored container.

---

### prism-heat

A custom thermostat knob card with glassmorphism design and optional compact mode.

**Normal Mode:**

<img width="400" alt="prism-heat" src="images/prism-heater.png" />

**Compact Mode:**

<img width="400" alt="prism-heat-compact" src="images/prism-heat(compactmode).jpg" />

**Features:**
- ✅ **Circular Thermostat Knob**: Drag to adjust temperature
- ✅ **Current & Target Temperature**: Shows both temperatures in the knob
- ✅ **Mode Buttons**: Off/Manual/Auto modes
- ✅ **Compact Mode**: Optional mode showing only the knob (no card wrapper)
- ✅ **Color Glow**: Active heating shows orange glow effect
- ✅ **Touch/Mouse Support**: Smooth drag interaction

**Usage:**
```yaml
- type: custom:prism-heat
  entity: climate.living_room
  name: Living Room
  color: "#fb923c"
  compact_mode: false  # Optional: true for minimalistic knob only
```

---

### prism-heat-small

A compact heating card with inlet styling and simple temperature controls.

<img width="400" alt="prism-heat-small" src="images/prism-heat-small.png" />

**Usage:**
```yaml
- type: custom:prism-heat-small
  entity: climate.living_room
  name: Living Room
```

---

### prism-button

A glassmorphism-styled entity button card with neumorphism effects, glowing icon circle, and optional brightness slider.

**Default State:**

<img width="400" alt="prism-button" src="images/prism-button.jpg" />

**Active State:**

<img width="400" alt="prism-button-active" src="images/prism-button(active).jpg" />

**With Brightness Slider:**

<img width="400" alt="prism-button-slider" src="images/prism-button(slidermode).jpg" />

**Features:**
- ✅ **Neumorphism Effect**: Icon pressed when active, raised when inactive
- ✅ **Glowing Icon Circle**: Color glow when entity is active
- ✅ **Horizontal/Vertical Layout**: Choose between horizontal or vertical layout
- ✅ **Brightness Slider**: Optional background slider for lights with brightness control
- ✅ **Configurable Tap/Hold Actions**: Choose what happens on tap and long-press
- ✅ **Separate Slider Entity**: Optional separate entity for slider control

**Usage:**
```yaml
- type: custom:prism-button
  entity: light.living_room_light
  name: Living Room
  icon: mdi:lightbulb
  layout: horizontal  # or vertical
  active_color: "#ffc864"
  show_brightness_slider: true  # Default: true for lights
  slider_entity: light.other_lamp  # Optional: Separate entity for slider
```

**Configuration Options:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `entity` | string | **required** | Entity ID (e.g. `light.living_room`) |
| `name` | string | - | Display name |
| `icon` | string | `mdi:lightbulb` | Icon (e.g. `mdi:ceiling-light`) |
| `layout` | string | `horizontal` | `horizontal` or `vertical` |
| `active_color` | string | - | Color when active (e.g. `"#ffc864"`) |
| `show_state` | boolean | `true` | Show state text (on/off/%) below name |
| `show_brightness_slider` | boolean | `true` | Show brightness slider for lights |
| `slider_entity` | string | - | Separate entity for the brightness slider |
| `tap_action` | string | `toggle` | Action on tap (see below) |
| `hold_action` | string | `more-info` | Action on long-press / right-click (see below) |
| `navigation_path` | string | - | Path for `navigate` action (e.g. `/lovelace/living-room`) |
| `service` | string | - | Service for `call-service` action (e.g. `scene.turn_on`) |
| `service_data` | object | - | Data for `call-service` action |

**Tap & Hold Actions:**

Both `tap_action` and `hold_action` accept these values:

| Action | Description | Extra config needed |
|--------|-------------|-------------------|
| `toggle` | Toggle entity on/off (default for tap) | - |
| `more-info` | Open the More Info dialog (default for hold) | - |
| `navigate` | Navigate to a Home Assistant view | `navigation_path` |
| `call-service` | Call any Home Assistant service | `service`, `service_data` |
| `none` | Do nothing | - |

**Examples:**

Swap tap and hold (tap opens more-info, hold toggles):
```yaml
- type: custom:prism-button
  entity: light.living_room_light
  name: Living Room
  tap_action: more-info
  hold_action: toggle
```

Navigate to a view on tap:
```yaml
- type: custom:prism-button
  entity: light.kitchen
  name: Kitchen
  icon: mdi:countertop
  tap_action: navigate
  navigation_path: /lovelace/kitchen
```

Call a service on tap (e.g. activate a scene):
```yaml
- type: custom:prism-button
  entity: light.living_room
  name: Movie Mode
  icon: mdi:movie
  tap_action: call-service
  service: scene.turn_on
  service_data:
    entity_id: scene.movie_night
```

---

### prism-media

A media player card with glassmorphism design and inlet styling.

<img width="400" alt="prism-media" src="images/prism-media.png" />

**Usage:**
```yaml
- type: custom:prism-media
  entity: media_player.living_room_speaker
  playing_color: "#60a5fa"
```

---

### prism-calendar

A calendar card with glassmorphism design for displaying upcoming events.

<img width="400" alt="prism-calendar" src="https://github.com/user-attachments/assets/d95ac18e-bd1b-4de4-ab78-248ac027bbd9" />

**Usage:**
```yaml
- type: custom:prism-calendar
  entity: calendar.family_shared
  max_events: 5
  icon_color: "#f87171"
  dot_color: "#f87171"
```

---

### prism-shutter

A horizontal shutter card with inlet slider and glassmorphism design.

<img width="400" alt="prism-shutter" src="images/prism-shutter.png" />

**Usage:**
```yaml
- type: custom:prism-shutter
  entity: cover.living_room_shutter
  name: Living Room
```

---

### prism-shutter-vertical

A vertical shutter card with inlet slider and compact design.

<img width="200" alt="prism-shutter-vertical" src="https://github.com/user-attachments/assets/880b7e46-f150-4b32-b114-651a3f7d4ef6" />

**Usage:**
```yaml
- type: custom:prism-shutter-vertical
  entity: cover.bedroom_shutter
  name: Bedroom
```

---

### prism-vacuum

A vacuum robot card with inlet styling, animation, and suction power control.

<img width="400" alt="prism-vacuum" src="images/prism-vacuum.png" />

**Usage:**
```yaml
- type: custom:prism-vacuum
  entity: vacuum.robot_vacuum
  name: Vacuum
```

---

### prism-led

An LED light card with interactive color wheel, white temperature control, and brightness adjustment.

<img width="400" alt="prism-led" src="images/prism-led.jpg" />

**Usage:**
```yaml
- type: custom:prism-led
  entity: light.living_room_led
  name: Living Room LED
```

---

### prism-3dprinter

A 3D printer card for **Moonraker/Klipper** printers (Voron, Prusa, RatRig, Ender, etc.) with glassmorphism design.

<img width="400" alt="prism-3dprinter" src="images/prism-creality.jpg" />

**For Creality printers:** Use `prism-creality` instead (supports ha_creality_ws + CFS).

**Features:**
- ✅ **Device Selector**: Select your Moonraker/Klipper printer device
- ✅ **Auto-Entity Detection**: Automatic detection of all relevant entities
- ✅ **Camera Support**: Live camera feed with popup
- ✅ **Multi-Printer View**: Show up to 4 printers in camera popup
- ✅ **Cover Image**: 3D model preview with build-up effect
- ✅ **Temperature Display**: Nozzle, Bed, Chamber with targets
- ✅ **Progress & Layer Info**: Real-time print progress
- ✅ **Controls**: Pause/Resume, Stop, Home buttons
- ✅ **Light Control**: Toggle printer light
- ✅ **Spoolman Integration**: Select and track filament from Spoolman

**Usage:**
```yaml
- type: custom:prism-3dprinter
  printer: <device_id>          # Moonraker/Klipper printer device
  name: Voron 2.4
  camera_entity: camera.printer_webcam  # Optional
  image: /hacsfiles/Prism-Dashboard/images/printer-blank.jpg  # Optional
```

**Supported Integrations:**
- [Moonraker Home Assistant](https://github.com/marcolivierarsenault/moonraker-home-assistant)
- Native Klipper integration

**Spoolman Integration:**

Enable Spoolman support to select and track filament directly from the card.

**Prerequisites:**
- **[Spoolman](https://github.com/Donkie/Spoolman)** - Filament inventory system
- **[Spoolman Home Assistant Integration](https://github.com/Disane87/spoolman-homeassistant)** - HA integration for Spoolman

**Spoolman Configuration:**
```yaml
- type: custom:prism-3dprinter
  printer: <device_id>
  name: Voron 2.4
  # Spoolman Integration
  enable_spoolman: true
  active_spool_id_entity: sensor.voron_spool_id  # Moonraker spool_id for auto-sync (optional)
  filament_usage_entity: sensor.voron_filament_used  # Usage sensor (Used Material Length)
  enable_spoolman_tracking: true  # Enable automatic tracking after print
  spool_view: front  # Display style: 'side' (circular) or 'front' (AMS-style vertical)
```

**Configuration Options:**

| Option | Description |
|--------|-------------|
| `enable_spoolman` | Enable Spoolman spool selection slot |
| `active_spool_id_entity` | Moonraker spool_id sensor for automatic sync (e.g., `sensor.voron_spool_id`) |
| `filament_usage_entity` | Sensor that measures used filament (Used Material Length) |
| `enable_spoolman_tracking` | Automatically report usage to Spoolman after print completes |
| `spool_view` | Display style: `side` (circular, default) or `front` (AMS-style vertical) |

**Moonraker Auto-Sync:**

With Moonraker's native Spoolman integration, the active spool can sync automatically:

1. In Fluidd/Mainsail, select a spool from Spoolman
2. Moonraker updates `sensor.xxx_spool_id` with the Spoolman spool ID
3. Configure `active_spool_id_entity` with this sensor
4. The card automatically displays the corresponding Spoolman spool - no manual selection needed!

---

### prism-bambu

> **中文界面**：卡片可见文案（状态、统计标签、按钮、弹窗、提示与可视化编辑器表单）已本地化为简体中文，仅设备型号（如 AMS 3P / P3C）、耗材类型（PLA、PETG 等）与品牌名保留原文；实体状态值通过 `_statusLabel()` 映射为中文（空闲 / 打印中 / 已暂停 / 已完成 / 离线等）。

A Bambu Lab 3D printer card with AMS (Automatic Material System) support, glassmorphism design, and full display of print progress, temperatures, fans, layer info, and all 4 AMS slots.

<img width="400" alt="prism-bambu" src="images/prism-bambu.jpg" />

**Card size:** the card has `min-height: 880px` (CSS variable `--prism-card-min-height`) and `width: 100%`, the same size shared with `prism-bambu`, `prism-dryer` and `prism-airpurifier`, so the P3C, A1, dryer and air purifier cards line up side by side. The card is a three-row grid (equal flexible header and controls rows around an auto-height subject row), so the device artwork stays vertically centred in the card. Change the variable in a theme or with card-mod to resize all of them at once.

**Usage:**

**Basic Configuration (Visual Editor):**
```yaml
- type: custom:prism-bambu
  printer: <device_id>  # Bambu Lab printer device (e.g., from Device Registry)
  name: Bambu Lab Printer  # Optional: Custom Name
  image: /hacsfiles/Prism-Dashboard/images/printer-blank.jpg  # Optional: Printer image (default is automatically used)
```

**Advanced Configuration (with AMS, Camera and Notifications):**
```yaml
- type: custom:prism-bambu
  printer: <device_id>  # Bambu Lab printer device
  ams_device: <ams_device_id>  # Optional: AMS Unit 1
  ams_device_2: <ams_device_id>  # Optional: AMS Unit 2
  ams_device_3: <ams_device_id>  # Optional: AMS Unit 3
  ams_device_4: <ams_device_id>  # Optional: AMS Unit 4
  ams_view: tabs  # Optional: 'tabs' (default) or 'stacked' for multi-AMS display
  name: Bambu Lab Printer
  camera_entity: camera.x1c_1_kamera  # Optional: Camera Entity
  camera_live_stream: true  # Optional: Enable live camera stream
  cover_preview_mode: auto  # Optional: auto (default - only while printing/paused), always, never
  cover_image_entity: image.x1c_1_titelbild  # Optional: Entity for 3D model preview
  image: /local/custom-components/images/prism-bambu-pic.png  # Optional: .png or .jpg
  # Push Notifications (optional)
  enable_notifications: true
  notification_target:
    device_id:
      - <device_id_1>  # First mobile device
      - <device_id_2>  # Second mobile device
      - <device_id_3>  # Third mobile device
  notify_on_complete: true
  notify_on_pause: true
  notify_on_failed: true
  notify_on_filament_change: true
```

**Note:** The card uses Home Assistant's **Device Registry** and automatically filters all relevant entities based on the selected printer device. This works exactly like the official [ha-bambulab Cards](https://github.com/greghesp/ha-bambulab-cards).

**Features:**
- ✅ **Real-Time 3D Model Build-Up**: Model preview builds up from bottom to top during printing with transparent ghost image in background
- ✅ **Smart Status Detection**: Intelligently combines `print_status` and `stage` entities for accurate status (e.g., "Filament Change", "Pause", "Printing")
- ✅ **Push Notifications**: Configurable notifications for print complete, pause, failed, and filament change events (multi-device support)
- ✅ **Multi-AMS Support**: Up to 4 AMS units (AMS, AMS Lite, AMS 2 Pro, AMS HT, AMS 3H, AMS 3P, External Spool) with tabs or stacked display
- ✅ **AMS Support**: Shows all 4 AMS slots per unit with color visualization
- ✅ **H3C + AMS 3H** (requires ha-bambulab v2.4.0-beta1 or newer): The 9 AMS 3H slots are laid out like the unit: back row 2 / 4 / 6 / 8 on top, front row 1 / 3 / 5 / 7 / 9 below. The dry box (slots 6 and 8) gets an outline with its temperature and humidity on the top edge, plus the remaining time while drying (the outline turns orange). The info bar shows temperature and humidity of the rest of the AMS. The active Swaptek PrintTool is shown as an overlay pill (e.g. `T3 · 0.4`, hide with `show_active_tool: false`)
- ✅ **P3C + AMS 3P**: The 7 AMS 3P slots are laid out like the unit: back row 2 / 4 / 6 on top, front row 1 / 3 / 5 / 7 below, fitted into the height of a regular single-row AMS so a P3C card is as tall as a card with a 4-slot AMS. When the optional AMS 3P dryer module is attached, the dry box (slots 2 and 4) gets an outline with its temperature and humidity on the top edge; without the dryer, the single AMS 3P climate zone fills the info bar. Up to 7 Swaptek PrintTools are read from the separate "Hotend Rack" device and shown in the rack view and the active PrintTool pill
- ✅ **A1 + A1 mini**: Each model has its own bundled render (`printer-bambu-a1.png` / `printer-bambu-a1mini.png`). The open-frame A1 series has no chamber temperature, aux fan or chamber fan, so those pills are hidden automatically instead of showing 0; the A1 mini's toolhead light (`camera_light`) is used for the light button. Works with the AMS Lite (4 slots) and External Spool: the AMS Lite has no climate hardware, so any temperature/humidity it reports is ignored and no AMS info bar is shown
- ✅ **Hotend Rack (H3C / P3C / H2C)**: The PrintTools come from the separate "Hotend Rack" device, which is detected automatically (or set `hotend_rack_device`). The nozzle button in the header switches the AMS area to a drawing of the rack: filament tubes in the tool's color arc into the docks, with numbered LEDs (white = docked, pulsing green = mounted, orange = hot) and the tool heads hanging below. The mounted tool shows as a dashed outline (it sits in the printhead), and each column shows the nozzle diameter, or the temperature while hot. Tap a tool for details: state, nozzle, temperature, max temperature, wear, print time, filament, AMS slot and serial
- ✅ **AMS Humidity Display**: Supports both numeric values (newer systems) and A-E levels (older systems without real sensors)
- ✅ **Filament Type Detection**: Supports PCTG, PETG, PLA, ABS, TPU, ASA, PA-CF, PA, PC, PVA, HIPS, PP
- ✅ **Transparent Filament Display**: Detects transparent filaments via alpha channel or keywords (e.g., "clear", "transparent") with chessboard pattern
- ✅ **Remaining Amount Display**: Shows `?` if RFID tracking is not active, otherwise percentage
- ✅ **Active Slot**: Automatically highlighted
- ✅ **Live Camera Stream**: Toggle between printer image and live video stream
- ✅ **Camera Popup**: Click on camera opens large More-Info window
- ✅ **Chamber Light Control**: Light button to turn chamber lighting on/off
- ✅ **Dynamic Image**: Printer image is darkened when light is off
- ✅ **Interactive Buttons**: Pause/Stop/Speed with correct state logic
- ✅ **Temperature Overlays**: Nozzle, Bed, Chamber with target temperatures
- ✅ **Fan Speeds**: Part & Aux Fan display
- ✅ **Layer Information**: Current Layer / Total Layers
- ✅ **Progress Bar**: Visual progress bar with percentage
- ✅ **Status Indicator**: Colored dot (green=pulsing when printing, yellow=paused, gray=idle)

**Configuration in Visual Editor:**

1. **Printer Device**: Select your Bambu Lab printer device from the device list
2. **AMS Unit 1-4** (optional): Select up to 4 AMS devices (AMS, AMS Lite, AMS 2 Pro, AMS HT, AMS 3H, AMS 3P, External Spool)
3. **Multi-AMS Display** (optional): Choose "Tabs" (compact, switch between units) or "Stacked" (show all units at once)
4. **Name** (optional): Custom name for the card
4. **Camera Entity** (optional): Camera entity for live stream
5. **Model Preview Mode** (optional): `auto` (default – only while printing / paused), `always`, or `never`
6. **Cover Image Entity** (optional): Select entity for 3D model preview (auto-detected from the printer device, e.g. `image.p3c_cover_image`)
7. **Image** (optional): Path to printer image (`.png` or `.jpg`)

**Notifications Configuration (Expandable Section):**

1. **Enable notifications**: Master switch to enable/disable all notifications
2. **Notification target**: Device picker to select mobile devices (supports multiple devices)
3. **Notify when print completes**: Send push notification when print finishes successfully
4. **Notify when print pauses**: Send push notification when print pauses or filament change needed
5. **Notify when print fails**: Send push notification when print fails
6. **Notify on filament change**: Send push notification when filament change is required

**Automatic Entity Detection:**

The card automatically detects all relevant entities based on the printer device:

- **Print Status**: `print_status` Entity
- **Temperatures**: `nozzle_temp`, `bed_temp`, `chamber_temp` with target temperatures
- **Fans**: `cooling_fan_speed` (Part Fan), `aux_fan_speed` (Aux Fan)
- **Progress**: `print_progress`, `remaining_time`, `current_layer`, `total_layers`
- **Chamber Light**: `chamber_light` Entity (automatically detected)
- **Camera**: `camera` Entity (automatically detected or can be set manually)
- **AMS Slots**: `tray_1`, `tray_2`, `tray_3`, `tray_4` Entities (via `translation_key`)

**AMS Data:**

The card reads AMS data from tray entities (`sensor.*_slot_1`, `sensor.*_slot_2`, etc.):

- **Filament Type**: Extracted from `attributes.name` or `attributes.type` (e.g., "Bambu PCTG Basic" → "PCTG")
- **Color**: `attributes.color` (automatically converted from #RRGGBBAA to #RRGGBB)
- **Remaining**: `attributes.remain` (shows `?` if `remain_enabled: false`)
- **Active**: `attributes.active` or `attributes.in_use`
- **Empty**: `attributes.empty` or empty state

**Upload Image:**

**Images:**
- Printer images are shipped with HACS (in `/hacsfiles/Prism-Dashboard/images/`) and survive updates, so you no longer need to upload them yourself
- If `image` is empty (or set to `printer-blank.jpg`), the card picks the image from the printer model automatically:
  - prism-bambu: `printer-bambu-a1.png` (A1), `printer-bambu-a1mini.png` (A1 mini), `printer-bambu-h3c.png` (H3C), `printer-bambu-p3c.png` (P3C), `printer-bambu-h2d.png` (H2D / H2D Pro / H2S / H2C), `printer-bambu-x1.png` (X1 / X1C / X1E)
  - prism-creality: `printer-creality-k1.jpg` (K1 series), `printer-creality-k2.jpg` (K2 series)
  - All other models use `printer-blank.jpg`
- You can specify a custom image path in the `image` field if needed. Store your own images outside the HACS folder (e.g. `/local/...`), because HACS replaces its folder on every update
- The card supports both `.png` and `.jpg` formats
4. As a last fallback, a printer icon is displayed

**3D Model Preview with Real-Time Build-Up:**

When a print starts, the slicer's plate preview (the ha-bambulab cover image entity, e.g. `image.p3c_cover_image`) is overlaid on the printer image, centred on the square printer picture. Placement is tuned per bundled model (P3C on the lower build plate, A1 / A1 mini at the open-frame bed, H3C and X1 family), so the preview sits on the print bed instead of floating over the chamber.

- **Shown automatically while printing**: no `show_cover_image` option is required anymore. The preview appears as soon as the printer is preparing / printing / paused, and is hidden again when the print finishes or the printer is idle
- **Mode selection**: `cover_preview_mode: auto` (default), `always` (also show the dimmed ghost when idle), `never` (hide). The old `show_cover_image: true / false` values are still honoured
- **Entity auto-detection**: finds the printer's `cover_image` (or localised `titelbild`) image entity automatically; override with `cover_image_entity`
- **Live updates**: the preview URL is versioned with the image entity's `image_last_updated`, so a new plate preview is fetched when the next print starts, and the DOM is rebuilt when the preview becomes available mid-print
- **Progressive Build-Up**: the model "builds" from bottom to top matching print progress (0-100%)
- **Shape-Conforming Glow**: active printing shows a glow effect that follows the actual model shape (not rectangular)
- **Paused State**: yellow glow while the print is paused
- **Requirement**: the ha-bambulab cover image entity only has a picture when the integration is connected via Bambu Cloud, or has FTP enabled

**Smart Status Detection:**

The card intelligently combines multiple status entities for accurate state reporting:

- **Priority Logic**: `stage` entity (detailed status) is checked before `print_status` (coarse status)
- **Detailed States**: Detects "Filament Change", "Filament Loading", "Paused User", "Heating", "Calibrating", etc.
- **Accurate Display**: Shows exactly what the printer is doing (e.g., "Changing Filament" instead of just "Running")
- **Supported States**: 
  - **Printing**: `printing`, `prepare`, `running`
  - **Paused**: `pause`, `paused_user`, `changing_filament`, `filament_loading`, `filament_unloading`, `paused_filament_runout`
  - **Idle**: `idle`, `finish`, `failed`, `offline`

**Transparent Filament Detection:**

The AMS filament slots automatically detect and display transparent filaments:

- **Alpha Channel Detection**: Analyzes the alpha value in hex color codes (`#RRGGBBAA`)
- **Keyword Detection**: Recognizes keywords like "transparent", "clear", "durchsichtig", "translucent" in filament name/type
- **Visual Indicator**: Transparent filaments show a chessboard pattern background
- **Accurate Colors**: Properly distinguishes between `#000000FF` (black opaque) and truly transparent filaments

**Push Notifications:**

Receive instant notifications on your mobile devices when printer status changes:

- 🎉 **Print Complete**: "Bambu H2D has finished printing!"
- ⏸️ **Print Paused**: "Bambu H2D has paused printing."
- ❌ **Print Failed**: "Bambu H2D print failed!"
- 🔄 **Filament Change**: "Bambu H2D requires filament change."

**Multi-Device Support**: Send notifications to multiple devices simultaneously via the device picker in the visual editor.

**Click to Open Dashboard**: Configure `notification_url` (e.g., `/lovelace/printers`) to open your dashboard when tapping the notification.

> **Note**: Card-based notifications require an open browser/dashboard. For reliable "always-on" notifications, use a Home Assistant Automation instead:

<details>
<summary><b>Home Assistant Automation for Always-On Notifications (click to expand)</b></summary>

```yaml
automation:
  - alias: "3D Printer Print Complete"
    trigger:
      - platform: state
        entity_id: sensor.bambu_print_status  # or sensor.k1_print_status
        to: "finish"
    action:
      - service: notify.mobile_app_iphone
        data:
          title: "Print Complete"
          message: "{{ state_attr(trigger.entity_id, 'friendly_name') }} finished!"
          data:
            url: "/lovelace/printers"
            clickAction: "/lovelace/printers"

  - alias: "3D Printer Print Failed"
    trigger:
      - platform: state
        entity_id: sensor.bambu_print_status
        to: "failed"
    action:
      - service: notify.mobile_app_iphone
        data:
          title: "Print Failed!"
          message: "{{ state_attr(trigger.entity_id, 'friendly_name') }} failed!"
          data:
            url: "/lovelace/printers"
            priority: high
```

</details>

**Interactions:**

- **Light Button**: Toggle Chamber Light on/off (button shows immediate feedback)
- **Camera Button**: Switches between printer image and live camera stream
- **Click Camera Image**: Opens large More-Info popup (like HA image entities)
- **Click AMS Slot**: Opens popup with detailed filament information for all 4 slots
- **Pause Button**: Opens More-Info dialog for print status (only active when printer is printing/paused)

**ha-bambulab Integration:**
The card is compatible with the [ha-bambulab Integration](https://github.com/greghesp/ha-bambulab) and works like the [official Bambu Lab Cards](https://github.com/greghesp/ha-bambulab-cards).

---

### prism-dryer

A filament dryer card with a clear 3-tier dryer illustration (three filament spools, transparent lid, white base with knob and rocker panel). It controls the two dryer switches (**制热 / 风扇**) and the target temperature, and shows the current temperature from the dryer's temperature sensor.

**Card size:** the card has `min-height: 880px` (CSS variable `--prism-card-min-height`) and `width: 100%`, the same size shared with `prism-bambu`, `prism-dryer` and `prism-airpurifier`, so the P3C, A1, dryer and air purifier cards line up side by side. The card is a three-row grid (equal flexible header and controls rows around an auto-height subject row), so the device artwork stays vertically centred in the card. Change the variable in a theme or with card-mod to resize all of them at once.

**Usage:**

```yaml
# Example for the Drying-Box ESPHome device (also the card's stub config)
type: custom:prism-dryer
name: 干燥箱
temperature_sensor: sensor.box_temp                    # current temperature
temperature_control: climate.pid_box_controller       # target: climate.* (thermostat / AC) / number.* / input_number.*
heating_switch: switch.heater                         # 制热开关
fan_switch: switch.fan                                # 风扇开关
# Optional
deadband_sensor: sensor.drying_box_is_in_deadband     # 恒温/死区状态 (0/1) – status shows 恒温中 while holding
hvac_mode: heat       # climate only: mode to switch on when adjusting target while the climate is off (heat / cool / auto / heat_cool / dry / fan_only, "keep" = never switch, unset = auto-pick from hvac_modes, prefers auto)
# humidity_sensor: sensor.dryer_humidity
# min_temp: 10        # Optional, defaults to the control entity's min (climate fallback 16) or 30 (others)
# max_temp: 85        # Optional, defaults to the control entity's max (climate fallback 30) or 80 (others)
# temp_step: 1        # Optional, defaults to the control entity's step / 1
```

**Air conditioner (`climate`) temperature control:**

- The card reads the setpoint from `attributes.temperature` (or the midpoint of `target_temp_low` / `target_temp_high` for heat-cool thermostats), the range from `min_temp` / `max_temp` / `target_temp_step` (falling back to a typical AC 16–30 °C range when the integration does not report them), and `current_temperature` as the temperature readout when no `temperature_sensor` is configured (or the sensor is unavailable).
- Adjusting the target sends `climate.set_temperature` (`temperature`; for dead-band heat/cool entities `target_temp_low` / `target_temp_high` are shifted together to keep their spread).
- **Powering on while off:** when the climate entity is `off`, adjusting the target first calls `climate.set_hvac_mode` with `hvac_mode` (or an automatically picked active mode — `auto` is preferred) so integrations that ignore setpoints while off still apply the change. Set `hvac_mode: keep` to only change the setpoint and leave the AC off.
- A small chip next to **目标温度** shows the climate entity's friendly name and mode (e.g. `干燥箱 · 已关机` / `干燥箱 · 加热中` / `干燥箱 · 恒温`). It reflects `hvac_action` when available and falls back to the HVAC mode.
- **The chip is also a power button**: click it to switch the thermostat on (`climate.set_hvac_mode` with `hvac_mode` or the mode auto-picked from `hvac_modes`) or off (`hvac_mode: off`).

**Entity options:**

| Option | Domain | Description |
| --- | --- | --- |
| `temperature_sensor` | `sensor` | Current dryer temperature (displayed in the header and on the knob scale) |
| `temperature_control` | `climate`, `number`, `input_number` | Target temperature. `climate` (air conditioner / thermostat) uses `climate.set_temperature` and also provides `current_temperature` as a sensor fallback; `number` / `input_number` use `set_value` |
| `hvac_mode` | — | `climate` only: HVAC mode engaged when the target is adjusted while the entity is `off` (`keep` disables the mode switch) |
| `heating_switch` | `switch`, `input_boolean` | 制热 switch – toggled via `homeassistant.toggle` |
| `fan_switch` | `switch`, `input_boolean` | 风扇 switch |
| `deadband_sensor` | `sensor`, `binary_sensor` | Optional – dead-band / holding state (0/1 or on/off); while heating and in the dead band the status reads 恒温中 and the heat glow softens |
| `humidity_sensor` | `sensor` | Optional – adds a humidity chip in the stage corner |

**Features:**
- ✅ **3-tier dryer artwork**: transparent chamber, red / gold / green spools on perforated trays, white base with red rocker, LED and temperature knob, drawn as inline SVG (no image upload needed)
- ✅ **Two switch tiles**: 制热 / 风扇 with live on/off state, coloured glow when on, disabled/离线 state when an entity is unavailable
- ✅ **Live status animations**: warm chamber glow and rising heat waves when heating, spinning fan emblem when the fan runs; all animations respect `prefers-reduced-motion`
- ✅ **Temperature control**: `−` / `+` buttons (step configurable), slider with live preview while dragging, and the panel knob rotates to the target temperature ratio
- ✅ **Climate / PID thermostat aware**: setpoint from `climate`, `current_temperature` fallback, a clickable mode chip that powers the controller on/off, and automatic power-on (`set_hvac_mode`) when adjusting the target while the climate is off
- ✅ **Holding (dead-band) feedback**: optional `deadband_sensor` turns the status into 恒温中 and calms the heat animations while the thermostat is holding temperature (matches the Drying-Box 死区状态 entity)
- ✅ **Lean live updates**: DOM references are cached and values only written when they change, so 1 Hz sensors such as `sensor.box_temp` do not cause needless reflows
- ✅ **Temperature readout**: current temperature from the sensor (one decimal, unit from the entity)
- ✅ **Resilient**: missing/unavailable entities show `--` / `离线` instead of breaking the card; works with `climate`, `number` and `input_number` target entities
- ✅ **Visual editor**: every entity picker is filtered to the right domains

**Status text logic:** 恒温中 (heating + dead band) → 制热中 → 风扇运行 → 待机.

---

### prism-airpurifier

A Xiaomi Mi Air Purifier 2 card with a box-shaped white body illustration (front / side / top faces, square top grille in perspective, perforated intake, LED indicator and rising airflow). It shows the live **PM2.5** reading coloured by China AQI level, controls power and the **自动 / 睡眠 / 最爱** modes, the favorite fan level, and provides quick toggles for the indicator light, buzzer and child lock plus a filter life bar.

**Card size:** the card has `min-height: 880px` (CSS variable `--prism-card-min-height`) and `width: 100%`, the same size shared with `prism-bambu`, `prism-dryer` and `prism-airpurifier`, so the P3C, A1, dryer and air purifier cards line up side by side. The card is a three-row grid (equal flexible header and controls rows around an auto-height subject row), so the device artwork stays vertically centred in the card. Change the variable in a theme or with card-mod to resize all of them at once.

**Usage:**

```yaml
# Example for the Xiaomi Home (official) integration, also the card's stub config
type: custom:prism-airpurifier
name: 空气净化器2
fan_entity: fan.zhimi_m1_fb1f_air_purifier                      # fan.* → power + preset_mode (Auto / Sleep / Favorite)
favorite_level: number.zhimi_m1_fb1f_favorite_fan_level         # 最爱挡风速 (0-10)
pm25_sensor: sensor.zhimi_m1_fb1f_pm25_density                  # PM2.5 (μg/m³)
temperature_sensor: sensor.zhimi_m1_fb1f_indoor_temperature     # optional
humidity_sensor: sensor.zhimi_m1_fb1f_relative_humidity         # optional
indicator_light: light.zhimi_m1_fb1f_indicator_light            # optional – 指示灯
alarm_switch: switch.zhimi_m1_fb1f_alarm                        # optional – 提示音
child_lock_switch: switch.zhimi_m1_fb1f_physical_control_locked # optional – 童锁
filter_life_sensor: sensor.zhimi_m1_fb1f_filter_life_level      # optional – 滤芯剩余寿命 (%)
filter_used_sensor: sensor.zhimi_m1_fb1f_filter_used_time       # optional – 滤芯已用时间 (h)
```

```yaml
# Variant for Xiaomi Miot Auto: use its select.* mode entity together with the power switch
type: custom:prism-airpurifier
name: 空气净化器2
fan_entity: select.zhimi_cn_13495704_m1_mode_p_2_2              # select.* → mode only (options 自动 / 睡眠 / 最爱)
power_switch: switch.zhimi_cn_13495704_m1_on_p_2_1              # required to power a select.* mode entity on/off
favorite_level: number.zhimi_cn_13495704_m1_favorite_fan_level_p_8_1
pm25_sensor: sensor.zhimi_cn_13495704_m1_pm2_5_density_p_3_2
temperature_sensor: sensor.zhimi_cn_13495704_m1_temperature_p_3_3
humidity_sensor: sensor.zhimi_cn_13495704_m1_relative_humidity_p_3_1
indicator_light: light.zhimi_cn_13495704_m1_s_5_indicator_light
alarm_switch: switch.zhimi_cn_13495704_m1_alarm_p_6_1
child_lock_switch: switch.zhimi_cn_13495704_m1_physical_controls_locked_p_7_1
filter_life_sensor: sensor.zhimi_cn_13495704_m1_filter_life_level_p_4_1
filter_used_sensor: sensor.zhimi_cn_13495704_m1_filter_used_time_p_4_2
```

**Entity options:**

| Option | Domain | Description |
| --- | --- | --- |
| `fan_entity` | `fan`, `select` | `fan.*`: power (`fan.turn_on` / `fan.turn_off`) plus `preset_modes` (`Auto` / `Sleep` / `Favorite`, also accepts Chinese `自动` / `睡眠` / `最爱`). `select.*`: mode only (`select.select_option`) and needs `power_switch` |
| `power_switch` | `switch`, `input_boolean` | Optional power switch, used when `fan_entity` is a `select.*` or when no `fan.*` entity is configured |
| `favorite_level` | `number`, `input_number` | Optional favorite fan level (`number.set_value`), range/step read from the entity (0–10, step 1) |
| `pm25_sensor` | `sensor` | PM2.5 concentration, coloured by AQI level (优 / 良 / 轻度污染 / 中度污染 / 重度污染 / 严重污染) |
| `temperature_sensor` | `sensor` | Optional – adds temperature to the chip in the stage corner |
| `humidity_sensor` | `sensor` | Optional – adds humidity to the chip in the stage corner |
| `indicator_light` | `light`, `switch`, `input_boolean` | Optional – 指示灯 quick toggle |
| `alarm_switch` | `switch`, `input_boolean` | Optional – 提示音 / buzzer toggle |
| `child_lock_switch` | `switch`, `input_boolean` | Optional – 童锁 / physical controls lock toggle |
| `filter_life_sensor` | `sensor` | Optional – filter life remaining (%), shows the progress bar (green ≥ 50 %, amber ≥ 20 %, red below) |
| `filter_used_sensor` | `sensor` | Optional – filter used hours shown next to the percentage |

**Behavior:**
- **Power**: the round power button (or the button on top of the purifier illustration) toggles `fan.turn_on` / `fan.turn_off` (or the `power_switch` when the mode entity is a `select.*`).
- **Modes**: clicking a mode while the purifier is off powers it on with that preset (`fan.turn_on` + `preset_mode`, or `switch.turn_on` then `select.select_option`). Mode buttons are built from the entity's `preset_modes` / `options` and work with English or Chinese option names.
- **Favorite level**: the slider / `−` `+` buttons call `number.set_value`. Adjusting it while the purifier is off or not in Favorite mode automatically powers it on and switches to the favorite preset, so the new level takes effect immediately. The row is dimmed (with a hint) when not in Favorite mode.
- **Airflow animations**: rising airflow streams and the LED ring glow scale with the state — calm in Sleep mode, stronger with a higher favorite level, AQI colour from the PM2.5 sensor; all animations respect `prefers-reduced-motion`.
- **Resilient**: unavailable entities show 设备离线 / `--` and disable controls; unconfigured optional rows are hidden; lean DOM updates (values only written when changed) keep 1 Hz sensors cheap.
- **Visual editor**: every entity picker is filtered to the right domains.

**Status text logic:** 设备离线 → 已关机 → 运行中 · 滚动模式名（Favorite mode adds the level, e.g. `运行中 · 最爱 4 挡`） → 未配置.

---

### prism-nas

A Synology 8-bay NAS card whose illustration follows the **DS1819+** product photo: a dark charcoal chassis in three-quarter view — front panel plus the right side panel with the embossed vertical Synology logo. The front panel carries a top control strip (Synology wordmark, STATUS / ALERT LEDs, power button, LAN1–LAN4 LEDs), a metallic bay frame around a recessed cavity with eight tall hot-swap trays (top LED notch, recessed face, key lock with release mark), and the model label plus a blue USB 3.0 port on the bottom lip, over rubber feet and a floor shadow. The `model` option is printed on the chassis label. It shows the storage volume usage with a progress bar and used / total space, **CPU / 内存 / 系统温度 / 网络** stat tiles, eight drive temperature chips (盘 1–8), an uptime chip and a **风扇模式** segmented control (静音 / 冷却 / 全速). Clicking the volume, stat tiles or drive chips opens the entity's more-info dialog.

**Card size:** the card is `width: 100%` and sizes itself to its content (a vertical flex column: header, artwork, controls — roughly 660px tall at 380px wide), so it fits a wide Synology desktop chassis without the empty padding of a fixed tall card. It deliberately does **not** share the `880px` fixed height of the printer / dryer / air-purifier cards.

**Usage:**

```yaml
# Example for the Synology DSM integration (device "xjtd"), also the card's stub config
type: custom:prism-nas
name: 群晖 NAS
model: DS1819+                                            # label before the status text
volume_used_sensor: sensor.xjtd_volume_1_volume_used      # volume usage (%)
volume_used_space_sensor: sensor.xjtd_volume_1_used_space # used space (TB)
volume_total_size_sensor: sensor.xjtd_volume_1_total_size # total space (TB)
volume_status_sensor: sensor.xjtd_volume_1_status         # normal / degraded / crashed …
cpu_sensor: sensor.xjtd_cpu_utilization_total             # CPU (%) → first stat tile
memory_sensor: sensor.xjtd_memory_usage_real              # memory (%) → second stat tile
temperature_sensor: sensor.xjtd_temperature               # system temperature (°C) → third tile
uptime_sensor: sensor.xjtd_last_boot                      # last boot timestamp → “已运行 …” chip
download_sensor: sensor.xjtd_download_throughput          # kB/s → down arrow in the network tile
upload_sensor: sensor.xjtd_upload_throughput              # kB/s → “↑ …” in the network tile label
fan_mode_entity: select.cun_chu_xjtd_fan_speed_mode       # options quiet / cool / full_speed → 静音 / 冷却 / 全速
drive_prefix: sensor.xjtd_drive_                            # drive entities: <prefix><n>_status / <prefix><n>_temperature
drive_alert_prefix: binary_sensor.xjtd_drive_               # alerts: <prefix><n>_exceeded_max_bad_sectors / _below_min_remaining_life
drive_count: 8                                             # number of drive bays (0 hides the drive grid)
```

**Entity options:**

| Option | Domain | Description |
| --- | --- | --- |
| `volume_used_sensor` | `sensor` | Volume usage (%). Drives the header percentage, the progress bar colour (green < 80 %, amber ≥ 80 %, red ≥ 90 %) and the volume block |
| `volume_used_space_sensor` / `volume_total_size_sensor` | `sensor` | Used / total space shown as `16.66 / 57.54 TB` in the volume block |
| `volume_status_sensor` | `sensor` | Volume status; `normal` is healthy, any other value turns the card amber with `存储卷 …` in the status line |
| `cpu_sensor` | `sensor` | CPU utilization (%) – tile turns amber ≥ 70 %, red ≥ 90 % |
| `memory_sensor` | `sensor` | Memory usage (%) – tile turns amber ≥ 80 %, red ≥ 95 % |
| `temperature_sensor` | `sensor` | System temperature (°C) – tile turns amber ≥ 45 °C, red ≥ 55 °C |
| `uptime_sensor` | `sensor` | Last boot timestamp (`device_class: uptime`), rendered as the `已运行 X 天 Y 小时` chip |
| `download_sensor` / `upload_sensor` | `sensor` | Throughput (kB/s, converted from B/s or MB/s units automatically). The tile shows the download rate and the label shows upload, e.g. `↓ 1.7K` / `网络 ↑0.9K` |
| `fan_mode_entity` | `select` | Fan speed mode; buttons are built from the entity's `options` and accept `quiet` / `cool` / `full_speed` (also Chinese `静音` / `冷却` / `全速`) |
| `drive_prefix` | text | Prefix for the drive sensors: `<prefix><n>_status` and `<prefix><n>_temperature`. Empty hides the drive chips and greys the bay LEDs |
| `drive_alert_prefix` | text | Prefix for the drive alert binary sensors: `<prefix><n>_exceeded_max_bad_sectors` and `<prefix><n>_below_min_remaining_life`; `on` marks the bay red |
| `drive_count` | number | Number of bays / drive chips to show (default 8, 0–16) |
| `model` | text | Prefix of the status line (e.g. `DS1819+ · 运行正常`) and the model label printed on the chassis artwork |

**Behavior:**
- **Drive bays**: each tray LED mirrors its drive state — green `normal` / `healthy` / `system_partition`, amber `initializing` / `not_initialized` (or drive temperature ≥ 45 °C), red `crashed` / `degraded` / bad-sector / remaining-life alerts (or ≥ 55 °C), grey when unknown / offline. The same colours drive the eight drive chips (`盘 1`–`盘 8`) with their temperatures.
- **Fan mode**: clicking a segment calls `select.select_option` with the raw option (`quiet` / `cool` / `full_speed`); the active button follows the entity state and the current mode is repeated on the right of the row.
- **Status LEDs**: the power-button ring breathes and the four LAN LEDs blink out of phase while the NAS is reachable; the ALERT LED lights amber on any volume / drive warning; all animations freeze under `prefers-reduced-motion`. The STATUS LED is green when healthy, amber on any volume / drive warning.
- **Resilient**: when the primary sensors are unavailable the card shows `设备离线`, greys all LEDs and disables the fan buttons; missing optional entities fall back to `--` or hide their section; DOM references are cached and values only written when changed, keeping 1 Hz sensors cheap.
- **Visual editor**: every entity picker is filtered to the right domains.

**Status text logic:** 设备离线 → `DS1819+ · 存储卷…` (volume status not normal) → `DS1819+ · 磁盘 N… 异常 / 注意` (bad or hot drives) → `DS1819+ · 运行正常` → 未配置.

---

### prism-ds918

A 4-bay Synology **DS918+** card in the Prism NAS family (same layout and controls as `prism-nas`, with its own 4-bay artwork). The illustration is a dark charcoal chassis in three-quarter view: the front panel carries four wide hot-swap trays inside a metallic bay frame (per-tray number, status LED, recessed vent slats and release handle) plus a right control column (Synology wordmark, power button with breathing ring, STATUS / ALERT / LAN1 / LAN2 LEDs, `DS918+` model label and a blue front USB 3.0 port); the right side panel has vent slots and the embossed vertical Synology logo, over rubber feet and a floor shadow.

Below the artwork: a storage volume usage bar (used / total space), **CPU / 内存 / 系统温度 / 网络** stat tiles, four drive temperature chips (盘 1–4), an uptime chip and the **风扇模式** segmented control (静音 / 冷却 / 全速). Clicking the volume block, stat tiles or drive chips opens the entity's more-info dialog.

**Card size:** `width: 100%` and self-sizing to its content (roughly 630px tall at 380px wide), like `prism-nas`.

**Usage:**

```yaml
# Stub config uses the xjtd synology_dsm entities of this HA instance and 4 bays;
# replace every entity with your own DS918+ sensors when you have one.
type: custom:prism-ds918
name: 群晖 DS918+
model: DS918+                                              # status-line prefix + chassis label
volume_used_sensor: sensor.xjtd_volume_1_volume_used       # volume usage (%)
volume_used_space_sensor: sensor.xjtd_volume_1_used_space  # used space (TB)
volume_total_size_sensor: sensor.xjtd_volume_1_total_size  # total space (TB)
volume_status_sensor: sensor.xjtd_volume_1_status          # normal / degraded / crashed …
cpu_sensor: sensor.xjtd_cpu_utilization_total              # CPU (%) → first stat tile
memory_sensor: sensor.xjtd_memory_usage_real               # memory (%) → second stat tile
temperature_sensor: sensor.xjtd_temperature                # system temperature (°C) → third tile
uptime_sensor: sensor.xjtd_last_boot                       # last boot timestamp → “已运行 …” chip
download_sensor: sensor.xjtd_download_throughput           # kB/s → down arrow in the network tile
upload_sensor: sensor.xjtd_upload_throughput               # kB/s → “↑ …” in the network tile label
fan_mode_entity: select.cun_chu_xjtd_fan_speed_mode        # options quiet / cool / full_speed → 静音 / 冷却 / 全速
drive_prefix: sensor.xjtd_drive_                           # <prefix><n>_status / <prefix><n>_temperature
drive_alert_prefix: binary_sensor.xjtd_drive_              # <prefix><n>_exceeded_max_bad_sectors / _below_min_remaining_life
drive_count: 4                                             # 0–4 (DS918+ has four bays)
```

**Options:** identical to `prism-nas` (`name`, `model`, `volume_*`, `cpu_sensor`, `memory_sensor`, `temperature_sensor`, `uptime_sensor`, `download_sensor`, `upload_sensor`, `fan_mode_entity`, `drive_prefix`, `drive_alert_prefix`, `drive_count`), except:

| Option | Description |
| --- | --- |
| `model` | Defaults to `DS918+`; printed in the right control column and used as the status-line prefix |
| `drive_count` | Defaults to `4`, clamped to 0–4 (the artwork has four trays / bay LEDs) |

**Behavior:** identical to `prism-nas` — per-bay LED and drive chip colours (green normal, amber `initializing` / `not_initialized` or ≥ 45 °C, red failed / degraded / bad-sector or ≥ 55 °C alerts or ≥ 55 °C), `select.select_option` for the fan modes, STATUS / ALERT / LAN1 / LAN2 and power-ring animations while online, `设备离线` with dimmed controls when the primary sensors are unavailable, and domain-filtered visual editor pickers. Status text uses `DS918+` as its prefix: `DS918+ · 存储卷…` → `DS918+ · 磁盘 N… 异常 / 注意` → `DS918+ · 运行正常` → 未配置.

---

### prism-pve

A card for a **Proxmox VE node** (in this instance the `proxmoxve_custom` node `pve`, version 9.3.1 on an i7-1265U). The artwork is drawn after the reference mini-PC / soft-router photos: a dark slate aluminium chassis in three-quarter view with a finned heatsink top and a recessed **7-blade PWM fan** that spins with the real fan state and speed (0.55 s per turn at 100%, slowing down linearly to 2.45 s, paused when off), a vent slot and embossed `PVE` wordmark on the left side panel, and a front I/O panel with four **2.5G RJ45 ports** (`ETH3`–`ETH0`, green link LEDs + blinking amber activity LEDs), `DC-12V` barrel jack, `COM` port, `ALERT / ACT / PWR` status LEDs and the `PVE` brand. Online lights the green / amber LEDs and the teal stage glow; offline switches the alert LED red, desaturates the artwork and dims the stats / guests.

The header carries the node status line (`节点在线 · PVE 9.3.1` / `节点离线` / `未配置实体`), a running-guest count pill and (over the artwork) an uptime chip derived from the last-boot timestamp. Four stat tiles show **CPU** (sub: 1-minute load), **内存** (sub: used / total GB), **存储** (sub: used / total GB) and **CPU 温度** (sub: NVMe temperature, falling back to the NVMe disk temperature), each with a progress bar and warning thresholds (CPU 75 / 90 %, memory 80 / 92 %, storage 80 / 90 %, temperature 62 / 75 °C). Below them the **客户机** section lists every guest discovered from the state machine — `binary_sensor.<qemu|lxc>_*_<id>_status` entities become `VM` / `CT` rows with name, `#id`, run LED and CPU % / memory % (running first by id, then stopped / unknown ones dimmed). If `button.<base>_start` or `button.<base>_shutdown` exists, a 启动 pill or power button appears on that row; shutting down asks for confirmation first. Tap a row for the guest's more-info dialog.

The bottom **散热风扇** panel is independent from the node state: a round power button, a 0–100 % speed slider (live preview while dragging, calls `fan.set_percentage` / `fan.turn_off` on release with a 1.8 s optimistic state) and a `RPM` pill (tap for the RPM sensor). When the fan is `off` the slider sits at 0 and the artwork fan stops.

**Usage:**

```yaml
# Defaults match the proxmoxve_custom entities of node "pve" in the home HA instance
type: custom:prism-pve
name: PVE 服务器                                      # optional, default PVE 服务器
node_entity: binary_sensor.node_pve_status            # node running (binary_sensor)
status_entity: sensor.wang_luo_node_pve_status        # optional: online / offline sensor
version_entity: sensor.wang_luo_node_pve_version      # → 状态行 “节点在线 · PVE 9.3.1”
uptime_entity: sensor.node_pve_last_boot              # timestamp → “已运行 61 天”
cpu_entity: sensor.node_pve_cpu_used                  # % → CPU tile
memory_entity: sensor.node_pve_memory_used_percentage # % → 内存 tile
memory_used_entity: sensor.node_pve_memory_used       # GB
memory_free_entity: sensor.node_pve_memory_free       # GB (used + free = total)
disk_entity: sensor.node_pve_disk_used_percentage     # % → 存储 tile
disk_used_entity: sensor.node_pve_disk_used           # GB
disk_free_entity: sensor.node_pve_disk_free           # GB
cpu_temp_entity: sensor.pve_cpu_temp                  # °C → CPU 温度 tile
nvme_temp_entity: sensor.pve_nvme_temp                # °C → tile subtitle
disk_temp_entity: sensor.disk_pve_lexar_ssd_nm710_1tb_dev_nvme0n1_temperature  # fallback subtitle
load_entity: sensor.wang_luo_node_pve_load_average_1_min                      # → CPU subtitle
vm_count_entity: sensor.node_pve_virtual_machines_running                    # fallback counts
ct_count_entity: sensor.node_pve_containers_running                          # fallback counts
fan_entity: fan.esphome_fan_pwm_fan                   # bottom fan toggle + slider
fan_rpm_entity: sensor.esphome_fan_pwm_fan_rpm        # bottom RPM pill
```

**Guest auto-discovery:** no configuration is needed. For every `binary_sensor.<qemu|lxc>_<slug>_<id>_status` the card reads `sensor.<base>_cpu_used`, `sensor.<base>_memory_used_percentage`, `sensor.wang_luo_<base>_ip_address` (tooltip) and the optional `button.<base>_start` / `button.<base>_shutdown`; the display name is parsed from the binary sensor's friendly name (`QEMU HA (111) 状态` → `HA #111`). Guests are sorted running-first by numeric id.

**Options:** every entity above can be cleared in the visual editor; empty fields hide or grey out their area (`fan_entity` empty hides the whole fan panel, `name` empty falls back to `PVE 服务器`). The form groups options into 节点状态 / 资源监控 / 散热风扇 expandable sections.

**Behavior:**
- **Fan control**: dragging previews the percentage, fill, spin speed and `拖动中 · 60%`; releasing calls `fan.set_percentage` (1–100) or `fan.turn_off` (0); the round button calls `fan.turn_on` / `fan.turn_off`. Optimistic state lasts 1.8 s, then re-syncs with the real entity. `fan_rpm_entity` defaults to `sensor.<fan object>_rpm` when the configured one is missing.
- **Guest actions**: 启动 calls `button.<base>_start`; the power button calls `button.<base>_shutdown` after a confirm dialog. Pending rows show `启动中…` / `关闭中…` for up to 6 s or until the guest state flips. In this HA instance only the stopped `Win10 (103)` guest exposes these button entities.
- **Threshold colours**: stat tiles turn amber / red at the CPU / memory / storage / temperature limits listed above; offline or unavailable readings show `--` and dim the tile.
- **Animations**: fan blades (paused when the fan is off), LAN activity LEDs and the ACT status LED animate while the node is online; all animations are disabled under `prefers-reduced-motion`.
- **Container queries**: ≤ 430 px the guest grid folds to one column; ≤ 380 px the stat tiles become 2×2; ≤ 300 px the CPU% is dropped from guest rows to keep names readable.

---

### prism-creality

A Creality 3D printer card with **CFS (Creality Filament System)** support, glassmorphism design, and full feature parity with prism-bambu. Supports K1, K1C, K1 Max, K1 SE, K2, K2 Plus, Ender 3 V3 series.

<img width="400" alt="prism-creality" src="images/prism-creality.jpg" />

**Supported Integrations:**
- **[ha_creality_ws](https://github.com/3dg1luk43/ha_creality_ws)** - WebSocket integration (recommended) with CFS support
- **[Moonraker](https://github.com/marcolivierarsenault/moonraker-home-assistant)** - For rooted printers with Klipper

**Usage:**

**Basic Configuration (Visual Editor):**
```yaml
- type: custom:prism-creality
  printer: <device_id>  # Creality printer device
  name: Creality K1
```

**Advanced Configuration:**
```yaml
- type: custom:prism-creality
  printer: <device_id>
  name: Creality K1 SE
  camera_entity: camera.k1_se_camera
  light_switch: light.k1_se_light  # ha_creality_ws uses light domain
  show_cover_image: true
  show_cfs: true           # CFS filament display
  show_cfs_info: true      # CFS temperature & humidity
  show_external_spool: true
```

**Features:**
- ✅ **CFS Support**: Filament slots display (same design as Bambu AMS)
- ✅ **CFS Temperature & Humidity**: Environmental monitoring
- ✅ **Cover Image**: 3D model preview with real-time build-up effect
- ✅ **Multi-Printer Camera View**: Show up to 4 printers simultaneously
- ✅ **Auto-Entity Detection**: Automatic detection of all entities
- ✅ **Live Camera Stream**: Toggle between printer image and video
- ✅ **Camera Popup**: Draggable & resizable popup with multi-printer support
- ✅ **Light Control**: Toggle printer light (light domain for ha_creality_ws)
- ✅ **Temperature Overlays**: Nozzle, Bed, Chamber with targets
- ✅ **Fan Speeds**: Model Fan, Auxiliary Fan, Case Fan
- ✅ **Progress Bar**: Visual progress with percentage
- ✅ **Layer Information**: Current / Total layers
- ✅ **Controls**: Pause/Resume, Stop, Home buttons
- ✅ **Power Switch**: Optional power button

**CFS (Creality Filament System):**

The card automatically detects CFS entities from ha_creality_ws:

| Entity Pattern | Description |
|----------------|-------------|
| `cfs_box_{N}_temp` | Box temperature |
| `cfs_box_{N}_humidity` | Box humidity |
| `cfs_box_{N}_slot_{M}_filament` | Filament type (with attributes: type, selected, color_hex) |
| `cfs_box_{N}_slot_{M}_color` | Filament color |
| `cfs_box_{N}_slot_{M}_percent` | Remaining percentage |
| `cfs_external_*` | External spool |

**CFS Features:**
- Spool visualization with filament color
- Remaining percentage badge
- Active slot highlighting (blue border)
- Transparent filament detection (checkerboard pattern)
- Temperature & humidity pills
- Click slot for detailed popup

**Spoolman Integration:**

For printers **without CFS** (e.g., K1, K1C, Ender 3 V3), you can integrate Spoolman for filament management. Features include manual spool selection, automatic Moonraker sync, and usage tracking.

**Prerequisites:**
- **[Spoolman](https://github.com/Donkie/Spoolman)** - Filament inventory system (required)
- **[Spoolman Home Assistant Integration](https://github.com/Disane87/spoolman-homeassistant)** - HA integration for Spoolman (required)
- **[Spoolman Home Assistant Addon](https://github.com/bytenoodle/hassioaddon)** - Optional: Spoolman as HA addon (recommended for easy installation)

**Spoolman Configuration:**
```yaml
- type: custom:prism-creality
  printer: <device_id>
  # Spoolman Integration (only for printers without CFS)
  enable_spoolman: true
  active_spool_id_entity: sensor.k1_098d_spool_id  # Moonraker spool_id for auto-sync (optional)
  filament_usage_entity: sensor.k1_ws_used_material_length  # Usage sensor (Used Material Length)
  enable_spoolman_tracking: true  # Enable automatic tracking after print
  spool_view: front  # Display style: 'side' (circular) or 'front' (AMS-style vertical)
```

**Configuration Options:**

| Option | Description |
|--------|-------------|
| `enable_spoolman` | Enable Spoolman spool selection slot |
| `active_spool_id_entity` | Moonraker spool_id sensor for automatic sync (e.g., `sensor.k1_098d_spool_id`) |
| `filament_usage_entity` | Sensor that measures used filament (Used Material Length in cm) |
| `enable_spoolman_tracking` | Automatically report usage to Spoolman after print completes |
| `spool_view` | Display style: `side` (circular, default) or `front` (AMS-style vertical) |

**How it works:**

1. **Manual Selection**: Click the spool slot to open a popup with all active Spoolman spools
2. **Auto-Sync with Moonraker**: If `active_spool_id_entity` is configured, the card automatically displays the spool that's active in Moonraker/Fluidd
3. **Usage Tracking**: When a print completes, the filament consumption is calculated and reported to Spoolman via `spoolman.use_spool_filament`

**Moonraker Auto-Sync:**

If you use Moonraker with Spoolman integration, you can configure `active_spool_id_entity` to automatically sync the active spool:

1. In Fluidd/Mainsail, select a spool from Spoolman
2. Moonraker updates `sensor.xxx_spool_id` with the Spoolman spool ID
3. The card automatically displays the corresponding Spoolman spool
4. No manual selection needed!

<details>
<summary><b>Orca Slicer Auto-Select Setup (click to expand)</b></summary>

To automatically set the active spool when starting a print from Orca Slicer:

**1. Add G-Code Macro** (in `gcode_macro.cfg`):
```ini
[gcode_macro SET_ACTIVE_SPOOL]
gcode:
  {% if params.ID %}
    {action_call_remote_method("spoolman_set_active_spool", spool_id=params.ID|int)}
  {% else %}
    {action_call_remote_method("spoolman_set_active_spool", spool_id=None)}
  {% endif %}
```

**2. Enable Spoolman in Moonraker** (in `moonraker.conf`):
```ini
[spoolman]
server: http://localhost:7912
```

**3. Add to Orca Slicer Filament Profile** (Filament G-Code → Start G-Code):
```
SET_ACTIVE_SPOOL ID=2
```
Replace `2` with your Spoolman spool ID.

</details>

**Notes:**
- CFS has priority: For printers with CFS, the Spoolman slot is **not** displayed
- Filament consumption is measured in **cm** and automatically converted to **mm** for Spoolman
- The spool selection is stored in localStorage per printer (for manual selection fallback)

**ha_creality_ws Entity Mapping:**

| Function | ha_creality_ws | Moonraker |
|----------|----------------|-----------|
| Status | `print_status` | `current_print_state` |
| Nozzle Temp | `nozzle_temperature` | `extruder_temperature` |
| Bed Temp | `bed_temperature` | `heater_bed_temperature` |
| Chamber | `box_temperature` | `chamber_temperature` |
| Progress | `print_progress` | `progress` |
| Time Left | `print_left_time` (seconds!) | `slicer_print_time_left` |
| Layer | `current_layer`, `total_layers` | `current_layer`, `total_layer` |
| Light | `light.xxx_light` | `switch.xxx_light` |
| Controls | `pause_print`, `resume_print`, `stop_print` | same |
| Cover Image | `image.current_print_preview` | `camera.xxx_thumbnail` |

**Supported Printer Models:**

- ✅ **K1, K1C, K1 Max, K1 SE** (FDM)
- ✅ **K2, K2 Plus, K2 Pro** (FDM)
- ✅ **Ender 3 V3, V3 KE, V3 Plus** (FDM)
- ✅ **Creality Hi**
- ✅ Rooted Creality printers with Moonraker

**Interactions:**

- **Light Button**: Toggle light on/off
- **Camera Button**: Toggle camera view
- **Click Camera**: Opens multi-printer popup
- **Click CFS Slot**: Opens filament details popup
- **Pause Button**: Pause/Resume print
- **Stop Button**: Stop print
- **Home Button**: Home all axes (idle only)
- **Power Button**: Toggle power switch (if configured)

---

### prism-dc1

A card for the **Phicomm DC1 smart power strip** (斐讯 zDC1, 278 × 66 × 30 mm white strip). The illustration follows the real product: a white rounded strip with a subtle pinstripe texture, a glowing **PHICOMM** wordmark and Wi-Fi indicator, the round master power button with its power LED, four USB ports in a 2×2 grid (top-left one is USB 3.0 with a blue tongue), and three new-national-standard five-hole sockets in a row, each with its own pill switch and indicator light above the socket. The artwork is live: sockets glow in their own accent colour when powered, the wordmark / Wi-Fi icon / master LED light up amber while the strip is on, and everything goes dim when the strip is off or offline.

The header shows the strip name, a status line (`总开关开 · 2/3 插座开启`), and a round master power button. Below the artwork are **功率 / 电流 / 电压** tiles, then three outlet controls (name + 开启 / 关闭 / 断电 state, each in its own colour: `#fb923c` / `#34d399` / `#60a5fa` by default), and an optional footer with **总用电** (kWh) and **电费** chips. The card sizes itself to its content (roughly 440px tall at 380px wide).

**Usage:**

```yaml
# zDC1_1 – all entities as they exist in this HA instance (also the stub config)
type: custom:prism-dc1
# name: 客厅排插                                          # optional; default derives "zDC1_1" from the master name
master_entity: switch.zdc1_1_plug0                       # 总开关 (plug0)
outlet_1_entity: switch.zdc1_1_plug1                     # 临时插座
outlet_2_entity: switch.zdc1_1_plug2                     # apple显示器
outlet_3_entity: switch.zdc1_1_plug3                     # PC电源
power_entity: sensor.zdc1_1_power                        # W
current_entity: sensor.zdc1_1_current                    # A
voltage_entity: sensor.zdc1_1_voltage                    # V
energy_entity: sensor.zdc1_spent                         # kWh (optional, only zDC1_1 has it)
cost_entity: sensor.zdc1_spent_cost                      # CNY  (optional, only zDC1_1 has it)
```

The other three strips use the same pattern (`zdc1_2` / `zdc1_3` / `zdc1_4`) without the two energy options:

```yaml
# zDC1_2
type: custom:prism-dc1
master_entity: switch.zdc1_2_plug0
outlet_1_entity: switch.zdc1_2_plug1   # 小爱同学
outlet_2_entity: switch.zdc1_2_plug2   # SCAN
outlet_3_entity: switch.zdc1_2_plug3   # 工作灯
power_entity: sensor.zdc1_2_power
current_entity: sensor.zdc1_2_current
voltage_entity: sensor.zdc1_2_voltage
```

Outlet labels are read from the entities' `friendly_name` automatically (临时插座 / apple显示器 / PC电源 / 小爱同学 / SCAN / 工作灯 / NUC / Mi-Screen / BENQ / 屏幕灯 / HomePod / 蔚来); override any of them with `outlet_N_name`.

**Entity options:**

| Option | Domain | Description |
| --- | --- | --- |
| `name` | text | Card title. When empty, the card strips `总开关` from the master entity's friendly name (`zDC1_1总开关` → `zDC1_1`), falling back to `斐讯 zDC1 排插` |
| `master_entity` | `switch` / `input_boolean` | Master switch (plug0). The header power button and the artwork's power button toggle it; while it is off all outlets show `断电` and their switches are disabled |
| `outlet_1_entity` … `outlet_3_entity` | `switch` / `input_boolean` | The three AC outlet switches (plug1–plug3) |
| `outlet_N_name` | text | Optional label override for outlet N (default: entity friendly name, else `插座 N`) |
| `outlet_N_color` | text | Optional accent hex colour for outlet N (defaults `#fb923c`, `#34d399`, `#60a5fa`) |
| `power_entity` | `sensor` | Power in W → 功率 tile (1 decimal, rounded when ≥ 100 W) |
| `current_entity` | `sensor` | Current in A → 电流 tile (2 decimals) |
| `voltage_entity` | `sensor` | Voltage in V → 电压 tile (integer when ≥ 100 V) |
| `energy_entity` | `sensor` | Optional total energy in kWh → 总用电 chip (2 decimals) |
| `cost_entity` | `sensor` | Optional cost sensor (unit CNY → `¥0.046`; other units are mapped or appended) → 电费 chip |

**Behavior:**
- **Interactions**: tap an outlet tile or the matching socket in the artwork to call `switch.turn_on` / `switch.turn_off` for that outlet (optimistic state for ~1.6 s, then it re-syncs with the real state); tap the header power button or the artwork's master button to toggle the master switch; **long-press** (600 ms) an outlet tile / socket / master button to open that switch's more-info dialog; tap the 功率 / 电流 / 电压 / 总用电 / 电费 tiles for their sensor's more-info dialog. Keyboard activation works on the tiles and buttons.
- **Outlet states**: `开启` (lit tile + glowing socket), `关闭`, `断电` (master off — outlets are unpowered even if their logical switch still reads on), `离线` (entity `unavailable` / `unknown`), `未配置` / `未找到` (no entity configured / entity missing from HA).
- **Status line**: 未配置实体 → 设备离线 (every configured entity is unavailable) → 总开关不可用 → 总开关关 · 全部断电 → 总开关开 · X/Y 插座开启 (Y counts configured outlets) → X/Y 插座开启 (when no master entity is configured).
- **Artwork feedback**: `.is-powered` lights the PHICOMM wordmark, Wi-Fi icon, master LED and master ring, and enables the socket glows; each `.socket-group.on` lights its pill LED in the outlet colour. Offline cards grey the stage, stats, outlets and energy chips.
- **Visual editor**: every entity picker is filtered to the right domain; the three outlets, the metering sensors and the optional energy sensors are grouped in collapsible sections.

---

### prism-ztc1

A card for the **Phicomm TC1 (ZTC1) six-outlet smart power strip** (the white long strip used in the home HA instance, device `ztc1`, serial `d0bae464105e`). It follows the same warm-brown design language as **prism-dc1**: a white strip illustration with a **PHICOMM** wordmark, Wi-Fi indicator, POWER LED and three USB ports (the first one is USB 3.0 with a blue tongue) on the left, followed by six five-hole sockets in a row, each with its own pill switch + LED bar. Sockets glow in their own accent colour when powered; the wordmark / Wi-Fi icon / power LED light up amber while the strip is online.

The header shows the card name, a status line (`全部开启`, `3 / 6 路开启`, `全部关闭`, `设备离线`) and a rounded count pill (`3/6`). Below the artwork are three stat tiles — **瞬时功率** (W), **累计用电** (kWh) and **运行时间** (text, e.g. `98天10小时`) — followed by six outlet tiles (LED dot + name + 开启 / 关闭 / 离线 state), laid out 6-up on wide cards and folding to 3 / 2 columns on narrow cards via container queries. The card sizes itself to its content.

**Usage:**

```yaml
# ZTC1 (home HA instance, entities as they exist) — also the stub config
type: custom:prism-ztc1
name: ZTC1 排插                                         # optional; default 斐讯 ZTC1 排插
outlet_1_entity: switch.ztc1_1_d0bae464105e             # AppleTV
outlet_2_entity: switch.ztc1_2_d0bae464105e             # XBOX
outlet_3_entity: switch.ztc1_3_d0bae464105e             # 当贝
outlet_4_entity: switch.ztc1_4_d0bae464105e             # Podmini
outlet_5_entity: switch.ztc1_5_d0bae464105e             # 空闲5
outlet_6_entity: switch.ztc1_6_d0bae464105e             # 空闲6
power_entity: sensor.ztc1_power_d0bae464105e            # W
energy_entity: sensor.ztc1_spent                        # kWh
runtime_entity: sensor.ztc1_time_d0bae464105e           # text, e.g. 98天10小时
# master_entity: switch.ztc1_master                     # optional; ZTC1 normally exposes none
```

Outlet labels are read from the entities' `friendly_name` automatically (AppleTV / XBOX / 当贝 / Podmini / 空闲5 / 空闲6); override any of them with `outlet_N_name`.

**Entity options:**

| Option | Domain | Description |
| --- | --- | --- |
| `name` | text | Card title (default `斐讯 ZTC1 排插`; when a `master_entity` is configured and the name is empty the card strips `总开关` from its friendly name) |
| `master_entity` | `switch` / `input_boolean` | Optional master switch. ZTC1 exposes none, so the header master button and the artwork power-LED tap target stay hidden; when configured, the master button appears and while it is off all outlets show `断电` and are disabled |
| `outlet_1_entity` … `outlet_6_entity` | `switch` / `input_boolean` | The six AC outlet switches |
| `outlet_N_name` | text | Optional label override for outlet N (default: entity friendly name, else `插座 N`) |
| `outlet_N_color` | text | Optional accent hex colour for outlet N (defaults `#fb923c`, `#34d399`, `#60a5fa`, `#f472b6`, `#a78bfa`, `#2dd4bf`) |
| `power_entity` | `sensor` | Instantaneous power in W → 瞬时功率 tile (1 decimal, rounded when ≥ 100 W) |
| `energy_entity` | `sensor` | Total energy in kWh → 累计用电 tile (2 decimals below 100, 1 decimal from 100, integer from 1000) |
| `runtime_entity` | `sensor` | Running-time sensor, displayed as its raw text state → 运行时间 tile |

**Behavior:**
- **Interactions**: tap an outlet tile or the matching socket in the artwork to call `switch.turn_on` / `switch.turn_off` for that outlet (optimistic state for ~1.6 s, then it re-syncs with the real state); **long-press** (600 ms) an outlet tile / socket to open that switch's more-info dialog; tap the 瞬时功率 / 累计用电 / 运行时间 tiles for their sensor's more-info dialog. Keyboard activation works on the tiles and buttons.
- **Outlet states**: `开启` (lit tile + glowing socket), `关闭`, `断电` (only with `master_entity` off), `离线` (entity `unavailable` / `unknown`), `未配置` / `未找到` (no entity configured / entity missing from HA).
- **Status line**: 未配置实体 → 设备离线 (every configured entity is unavailable) → 全部开启 (all configured outlets on) → X / Y 路开启 → 全部关闭 (all off). With `master_entity` the wording matches prism-dc1 (`总开关开 · X/Y 插座开启`, `总开关关 · 全部断电`, `总开关不可用`).
- **Count pill**: shows the number of lit outlets over the number of configured outlets (e.g. `3/6`; falls back to `/6` when none are configured).
- **Artwork feedback**: `.is-powered` lights the PHICOMM wordmark, Wi-Fi icon and power LED; each `.socket-group.on` lights its pill LED in the outlet colour and enables the socket glow. Offline cards grey the stage, stats and outlets.
- **Visual editor**: every entity picker is filtered to the right domain; the six outlets and the three metering sensors are grouped in collapsible sections.

---

### prism-relay3

A card for a **3-channel in-wall relay module** (3路开关模块, qlwz ESP8266 firmware — in this HA instance the MQTT device `relay_f8c674` at `192.168.50.45`, exposed as `light.relay_f8c674_l1` / `_l2` / `_l3`). It reuses the **prism-dc1 design language**: a dark warm card with a white hardware illustration in the centre and three colour-coded channel tiles underneath.

The illustration is a white DIN-rail style relay module in three-quarter front view: a bold **3路开关** wordmark, a Wi-Fi indicator, a device power LED and **RELAY MODULE** sub-label on the left, then three terminal bays. Each bay has a pill switch with its LED bar above a plate with two screw terminals and a status bar; the bay is directly clickable — it glows, outlines and lights its LED in the channel colour when the channel is on, and the wordmark / Wi-Fi icon / power LED light up amber whenever any channel is active.

The header shows the card name, a status line (`1 / 3 路开启`, `全部开启`, `全部关闭` or `设备离线`) and a rounded count pill (`2/3`). Below the artwork are three channel tiles (LED dot + name + `开启 / 关闭 / 离线` state) in the channel colours `#fb923c` / `#34d399` / `#60a5fa` by default. The card is roughly 306 px tall at 380 px wide.

**Usage:**

```yaml
# 3路开关模块 relay_f8c674 — the entities as they exist in this HA instance (also the stub config)
type: custom:prism-relay3
name: 3路开关                                         # optional; default 3路开关
channel_1_entity: light.relay_f8c674_l1               # NUC散热
channel_2_entity: light.relay_f8c674_l2               # 插线板
channel_3_entity: light.relay_f8c674_l3               # 充电器
# channel_1_name: 机柜风扇                           # optional label overrides
# channel_1_color: '#fb923c'                         # optional accent hex colours
```

Channel labels are read from the entities' `friendly_name` automatically (NUC散热 / 插线板 / 充电器); override any of them with `channel_N_name`.

**Entity options:**

| Option | Domain | Description |
| --- | --- | --- |
| `name` | text | Card title (default `3路开关`) |
| `channel_1_entity` … `channel_3_entity` | `light` / `switch` / `input_boolean` / `fan` | The three relay channels (M1 / M2 / M3) |
| `channel_N_name` | text | Optional label override for channel N (default: entity friendly name, else `第 N 路`) |
| `channel_N_color` | text | Optional accent hex colour for channel N (defaults `#fb923c`, `#34d399`, `#60a5fa`) |

**Behavior:**
- **Interactions**: tap a channel tile or the matching bay in the artwork to toggle that channel — `light.turn_on` / `light.turn_off` for `light.*` entities (`switch.*`, `fan.*` and `input_boolean.*` use their own domain's `turn_on` / `turn_off`), with an optimistic state for ~1.6 s before re-syncing with the real state; **long-press** (600 ms) a tile or bay to open that entity's more-info dialog. Keyboard activation works on the tiles.
- **Channel states**: `开启` (lit tile + glowing bay), `关闭`, `离线` (entity `unavailable` / `unknown`), `未配置` / `未找到` (no entity configured / entity missing from HA).
- **Status line**: 未配置实体 → 设备离线 (every configured entity is unavailable) → 全部关闭 → `X / 3 路开启` → 全部开启. The count pill mirrors this (`0/3` … `3/3`, `--` while offline).
- **Artwork feedback**: `.is-active` turns the wordmark, Wi-Fi icon and power LED amber and enables the stage glow; each `.bay.on` lights its pill LED, plate outline, terminal bar and channel number in the channel colour. Offline cards grey the stage and tiles.
- **Visual editor**: entity pickers are filtered to `light` / `switch` / `input_boolean` / `fan`; the three channels are grouped in collapsible sections.

---

### prism-xiaomi-vacuum

A card for the **Xiaomi / Mijia robot vacuum** (米家扫地机器人, `rockrobo.vacuum.v1`). The illustration shows the real robot from above: a white round body with its thickness, a raised **LDS laser turret** (dark glass with a cyan scan beam), the two physical buttons (power / home) inside a pill-shaped key cluster surrounded by the **LED ring**, the 米家 wordmark, the dust-bin lid seam and the front bumper band with the ultrasonic sensor window. The artwork reacts to the live vacuum state:

| Vacuum state | LED ring / beam | Status line |
| --- | --- | --- |
| `cleaning` | cyan ring breathing + rotating LDS scan beam | 正在清扫 · 标准 |
| `paused` | amber steady | 已暂停 · 强劲 |
| `returning` | violet breathing | 回充中 |
| `docked`, battery < 99% | amber breathing (battery ring pulses too) | 充电中 · 42% |
| `docked`, battery ≥ 99% | green steady | 已回充 · 100% |
| `idle` | white steady | 待机 · 88% |
| `error` | red blinking | 发生故障 |
| `unavailable` / missing | dimmed / grey | 设备离线 / 实体不存在 |

The header shows the robot name, the status line, an optional **map button** (opens the map camera's more-info) and a circular **battery ring** (green ≥ 50 %, amber 20–49 %, red < 20 %, pulses while charging). On cards wider than ~700 px the layout splits horizontally into the **robot controls on the left and the live vacuum map on the right**; narrower cards (e.g. on a phone or a single masonry column) wrap the map panel below the controls. The map is the camera entity configured in `map_camera` (e.g. `camera.xiaomi_cloud_map_extractor`): its picture (`entity_picture` / `access_token`) is embedded in a rounded frame whose background matches the map's own `#135794`, refreshed every 10 s with a cache-busting timestamp, labelled **扫地机地图 · 实时刷新**. When the camera is unavailable the panel dims and shows `地图暂不可用` / `地图实体不存在`; clicking the map opens the camera's more-info. Below the artwork:

- **Action row**: primary button (开始清扫 / 暂停 / 继续清扫 / 重试清扫 depending on state), 回充 (`vacuum.return_to_base`, disabled while docked / returning) and 定位 (`vacuum.locate`, makes the robot announce its location).
- **Suction control**: segmented buttons built from `fan_speed_list` (Silent 静音 / Standard 标准 / Medium 中 / Turbo 强劲 by default) → `vacuum.set_fan_speed`.
- **Stats tiles**: 上次面积 (m²), 上次时长 (minutes / hours), 清扫次数.
- **耗材寿命**: 2×2 grid with remaining percentage bars for 主刷 / 边刷 / 滤网 / 传感 (green ≥ 50 %, amber 20–49 %, red < 20 %).
- **Totals**: 累计面积 and 累计时长 chips.

All values are read from the entities' own units; sensor states are only formatted (area keeps one decimal, durations are converted to minutes / hours). The card calls `vacuum.start`, `pause`, `return_to_base`, `locate` and `set_fan_speed`, which are provided by the `xiaomi_miio` vacuum integration behind `vacuum.sao_di_ji_qi_ren`.

**Usage:**

```yaml
type: custom:prism-xiaomi-vacuum
# name: 扫地机器人                                       # optional; defaults to the vacuum friendly name
entity: vacuum.sao_di_ji_qi_ren
battery_entity: sensor.ban_gong_shi_sao_di_ji_qi_ren_battery
last_area_entity: sensor.sao_di_ji_qi_ren_last_clean_area
last_duration_entity: sensor.sao_di_ji_qi_ren_last_clean_duration
total_count_entity: sensor.sao_di_ji_qi_ren_total_clean_count
total_area_entity: sensor.sao_di_ji_qi_ren_total_clean_area
total_duration_entity: sensor.sao_di_ji_qi_ren_total_duration
main_brush_entity: sensor.template_vacuum_mainbrush
side_brush_entity: sensor.template_vacuum_sidebrush
filter_entity: sensor.template_vacuum_filter
sensor_dirty_entity: sensor.template_vacuum_sensors
map_camera: camera.xiaomi_cloud_map_extractor   # optional
```

Every entity except `entity` is optional: unconfigured sensors hide their tile / chip / part, and a card with only `entity` still shows the header, artwork, actions and suction levels.

**Options:**

| Option | Domain | Description |
| --- | --- | --- |
| `name` | text | Card title; defaults to the vacuum's `friendly_name` (fallback 米家扫地机器人) |
| `entity` | `vacuum` | Robot vacuum entity |
| `battery_entity` | `sensor` | Battery level (%) → battery ring |
| `last_area_entity` | `sensor` | Last cleaning area (m²) → 上次面积 tile |
| `last_duration_entity` | `sensor` | Last cleaning duration (s) → 上次时长 tile (shown in 分 / 小时) |
| `total_count_entity` | `sensor` | Total cleaning count → 清扫次数 tile |
| `main_brush_entity` | `sensor` | Main brush remaining life (%) |
| `side_brush_entity` | `sensor` | Side brush remaining life (%) |
| `filter_entity` | `sensor` | Filter remaining life (%) |
| `sensor_dirty_entity` | `sensor` | Sensor remaining life (%) |
| `total_area_entity` | `sensor` | Total cleaned area (m²) → 累计面积 chip |
| `total_duration_entity` | `sensor` | Total cleaning time (s) → 累计时长 chip |
| `map_camera` | `camera` / `image` | Optional map camera → embedded live map panel (right side on wide cards ≥ ~700 px, wrapped below on narrow cards), refreshed every 10 s; clicking it or the header map button opens its more-info |

**Behavior:**
- **Interactions**: buttons call `vacuum.start` / `pause` / `return_to_base` / `locate` / `set_fan_speed` with a 6 s optimistic state (cleared as soon as the real state changes); the artwork's power button toggles clean / pause and the home button docks; clicking the robot body, the battery ring, the map button, the embedded map panel, stats tiles, consumable parts, totals chips or the fan options targets the matching more-info / service.
- **Availability**: when the vacuum is `unavailable` / `unknown` (or missing) the card is dimmed and all controls are disabled; a configured but missing sensor shows `--`.
- **Visual editor**: entity pickers are filtered to the right domains; the battery / stats / consumables are grouped in collapsible sections.

---

### prism-energy

An energy flow card with glassmorphism design for visualizing solar generation, grid import/export, battery storage, home consumption, and EV charging. Optimized for the [OpenEMS/Fenecon Integration](https://github.com/Lamarqe/ha_openems).

<img width="400" alt="prism-energy" src="images/prism-energy.jpg" />

**Features:**
- ✅ **Animated Energy Flows**: Visualizes energy flow between all components
- ✅ **Solar Production**: Shows current PV power with animation
- ✅ **Grid Integration**: Import/export with color distinction
- ✅ **Battery Storage**: SOC display with dynamic icon and charge/discharge status
- ✅ **Home Consumption**: Current consumption power
- ✅ **EV Charging** (optional): EV charging power when configured
- ✅ **Autarky Badge** (optional): Shows self-consumption rate
- ✅ **Details Section**: Optional statistics section with bar visualization
- ✅ **Visual Editor**: Full configuration via Home Assistant UI Editor

---

#### Prerequisites

This card is optimized for the **[ha_openems Integration](https://github.com/Lamarqe/ha_openems)** (Fenecon FEMS / OpenEMS).

1. Install the integration via HACS
2. Configure your FEMS/OpenEMS system
3. Enable the required entities (see below)

---

#### Finding Required Entities

After installing the ha_openems integration, you can find the entities under **Settings → Devices & Services → OpenEMS**.

**How to find your System ID:**
- Your entities have the format: `sensor.<system_id>_sum_<channel>`
- Example: `sensor.fems79420_sum_productionactivepower`
- The System ID is the part before `_sum` (e.g., `fems79420`)

**Enable Required Entities:**

Go to **Settings → Devices & Services → OpenEMS → X Entities** and enable:

| Entity | Channel | Description |
|--------|---------|-------------|
| `sensor.<system>_sum_productionactivepower` | ProductionActivePower | ☀️ Solar Production (Watt) |
| `sensor.<system>_sum_gridactivepower` | GridActivePower | 🔌 Grid Power (Watt) |
| `sensor.<system>_sum_esssoc` | EssSoc | 🔋 Battery State of Charge (%) |
| `sensor.<system>_sum_essdischargepower` | EssDischargePower | 🔋 Battery Power (Watt) |
| `sensor.<system>_sum_consumptionactivepower` | ConsumptionActivePower | 🏠 Home Consumption (Watt) |

**Optional Entities:**

| Entity | Channel | Description |
|--------|---------|-------------|
| `sensor.<system>_evcs0_chargepower` | ChargePower | 🚗 EV Charging Power (Watt) |

**Solar Module (Charger) Entities:**

If you have multiple solar chargers/inverters, you can display them individually:

| Entity | Channel | Description |
|--------|---------|-------------|
| `sensor.<system>_charger0_actualpower` | ActualPower | ☀️ Charger 0 Power (Watt) |
| `sensor.<system>_charger1_actualpower` | ActualPower | ☀️ Charger 1 Power (Watt) |
| `sensor.<system>_charger2_actualpower` | ActualPower | ☀️ Charger 2 Power (Watt) |
| `sensor.<system>_charger3_actualpower` | ActualPower | ☀️ Charger 3 Power (Watt) |

> 💡 **Tip:** The charger numbers correspond to the individual inverters/PV strings of your system. Configure these in the card under "Solar Module" and give each one a descriptive name (e.g., "South Roof", "Carport", etc.).

---

#### Create Autarky Sensor

> ⚠️ **Important:** The ha_openems integration does **not provide a direct autarky entity**. You must create a template sensor!

**Method 1: Via Home Assistant UI (recommended, from HA 2023.3)**

1. Go to **Settings → Devices & Services → Helpers**
2. Click **Create Helper** (bottom right)
3. Select **Template** from the list
4. Fill in the fields:
   - **Name**: `Energy Autarky`
   - **Unit**: `%`
   - **Icon**: `mdi:leaf`
   - **Template**: Copy the following code (replace `YOUR_SYSTEM_ID` with your system ID):

```jinja2
{% set consumption = states('sensor.YOUR_SYSTEM_ID_sum_consumptionactivepower') | float(0) %}
{% set grid_import = states('sensor.YOUR_SYSTEM_ID_sum_gridactivepower') | float(0) %}
{% if consumption > 0 %}
  {% set grid_used = [grid_import, 0] | max %}
  {{ ((1 - (grid_used / consumption)) * 100) | round(0) }}
{% else %}
  100
{% endif %}
```

5. Click **Create**

**Example:** If your entity is `sensor.fems79420_sum_consumptionactivepower`, then your System ID is `fems79420`. So replace `YOUR_SYSTEM_ID` with `fems79420`.

**Method 2: Via configuration.yaml (for advanced users)**

If you prefer YAML, add the following code to your `configuration.yaml`:

```yaml
template:
  - sensor:
      - name: "Energy Autarky"
        unique_id: energy_autarky_percentage
        unit_of_measurement: "%"
        state_class: measurement
        icon: mdi:leaf
        state: >
          {% set consumption = states('sensor.YOUR_SYSTEM_ID_sum_consumptionactivepower') | float(0) %}
          {% set grid_import = states('sensor.YOUR_SYSTEM_ID_sum_gridactivepower') | float(0) %}
          {% if consumption > 0 %}
            {% set grid_used = [grid_import, 0] | max %}
            {{ ((1 - (grid_used / consumption)) * 100) | round(0) }}
          {% else %}
            100
          {% endif %}
```

**Replace `YOUR_SYSTEM_ID` with your actual System ID!**

After restarting Home Assistant, you will have `sensor.energy_autarky` available.

**Autarky Formula:**
```
Autarky = (1 - (Grid Import / Consumption)) × 100%

Examples:
- Consumption 1000W, Grid Import 200W → Autarky = 80%
- Consumption 1000W, Grid Import 0W   → Autarky = 100%
- During Export (negative)           → Autarky = 100%
```

---

#### Card Configuration

**Usage (Visual Editor recommended):**

The card can be fully configured via the Visual Editor. Simply search for "Prism Energy" in the card selection dialog.

**YAML Configuration:**
```yaml
type: custom:prism-energy
name: Energy Monitor
solar_power: sensor.fems79420_sum_productionactivepower
grid_power: sensor.fems79420_sum_gridactivepower
battery_soc: sensor.fems79420_sum_esssoc
battery_power: sensor.fems79420_sum_essdischargepower
home_consumption: sensor.fems79420_sum_consumptionactivepower
ev_power: sensor.fems79420_evcs0_chargepower  # Optional - only if EV present
autarky: sensor.energy_autarky  # Optional - template sensor from above
image: /hacsfiles/Prism-Dashboard/images/prism-energy-home.png  # Optional, default is automatically used
show_details: true
```

**Advanced Configuration with Solar Modules:**
```yaml
type: custom:prism-energy
name: Energy Monitor
solar_power: sensor.fems79420_sum_productionactivepower
grid_power: sensor.fems79420_sum_gridactivepower
battery_soc: sensor.fems79420_sum_esssoc
battery_power: sensor.fems79420_sum_essdischargepower
home_consumption: sensor.fems79420_sum_consumptionactivepower
show_details: true
# Display solar modules individually (optional)
solar_module1: sensor.fems79420_charger0_actualpower
solar_module1_name: "Office Left"
solar_module2: sensor.fems79420_charger1_actualpower
solar_module2_name: "Office Right"
solar_module3: sensor.fems79420_charger2_actualpower
solar_module3_name: "House"
```

---

#### Configuration Options

| Option | Type | Required | Description |
|--------|------|----------|-------------|
| `name` | string | No | Card name (default: "Energy Monitor") |
| `solar_power` | entity | Yes | Solar production sensor (total) |
| `grid_power` | entity | Yes | Grid power sensor (positive=import, negative=export) |
| `battery_soc` | entity | Yes | Battery state of charge in % |
| `battery_power` | entity | Yes | Battery power (positive=discharge, negative=charge) |
| `home_consumption` | entity | Yes | Home consumption sensor |
| `ev_power` | entity | No | EV charging power (if not set, EV is not displayed) |
| `autarky` | entity | No | Autarky percentage (if not set, badge is not displayed) |
| `image` | string | No | Path to house image (default: prism-energy-home.png) |
| `show_details` | boolean | No | Show details section at bottom (default: true) |
| **Solar Module** | | | *Optional individual display of solar chargers in detail section* |
| `solar_module1` | entity | No | Solar Charger 1 Entity (e.g., `charger0_actualpower`) |
| `solar_module1_name` | string | No | Name for module 1 (e.g., "Office Left") |
| `solar_module2` | entity | No | Solar Charger 2 Entity |
| `solar_module2_name` | string | No | Name for module 2 (e.g., "Office Right") |
| `solar_module3` | entity | No | Solar Charger 3 Entity |
| `solar_module3_name` | string | No | Name for module 3 (e.g., "House") |
| `solar_module4` | entity | No | Solar Charger 4 Entity |
| `solar_module4_name` | string | No | Name for module 4 |
| **Pill Positions** | | | *Optional - customize pill placement on image* |
| `solar_pill_top` | number | No | Solar pill vertical position (default: 22%) |
| `solar_pill_left` | number | No | Solar pill horizontal position (default: 52%) |
| `grid_pill_top` | number | No | Grid pill vertical position (default: 32%) |
| `grid_pill_left` | number | No | Grid pill horizontal position (default: 18%) |
| `home_pill_top` | number | No | Home pill vertical position (default: 54%) |
| `home_pill_left` | number | No | Home pill horizontal position (default: 55%) |
| `battery_pill_top` | number | No | Battery pill vertical position (default: 60%) |
| `battery_pill_left` | number | No | Battery pill horizontal position (default: 88%) |
| `ev_pill_top` | number | No | EV pill vertical position (default: 72%) |
| `ev_pill_left` | number | No | EV pill horizontal position (default: 22%) |

---

#### Energy Flow Logic

The animated lines are displayed based on the following conditions:

| Flow | Condition | Color |
|------|-----------|-------|
| Solar → Home | Solar > 50W AND Consumption > 0 | 🟡 Yellow/Orange |
| Solar → Battery | Solar > 50W AND Battery charging | 🟡 Yellow/Orange |
| Solar → Grid | Solar > 50W AND Export | 🟡 Yellow/Orange |
| Grid → Home | Grid Import > 50W | 🔵 Blue |
| Grid → Battery | Grid Import > 50W AND Battery charging | 🔵 Blue |
| Battery → Home | Battery discharging > 50W | 🟢 Green |
| Battery → Grid | Battery discharging AND Export | 🟢 Green |

---

#### Customize Image

The default image is already included. However, you can also use your own image:

**HACS Installation:**
```
/hacsfiles/Prism-Dashboard/images/prism-energy-home.png
```

**Manual Installation:**
```
/local/custom-components/images/prism-energy-home.png
```

**Custom Image:**
1. Upload your image to `/config/www/`
2. Use the path `/local/your-image.png` in the configuration

---

### prism-energy-horizontal

A horizontal variant of the energy flow card, optimized for larger screens (e.g., tablets, iPads). The house visualization and details are displayed side by side, allowing all elements to be displayed larger. Ideal for panel views or wide dashboard layouts.

<img width="800" alt="prism-energy-horizontal" src="images/prism-energy-horizontal.png" />

**Features:**
- ✅ **Horizontal Layout**: House visualization left, details panel right
- ✅ **Larger Display**: Optimized for tablets and large screens
- ✅ **Responsive Design**: Automatically adapts to screen size
- ✅ **Round Gauges**: Details panel uses round inlet gauges (like prism-heat)
- ✅ **Battery Symbol**: Battery displayed as icon with SOC, power, and status
- ✅ **Autarky Pill**: Full autarky display with icon and label
- ✅ **Fixed Pill Positions**: Pills are positioned relative to house image and scale with it
- ✅ **Dynamic House Size**: House becomes larger when details panel is hidden
- ✅ **All Features from prism-energy**: Same functionality as standard version

**Differences from Standard Version:**
- **Layout**: Horizontal instead of vertical
- **Details Panel**: Right instead of bottom, with round gauges instead of bars
- **Battery Display**: Icon-based instead of gauge
- **Size**: Larger elements for better readability on tablets

**Usage:**

**YAML Configuration:**
```yaml
type: custom:prism-energy-horizontal
name: Energy Monitor
solar_power: sensor.fems79420_sum_productionactivepower
grid_power: sensor.fems79420_sum_gridactivepower
battery_soc: sensor.fems79420_sum_esssoc
battery_power: sensor.fems79420_sum_essdischargepower
home_consumption: sensor.fems79420_sum_consumptionactivepower
ev_power: sensor.fems79420_evcs0_chargepower  # Optional
autarky: sensor.energy_autarky  # Optional
image: /hacsfiles/Prism-Dashboard/images/prism-energy-home.png  # Optional, default is automatically used
show_details: true  # Show details panel on right
```

**Advanced Configuration with Solar Modules:**
```yaml
type: custom:prism-energy-horizontal
name: Energy Monitor
solar_power: sensor.fems79420_sum_productionactivepower
grid_power: sensor.fems79420_sum_gridactivepower
battery_soc: sensor.fems79420_sum_esssoc
battery_power: sensor.fems79420_sum_essdischargepower
home_consumption: sensor.fems79420_sum_consumptionactivepower
show_details: true
# Display solar modules individually (optional)
solar_module1: sensor.fems79420_charger0_actualpower
solar_module1_name: "Office Left"
solar_module2: sensor.fems79420_charger1_actualpower
solar_module2_name: "Office Right"
solar_module3: sensor.fems79420_charger2_actualpower
solar_module3_name: "House"
```

**Configuration Options:**

Identical to the standard version `prism-energy` (see above). The card uses the same entities and configuration options.

**Note:** The default pill positions differ from the standard version:
| Pill | Top | Left |
|------|-----|------|
| Solar | 21% | 55% |
| Grid | 34% | 18% |
| Home | 50% | 52% |
| Battery | 62% | 88% |
| EV | 70% | 20% |

**Layout Recommendations:**

For optimal display, it is recommended:
- **Panel View**: Use the card in a panel view for full width
- **Grid Layout**: At least 4 columns for horizontal layout
- **Tablet/iPad**: Ideal for large screens (iPad Pro, etc.)

**Responsive Behavior:**

- **Large Screens (>1200px)**: Horizontal layout with details panel on right
- **Medium Screens (900-1200px)**: Automatically scales, remains horizontal
- **Small Screens (<900px)**: Automatically switches to vertical layout (house top, details bottom)

**Details Panel Layout:**

The details panel shows (from top to bottom):
1. **Solar Gauge** (top, centered)
2. **Solar Modules** (list of individual chargers, if configured)
3. **Grid & Consumption Gauges** (side by side: left Grid, right Consumption)
4. **Battery Section** (bottom, centered): Icon, SOC, Power, Status

---

### prism-sidebar

A full-width sidebar card with camera, clock, calendar, weather forecast, and energy overview – ideal for grid layouts with a dedicated `sidebar` column.

<img width="300" alt="prism-sidebar" src="images/prism-sidebar.png" />

**Features:**
- ✅ **Camera Display**: Shows camera feed with automatic rotation for multiple cameras
- ✅ **Temperature Graph**: Uses mini-graph-card for accurate temperature visualization
- ✅ **Weather Forecast**: Displays daily forecast with icons
- ✅ **Calendar Events**: Shows upcoming calendar events
- ✅ **Energy Overview**: Grid, solar, and home consumption display
- ✅ **Clock**: Real-time clock display

**Prerequisites:**
- **mini-graph-card** must be installed via HACS for the temperature graph to work
- If mini-graph-card is not installed, a fallback message will be displayed

**Usage (Example with Grid Layout):**
```yaml
type: custom:prism-sidebar
camera_entity: camera.garden_main
camera_entity_2: camera.front_door  # Optional: Second camera
camera_entity_3: camera.backyard    # Optional: Third camera
rotation_interval: 10               # Optional: Rotation interval in seconds (3-60, default: 10)
temperature_entity: sensor.outdoor_temperature
weather_entity: weather.home
grid_entity: sensor.power_grid
solar_entity: sensor.power_solar
home_entity: sensor.power_home
calendar_entity: calendar.events
graph_hours: 24                    # Optional: Hours to show in graph (1-168, default: 24)
```

**Configuration Options:**

| Option | Type | Required | Default | Description |
|--------|------|----------|---------|-------------|
| `camera_entity` | entity | No | - | Primary camera entity |
| `camera_entity_2` | entity | No | - | Second camera (enables rotation) |
| `camera_entity_3` | entity | No | - | Third camera (enables rotation) |
| `rotation_interval` | number | No | 10 | Camera rotation interval in seconds (3-60) |
| `temperature_entity` | entity | No | `sensor.outdoor_temperature` | Temperature sensor for graph |
| `weather_entity` | entity | No | `weather.example` | Weather entity for forecast |
| `grid_entity` | entity | No | `sensor.example` | Grid power sensor |
| `solar_entity` | entity | No | `sensor.example` | Solar power sensor |
| `home_entity` | entity | No | `sensor.example` | Home consumption sensor |
| `calendar_entity` | entity | No | `calendar.example` | Calendar entity for events |
| `graph_hours` | number | No | 24 | Hours to display in temperature graph (1-168) |

**Note:** 
- If multiple cameras are configured, they automatically rotate. The rotation interval can be set between 3 and 60 seconds.
- The temperature graph uses **mini-graph-card** (must be installed via HACS). The graph displays the temperature centered with no frame, matching the Prism Dashboard aesthetic.

---

### prism-sidebar-light

Light theme version of the sidebar card with bright glassmorphism design.

<img width="300" alt="prism-sidebar-light" src="images/prism-sidebar.png" />

**Features:**
- ✅ Same features as `prism-sidebar` with light theme styling
- ✅ **Temperature Graph**: Uses mini-graph-card for accurate temperature visualization
- ✅ Optimized for light backgrounds and bright dashboards

**Prerequisites:**
- **mini-graph-card** must be installed via HACS for the temperature graph to work
- If mini-graph-card is not installed, a fallback message will be displayed

**Usage:**
```yaml
type: custom:prism-sidebar-light
camera_entity: camera.garden_main
camera_entity_2: camera.front_door  # Optional: Second camera
camera_entity_3: camera.backyard    # Optional: Third camera
rotation_interval: 10               # Optional: Rotation interval in seconds (3-60, default: 10)
temperature_entity: sensor.outdoor_temperature
weather_entity: weather.home
grid_entity: sensor.power_grid
solar_entity: sensor.power_solar
home_entity: sensor.power_home
calendar_entity: calendar.events
graph_hours: 24                    # Optional: Hours to show in graph (1-168, default: 24)
```

**Configuration Options:**

Same as `prism-sidebar` (see above). All configuration options are identical, only the visual theme differs.

**Note:** 
- If multiple cameras are configured, they automatically rotate. The rotation interval can be set between 3 and 60 seconds.
- The temperature graph uses **mini-graph-card** (must be installed via HACS). The graph displays the temperature centered with no frame, matching the Prism Dashboard aesthetic.

---

## Layout Components

### prism-navigation

A floating navigation bar for switching between dashboard views. The navigation hovers at the top of the screen and doesn't take up any space in the grid layout.

<img width="600" alt="prism-navigation" src="https://github.com/user-attachments/assets/8a2d9c3c-fa29-4fee-a9a7-068b8459e351" />

**Features:**
- ✅ **Floating Position**: Hovers at the top, doesn't take grid space
- ✅ **Up to 8 Tabs**: Configure tabs via visual editor
- ✅ **Icons Support**: Optional icons next to or instead of text
- ✅ **Active Tab Highlight**: Shows current view with accent color
- ✅ **Glassmorphism Design**: Consistent with other Prism cards
- ✅ **Edit Mode Support**: Shows clickable placeholder in edit mode
- ✅ **Customizable Position**: Adjust top offset via slider

**Usage:**
```yaml
type: custom:prism-navigation
tab_1_name: Home
tab_1_path: home
tab_1_icon: mdi:home
tab_2_name: Rooms
tab_2_path: rooms
tab_2_icon: mdi:door
active_color: "#2196f3"
show_icons: true
sticky_position: true
top_offset: 16
sidebar_width: 280      # Width of sidebar in pixels
sidebar_gap: 16         # Grid gap between sidebar and content
sidebar_breakpoint: 900 # Screen width where sidebar disappears
```

**Configuration Options:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `sticky_position` | boolean | `true` | Float at top (recommended) |
| `top_offset` | number | `16` | Distance from top in pixels |
| `sidebar_width` | number | `0` | Sidebar width in pixels (navigation centers in remaining space) |
| `sidebar_gap` | number | `0` | Grid gap between sidebar and content in pixels |
| `sidebar_breakpoint` | number | `900` | Screen width where sidebar disappears (navigation goes full width) |
| `active_color` | color | `#2196f3` | Highlight color for active tab |
| `show_icons` | boolean | `false` | Show icons next to text |
| `icon_only` | boolean | `false` | Show only icons (hide text) |
| `tab_X_name` | string | - | Tab display name (X = 1-8) |
| `tab_X_path` | string | - | View path to navigate to |
| `tab_X_icon` | icon | - | Optional icon (e.g., `mdi:home`) |

**Sidebar Centering:**

If your dashboard has a fixed-width sidebar (e.g., 280px), set `sidebar_width` and `sidebar_gap` so the navigation centers correctly in the remaining space:

```yaml
# Your dashboard grid:
# grid-template-columns: 280px repeat(auto-fit, minmax(220px, 1fr))
# grid-gap: 16px

type: custom:prism-navigation
sidebar_width: 280      # Sidebar column width
sidebar_gap: 16         # Grid gap
sidebar_breakpoint: 900 # When sidebar is hidden (responsive)
# ... tabs configuration ...
```

**Result:** Navigation centers in space after sidebar (280px + 16px = starts at 296px from left). On screens <900px, navigation automatically centers full width.

**Active Tab Detection:**

The navigation automatically highlights the current view based on the URL:

| URL Pattern | Detection |
|-------------|-----------|
| `/dashboard-name/erdgeschoss` | Matches tab with `path: erdgeschoss` |
| `/lovelace/0` | Matches first tab (index 0) |
| `/lovelace/1` | Matches second tab (index 1) |
| `/dashboard-name/` (empty) | Automatically highlights first tab |

**Note:** Tab paths are compared case-insensitive and special characters are ignored. So `path: erdgeschoss` matches URLs like `/erdgeschoss`, `/Erdgeschoss`, or `/erd-geschoss`.

**Responsive Behavior:**

| Screen Size | Navigation Width | Sidebar | Font Size |
|-------------|------------------|---------|-----------|
| >1200px | Starts after sidebar | Visible | 13px (default) |
| ≤1200px | Starts after sidebar | Visible | 11px (tablet) |
| ≤900px | Full width (centered) | Hidden | 10px |
| ≤480px | Full width (centered) | Hidden | 9px (mobile) |

**Important:** Since the navigation floats above the content, you need to add space below it so it doesn't overlap your cards. Use **prism-spacer** for this (see below).

---

### prism-spacer

An invisible placeholder card with configurable height. Use this to create space below the floating navigation bar.

**Features:**
- ✅ **Invisible**: Completely transparent, no visual impact
- ✅ **Configurable Height**: Slider from 0-500px
- ✅ **Visual Editor**: Easy configuration

**Usage:**
```yaml
type: custom:prism-spacer
height: 60
```

**How to use with prism-navigation:**

1. Add `prism-navigation` anywhere in your dashboard (it floats automatically)
2. Add `prism-spacer` as the **first card** in each column (except sidebar)
3. Set the spacer height to match the navigation height (~60px)

```
┌─────────────────────────────────────────────────────────────────────┐
│                    🏠 HOME    ROOMS  (prism-navigation - floating)  │
├──────────────┬──────────────┬──────────────┬───────────────────────│
│  prism-      │ prism-spacer │ prism-spacer │ prism-spacer          │
│  sidebar     │ (60px)       │ (60px)       │ (60px)                │
│              ├──────────────┼──────────────┼───────────────────────│
│              │ prism-room   │ prism-room   │ prism-room            │
│              │ Küche        │ ESSEN        │ Wohnzimmer            │
│              │ ...          │ ...          │ ...                   │
└──────────────┴──────────────┴──────────────┴───────────────────────┘
```

**Result:**
- ✅ Sidebar starts at top (aligned with navigation)
- ✅ Content columns start below navigation
- ✅ No overlap issues
- ✅ All configurable via visual editor!

---

### sidebar

<img width="300" alt="sidebar" src="https://github.com/user-attachments/assets/0bca6980-e4d2-463c-9073-692f0c626945" />
