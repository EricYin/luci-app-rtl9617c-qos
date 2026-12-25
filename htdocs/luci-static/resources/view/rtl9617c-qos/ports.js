'use strict';
'require view';
'require dom';
'require form';
'require uci';
'require rtl9617c-qos.common as q';
'require rtl9617c-qos.pe_hook as peHook';

var PORT_FRIENDLY_NAMES = {
	'lan1': _('LAN1 Port (2.5G · Primary PC / Downstream Router / Switch)'),
	'lan2': _('LAN2 Port (GbE · PC / Downstream Router / Switch)'),
	'lan3': _('LAN3 Port (GbE · PC / Downstream Router / Switch)'),
	'lan4': _('LAN4 Port (GbE · PC / Downstream Router / Switch)'),
	'pon0': _('PON Optical Port (ISP Fiber WAN Uplink)')
};

function formatShaperRate(info) {
	if (info && info.rate_kbps > 0) {
		if (info.rate_kbps >= 1000000 && info.rate_kbps % 1000000 === 0)
			return (info.rate_kbps / 1000000) + ' Gbps';
		if (info.rate_kbps >= 1000) {
			var mbps = info.rate_kbps / 1000;
			return (info.rate_kbps % 1000 === 0 ? mbps.toFixed(0) : mbps.toFixed(1).replace(/\.0$/, '')) + ' Mbps';
		}
		return info.rate_kbps + ' kbps';
	}
	return (info && info.rate) ? info.rate : '';
}

function formatEgressSummary(p, hwCap) {
	var info = p.egress_info;
	if (info) {
		var swTag = (hwCap === false) ? (' · ' + _('SW fallback (update kernel for HW shaper)')) : '';
		if (info.mode === 'no_tc')
			return _('tc not installed');
		if (info.mode === 'tbf+sp')
			return (hwCap === false)
				? _('Strict priority queueing (8 priority queues) + Shaper %s').format(formatShaperRate(info)) + swTag
				: _('Strict priority queueing (8 priority queues) + HW Shaper %s').format(formatShaperRate(info));
		if (info.mode === 'tbf+ets')
			return (hwCap === false)
				? _('Hybrid priority queueing (top %s strict + remaining WRR) + Shaper %s').format(info.strict || 0, formatShaperRate(info)) + swTag
				: _('Hybrid priority queueing (top %s strict + remaining WRR) + HW Shaper %s').format(info.strict || 0, formatShaperRate(info));
		if (info.mode === 'tbf')
			return _('Port egress shaping %s (burst %s)').format(formatShaperRate(info), info.burst) + swTag;
		if (info.mode === 'sp')
			return _('Strict priority queueing (8 priority queues)');
		if (info.mode === 'ets')
			return _('Hybrid priority queueing (top %s strict + remaining WRR)').format(info.strict || 0);
		if (info.mode === 'ets_bands')
			return _('Multi-queue priority scheduling (%s queues)').format(info.bands);
		return _('Default (unlimited port egress speed)');
	}
	return p.egress_summary ? _(p.egress_summary) : _('Default (unlimited port egress speed)');
}

function formatIngressSummary(p) {
	var info = p.ingress_info;
	if (info) {
		if (info.mode === 'no_tc')
			return _('tc not installed');
		if (info.mode === 'police') {
			return info.in_hw
				? _('Port upload policing %s (burst %s · HW offload active)').format(info.rate, info.burst)
				: _('Port upload policing %s (burst %s)').format(info.rate, info.burst);
		}
		return _('Default (unlimited port upload speed)');
	}
	return p.ingress_summary ? _(p.ingress_summary) : _('Default (unlimited port upload speed)');
}

