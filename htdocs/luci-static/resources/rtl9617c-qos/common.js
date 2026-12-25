'use strict';
'require baseclass';
'require poll';
'require rpc';
'require ui';

var callStatusRpc = rpc.declare({
	object: 'luci.rtl9617c-qos',
	method: 'status',
	expect: { '': {} },
	reject: true
});

var callClearHostMibRpc = rpc.declare({
	object: 'luci.rtl9617c-qos',
	method: 'clear_host_mib',
	params: ['mac'],
	expect: { '': {} },
	reject: true
});

var callClearDosFloodRpc = rpc.declare({
	object: 'luci.rtl9617c-qos',
	method: 'clear_dos_flood',
	params: ['scope'],
	expect: { '': {} },
	reject: true
});

var callApplyRpc = rpc.declare({
	object: 'luci.rtl9617c-qos',
	method: 'apply',
	expect: { '': {} },
	reject: true
});

var callApplyPresetRpc = rpc.declare({
	object: 'luci.rtl9617c-qos',
	method: 'apply_preset',
	params: ['preset'],
	expect: { '': {} },
	reject: true
});

var callAppCatalogRpc = rpc.declare({
	object: 'luci.rtl9617c-qos',
	method: 'app_catalog',
	expect: { '': {} },
	reject: false
});

var callAppCatalogFullRpc = rpc.declare({
	object: 'luci.rtl9617c-qos',
	method: 'app_catalog_full',
	expect: { '': {} },
	reject: true
});

var callAppCatalogSaveAppRpc = rpc.declare({
	object: 'luci.rtl9617c-qos',
	method: 'app_catalog_save_app',
	params: ['id', 'orig_id', 'name', 'cat', 'domains', 'tcp', 'udp'],
	expect: { '': {} },
	reject: true
});

var callAppCatalogDeleteAppRpc = rpc.declare({
	object: 'luci.rtl9617c-qos',
	method: 'app_catalog_delete_app',
	params: ['id'],
	expect: { '': {} },
	reject: true
});

var callAppCatalogImportRpc = rpc.declare({
	object: 'luci.rtl9617c-qos',
	method: 'app_catalog_import',
	params: ['format', 'mode', 'payload', 'default_cat', 'target_app_id', 'target_app_name'],
	expect: { '': {} },
	reject: true
});

var callAppCatalogResetRpc = rpc.declare({
	object: 'luci.rtl9617c-qos',
	method: 'app_catalog_reset',
	expect: { '': {} },
	reject: true
});

var callHostHintsRpc = rpc.declare({
	object: 'luci-rpc',
	method: 'getHostHints',
	expect: { '': {} },
	reject: false
});

var _cssReadyPromise = null;
function ensureCss() {
	var id = 'rtl9617c-qos-css';
	var existing = document.getElementById(id);
	if (existing)
		return _cssReadyPromise || Promise.resolve();
	var link = E('link', {
		id: id,
		rel: 'stylesheet',
		href: L.resource('rtl9617c-qos/common.css') + '?v=20261208a'
	});
	_cssReadyPromise = new Promise(function(resolve) {
		var done = false;
		function finish() {
			if (done) return;
			done = true;
			resolve();
		}
		link.addEventListener('load', finish);
		link.addEventListener('error', finish);
		if (typeof window !== 'undefined' && window.setTimeout)
			window.setTimeout(finish, 1200);
	});
	document.head.appendChild(link);
	return _cssReadyPromise;
}

function badge(text, tone) {
	return E('span', { class: 'rq-badge ' + (tone ? 'rq-' + tone : '') }, [text]);
}

function card(title, badgeNode, body, extraClass) {
	return E('section', { class: 'rq-card' + (extraClass ? ' ' + extraClass : '') }, [
		E('div', { class: 'rq-card-head' }, [
			E('h3', {}, [title]),
			badgeNode || E('span')
		]),
		E('div', { class: 'rq-card-body' }, body)
	]);
}

function meterBar(used, total, noAlert) {
	var u = Number(used || 0);
	var t = Math.max(1, Number(total || 1));
	var pct = Math.min(100, Math.round((u / t) * 100));
	var cls = 'rq-meter' + (noAlert ? '' : (pct >= 90 ? ' is-danger' : pct >= 70 ? ' is-warn' : ''));
	return E('div', { class: cls, title: u + ' / ' + t }, [
		E('span', { style: 'width:' + pct + '%' })
	]);
}

