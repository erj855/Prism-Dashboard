<h1 align="center">
  <img src="https://raw.githubusercontent.com/BangerTech/Prism-Dashboard/main/custom-components/images/prism-logo.png" alt="Prism" width="130"><br>
  PRISM 仪表盘
</h1>

<p align="center">
  面向 Home Assistant 的现代玻璃拟态（Glassmorphism）仪表盘与自定义卡片。
</p>

---

<p align="center">
  <strong>仪表盘配置</strong><br>
  <img src="https://github.com/user-attachments/assets/6048858f-4ba0-40a8-95b8-7787cde1d8ab" alt="Prism Dashboard - 仪表盘配置" width="85%">
</p>

<p align="center">
  <strong>自定义卡片</strong><br>
  <img src="https://raw.githubusercontent.com/BangerTech/Prism-Dashboard/main/custom-components/images/prism-dashboard-new2.png" alt="Prism Dashboard - 自定义卡片" width="85%">
</p>

---

### 目录

- [Prism 是什么？](#prism-是什么)
- [功能特性](#功能特性)
- [环境要求](#环境要求)
- [安装](#安装)
  - [方式一：通过 HACS 安装（推荐）](#方式一通过-hacs-安装推荐)
  - [方式二：手动安装](#方式二手动安装)
  - [2. 创建仪表盘](#2-创建仪表盘)
  - [3. 注册自定义卡片（仅手动安装）](#3-注册自定义卡片仅手动安装)
- [项目结构](#项目结构)
- [可用自定义卡片](#可用自定义卡片)
  - [近期新增卡片详情](#近期新增卡片详情)
- [仪表盘配置](#仪表盘配置)
- [支持与反馈](#支持与反馈)
- [开发](#开发)
- [贡献](#贡献)
- [赞助](#赞助)
- [关键词](#关键词)

---

## Prism 是什么？

Prism 是一款现代、响应式的 Home Assistant 仪表盘，采用玻璃拟态（Glassmorphism）设计。它将半透明的“磨砂玻璃”表面与拟物化（Neumorphism）元素相结合，带来拟真的触感反馈，并使用巧妙的 YAML 锚点让代码保持简洁、一致且易于维护。

Prism 针对墙面平板和智能手机进行了优化，非常适合作为日常使用的智能家居控制中枢。

> **📝 说明：** 仪表盘配置（YAML）完全由我手工编写。  
> 自定义 JavaScript 卡片则是在 AI 协助下开发（Cursor AI）。


<p align="center">
  <a href="https://www.paypal.com/cgi-bin/webscr?cmd=_s-xclick&hosted_button_id=FD26FHKRWS3US" target="_blank" rel="noopener noreferrer">
    <img src="https://pics.paypal.com/00/s/N2EwMzk4NzUtOTQ4Yy00Yjc4LWIwYmUtMTA3MWExNWIzYzMz/file.PNG" alt="支持 PRISM" height="51">
  </a>
</p>

---

## 功能特性

- **💎 玻璃拟态 UI**  
  半透明的“磨砂玻璃”卡片搭配模糊效果，带来现代、高级的观感。

- **👆 触感反馈（拟物化）**  
  激活的按钮会呈现“按下”状态，并在交互时提供视觉反馈。

- **🧭 智能导航**  
  带动画的导航栏会自动高亮当前房间或当前视图。

- **🌈 状态光晕**  
  图标会根据状态发出对应颜色的光晕（例如安防为绿色、制热为橙色）。

- **📱 响应式网格**  
  布局可无缝适配不同设备（墙面平板、手持手机）。

- **🖨️ 进阶 3D 打印机支持**  
  面向拓竹（Bambu Lab）、创想三维（Creality）以及通用 Klipper/Moonraker 打印机的全功能卡片，支持：
  - AMS/CFS 耗材系统可视化
  - 3D 模型预览（封面图）
  - 多打印机摄像头视图
  - 实时温度、进度与层数信息
  - 暂停 / 继续 / 停止控制

- **🧹 使用 YAML 锚点的整洁代码**  
  使用 YAML 锚点（`&` 与 `*`）避免重复，并让全局样式修改集中在一处。

---

## 环境要求

要让本仪表盘正常工作，必须通过 **HACS（Home Assistant Community Store）** 安装以下前端集成：

- **Mushroom Cards**  
  仪表盘中几乎全部卡片的基础。

- **card-mod**  
  CSS 与玻璃拟态样式所必需。

- **layout-card**  
  提供响应式网格布局（侧边栏 + 主区域）。

- **kiosk-mode**  
  隐藏 Home Assistant 顶栏与侧边栏，呈现干净的全屏效果。

- **mini-graph-card**  
  侧边栏温度图表（`prism-sidebar` 和 `prism-sidebar-light`）所需。侧边栏使用 mini-graph-card 显示精确的温度历史曲线，风格与 Home Assistant 原生图表一致。

- **browser_mod**  
  弹窗功能（例如日历、扫地机控制）所需。

---

## 安装

### 方式一：通过 HACS 安装（推荐）

[![打开你的 Home Assistant 实例并前往 HACS 中的仓库。](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=BangerTech&repository=Prism-Dashboard&category=dashboard)

1. 确保已安装 [HACS](https://hacs.xyz)。
2. 进入 **HACS → Frontend（前端）**（右上角三点菜单）→ **Custom Repositories（自定义仓库）**。
3. 添加本仓库：
   - **仓库：** `https://github.com/BangerTech/Prism-Dashboard`
   - **类型：** `Dashboard`
4. 搜索 “Prism Dashboard”，然后点击 **“下载”**。
5. 重启 Home Assistant。

> **✨ 就这么简单！** HACS 会自动注册资源。全部 30+ 张自定义卡片（深色 + 浅色主题）都包含在这一个文件中，并通过 HACS 自动完成缓存更新。

### 方式二：手动安装

1. 下载或克隆本仓库。  
2. 将 `www` 文件夹的内容复制到 Home Assistant 配置目录下的 `/config/www/`。  
3. 之后应可通过 `/local/background/background.png` 访问背景图。  
4. **注意：** 如果 `www` 文件夹是新建或刚添加的，请重启 Home Assistant。

### 2. 创建仪表盘

1. 在 Home Assistant 中进入 **设置 → 仪表盘**。  
2. 点击 **“添加仪表盘”** → 选择 **“从头开始创建新仪表盘”**。  
3. 按如下方式设置：
   - **标题：** `Prism`（或你自定义的标题）
   - **视图类型：** `Grid (layout-card)`（若可用；否则稍后在代码中定义）

> **提示：** 仪表盘配置与调整见 [仪表盘配置](#仪表盘配置) 和 [Dashboard README](dashboard/README.md)。

### 3. 注册自定义卡片（仅手动安装）

如果你选择了方式二（手动安装），需要手动注册自定义卡片：

1. 在 Home Assistant 中进入 **设置 → 仪表盘**。  
2. 点击右上角的 **“资源”**。  
3. 点击 **“添加资源”**。  
4. 添加打包后的资源：
   - **URL：** `/local/custom-components/prism-dashboard.js`  
   - **类型：** `JavaScript Module`
5. 重启 Home Assistant，使自定义卡片加载。

> **✨ 所有卡片都已包含！** 打包文件包含全部深色与浅色主题的卡片。

---

## 项目结构

```
Prism-Dashboard/
├── custom-components/          # JavaScript 自定义卡片（prism-heat.js、prism-button.js 等）
│   ├── images/                  # 自定义卡片图片
│   └── README.md                # 自定义卡片文档
├── dashboard/                   # 仪表盘配置
│   ├── prism-dashboard.yml      # 仪表盘主配置
│   ├── components/              # 可复用的 YAML 组件
│   │   ├── custom-card.yml      # 标准卡片模板
│   │   ├── navigation-bar.yml   # 导航栏
│   │   └── sidebar.yml          # 侧边栏组件
│   └── README.md                # 仪表盘组件文档
├── www/                         # Home Assistant 静态文件
│   ├── background/               # 背景图片
│   └── custom-components/        # 编译后的自定义卡片
└── README.md                    # 本文件
```

> **提示：** `dashboard/components/` 文件夹中的仪表盘组件是可复用的 YAML 模板，用法详见 [Dashboard README](dashboard/README.md)。

---

## 可用自定义卡片

Prism 仪表盘包含 **30+ 张自定义卡片**（含深色与浅色主题变体）：

> **🇨🇳 中文界面（简体）**：所有卡片的界面文案均已汉化为简体中文，包括可见状态/按钮/标签、弹窗与确认提示、通知文案、可视化编辑器表单的标签与下拉选项、默认名称与卡片注册名称；日期与数字格式在 HA 语言为中文时按 `zh-CN` 输出。仅品牌名、设备型号（如 P3C、A1、DS1819+、AMS）与耗材类型（PLA / PETG 等）保留原文。

### 房间与导航
- **prism-room** – 紧凑的房间概览，实体分组显示并支持弹窗
- **prism-navigation** – 仪表盘视图的悬浮导航栏
- **prism-spacer** – 用于布局间距的隐形占位符

### 温控
- **prism-heat** / **prism-heat-light** – 带拖拽控制的圆形温控旋钮
- **prism-heat-small** / **prism-heat-small-light** – 紧凑型供暖卡片

### 空气质量
- **prism-airpurifier** – 小米空气净化器 2 卡片：方形白色机身插画，顶部方形格栅，PM2.5 读数与 AQI 配色，电源 + 模式控制（自动 / 睡眠 / 最爱）、最爱风速、指示灯 / 蜂鸣器 / 童锁开关以及滤芯寿命条

### 照明
- **prism-button** / **prism-button-light** – 带亮度滑块的实体按钮
- **prism-led** / **prism-led-light** – 带色轮与色温控制的 RGB 灯光卡片

### 窗帘与卷帘
- **prism-shutter** / **prism-shutter-light** – 横向卷帘卡片
- **prism-shutter-vertical** / **prism-shutter-vertical-light** – 纵向卷帘卡片

### 媒体与日历
- **prism-media** / **prism-media-light** – 媒体播放器卡片
- **prism-calendar** / **prism-calendar-light** – 日历事件卡片

### 清洁
- **prism-vacuum** / **prism-vacuum-light** – 扫地机器人卡片
- **prism-vacuum-switchbot** – SwitchBot 扫地机器人专用卡片
- **prism-xiaomi-vacuum** – 小米 / 米家扫地机器人卡片（rockrobo.vacuum.v1）：白色圆形机身插画，带 LDS 激光塔与 LED 环电源 / 回充按键，支持开始 / 暂停 / 回充 / 定位、吸力档位、电量环、清扫统计、耗材寿命，并内嵌实时摄像头地图（宽卡片横向并排，窄卡片上下堆叠）

### 能源
- **prism-energy** – 带动画效果的能量流动可视化
- **prism-energy-horizontal** – 横向能量流布局
- **prism-dc1** – 斐讯 DC1 智能排插卡片（zDC1）：白色排插插画，插座与总开关可点按，各插座独立开关与实时状态，功率 / 电流 / 电压瓦片，以及可选的电量 / 电费底栏
- **prism-ztc1** – 斐讯 TC1（ZTC1）六位智能排插卡片：白色长条排插插画，6 路插座独立开关 + 指示灯（插孔可直接点按）、3 个 USB 口、PHICOMM 字标与 Wi‑Fi 指示、开启路数徽标，以及瞬时功率 / 累计用电 / 运行时间瓦片
- **prism-relay3** – 3 路开关模块卡片（3路开关模块 / `relay_f8c674`，zDC1 风格）：白色模块插画，三个可点按的开关 + LED + 接线端子仓按通道配色，通道瓦片显示实时状态并带开启路数徽标

### NAS 与存储
- **prism-nas** – 群晖 NAS 卡片（DS1819+ 四分之三视角 + 侧板 Logo）：顶部控制条（Synology / STATUS / ALERT / 电源 / LAN1–LAN4）、金属盘位框与 8 个高剖热插拔托盘及每盘 LED、底部型号标签与 USB 口、存储卷容量条、CPU / 内存 / 温度 / 网络瓦片、硬盘温度徽标以及风扇档位（静音 / 冷却 / 全速）
- **prism-ds918** – 群晖 DS918+ 4 盘位 NAS 卡片：四分之三视角机身与侧面散热孔 + Synology Logo，4 个宽热插拔托盘（编号、散热栅格、释放拉手、状态 LED）与右侧控制列（Synology 字标、电源键、STATUS / ALERT / LAN1 / LAN2 指示灯、型号与前置 USB 3.0），存储卷容量条、CPU / 内存 / 温度 / 网络瓦片、四盘温度徽标及风扇模式（静音 / 冷却 / 全速）

### 服务器与虚拟化
- **prism-pve** – Proxmox VE 节点卡片：深灰蓝迷你主机 / 软路由四分之三视角插画（顶部散热鳍片与随真实风扇转速旋转的 7 叶风扇、侧面 PVE 压印与散热槽、正面 4 个 2.5G 网口 ETH3–ETH0 / DC-12V / COM / 状态 LED），CPU / 内存 / 存储 / 温度四联瓦片（带进度条与阈值变色）、自动发现的虚拟机与容器列表（VM / CT 徽标、运行状态、CPU / 内存、启动 / 关机按钮），底部独立 PWM 风扇控制区（开关 + 转速滑块 + RPM），全中文界面

### 3D 打印
- **prism-3dprinter** – 面向 **Moonraker/Klipper** 的通用 3D 打印机卡片（Voron、Prusa、RatRig 等）
- **prism-bambu** – 拓竹（Bambu Lab）打印机卡片，支持 **AMS**、封面图、多打印机视图（中文界面：状态 / 标签 / 配置表单 / 弹窗均已汉化）
- **prism-creality** – 创想三维（Creality）打印机卡片，支持 **CFS**（设计与 AMS 相同）、封面图、多打印机视图
  - 支持型号：K1、K1C、K1 Max、K1 SE、K2、K2 Plus、Ender 3 V3 系列
  - 集成：[ha_creality_ws](https://github.com/3dg1luk43/ha_creality_ws)（推荐）或 Moonraker
- **prism-dryer** – 耗材烘干机卡片：三层烘干机插画、**制热 / 风扇**开关、目标温度控制（PID 温控器 / 空调 `climate`、`number` 或 `input_number`）、可点按的温控电源徽标、死区保温状态与温度传感器

### 仪表盘布局
- **prism-sidebar** / **prism-sidebar-light** – 包含摄像头、天气、日历的完整侧边栏

### 近期新增卡片详情

> 以下六张为本仓库近期新增的中文定制卡片，可直接复制 YAML 使用；完整选项与行为说明见 [Custom Components README](custom-components/README.md)。

#### 1. prism-dc1 — 斐讯 zDC1 智能排插

- zDC1 白色排插插画：PHICOMM 字标、Wi-Fi 指示、圆形总开关 + LED、2×2 USB 接口、3 个新国标五孔插座及各自的药丸开关与指示灯
- 点按插画中的插座或插座瓦片可切换对应开关（1.6 s 乐观状态）；点按总开关或插画主按钮切换总开关；长按 600 ms 打开该实体的 more-info 弹窗
- 顶部显示状态行（如 `总开关开 · 2/3 插座开启`），下方有三路插座瓦片（默认配色 `#fb923c` / `#34d399` / `#60a5fa`）
- 功率 / 电流 / 电压瓦片；可选总用电（kWh）与电费（¥）

```yaml
type: custom:prism-dc1
master_entity: switch.zdc1_1_plug0        # 总开关
outlet_1_entity: switch.zdc1_1_plug1      # 临时插座
outlet_2_entity: switch.zdc1_1_plug2      # apple显示器
outlet_3_entity: switch.zdc1_1_plug3      # PC电源
power_entity: sensor.zdc1_1_power
current_entity: sensor.zdc1_1_current
voltage_entity: sensor.zdc1_1_voltage
energy_entity: sensor.zdc1_spent          # 可选（仅 zDC1_1 有）
cost_entity: sensor.zdc1_spent_cost       # 可选（仅 zDC1_1 有）
```

#### 2. prism-relay3 — 3 路开关模块

- 面向 3 路继电器模块（如 qlwz 固件 ESP8266，`relay_f8c674`）的 zDC1 同款卡片
- 白色模块插画：**3路开关** 字标、Wi-Fi 指示、电源 LED 与三个可点按的通道仓（药丸开关 + LED + 双螺丝接线端子 + 状态条）
- 三路通道瓦片与开启路数徽标（如 `2/3`），状态行支持 `1 / 3 路开启`、`全部开启`、`全部关闭`、`设备离线`
- 点按通道仓或瓦片切换对应通道；长按 600 ms 打开 more-info；兼容 `light` / `switch` / `input_boolean` / `fan`

```yaml
type: custom:prism-relay3
name: 3路开关
channel_1_entity: light.relay_f8c674_l1   # NUC散热
channel_2_entity: light.relay_f8c674_l2   # 插线板
channel_3_entity: light.relay_f8c674_l3   # 充电器
```

#### 3. prism-xiaomi-vacuum — 小米 / 米家扫地机器人

- 白色圆形机身、抬升的 LDS 激光塔、米家字标、电源 / 回充按键与 LED 环；状态联动（清扫青色、暂停 / 充电琥珀色、回充紫色、完成绿色、故障红色闪烁）
- 开始 / 暂停 / 回充 / 定位、吸力分段控制（静音 / 标准 / 中 / 强劲）、电量环、清扫统计、耗材寿命（主刷 / 边刷 / 滤网 / 传感）与累计数据
- 内嵌实时地图：读取 `map_camera`（如 `camera.xiaomi_cloud_map_extractor`）的 `entity_picture`，每 10 s 自动刷新；宽卡片为左侧控制、右侧地图，窄卡片自动堆叠；点击地图打开摄像头 more-info

```yaml
type: custom:prism-xiaomi-vacuum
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
map_camera: camera.xiaomi_cloud_map_extractor   # 可选，内嵌地图
```

#### 4. prism-ds918 — 群晖 DS918+ 4 盘位 NAS

- 四分之三视角黑色机身，右侧板带散热格栅与竖向压印 Synology Logo；正面 4 个宽热插拔托盘（编号、散热栅格、释放拉手、状态 LED）与右侧控制列（Synology 字标、电源键、STATUS / ALERT / LAN1 / LAN2 灯、型号 DS918+ 与前置蓝色 USB 3.0 口）
- 存储卷使用率大数字 + 进度条（已用 / 总容量）、CPU / 内存 / 系统温度 / 网络四联瓦片、四盘温度徽标、运行时间角标与风扇模式分段控制（静音 / 冷却 / 全速）
- 硬盘状态、告警与温度联动盘位 LED：正常绿、注意琥珀、异常红；点按存储卷、瓦片或硬盘徽标打开 more-info
- 默认实体示例沿用本 HA 实例的 `synology_dsm` 设备 `xjtd`；接入真实 DS918+ 时替换为对应实体即可（`drive_count` 默认 4、最多 4）

```yaml
type: custom:prism-ds918
name: 群晖 DS918+
model: DS918+
volume_used_sensor: sensor.xjtd_volume_1_volume_used
volume_used_space_sensor: sensor.xjtd_volume_1_used_space
volume_total_size_sensor: sensor.xjtd_volume_1_total_size
volume_status_sensor: sensor.xjtd_volume_1_status
cpu_sensor: sensor.xjtd_cpu_utilization_total
memory_sensor: sensor.xjtd_memory_usage_real
temperature_sensor: sensor.xjtd_temperature
uptime_sensor: sensor.xjtd_last_boot
download_sensor: sensor.xjtd_download_throughput
upload_sensor: sensor.xjtd_upload_throughput
fan_mode_entity: select.cun_chu_xjtd_fan_speed_mode
drive_prefix: sensor.xjtd_drive_
drive_alert_prefix: binary_sensor.xjtd_drive_
drive_count: 4
```

#### 5. prism-ztc1 — 斐讯 ZTC1 六位智能排插

- 白色长条排插插画：PHICOMM 字标、Wi‑Fi 指示、POWER 指示灯、3 个 USB 口（其中 1 个 USB 3.0 蓝舌）以及 6 个新国标五孔插座，每个插座上方有药丸开关 + 指示灯，均可直接点按
- 点按插画中的插座或插座瓦片切换对应开关（1.6 s 乐观状态）；长按 600 ms 打开该实体的 more-info；点按功率 / 累计用电 / 运行时间瓦片查看详情
- 顶部状态行（`全部开启`、`x / 6 路开启`、`全部关闭`、`设备离线`）与右上角开启路数徽标（如 `3/6`）
- 6 路插座瓦片默认六色（`#fb923c` / `#34d399` / `#60a5fa` / `#f472b6` / `#a78bfa` / `#2dd4bf`），宽卡片 6 列、窄卡片自动折成 3 列 / 2 列
- 瞬时功率（W）、累计用电（kWh）、运行时间（`98天10小时` 文本）瓦片；总开关可选（ZTC1 通常无总控实体）

```yaml
type: custom:prism-ztc1
name: ZTC1 排插                                 # 可选，默认「斐讯 ZTC1 排插」
outlet_1_entity: switch.ztc1_1_d0bae464105e    # AppleTV
outlet_2_entity: switch.ztc1_2_d0bae464105e    # XBOX
outlet_3_entity: switch.ztc1_3_d0bae464105e    # 当贝
outlet_4_entity: switch.ztc1_4_d0bae464105e    # Podmini
outlet_5_entity: switch.ztc1_5_d0bae464105e    # 空闲5
outlet_6_entity: switch.ztc1_6_d0bae464105e    # 空闲6
power_entity: sensor.ztc1_power_d0bae464105e   # 瞬时功率（W）
energy_entity: sensor.ztc1_spent               # 累计用电（kWh）
runtime_entity: sensor.ztc1_time_d0bae464105e  # 运行时间
```

#### 6. prism-pve — Proxmox VE 节点卡片

- 参考迷你主机 / 软路由产品图绘制：深灰蓝金属机身，顶部散热鳍片 + 凹陷式 7 叶 PWM 风扇（随 `fan_entity` 的真实开关与转速旋转 / 调速 / 停转），左侧散热槽与压印 `PVE` 字标，正面 4 个 2.5G 网口（ETH3–ETH0，链路灯与活动灯闪烁）、DC-12V 电源口、COM 串口与 ALERT / ACT / PWR 状态灯；在线时绿灯点亮，离线时红灯报警并置灰
- 顶部状态行（`节点在线 · PVE 9.3.1` / `节点离线`）、运行中客户机数量徽标与运行时间角标（来自 `uptime_entity` 时间戳，自动换算为天 / 小时）
- 四联资源瓦片：CPU（副标题为 1 分钟负载）、内存（已用 / 总容量 GB）、存储（已用 / 总容量 GB）、CPU 温度（副标题为 NVMe / 硬盘温度），带进度条与阈值变色（CPU ≥ 75% / 90%，内存 ≥ 80% / 92%，存储 ≥ 80% / 90%，温度 ≥ 62°C / 75°C）
- **客户机列表自动发现**：无需逐个配置，扫描 HA 中所有 `binary_sensor.<qemu|lxc>_*_<id>_status`，生成 `VM` / `CT` 徽标行（名称、编号、运行 LED、CPU% / 内存%），运行中的排在前面、已停止的置灰靠后；存在 `button.<base>_start` / `button.<base>_shutdown` 时出现「启动 / 电源」按钮（关机前会弹窗确认），点按整行打开该客户机的 more-info
- **底部独立风扇区**（`fan_entity` / `fan_rpm_entity`）：圆形电源开关 + 无级转速滑块（0–100%，拖动时实时预览百分比与风扇转速动画，松手后调用 `fan.set_percentage` / `fan.turn_off`，1.8 s 乐观状态）+ 实时 RPM 胶囊（点击查看转速历史）；与节点在线状态相互独立，节点离线时仍可控制风扇
- 所有实体均可在可视化编辑器中选择或留空（留空即隐藏 / 置灰对应区域），全部中文界面

```yaml
type: custom:prism-pve
name: PVE 服务器                                  # 可选，默认「PVE 服务器」
node_entity: binary_sensor.node_pve_status
status_entity: sensor.wang_luo_node_pve_status
version_entity: sensor.wang_luo_node_pve_version
uptime_entity: sensor.node_pve_last_boot
cpu_entity: sensor.node_pve_cpu_used
memory_entity: sensor.node_pve_memory_used_percentage
memory_used_entity: sensor.node_pve_memory_used
memory_free_entity: sensor.node_pve_memory_free
disk_entity: sensor.node_pve_disk_used_percentage
disk_used_entity: sensor.node_pve_disk_used
disk_free_entity: sensor.node_pve_disk_free
cpu_temp_entity: sensor.pve_cpu_temp
nvme_temp_entity: sensor.pve_nvme_temp
disk_temp_entity: sensor.disk_pve_lexar_ssd_nm710_1tb_dev_nvme0n1_temperature
load_entity: sensor.wang_luo_node_pve_load_average_1_min
vm_count_entity: sensor.node_pve_virtual_machines_running
ct_count_entity: sensor.node_pve_containers_running
fan_entity: fan.esphome_fan_pwm_fan               # 底部风扇开关 + 转速滑块
fan_rpm_entity: sensor.esphome_fan_pwm_fan_rpm    # 底部 RPM 胶囊
```

> 📚 所有卡片的**完整文档**见 [Custom Components README](custom-components/README.md)

---

## 仪表盘配置

仪表盘配置位于 `dashboard/` 文件夹中，其中包括：

- **`prism-dashboard.yml`** – 完整的仪表盘配置
- **`components/`** – 可复用的 YAML 组件（侧边栏、导航栏等）

### 配置仪表盘

1. 在 Home Assistant 中打开你的仪表盘
2. 进入 **编辑** → **原始配置编辑器**
3. 将 `dashboard/prism-dashboard.yml` 的内容复制进去
4. **重要：** 按你的硬件调整所有实体（见 [Dashboard README](dashboard/README.md)）
5. 保存更改

### 自定义调整

详细信息请参阅：
- **调整实体** – 见 [Dashboard README](dashboard/README.md#customization)
- **使用组件** – 见 [Dashboard README](dashboard/README.md#reusable-components)
- **调整样式** – 见 [Dashboard README](dashboard/README.md#customization)
- **配置自定义卡片** – 见 [Custom Components README](custom-components/README.md)

---

## 支持与反馈

如遇到 Bug、疑问或功能需求：

- **GitHub Issues：** 请使用本仓库的 “Issues” 标签页。  
- 或者：直接联系我（例如通过此处链接的个人主页）。

欢迎随时提供反馈、建议以及你自己的搭建效果截图！

---

## 开发

在 AI 辅助下开发（Cursor AI）

这些卡片通过 AI 辅助协作开发完成。所有功能均已测试，代码仍在积极维护中。

---

## 贡献

非常欢迎贡献：

1. Fork 本仓库。  
2. 创建自己的分支（`feature/...` 或 `fix/...`）。  
3. 进行修改并测试。  
4. 提交 Pull Request 并简要说明改动内容。

---

## 赞助

如果你喜欢 Prism 并希望支持后续开发：

欢迎使用**上方的赞助按钮**。

感谢你的支持！💙

---

## 关键词

`home-assistant`, `dashboard`, `glassmorphism`, `lovelace`, `mushroom-cards`, `yaml`, `smart-home`, `ui-design`, `hacs`, `minimalist`
