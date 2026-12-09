/**
 * Goldleaf Jewellery ERP — 2-Way Consented Live Support / Counter Voice Call (WebRTC over Supabase Realtime)
 * Strictly transparent & bidirectional:
 * - Caller sends an explicit call invite; receiver ALWAYS sees an unmistakable Incoming Call Ring modal with Accept / Decline.
 * - Microphone is ONLY opened AFTER explicit click (Start Call / Accept Call), with a live timer, Mute toggle, and instant End Call.
 * - Never auto-answers or captures background audio without explicit real-time consent.
 */
(function () {
  'use strict';
  if (window.__glVoiceCallLoaded) return;
  window.__glVoiceCallLoaded = true;

  const PREF_KEY = 'gl_voice_call_pref_v1';
  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];

  const myPeerId = 'peer-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36);
  let activeChannel = null;
  let activeChannelShopId = '';
  let pc = null;
  let localStream = null;
  let remoteAudioEl = null;
  let callState = 'idle'; // idle | calling | ringing | live
  let currentCallId = '';
  let currentTargetShopId = '';
  let currentRemoteLabel = '';
  let pendingOffer = null;
  let pendingFromPeer = '';
  let muted = false;
  let callTimerId = null;
  let callStartedAt = 0;
  let maxCallSeconds = 300; // Default 5 min auto-end limit (0 = Manual End)
  let ringToneTimer = null;
  let isDemoPreview = false;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  function prefScopeKey() {
    const sid = currentShopId() || 'default';
    return PREF_KEY + ':' + sid;
  }
  function getPref() {
    try {
      const scoped = localStorage.getItem(prefScopeKey());
      const r = JSON.parse(scoped !== null ? scoped : (localStorage.getItem(PREF_KEY) || '{}')) || {};
      return {
        allowIncoming: r.allowIncoming !== false,
        defaultDurationSec: [0, 60, 300, 900, 1800, 3600].includes(Number(r.defaultDurationSec)) ? Number(r.defaultDurationSec) : 300
      };
    } catch (_) {
      return { allowIncoming: true, defaultDurationSec: 300 };
    }
  }
  function setPref(patch) {
    const next = Object.assign(getPref(), patch || {});
    try { localStorage.setItem(prefScopeKey(), JSON.stringify(next)); } catch (_) {}
    if (next.allowIncoming) ensureShopChannelBound();
    return next;
  }

  function playRingChime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      [659.25, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t0 = ctx.currentTime + i * 0.16;
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.18, t0 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.3);
      });
    } catch (_) {}
  }

  function stopRingTone() {
    if (ringToneTimer) { clearInterval(ringToneTimer); ringToneTimer = null; }
  }
  function startRingTone() {
    stopRingTone();
    playRingChime();
    ringToneTimer = setInterval(playRingChime, 2200);
  }

  function getSupaClient() {
    try {
      if (typeof client !== 'undefined' && client && typeof client.channel === 'function') return client;
      if (window.client && typeof window.client.channel === 'function') return window.client;
    } catch (_) {}
    return null;
  }

  function currentShopId() {
    try {
      return String((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || window.goldleafContext?.shop_id || '');
    } catch (_) { return ''; }
  }

  function currentUserLabel() {
    try {
      const ctx = (typeof goldleafContext !== 'undefined' && goldleafContext) || window.goldleafContext || {};
      if (ctx.is_super_admin) return 'Super Admin Support';
      return ctx.shop_name || ctx.email || 'Shop Counter';
    } catch (_) { return 'Goldleaf User'; }
  }

  function bindChannelForShop(shopId) {
    const supa = getSupaClient();
    const sid = String(shopId || '').trim();
    if (!supa || !sid) return null;
    if (activeChannel && activeChannelShopId === sid) return activeChannel;
    if (activeChannel) {
      try { supa.removeChannel(activeChannel); } catch (_) {}
      activeChannel = null;
      activeChannelShopId = '';
    }
    const ch = supa.channel('gl-voice-' + sid, { config: { broadcast: { self: false } } });
    ch.on('broadcast', { event: 'gl-voice-signal' }, ({ payload }) => handleSignal(payload));
    ch.subscribe((status) => {
      if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        if (activeChannel === ch) { try { supa.removeChannel(ch); } catch (_) {} activeChannel = null; activeChannelShopId = ''; }
      }
    });
    activeChannel = ch;
    activeChannelShopId = sid;
    return ch;
  }

  function ensureShopChannelBound() {
    const sid = currentShopId();
    if (sid && getPref().allowIncoming) bindChannelForShop(sid);
  }

  async function sendSignal(shopId, msg) {
    const ch = bindChannelForShop(shopId);
    if (!ch) return false;
    try {
      await ch.send({
        type: 'broadcast',
        event: 'gl-voice-signal',
        payload: Object.assign({ fromPeer: myPeerId, ts: Date.now() }, msg || {})
      });
      return true;
    } catch (_) { return false; }
  }

  function ensureRemoteAudio() {
    if (!remoteAudioEl) {
      remoteAudioEl = document.createElement('audio');
      remoteAudioEl.id = 'glVoiceRemoteAudio';
      remoteAudioEl.autoplay = true;
      remoteAudioEl.playsInline = true;
      remoteAudioEl.style.display = 'none';
      document.body.appendChild(remoteAudioEl);
    }
    return remoteAudioEl;
  }

  function cleanupCall(silent) {
    stopRingTone();
    if (callTimerId) { clearInterval(callTimerId); callTimerId = null; }
    if (pc) {
      try { pc.onicecandidate = null; pc.ontrack = null; pc.close(); } catch (_) {}
      pc = null;
    }
    if (localStream) {
      try { localStream.getTracks().forEach(t => t.stop()); } catch (_) {}
      localStream = null;
    }
    if (remoteAudioEl) {
      try { remoteAudioEl.srcObject = null; } catch (_) {}
    }
    callState = 'idle';
    currentCallId = '';
    pendingOffer = null;
    pendingFromPeer = '';
    muted = false;
    isDemoPreview = false;
    document.getElementById('glVoiceCallOverlay')?.remove();
    document.getElementById('glVoiceLivePill')?.remove();
    if (!silent && typeof window.say === 'function') window.say('Call ended.');
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function renderCallUi() {
    document.getElementById('glVoiceCallOverlay')?.remove();
    document.getElementById('glVoiceLivePill')?.remove();
    if (callState === 'idle') return;

    if (callState === 'ringing') {
      const html = '<div id="glVoiceCallOverlay" class="retail-modal-backdrop" role="dialog" aria-modal="true" style="z-index:2147482700;display:flex;align-items:center;justify-content:center;padding:14px">'
        + '<section class="retail-modal" style="max-width:360px;width:100%;padding:0;border-radius:16px;overflow:hidden;border:1.5px solid #d4af37;box-shadow:0 20px 48px rgba(0,0,0,.45)">'
        + '<div style="background:linear-gradient(135deg,#0f3d28,#14532d);color:#fff;padding:16px;text-align:center">'
        + '<div style="width:52px;height:52px;border-radius:50%;background:rgba(212,175,55,.22);border:2px solid #d4af37;margin:0 auto 10px;display:grid;place-items:center;font-size:24px">📞</div>'
        + '<div style="font-size:11px;letter-spacing:.9px;text-transform:uppercase;color:#f4cf72;font-weight:800">Incoming 2-Way Voice Call</div>'
        + '<h3 style="margin:4px 0 2px;font-size:16px;color:#fff">' + esc(currentRemoteLabel || 'Goldleaf Support') + '</h3>'
        + '<div style="font-size:11.5px;color:#bbf7d0">' + (isDemoPreview ? 'Interactive Consent Preview — Mic only activates if you tap Accept' : 'Your microphone activates ONLY if you tap Accept') + '</div>'
        + '</div>'
        + '<div style="padding:14px;background:var(--white,#fff);display:grid;grid-template-columns:1fr 1.25fr;gap:10px">'
        + '<button type="button" onclick="glVoiceCall.decline()" style="min-height:42px;border-radius:10px;border:1.5px solid #fca5a5;background:#fef2f2;color:#b91c1c;font-weight:800;font-size:13px;cursor:pointer">✕ Decline</button>'
        + '<button type="button" onclick="glVoiceCall.accept()" style="min-height:42px;border-radius:10px;border:0;background:linear-gradient(135deg,#059669,#047857);color:#fff;font-weight:800;font-size:13px;cursor:pointer;box-shadow:0 4px 12px rgba(5,150,105,.35)">📞 Accept &amp; Talk</button>'
        + '</div>'
        + '</section></div>';
      document.body.insertAdjacentHTML('beforeend', html);
      return;
    }

    const isLive = callState === 'live';
    const html = '<div id="glVoiceLivePill" role="status" aria-live="polite" style="position:fixed;bottom:16px;right:16px;z-index:2147482700;display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:999px;background:linear-gradient(135deg,#0f3d28,#14532d);color:#fff;border:1.5px solid #d4af37;box-shadow:0 12px 32px rgba(0,0,0,.38);font:700 12px/1.2 Inter,system-ui,sans-serif;max-width:calc(100vw - 24px)">'
      + '<span style="width:9px;height:9px;border-radius:50%;background:' + (isLive ? '#22c55e' : '#facc15') + ';box-shadow:0 0 8px ' + (isLive ? '#22c55e' : '#facc15') + ';flex-shrink:0"></span>'
      + '<div style="min-width:0"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:165px">' + (isLive ? 'LIVE · ' : 'Calling · ') + esc(currentRemoteLabel) + '</div>'
      + '<div id="glVoiceCallTimer" style="font-size:10.5px;color:#bbf7d0">' + (isLive ? '00:00 · Both sides active' : 'Waiting for Accept…') + '</div></div>'
      + (isLive ? '<button type="button" id="glVoiceMuteBtn" onclick="glVoiceCall.toggleMute()" style="min-height:30px;height:30px;padding:0 10px;border-radius:999px;border:1px solid rgba(255,255,255,.3);background:' + (muted ? '#f59e0b' : 'rgba(255,255,255,.15)') + ';color:#fff;font-size:11px;font-weight:800;cursor:pointer">' + (muted ? '🔇 Muted' : '🎙 Mute') + '</button>' : '')
      + '<button type="button" onclick="glVoiceCall.end()" style="min-height:30px;height:30px;padding:0 11px;border-radius:999px;border:0;background:#dc2626;color:#fff;font-size:11px;font-weight:800;cursor:pointer">🔴 End</button>'
      + '</div>';
    document.body.insertAdjacentHTML('beforeend', html);
  }

  function startCallTimer() {
    callStartedAt = Date.now();
    if (callTimerId) clearInterval(callTimerId);
    callTimerId = setInterval(() => {
      const elapsed = Math.floor((Date.now() - callStartedAt) / 1000);
      const el = document.getElementById('glVoiceCallTimer');
      if (el) {
        const limitTxt = maxCallSeconds > 0 ? (' / ' + formatDuration(maxCallSeconds)) : '';
        el.textContent = formatDuration(elapsed) + limitTxt + (isDemoPreview ? ' · Preview' : ' · 2-Way Live');
      }
      if (maxCallSeconds > 0 && elapsed >= maxCallSeconds) {
        if (typeof window.say === 'function') window.say('Call duration limit (' + formatDuration(maxCallSeconds) + ') reached — call ended.');
        endCall();
      }
    }, 1000);
  }

  function createPeer(shopId, callId) {
    const peer = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    peer.onicecandidate = ev => {
      if (ev.candidate) {
        sendSignal(shopId, { type: 'ice', callId, candidate: ev.candidate });
      }
    };
    peer.ontrack = ev => {
      const audio = ensureRemoteAudio();
      if (ev.streams && ev.streams[0]) audio.srcObject = ev.streams[0];
      audio.play().catch(() => {});
    };
    peer.onconnectionstatechange = () => {
      if (['disconnected', 'failed', 'closed'].includes(peer.connectionState) && callState === 'live') {
        cleanupCall(false);
      }
    };
    return peer;
  }

  async function handleSignal(msg) {
    if (!msg || msg.fromPeer === myPeerId) return;
    if (msg.type === 'offer') {
      const myEmail = String((typeof session !== 'undefined' && session?.user?.email) || window.session?.user?.email || '').trim().toLowerCase();
      const myRole = String((typeof goldleafContext !== 'undefined' && goldleafContext?.role) || window.goldleafContext?.role || '').trim().toLowerCase();
      const isSa = !!((typeof goldleafContext !== 'undefined' && goldleafContext?.is_super_admin) || window.goldleafContext?.is_super_admin);
      if (isSa) return;
      if (msg.targetEmail && myEmail && myEmail !== String(msg.targetEmail).trim().toLowerCase()) return;
      if (msg.targetRole && myRole && myRole !== String(msg.targetRole).trim().toLowerCase()) return;
      if (!getPref().allowIncoming) {
        sendSignal(activeChannelShopId, { type: 'decline', callId: msg.callId, reason: 'Calls disabled in Settings' });
        return;
      }
      if (callState !== 'idle') {
        sendSignal(activeChannelShopId, { type: 'decline', callId: msg.callId, reason: 'Busy on another call' });
        return;
      }
      currentCallId = msg.callId;
      currentTargetShopId = msg.shopId || activeChannelShopId;
      currentRemoteLabel = msg.callerName || 'Goldleaf Support';
      maxCallSeconds = [0, 60, 300, 900, 1800, 3600].includes(Number(msg.maxDurationSec)) ? Number(msg.maxDurationSec) : 300;
      pendingOffer = msg.sdp;
      pendingFromPeer = msg.fromPeer;
      callState = 'ringing';
      isDemoPreview = false;
      startRingTone();
      renderCallUi();
      return;
    }
    if (msg.callId !== currentCallId) return;

    if (msg.type === 'answer' && pc && callState === 'calling') {
      stopRingTone();
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        callState = 'live';
        renderCallUi();
        startCallTimer();
      } catch (_) {
        cleanupCall(false);
      }
      return;
    }
    if (msg.type === 'ice' && pc && msg.candidate) {
      try { await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)); } catch (_) {}
      return;
    }
    if (msg.type === 'decline' || msg.type === 'end') {
      const note = msg.type === 'decline' ? ('Call declined' + (msg.reason ? (' (' + msg.reason + ')') : '.')) : 'Call ended by other side.';
      cleanupCall(true);
      if (typeof window.say === 'function') window.say(note);
    }
  }

  function getDeviceMicInfo() {
    const ua = navigator.userAgent || '';
    const m = ua.match(/GoldleafAPK\/(\d+)/i);
    const isAndroidApk = !!m || (/; wv\)/i.test(ua) && /Android/i.test(ua));
    const apkCode = m ? (parseInt(m[1], 10) || 1) : (isAndroidApk ? 1 : 0);
    let nativeStatus = null;
    try {
      if (window.GoldleafPermissions && typeof window.GoldleafPermissions.getStatus === 'function') {
        nativeStatus = JSON.parse(window.GoldleafPermissions.getStatus() || '{}');
      }
    } catch (_) {}
    return {
      isAndroidApk,
      apkCode: nativeStatus?.apkVersion || apkCode,
      hasBridge: !!nativeStatus,
      mic: nativeStatus ? !!nativeStatus.mic : null,
      camera: nativeStatus ? !!nativeStatus.camera : null,
      gallery: nativeStatus ? !!nativeStatus.gallery : null,
      micNeedsSettings: !!(nativeStatus && nativeStatus.micNeedsSettings)
    };
  }

  function requestNativeAndroidMic() {
    return new Promise((resolve) => {
      if (!window.GoldleafPermissions || typeof window.GoldleafPermissions.requestMicrophone !== 'function') {
        resolve({ handled: false, granted: false, needsSettings: false });
        return;
      }
      const info = getDeviceMicInfo();
      if (info.mic === true) {
        resolve({ handled: true, granted: true, needsSettings: false });
        return;
      }
      let settled = false;
      const done = (granted, needsSettings) => {
        if (settled) return;
        settled = true;
        window.__glNativeMicCallback = null;
        clearTimeout(t);
        resolve({ handled: true, granted: !!granted, needsSettings: !!needsSettings });
      };
      const t = setTimeout(() => done(getDeviceMicInfo().mic === true, false), 20000);
      window.__glNativeMicCallback = (granted, needsSettings) => done(granted, needsSettings);
      try {
        window.GoldleafPermissions.requestMicrophone();
      } catch (_) {
        done(false, false);
      }
    });
  }

  function showMicFixModal(reasonText, needsSettings) {
    document.getElementById('glVoiceMicFixModal')?.remove();
    const info = getDeviceMicInfo();
    const verBadge = info.isAndroidApk
      ? ('Android APK v' + info.apkCode + (info.apkCode < 8 ? ' (Update Available: v8)' : ' (Latest)'))
      : 'Web Browser';
    const html = '<div id="glVoiceMicFixModal" class="retail-modal-backdrop" role="dialog" aria-modal="true" style="z-index:2147482750;display:flex;align-items:center;justify-content:center;padding:14px" onclick="if(event.target===this)this.remove()">'
      + '<section class="retail-modal" style="max-width:390px;width:100%;padding:0;border-radius:15px;overflow:hidden;border:1.5px solid #d4af37;box-shadow:0 20px 46px rgba(0,0,0,.42)">'
      + '<div style="background:linear-gradient(135deg,#7f1d1d,#991b1b);color:#fff;padding:12px 15px;display:flex;align-items:center;justify-content:space-between">'
      + '<b style="font-size:14px">🎙 Microphone Access Needed</b>'
      + '<button type="button" onclick="document.getElementById(\'glVoiceMicFixModal\')?.remove()" style="background:transparent;border:0;color:#fff;min-height:26px;height:26px;width:26px;padding:0;font-size:18px;cursor:pointer">&times;</button>'
      + '</div>'
      + '<div style="padding:14px;background:var(--white,#fff);color:var(--ink,#172a21);font-size:12.5px;line-height:1.5">'
      + '<div style="padding:7px 10px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-weight:700;margin-bottom:10px">' + esc(verBadge) + '<br><small style="font-weight:600">' + esc(reasonText || 'Microphone permission was not granted.') + '</small></div>'
      + (info.isAndroidApk
          ? (info.hasBridge
              ? '<p style="margin:0 0 10px">Tap <b>Open Phone Mic Settings</b> below → <b>Permissions</b> → <b>Microphone</b> → <b>Allow only while using the app</b>, then return to Goldleaf.</p>'
              : '<p style="margin:0 0 10px">You are on <b>Android APK v' + info.apkCode + '</b>. First check <b>Phone Settings → Apps → Goldleaf ERP → Permissions → Microphone → Allow</b>, or install <b>Android APK v8</b> below for 1-tap microphone setup.</p>')
          : '<p style="margin:0 0 10px">Tap the lock/site-settings icon next to the browser address bar and set <b>Microphone → Allow</b>, then retry.</p>')
      + '<div style="display:flex;gap:8px;flex-wrap:wrap">'
      + (info.hasBridge
          ? '<button type="button" class="primary" onclick="window.GoldleafPermissions&&GoldleafPermissions.openAppSettings();document.getElementById(\'glVoiceMicFixModal\')?.remove()" style="flex:1;min-height:38px;font-size:12.5px;font-weight:750">⚙ Open Phone Mic Settings</button>'
            + (!needsSettings ? '<button type="button" onclick="document.getElementById(\'glVoiceMicFixModal\')?.remove();window.glVoiceCall&&glVoiceCall.testMicrophone()" style="min-height:38px;font-size:12.5px;font-weight:750">🎙 Retry Prompt</button>' : '')
          : (info.isAndroidApk
              ? '<button type="button" class="primary" onclick="document.getElementById(\'glVoiceMicFixModal\')?.remove();window.glDownloadApkUpdate&&glDownloadApkUpdate()" style="flex:1;min-height:38px;font-size:12.5px;font-weight:750">⬇ Install Android APK v8</button>'
              : ''))
      + '<button type="button" onclick="document.getElementById(\'glVoiceMicFixModal\')?.remove()" style="min-height:38px;font-size:12.5px">Close</button>'
      + '</div></div></section></div>';
    document.body.insertAdjacentHTML('beforeend', html);
  }

  async function acquireMicStream() {
    const info = getDeviceMicInfo();
    if (info.hasBridge) {
      const nat = await requestNativeAndroidMic();
      if (!nat.granted) {
        return {
          ok: false,
          needsSettings: nat.needsSettings,
          reason: nat.needsSettings
            ? 'Android OS Microphone permission is blocked ("Don\'t ask again"). Enable Microphone in Phone App Settings.'
            : 'Android Microphone permission was not allowed.'
        };
      }
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      return { ok: false, needsSettings: false, reason: 'WebView / Browser does not expose mediaDevices.getUserMedia.' };
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
      return { ok: true, stream };
    } catch (err1) {
      if (err1 && (err1.name === 'OverconstrainedError' || err1.name === 'TypeError')) {
        try {
          const stream2 = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          return { ok: true, stream: stream2 };
        } catch (err2) {
          return { ok: false, needsSettings: false, reason: (err2?.name || 'Error') + ': ' + (err2?.message || 'Microphone access failed') };
        }
      }
      return { ok: false, needsSettings: info.micNeedsSettings, reason: (err1?.name || 'NotAllowedError') + ': ' + (err1?.message || 'Microphone denied') };
    }
  }

  async function testMicrophone() {
    const res = await acquireMicStream();
    if (res.ok && res.stream) {
      try { res.stream.getTracks().forEach(t => t.stop()); } catch (_) {}
      if (typeof window.say === 'function') window.say('✅ Microphone is working and ready for 2-Way Live Support Calls!');
      try { if (typeof window.render === 'function') window.render(); } catch (_) {}
      return true;
    }
    showMicFixModal(res.reason, res.needsSettings);
    return false;
  }

  async function startCall(shopId, shopLabel, durationSecArg, targetEmailArg) {
    const sid = String(shopId || currentShopId() || '').trim();
    if (!sid) {
      if (typeof window.say === 'function') window.say('Sign in to a shop first to start a live 2-way voice call.');
      return;
    }
    if (!getSupaClient()) {
      if (typeof window.say === 'function') window.say('Cloud connection is offline — reconnect to place a live voice call.');
      return;
    }
    if (callState !== 'idle') {
      if (typeof window.say === 'function') window.say('A call is already active.');
      return;
    }
    const durVal = durationSecArg !== undefined ? Number(durationSecArg) : getPref().defaultDurationSec;
    maxCallSeconds = [0, 60, 300, 900, 1800, 3600].includes(durVal) ? durVal : 300;
    const micRes = await acquireMicStream();
    if (!micRes.ok || !micRes.stream) {
      if (typeof window.say === 'function') window.say('Microphone blocked: ' + (micRes.reason || 'Permission denied'));
      showMicFixModal(micRes.reason, micRes.needsSettings);
      return;
    }
    localStream = micRes.stream;
    currentCallId = 'call-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    currentTargetShopId = sid;
    currentRemoteLabel = shopLabel || 'Shop Counter';
    callState = 'calling';
    isDemoPreview = false;
    pc = createPeer(sid, currentCallId);
    localStream.getTracks().forEach(t => pc.addTrack(t, localStream));
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    renderCallUi();
    await sendSignal(sid, {
      type: 'offer',
      callId: currentCallId,
      shopId: sid,
      targetEmail: String(targetEmailArg || '').trim().toLowerCase(),
      targetRole: targetEmailArg ? 'owner' : '',
      callerName: currentUserLabel(),
      maxDurationSec: maxCallSeconds,
      sdp: offer
    });
  }

  async function acceptCall() {
    if (callState !== 'ringing') return;
    stopRingTone();
    if (isDemoPreview) {
      callState = 'live';
      renderCallUi();
      startCallTimer();
      if (typeof window.say === 'function') window.say('✓ Accepted! Both sides now see the LIVE CALL bar with Mute & End controls.');
      return;
    }
    const micRes = await acquireMicStream();
    if (!micRes.ok || !micRes.stream) {
      sendSignal(currentTargetShopId, { type: 'decline', callId: currentCallId, reason: 'Microphone blocked' });
      cleanupCall(true);
      if (typeof window.say === 'function') window.say('Microphone blocked: ' + (micRes.reason || 'Permission denied'));
      showMicFixModal(micRes.reason, micRes.needsSettings);
      return;
    }
    localStream = micRes.stream;
    pc = createPeer(currentTargetShopId, currentCallId);
    localStream.getTracks().forEach(t => pc.addTrack(t, localStream));
    await pc.setRemoteDescription(new RTCSessionDescription(pendingOffer));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    callState = 'live';
    renderCallUi();
    startCallTimer();
    await sendSignal(currentTargetShopId, { type: 'answer', callId: currentCallId, sdp: answer });
  }

  function declineCall() {
    if (callState !== 'ringing') return;
    const sid = currentTargetShopId;
    const cid = currentCallId;
    const demo = isDemoPreview;
    cleanupCall(true);
    if (!demo && sid && cid) sendSignal(sid, { type: 'decline', callId: cid });
    if (typeof window.say === 'function') window.say('Incoming call declined — microphone stayed OFF.');
  }

  function endCall() {
    const sid = currentTargetShopId;
    const cid = currentCallId;
    const demo = isDemoPreview;
    cleanupCall(false);
    if (!demo && sid && cid) sendSignal(sid, { type: 'end', callId: cid });
  }

  function toggleMute() {
    muted = !muted;
    if (localStream) localStream.getAudioTracks().forEach(t => { t.enabled = !muted; });
    const btn = document.getElementById('glVoiceMuteBtn');
    if (btn) {
      btn.textContent = muted ? '🔇 Muted' : '🎙 Mute';
      btn.style.background = muted ? '#f59e0b' : 'rgba(255,255,255,.15)';
    }
  }

  function previewConsentFlow(durationSecArg) {
    cleanupCall(true);
    const durVal = durationSecArg !== undefined ? Number(durationSecArg) : getPref().defaultDurationSec;
    maxCallSeconds = [0, 60, 300, 900, 1800, 3600].includes(durVal) ? durVal : 300;
    currentCallId = 'demo-preview';
    currentRemoteLabel = 'Super Admin Support';
    callState = 'ringing';
    isDemoPreview = true;
    playRingChime();
    renderCallUi();
  }

  function disconnectChannel() {
    cleanupCall(true);
    const supa = getSupaClient();
    if (activeChannel) {
      try { supa?.removeChannel?.(activeChannel); } catch (_) {}
      activeChannel = null;
      activeChannelShopId = '';
    }
  }

  window.glVoiceCall = {
    getPref,
    setPref,
    getDeviceMicInfo,
    testMicrophone,
    startCall,
    accept: acceptCall,
    decline: declineCall,
    end: endCall,
    toggleMute,
    previewConsentFlow,
    ensureBound: ensureShopChannelBound,
    disconnect: disconnectChannel
  };

  window.addEventListener('goldleaf-boot-finished', () => setTimeout(ensureShopChannelBound, 800));
  window.addEventListener('goldleaf-v2-ready', () => setTimeout(ensureShopChannelBound, 600));
  setInterval(() => { try { if (!activeChannel && currentShopId() && getPref().allowIncoming) ensureShopChannelBound(); } catch (_) {} }, 15000);
  window.addEventListener('gl:rendered', () => {
    if (!activeChannel && currentShopId() && getPref().allowIncoming) ensureShopChannelBound();
  });
})();