function activeFlowSummary(count, total, note) {
	var c = Number(count || 0);
	var t = Number(total || 0);
	var pct = t > 0 ? Math.min(100, Math.round((c / t) * 100)) : 0;
	return [
		E('div', { class: 'rq-kpi' }, [
			_('%d active flows (%d%%)').format(c, pct)
		]),
		meterBar(c, Math.max(1, t), true),
		E('p', { class: 'rq-note' }, [note])
	];
}

function formatBytes(v) {
	if (v == null || !isFinite(Number(v)))
		return '—';
	var n = Number(v);
	var units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
	var i = 0;
	while (n >= 1024 && i < units.length - 1) {
		n /= 1024;
		i++;
	}
	return n.toFixed(i ? 2 : 0) + ' ' + units[i];
}

function formatBps(bps) {
	if (bps == null || !isFinite(Number(bps)) || bps < 0)
		return '—';
	var n = Number(bps);
	if (n === 0)
		return '0 bps';
	var units = ['bps', 'Kbps', 'Mbps', 'Gbps'];
	var i = 0;
	while (n >= 1000 && i < units.length - 1) {
		n /= 1000;
		i++;
	}
	return n.toFixed(i ? 2 : 0) + ' ' + units[i];
}

function formatKbpsLimit(kbps) {
	var n = Number(kbps || 0);
	if (!isFinite(n) || n <= 0)
		return _('Unlimited (stats only)');
	if (n >= 1000000)
		return (n / 1000000).toFixed(2).replace(/\.00$/, '') + ' Gbps (' + n + ' kbps)';
	if (n >= 1000)
		return (n / 1000).toFixed(1).replace(/\.0$/, '') + ' Mbps (' + n + ' kbps)';
	return n + ' kbps';
}

function guideCard(title, tips) {
	return card(title || _('User Guide'), badge(_('Guide'), 'muted'), [
		E('ul', { class: 'rq-note', style: 'margin:0;padding-left:18px;line-height:1.8' },
			(tips || []).map(function(t) { return E('li', {}, [t]); }))
	]);
}

function validUnicastMac(val) {
	if (val == null || val === '')
		return _('Please enter a MAC address');
	var s = String(val).trim().toLowerCase();
	if (!/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/.test(s))
		return _('MAC address must be in xx:xx:xx:xx:xx:xx format');
	if (s === '00:00:00:00:00:00' || s === 'ff:ff:ff:ff:ff:ff')
		return _('All-zero or broadcast MAC address is not allowed');
	var first = parseInt(s.slice(0, 2), 16);
	if (first & 1)
		return _('Multicast MAC address is not allowed (LSB of first byte must be 0)');
	return true;
}

function normalizeHints(raw) {
	var out = {};
	raw = raw || {};
	Object.keys(raw).forEach(function(mac) {
		var item = raw[mac] || {};
		var norm = String(mac).toLowerCase();
		var ips = L.toArray(item.ipaddrs || item.ipv4).concat(L.toArray(item.ip6addrs || item.ipv6));
		out[norm] = {
			name: item.name || '',
			ips: ips,
			label: norm + (item.name ? (' (' + item.name + (ips.length ? ' · ' + ips[0] : '') + ')') :
				(ips.length ? (' (' + ips[0] + ')') : ''))
		};
	});
	return out;
}

var SOC_STORAGE_KEY = 'rq_v1_soc_name_v1';
var cachedSocName = null;

function getSocName() {
	if (cachedSocName)
		return cachedSocName;
	try {
		var saved = window.sessionStorage.getItem(SOC_STORAGE_KEY);
		if (saved) {
			cachedSocName = saved;
			return cachedSocName;
		}
	} catch (e) {}
	return 'RTL9617C';
}

function setSocName(soc) {
	if (!soc || typeof soc !== 'string')
		return getSocName();
	var clean = soc.trim();
	if (!clean || clean === 'unknown')
		return getSocName();
	cachedSocName = clean;
	try { window.sessionStorage.setItem(SOC_STORAGE_KEY, clean); } catch (e) {}
	return clean;
}