function renderLivePorts(container, data) {
	var ports = (data && data.ni_ports) || [];
	var hwShaperCap = !(data && data.hw_shaper_cascade === false);
	var teFlow = (data && data.te_flow) || {};
	var wredQueues = teFlow.wred_queues || [];

	var cards = ports.map(function(p) {
		var up = p.carrier && p.operstate === 'up';
		var badge = up
			? q.badge(p.speed ? _('%s Mbps · Connected').format(p.speed) : _('Connected'), 'good')
			: q.badge(_('Unplugged'), '');

		var title = PORT_FRIENDLY_NAMES[p.device] || p.device;

		return q.card(title, badge, [
			E('p', { class: 'rq-note' }, [
				E('strong', {}, [_('To this port (Download / Egress):')]), ' ',
				formatEgressSummary(p, hwShaperCap)
			]),
			E('p', { class: 'rq-note' }, [
				E('strong', {}, [_('From this port (Upload / Ingress):')]), ' ',
				formatIngressSummary(p)
			]),
			(p.eee && p.eee.supported) ? E('p', { class: 'rq-note' }, [
				E('strong', {}, [_('802.3az EEE Power Saving:')]), ' ',
				p.eee.enabled
					? (p.eee.active ? _('Enabled · LPI Active') : _('Enabled (activates when idle)'))
					: _('Disabled (can be enabled in Hardware Offload)')
			]) : null,
			(p.qdisc_raw || p.ingress_raw) ? E('details', { class: 'rq-fold' }, [
				E('summary', {}, [_('View low-level hardware queue details')]),
				E('pre', { class: 'rq-mono' }, [
					(p.qdisc_raw || _('(no egress qdisc info)')) +
					(p.ingress_raw ? ('\n\n' + _('[Ingress Policing Policy]') + '\n' + p.ingress_raw) : '')
				])
			]) : null
		]);
	});

	if (!cards.length) {
		cards.push(q.card(_('Physical Port Status'), q.badge(_('No ports detected'), 'warn'), [
			E('p', { class: 'rq-note' }, [_('No online physical ports found yet.')])
		]));
	}

	var wredHwEn = !!teFlow.wred_hw_en;
	var wredPortActive = !!teFlow.wred_port_active;
	var wredEcnHwEn = !!teFlow.wred_ecn_hw_en;
	var wredActive = wredHwEn && wredPortActive && wredQueues.length > 0;
	var wredBadge = wredActive
		? q.badge(_('HW Active Queue Management On'), 'good')
		: ((wredHwEn || wredQueues.length > 0) ? q.badge(_('Port Not Enabled'), 'warn') : q.badge(_('Default Tail-Drop Mode'), ''));
	var pm = teFlow.te_pm || null;
	var pmText = pm
		? ' · ' + _('HW stats: WRED drop %d / ECN mark %d / Tail drop %d').format(
			(pm.wred_g_drop || 0) + (pm.wred_y_drop || 0),
			pm.ce_mark || 0,
			pm.tail_drop || 0
		)
		: '';

	cards.push(q.card(_('Hardware Queue Anti-Bufferbloat (WRED)'),
		wredBadge,
		[
			E('div', { class: 'rq-kpi' }, [
				wredActive
					? _('%d queues active · ECN %s').format(wredQueues.length, wredEcnHwEn ? _('On') : _('Off'))
					: (wredQueues.length > 0 ? _('%d queues bound (globally off)').format(wredQueues.length) : _('Not enabled'))
			]),
			E('p', { class: 'rq-note' }, [
				_('Global ctrl: %s%s. Under full download load, the ASIC proactively drops packets or marks ECN by probability as queues build up, preventing slow browsing and gaming ping spikes.').format(
					teFlow.l3_glb_ctrl || _('unknown'),
					pmText
				)
			])
		]));

	var guideLines = [
		_('1. Configure scheduling and hardware port shaping on physical Ethernet ports (LAN1–LAN4) and the PON optical port (pon0). Hardware port shaping now coexists with 8-VoQ ETS/SP without breaking L3FE hardware flow offload.'),
		_('2. Recommended for Ethernet WAN: When an upstream ONT in bridge mode connects to an Ethernet WAN port (lan1–lan4), enable the egress hardware port shaper and set it to 90%–95% of your contracted bandwidth to pull the bottleneck back into the local 8-VoQ hardware queues.'),
		_('3. Direct PON optical WAN (pon0): Upstream is already co-scheduled by OLT DBA grants and the on-chip PUC 8-VoQ queues, so keep the hardware port shaper at 0 (unlimited) in normal use; only enable if measured ISP burst buffering causes jitter, or on LAN ports to actively cap downstream bufferbloat.'),
		_('4. Enabling "Hardware Queue Anti-Bufferbloat (WRED)" below is recommended to reduce queueing delay under saturation. (Note: NIC TX offload and IPTV multicast offload switches are in Network → Hardware Offload.)')
	];
	if (!hwShaperCap) {
		guideLines.unshift(_('Note (Legacy Kernel Detected): Current kernel does not expose /sys/kernel/debug/rtl9617c_te/shaper. Single-qdisc 8-VoQ ETS/SP continues working normally in hardware; hardware port shaper + 8-VoQ cascade offload requires updating the kernel driver.'));
	}

	dom.content(container, [
		q.guideCard(_('How to Use (Per-Port Shaping & Anti-Lag Queueing)'), guideLines),
		E('div', { class: 'rq-grid' }, cards)
	]);
}

