<div align="center">

# 🪶 luci-app-rtl9617c-qos

**Realtek RTL9617C (Taurus) 经典轻量版硬件 QoS、芯片卸载、VPN 加密引擎与安全防护 LuCI 面板（v1）**

**简体中文** | [English](README_EN.md)

[![License: GPL-2.0](https://img.shields.io/badge/License-GPL--2.0-blue.svg)](LICENSE)
[![Target: RTL9617C](https://img.shields.io/badge/Target-RTL9617C%20(Taurus)-brightgreen.svg)](https://github.com/crysister/rtl9617c-packages)
[![Zero Extra Kmod](https://img.shields.io/badge/Footprint-Lightweight%20%2F%20No%20DPI%20Kmod-blueviolet.svg)](#v1-与-v2-怎么选)
[![i18n: 中文 / EN](https://img.shields.io/badge/i18n-简体中文%20%7C%20English-orange.svg)](#界面展示)

*面向追求极简零侵入、无需额外七层 DPI 内核模块的玩家：纯基于原生 `nftables` + RTL9617C L2TE/L3TE/L3FE/Crypto 硬件能力，提供稳态 0% CPU 的单设备限速、端口整形、硬件加速、VPN 卸载与 DoS 防护。*

</div>

> [!NOTE]
> **维护态 / 已由 v2 替代**：[luci-app-rtl9617c-qos-v2](https://github.com/crysister/luci-app-rtl9617c-qos-v2) 现已支持在 `make menuconfig` 中关闭 `PACKAGE_luci-app-rtl9617c-qos-v2_WITH_DPI`，以**零额外 DPI 内核模块**的纯硬件 QoS 模式运行（涵盖本仓全部硬件流控功能）。新固件构建建议直接使用 `luci-app-rtl9617c-qos-v2`；本 v1 仓库仅保留给存量旧配置做安全维护，不再新增功能。

---

## ✨ 核心卖点

- **🪶 极简零负担，无额外 DPI 内核模块**：不需要加载 `kmod-rtl9617c-dpi`，直接联动内核 `fw4` / `tc` / `debugfs` 控制芯片硬流控，内存占用极低、规则路径清晰可审计。
- **⏱️ 单设备 MAC 级硬件限速与流量统计**：支持最多 **32 台局域网设备**独立上下行限速或纯统计模式（限速设 0 不占令牌桶槽位），IPv4/IPv6 双向流量全部交由 ASIC 线速计数与限流，主 CPU 零参与。
- **🚦 端口硬件整形与 8-VoQ ETS 级联共存**：支持在 `pon0` / `lan1..4` 配置硬件端口限速（HW TBF）与 8 队列 ETS 优先级调度级联共存，并自动探测内核 `/sys/kernel/debug/rtl9617c_te/shaper` 硬件能力（老内核自动平滑兼容并提示）。
- **⚡ 芯片加速与 VPN 卸载控制面**：内置「硬件加速与芯片卸载」「VPN 硬件加速（L2TPv2/PPTP 卸载与片上 Crypto 状态只读监测）」「硬件网络攻击防护（DoS）」「硬件流量镜像抓包」四大硬件控制台（主动加密引擎调频/压测/kTLS/NIST 自检归属旗舰 v2）。
- **🛡️ 运行期能力自适应**：所有可选内核扩展（L3TE / WRED / L3PE / Crypto / PE 协处理器）均在运行期自动探测，功能按内核能力优雅降级，在 OpenWrt 与 ImmortalWrt 均可稳定运行。

---

## 🖼️ 实机界面展示

> 经典 v1 与旗舰 v2 共享同源设计的硬件卸载与 VPN 加密控制台：

<table>
  <tr>
    <td width="50%">
      <img src="docs/images/qos-offload.png" alt="硬件加速与芯片卸载" width="100%" />
      <p align="center"><sub>硬件加速与芯片卸载：DMA LSO、page_pool 零拷贝、4 队列 RSS、IPTV 组播与 L3PE 隧道</sub></p>
    </td>
    <td width="50%">
      <img src="docs/images/qos-vpn.png" alt="VPN 硬件加速与加密模块" width="100%" />
      <p align="center"><sub>VPN 硬件加速：L2TPv2/PPTP ASIC 卸载与片上加密引擎状态监测（主动调频/kTLS/NIST 自检见 v2）</sub></p>
    </td>
  </tr>
</table>

---

## ⚖️ v1 与 v2 怎么选？

> `luci-app-rtl9617c-qos`（v1）与 `luci-app-rtl9617c-qos-v2`（v2）在包管理器中声明互斥（`CONFLICTS`），请按需二选一：

| 特性维度 | `luci-app-rtl9617c-qos`（本仓库 v1） | [`luci-app-rtl9617c-qos-v2`](https://github.com/crysister/luci-app-rtl9617c-qos-v2)（旗舰 v2） |
| :--- | :---: | :---: |
| 单设备 MAC 硬件限速 & 流量监控（32 设备） | ✅ | ✅ |
| 端口 HW TBF 整形 + 8-VoQ ETS 级联共存 | ✅ | ✅ |
| 硬件加速（DMA LSO / RSS / 组播 / L3PE / VPN 卸载 / DoS / 镜像） | ✅（Crypto 只读） | ✅（含 Crypto 调频 / kTLS / NIST 自检） |
| 无需额外 DPI 内核模块、极简体积 | ✅ | —（包含 `kmod-rtl9617c-dpi`） |
| 首包七层 DPI（TLS/QUIC SNI、OpenAppFilter、反 BT、大象流） | — | ✅ |
| 应用/域名级 POL2 硬件令牌桶限速（如爱优腾/网盘限速） | — | ✅ |
| 芯片级 POL2 硬件行为审计（环形图 / 桑基图 / SNI 日志） | — | ✅ |
| 实时连接透视 + RTT 动态延迟调速（Autorate） | — | ✅ |

---

## 🚀 安装与编译

> [!IMPORTANT]
> **主仓库要求**：编译 **OpenWrt** 请务必使用 [**lyq1996/rtl9617c-openwrt**](https://github.com/lyq1996/rtl9617c-openwrt)（`refactor` 分支），编译 **ImmortalWrt** 请使用 [**crysister/rtl9617c-immortalwrt**](https://github.com/crysister/rtl9617c-immortalwrt)（两者均已内置 RTL9617C 内核驱动与 `rtl9617c-packages` 源；原版上游 OpenWrt 尚未包含 `rtl9617c` 平台）。

```text
src-git rtl9617c https://github.com/crysister/rtl9617c-packages.git
```

```sh
./scripts/feeds update rtl9617c
./scripts/feeds install -a -p rtl9617c
```

在 `make menuconfig` 中勾选 `LuCI → Applications → luci-app-rtl9617c-qos`（自动拉取 `+tc +kmod-sched-core +kmod-sched-flower +kmod-sched-act-police` 及中文语言包，`sch_ets` 已内置于 RTL9617C 内核）。

---

## 🔗 关联仓库

- 📦 统一软件源集合：[crysister/rtl9617c-packages](https://github.com/crysister/rtl9617c-packages)
- 🚀 下一代智能硬件流控 v2（推荐）：[crysister/luci-app-rtl9617c-qos-v2](https://github.com/crysister/luci-app-rtl9617c-qos-v2)
- ⚙️ PE 协处理器看板：[crysister/luci-app-rtl9617c-pe](https://github.com/crysister/luci-app-rtl9617c-pe)

---

## 📄 开源协议

本项目基于 **GNU General Public License v2.0** 协议开源，详见 [LICENSE](LICENSE)。