function setupLivePage(title, subtitle, liveMount, onData, formNode, opts) {
	ensureCss();
	opts = opts || {};
	var updatedEl = E('span', { class: 'rq-updated' }, [_('Loading…')]);
	var paused = false;
	var prevState = opts.initialData || null;
	var initSocOpt = opts.initialSoc || (opts.initialData && opts.initialData.soc);
	if (initSocOpt)
		setSocName(initSocOpt);
	var initSoc = getSocName();
	var eyebrowEl = E('p', { class: 'rq-eyebrow' }, [
		_('%s Hardware Smart QoS & Rate Limiting · Full ASIC Offload with Zero CPU Overhead').format(initSoc)
	]);
	var subtitleEl = E('p', { class: 'rq-note' }, [
		typeof subtitle === 'function' ? subtitle(initSoc) : subtitle
	]);

	function syncSocHeader(soc) {
		var resolved = setSocName(soc);
		eyebrowEl.textContent = _('%s Hardware Smart QoS & Rate Limiting · Full ASIC Offload with Zero CPU Overhead').format(resolved);
		if (typeof subtitle === 'function')
			subtitleEl.textContent = subtitle(resolved);
	}

	function refresh() {
		return callStatusRpc().then(function(next) {
			if (next && next.soc)
				syncSocHeader(next.soc);
			var t = new Date();
			updatedEl.textContent = _('Updated at %s').format(t.toTimeString().slice(0, 8));
			onData(next, prevState);
			prevState = next;
		}).catch(function(err) {
			updatedEl.textContent = _('Read failed: %s').format(err && err.message ? err.message : err);
		});
	}

	var toggleBtn = E('button', {
		type: 'button',
		class: 'btn cbi-button',
		click: function() {
			paused = !paused;
			toggleBtn.textContent = paused ? _('Resume refresh') : _('Pause refresh');
			if (paused)
				poll.stop();
			else {
				poll.start();
				refresh();
			}
		}
	}, [_('Pause refresh')]);

	var applyBtn = E('button', {
		type: 'button',
		class: 'btn cbi-button cbi-button-apply',
		click: function() {
			applyBtn.disabled = true;
			callApplyRpc().then(function(res) {
				applyBtn.disabled = false;
				if (!res || !res.ok)
					ui.addNotification(null, E('p', {}, [_('Applying QoS configuration returned error code: %s').format(String(res ? res.code : 'unknown'))]), 'warning');
				return refresh();
			}).catch(function(err) {
				applyBtn.disabled = false;
				ui.addNotification(null, E('p', {}, [_('Apply failed: %s').format(err.message || String(err))]), 'error');
			});
		}
	}, [_('Apply Rules Now')]);

	poll.add(refresh, 3);
	if (opts.skipInitialFetch) {
		var t0 = new Date();
		updatedEl.textContent = _('Updated at %s').format(t0.toTimeString().slice(0, 8));
	} else {
		refresh();
	}

	return E('div', { class: 'rtlqos' }, [
		E('div', { class: 'rq-header' }, [
			E('div', {}, [
				eyebrowEl,
				E('h2', {}, [title]),
				subtitleEl
			]),
			E('div', { class: 'rq-controls' }, [
				updatedEl,
				toggleBtn,
				L.hasViewPermission() ? applyBtn : null
			])
		]),
		liveMount,
		E('div', { class: 'rq-form' }, [formNode])
	]);
}

return baseclass.extend({
	callStatus: callStatusRpc,
	callClearHostMib: callClearHostMibRpc,
	callClearDosFlood: callClearDosFloodRpc,
	callApply: callApplyRpc,
	callApplyPreset: callApplyPresetRpc,
	callAppCatalog: callAppCatalogRpc,
	callAppCatalogFull: callAppCatalogFullRpc,
	callAppCatalogSaveApp: callAppCatalogSaveAppRpc,
	callAppCatalogDeleteApp: callAppCatalogDeleteAppRpc,
	callAppCatalogImport: callAppCatalogImportRpc,
	callAppCatalogReset: callAppCatalogResetRpc,
	callHostHints: callHostHintsRpc,
	ensureCss: ensureCss,
	badge: badge,
	card: card,
	guideCard: guideCard,
	meterBar: meterBar,
	activeFlowSummary: activeFlowSummary,
	formatBytes: formatBytes,
	formatBps: formatBps,
	formatKbpsLimit: formatKbpsLimit,
	validUnicastMac: validUnicastMac,
	normalizeHints: normalizeHints,
	getSocName: getSocName,
	setSocName: setSocName,
	setupLivePage: setupLivePage
});