return view.extend({
	load: function() {
		return Promise.all([
			uci.load('rtl9617c_qos'),
			q.callStatus().catch(function() { return null; }),
			peHook.callStatus(),
			q.ensureCss()
		]);
	},

	render: function(loaded) {
		var initStatus = loaded && loaded[1];
		var initPe = loaded && loaded[2];
		var initial = initStatus || {};
		var niPorts = initial.ni_ports || [];
		var liveMount = E('div');

		var m = new form.Map('rtl9617c_qos', null, null);

		var sg = m.section(form.NamedSection, 'global', 'global', _('Hardware Queue Anti-Bufferbloat (Low Latency Under Load)'));
		sg.anonymous = true;
		sg.addremove = false;

		var go;
		go = sg.option(form.Flag, 'wred_enabled', _('Enable Hardware Anti-Bufferbloat (WRED Active Queue Management)'),
			_('When enabled, the L3TE WRED engine keeps high-priority queues lossless (VoQ 5–7) while probabilistically dropping or ECN-marking mid/low-priority queues early, sharply reducing queueing latency under full download load.'));
		go.default = '0';
		go.rmempty = false;

		go = sg.option(form.Value, 'wred_profile', _('WRED Congestion Curve Profile'),
			_('Select or enter a hardware WRED curve profile ID (built-in: 1=Gentle, 2=Balanced, 3=Aggressive Low-Latency; advanced: 1–31).'));
		go.depends('wred_enabled', '1');
		go.datatype = 'range(1,31)';
		go.default = '1';
		go.value('1', _('1 (Gentle · intervenes past half queue, prioritizes throughput & compatibility)'));
		go.value('2', _('2 (Balanced · throttles earlier, balances low latency & throughput)'));
		go.value('3', _('3 (Aggressive Low-Latency · earliest intervention to prevent ping spikes)'));

		go = sg.option(form.Flag, 'wred_ecn', _('Enable ECN Marking (instead of packet drops)'),
			_('When enabled, the ASIC marks ECN congestion bits in IP headers as queues grow so ECN-capable hosts slow down smoothly with fewer retransmissions (applies to ECN-capable traffic only).'));
		go.depends('wred_enabled', '1');
		go.default = '0';
		go.rmempty = false;

		var s = m.section(form.GridSection, 'port', _('Per-Port Shaping & Priority Queueing Policies'),
			_('Click "Add" to configure 8-VoQ priority queueing and optional coexisting hardware port egress shaping on physical Ethernet ports (lan1–lan4) or PON optical port (pon0). Recommended mainly when using an Ethernet port as WAN (90%–95% of contracted speed); keep 0 for direct PON WAN in normal use.'));
		s.addremove = true;
		s.anonymous = true;
		s.sortable = false;
		s.nodescriptions = true;

		s.tab('egress', _('Port Download Shaping & Queueing (Router → Port)'));
		s.tab('ingress', _('Port Upload Policing (Port → Router)'));

		var o;

		o = s.taboption('egress', form.Flag, 'enabled', _('Enable'));
		o.default = '1';
		o.rmempty = false;
		o.forcewrite = true;
		o.editable = true;

		o = s.taboption('egress', form.Value, 'device', _('Target Physical Port'));
		o.rmempty = false;
		o.placeholder = 'lan1';
		niPorts.forEach(function(p) {
			if (p && p.device) {
				var friendly = PORT_FRIENDLY_NAMES[p.device] || p.device;
				o.value(p.device, friendly + ' ' + (p.operstate === 'up' ? _('[Connected]') : _('[Unplugged]')));
			}
		});
		['lan1', 'lan2', 'lan3', 'lan4', 'pon0'].forEach(function(d) {
			o.value(d, PORT_FRIENDLY_NAMES[d] || d);
		});
		o.validate = function(section_id, val) {
			if (!val || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,14}$/.test(val))
				return _('Please enter a valid physical interface name (e.g., lan1)');
			var dup = false;
			uci.sections('rtl9617c_qos', 'port', function(sec) {
				if (sec['.name'] !== section_id && sec.device === val)
					dup = true;
			});
			if (dup)
				return _('A configuration rule already exists for this port; please edit the existing rule');
			return true;
		};

		o = s.taboption('egress', form.ListValue, 'egress_mode', _('8-VoQ Priority Queueing Mode'));
		o.default = 'none';
		o.rmempty = false;
		o.forcewrite = true;
		o.value('none', _('None (FIFO / No 8-VoQ scheduling)'));
		o.value('sp', _('Strict Priority Queueing (CoS 7 → 0 strict priority; great for gaming/voice)'));
		o.value('ets', _('Hybrid Priority Queueing (top queues strict, remaining queues share bandwidth by weight)'));
		o.cfgvalue = function(section_id) {
			var v = uci.get('rtl9617c_qos', section_id, 'egress_mode');
			if (v === 'tbf')
				return 'none';
			return v || 'none';
		};

		o = s.taboption('egress', form.Value, 'shaper_kbps', _('Hardware Port Egress Shaper (kbps)'),
			_('0 = Unlimited (default). Coexists with 8-VoQ ETS/SP without breaking L3FE hardware offload. Recommended when using an Ethernet port as WAN (90%–95% of contracted bandwidth); keep 0 for direct PON WAN unless ISP burst buffering causes jitter.'));
		o.datatype = 'range(0,32767999)';
		o.default = '0';
		o.rmempty = false;
		o.forcewrite = true;
		o.placeholder = '0 (= Unlimited)';
		o.value('0', _('0 (Unlimited · default)'));
		o.value('50000', _('50000 (~50 Mbps)'));
		o.value('100000', _('100000 (~100 Mbps)'));
		o.value('200000', _('200000 (~200 Mbps)'));
		o.value('500000', _('500000 (~500 Mbps)'));
		o.value('950000', _('950000 (~950 Mbps · 1G WAN 95%)'));
		o.cfgvalue = function(section_id) {
			var v = uci.get('rtl9617c_qos', section_id, 'shaper_kbps');
			return (v != null && String(v).trim() !== '') ? String(v) : '0';
		};

		o = s.taboption('egress', form.Value, 'shaper_burst', _('Shaper Burst Buffer (Bytes)'),
			_('Token bucket burst buffer (default 65536, min 16384 for TSO/GSO safety). Applied only when Hardware Port Egress Shaper > 0.'));
		o.datatype = 'range(16384,1048320)';
		o.default = '65536';
		o.rmempty = false;
		o.placeholder = _('Default 65536 (64 KB)');
		o.modalonly = true;

		o = s.taboption('egress', form.ListValue, 'strict_bands', _('Strict High-Priority Queues (Allocated Down From CoS 7)'));
		o.depends('egress_mode', 'ets');
		o.default = '2';
		o.rmempty = false;
		o.forcewrite = true;
		for (var b = 0; b <= 8; b++) {
			o.value(String(b), b === 0
				? _('0 (all 8 priority levels share bandwidth by weight)')
				: (b === 8
					? _('8 (all 8 priority levels use strict priority)')
					: _('Top %d priority queues (CoS 7 → %d) strict, CoS %d → 0 WRR').format(b, 8 - b, 7 - b)));
		}

		for (var qIdx = 7; qIdx >= 0; qIdx--) {
			var qo = s.taboption('egress', form.Value, 'voq' + qIdx + '_quantum',
				_('Priority Level %d Weight (Bytes · WRR queues only)').format(qIdx));
			qo.depends('egress_mode', 'ets');
			qo.datatype = 'range(256,1048576)';
			qo.default = '1500';
			qo.placeholder = '1500';
			qo.modalonly = true;
		}

		o = s.taboption('ingress', form.Flag, 'ingress_enable', _('Enable Whole-Port Upload Policing'));
		o.default = '0';
		o.rmempty = false;

		o = s.taboption('ingress', form.Value, 'ingress_cir_kbps', _('Sustained Upload Limit (kbps)'));
		o.depends('ingress_enable', '1');
		o.datatype = 'range(1,32767999)';
		o.default = '100000';
		o.placeholder = '100000 (= 100 Mbps)';
		o.value('20000', _('20000 (~20 Mbps)'));
		o.value('50000', _('50000 (~50 Mbps)'));
		o.value('100000', _('100000 (~100 Mbps)'));
		o.value('300000', _('300000 (~300 Mbps)'));
		o.value('500000', _('500000 (~500 Mbps)'));
		o.value('1000000', _('1000000 (~1000 Mbps)'));

		o = s.taboption('ingress', form.Value, 'ingress_pir_kbps', _('Peak Burst Upload Speed (kbps)'));
		o.depends('ingress_enable', '1');
		o.datatype = 'range(1,32767999)';
		o.placeholder = _('Leave blank to match sustained upload limit');
		o.rmempty = true;
		o.modalonly = true;

		o = s.taboption('ingress', form.Value, 'ingress_burst', _('Upload Burst Buffer (Bytes)'));
		o.depends('ingress_enable', '1');
		o.datatype = 'range(4096,1048320)';
		o.default = '65536';
		o.placeholder = _('Default 65536 (64 KB)');
		o.modalonly = true;

		if (initStatus)
			renderLivePorts(liveMount, initStatus);

		return m.render().then(function(formNode) {
			var peMount = E('div');
			var refreshPe = peHook.mount(peMount, [ 'fq_codel' ], _('PE Coprocessor Fair Queueing Offload (Non-Exclusive)'), false, initPe);
			var combinedLive = E('div', {}, [ liveMount, peMount ]);
			return q.setupLivePage(
				_('Physical Port Bandwidth Shaping & Priority Queueing'),
				_('Configure whole-port download/upload caps, 8-level ASIC hardware priority queueing on LAN1–LAN4 & PON0, and hardware queue anti-bufferbloat (WRED).'),
				combinedLive,
				function(next) {
					renderLivePorts(liveMount, next);
					refreshPe();
				},
				formNode,
				{
					skipInitialFetch: !!initStatus,
					initialData: initStatus
				}
			);
		});
	}
});
