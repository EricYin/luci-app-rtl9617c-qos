<div align="center">

# 🪶 luci-app-rtl9617c-qos

**Classic Lightweight Hardware QoS, Silicon Offload, VPN Crypto Engine & DoS Protection LuCI Suite for Realtek RTL9617C (Taurus) (v1)**

[简体中文](README.md) | **English**

[![License: GPL-2.0](https://img.shields.io/badge/License-GPL--2.0-blue.svg)](LICENSE)
[![Target: RTL9617C](https://img.shields.io/badge/Target-RTL9617C%20(Taurus)-brightgreen.svg)](https://github.com/crysister/rtl9617c-packages/blob/main/README_EN.md)
[![Zero Extra Kmod](https://img.shields.io/badge/Footprint-Lightweight%20%2F%20No%20DPI%20Kmod-blueviolet.svg)](#v1-vs-v2-comparison)
[![i18n: EN / 中文](https://img.shields.io/badge/i18n-English%20%7C%20%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-orange.svg)](#live-screenshots)

*Built for users who prefer a minimal, zero-extra-kmod footprint: pure native `nftables` + RTL9617C L2TE/L3TE/L3FE/Crypto hardware controls delivering 0% CPU per-device rate limiting, port shaping, silicon offload, VPN acceleration, and hardware DoS protection.*

</div>

> [!NOTE]
> **Deprecated / Maintenance-Only**: [luci-app-rtl9617c-qos-v2](https://github.com/crysister/luci-app-rtl9617c-qos-v2) now supports pure hardware QoS mode without `kmod-rtl9617c-dpi` by disabling `PACKAGE_luci-app-rtl9617c-qos-v2_WITH_DPI` in `make menuconfig`. New builds should use `luci-app-rtl9617c-qos-v2`; this legacy v1 repository is kept in maintenance-only mode for existing `.config` compatibility.

---

## ✨ Key Highlights

- **🪶 Minimal Footprint (No Extra DPI Kernel Module)**: Runs without loading `kmod-rtl9617c-dpi`, driving hardware QoS cleanly via standard `fw4`, `tc`, and kernel `debugfs` interfaces.
- **⏱️ 32-Device Hardware MAC Rate Limiting & Accounting**: Independent bidirectional IPv4/IPv6 upload & download hardware policers (or zero-overhead stats-only mode with rate = `0`) handled at line rate in ASIC.
- **🚦 Hardware Port Shaper + 8-VoQ ETS Cascade Coexistence**: Configures hardware port shaping (HW TBF) cascaded with 8-queue ETS priority scheduling on `pon0` and `lan1..4`, auto-detecting `/sys/kernel/debug/rtl9617c_te/shaper` at runtime.
- **⚡ Silicon Offload & VPN Control Plane**: Ships Hardware Offload (DMA LSO, `page_pool`, RSS/RFS, EEE, IPTV multicast, L3PE), VPN Hardware Offload (L2TPv2/PPTP ASIC offload + read-only Crypto Engine telemetry), Hardware DoS Protection, and Hardware Traffic Mirroring consoles (active `90500000.crypto` scaling, benchmark, kTLS, and NIST self-test are exclusive to v2).
- **🛡️ Graceful Runtime Capability Detection**: Automatically probes optional kernel extensions at runtime and degrades gracefully across both OpenWrt and ImmortalWrt kernels.

---

## 🖼️ Live Screenshots

> Shared silicon offload and VPN crypto control consoles across v1 and v2:

<table>
  <tr>
    <td width="50%">
      <img src="docs/images/en/qos-offload.png" alt="Hardware Offload Console" width="100%" />
      <p align="center"><sub>Hardware Offload: DMA LSO, page_pool zero-copy RX, 4-queue RSS, IPTV multicast & L3PE</sub></p>
    </td>
    <td width="50%">
      <img src="docs/images/en/qos-vpn.png" alt="VPN Hardware Offload & Crypto Engine" width="100%" />
      <p align="center"><sub>VPN Hardware Offload: L2TPv2/PPTP ASIC offload & Crypto Engine telemetry (active scaling, kTLS & NIST self-test in v2)</sub></p>
    </td>
  </tr>
</table>

---

## ⚖️ v1 vs. v2 Comparison

> `luci-app-rtl9617c-qos` (v1) and `luci-app-rtl9617c-qos-v2` (v2) declare `CONFLICTS` so only one is installed at a time:

| Capability | `luci-app-rtl9617c-qos` (v1) | [`luci-app-rtl9617c-qos-v2`](https://github.com/crysister/luci-app-rtl9617c-qos-v2/blob/main/README_EN.md) (v2 Recommended) |
| :--- | :---: | :---: |
| Per-device MAC hardware policing & accounting (32 hosts) | ✅ | ✅ |
| Port HW TBF shaper + 8-VoQ ETS cascade coexistence | ✅ | ✅ |
| Hardware Offload, VPN Offload, DoS & Traffic Mirroring | ✅ (read-only crypto) | ✅ (full crypto scaling / kTLS / NIST) |
| Minimal footprint without extra DPI kernel module | ✅ | — (bundles `kmod-rtl9617c-dpi`) |
| First-packet L7 DPI (TLS/QUIC SNI, OpenAppFilter, Anti-BT, Elephant) | — | ✅ |
| Per-App / Domain POL2 hardware token bucket rate limiting | — | ✅ |
| Silicon-level POL2 Hardware Behavior Audit (Donut / Sankey / SNI) | — | ✅ |
| Live Conntrack Inspector + RTT Autorate daemon | — | ✅ |

---

## 🚀 Installation & Build

> [!IMPORTANT]
> **Required Main Tree**: To build **OpenWrt**, you **must** use [**lyq1996/rtl9617c-openwrt**](https://github.com/lyq1996/rtl9617c-openwrt) (`refactor` branch). To build **ImmortalWrt**, use [**crysister/rtl9617c-immortalwrt**](https://github.com/crysister/rtl9617c-immortalwrt). Both trees include the RTL9617C SoC kernel drivers and pre-configure `rtl9617c-packages` (vanilla upstream OpenWrt does not yet include the `rtl9617c` target).

```text
src-git rtl9617c https://github.com/crysister/rtl9617c-packages.git
```

```sh
./scripts/feeds update rtl9617c
./scripts/feeds install -a -p rtl9617c
```

Select `LuCI → Applications → luci-app-rtl9617c-qos` in `make menuconfig` (automatically pulls `+tc +kmod-sched-core +kmod-sched-flower +kmod-sched-act-police`; `sch_ets` is built into the RTL9617C kernel).

---

## 🔗 Related Repositories

- 📦 Unified Package Feed: [crysister/rtl9617c-packages](https://github.com/crysister/rtl9617c-packages/blob/main/README_EN.md)
- 🚀 Next-Gen Smart Hardware SQM v2: [crysister/luci-app-rtl9617c-qos-v2](https://github.com/crysister/luci-app-rtl9617c-qos-v2/blob/main/README_EN.md)
- ⚙️ PE Coprocessor Dashboard: [crysister/luci-app-rtl9617c-pe](https://github.com/crysister/luci-app-rtl9617c-pe/blob/main/README_EN.md)

---

## 📄 License

Licensed under the **GNU General Public License v2.0 (GPL-2.0)** — see [LICENSE](LICENSE) for full details.
