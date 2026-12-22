include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-rtl9617c-qos
PKG_VERSION:=0.1.0
PKG_RELEASE:=18
PKG_LICENSE:=GPL-2.0-or-later
PKG_BUILD_DEPENDS:=luci-base/host

include $(INCLUDE_DIR)/package.mk

define Package/luci-app-rtl9617c-qos
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=3. Applications
  TITLE:=Realtek Taurus (RTL9617C/9615C/9607DM) hardware QoS & Host Policing UI (Legacy v1 - Deprecated)
  PKGARCH:=all
  CONFLICTS:=luci-app-rtl9617c-qos-v2
  DEPENDS:=@(TARGET_taurus||TARGET_rtl9617c) +luci-base +tc +kmod-sched-core +kmod-sched-flower +kmod-sched-act-police +rpcd-mod-ucode +ucode-mod-fs +ucode-mod-uci
  URL:=https://github.com/crysister/luci-app-rtl9617c-qos
endef

define Package/luci-app-rtl9617c-qos/description
  [Deprecated / Maintenance-Only] Legacy v1 Web UI and UCI control service for
  Realtek Taurus (RTL9617C/9615C/9607DM) Host Policing, L2TE/8-VoQ port shaping, flowtable CoS priority rules,
  and L3TE/DoS telemetry. Superseded by luci-app-rtl9617c-qos-v2, which supports
  pure hardware QoS mode without kmod-rtl9617c-dpi when
  CONFIG_PACKAGE_luci-app-rtl9617c-qos-v2_WITH_DPI is disabled.
endef

define Package/luci-app-rtl9617c-qos/conffiles
/etc/config/rtl9617c_qos
/etc/rtl9617c-qos/app_signatures.json
endef

define Package/luci-i18n-rtl9617c-qos-zh-cn
  SECTION:=luci
  CATEGORY:=LuCI
  TITLE:=luci-app-rtl9617c-qos - zh-cn translation
  HIDDEN:=1
  DEFAULT:=LUCI_LANG_zh_Hans||(ALL&&m)
  DEPENDS:=luci-app-rtl9617c-qos
  PKGARCH:=all
endef

define Package/luci-i18n-rtl9617c-qos-zh-cn/description
  Translation for luci-app-rtl9617c-qos - 简体中文 (Simplified Chinese)
endef

define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)/htdocs $(PKG_BUILD_DIR)/root
	$(CP) ./htdocs/. $(PKG_BUILD_DIR)/htdocs/
	$(CP) ./root/. $(PKG_BUILD_DIR)/root/
endef

define Build/Compile
endef

define Package/luci-app-rtl9617c-qos/install
	$(INSTALL_DIR) $(1)/www
	cp -pR $(PKG_BUILD_DIR)/htdocs/* $(1)/www/
	$(INSTALL_DIR) $(1)/
	cp -pR $(PKG_BUILD_DIR)/root/* $(1)/
	$(INSTALL_DIR) $(1)/usr/libexec
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/root/usr/libexec/rtl9617c-qos-apply $(1)/usr/libexec/rtl9617c-qos-apply
	chmod 0755 $(1)/usr/share/rpcd/ucode/luci.rtl9617c-qos \
		   $(1)/etc/init.d/rtl9617c-qos \
		   $(1)/etc/hotplug.d/iface/90-rtl9617c-qos \
		   $(1)/etc/uci-defaults/96-rtl9617c-qos-perms
endef

define Package/luci-i18n-rtl9617c-qos-zh-cn/install
	$(INSTALL_DIR) $(1)/etc/uci-defaults
	echo "uci set luci.languages.zh_cn='简体中文 (Simplified Chinese)'; uci commit luci" \
		> $(1)/etc/uci-defaults/luci-i18n-rtl9617c-qos-zh-cn
	$(INSTALL_DIR) $(1)/usr/lib/lua/luci/i18n
	$(STAGING_DIR_HOSTPKG)/bin/po2lmo ./po/zh_Hans/rtl9617c-qos.po \
		$(1)/usr/lib/lua/luci/i18n/rtl9617c-qos.zh-cn.lmo
endef

define Package/luci-app-rtl9617c-qos/postinst
#!/bin/sh
if [ -z "$${IPKG_INSTROOT}" ]; then
	for f in /usr/share/rpcd/ucode/luci.rtl9617c-qos \
		 /usr/libexec/rtl9617c-qos-apply \
		 /etc/init.d/rtl9617c-qos; do
		[ -f "$$f" ] && chmod 0755 "$$f"
	done
	[ -f /usr/share/ucode/rtl9617c/qos.uc ] && chmod 0644 /usr/share/ucode/rtl9617c/qos.uc
	[ -f /usr/share/rtl9617c/app_signatures.json ] && chmod 0644 /usr/share/rtl9617c/app_signatures.json
	rm -f /tmp/luci-indexcache.*
	rm -rf /tmp/luci-modulecache/
	/etc/init.d/rpcd reload 2>/dev/null || true
	/etc/init.d/rtl9617c-qos enable 2>/dev/null || true
	/etc/init.d/rtl9617c-qos reload 2>/dev/null || true
fi
exit 0
endef

define Package/luci-app-rtl9617c-qos/prerm
#!/bin/sh
if [ -z "$${IPKG_INSTROOT}" ] && [ "$${PKG_UPGRADE}" != 1 ]; then
	/etc/init.d/rtl9617c-qos stop 2>/dev/null || true
	rm -f /etc/nftables.d/90-rtl9617c-qos.nft
	/etc/init.d/firewall reload 2>/dev/null || true
fi
exit 0
endef

$(eval $(call BuildPackage,luci-app-rtl9617c-qos))
$(eval $(call BuildPackage,luci-i18n-rtl9617c-qos-zh-cn))
