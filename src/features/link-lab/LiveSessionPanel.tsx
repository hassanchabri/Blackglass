import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, LoaderCircle, Mic, PhoneOff, ShieldCheck, Video } from 'lucide-react';
import { supabase } from '../../lib/supabase';

type LiveSession = { id: string; campaign_id: string; status: string; created_at: string; expires_at: string; room_key?: string };
type Props = { mode: 'visitor' | 'owner'; token?: string; campaignId?: string; campaignTitle?: string };

const rtcConfig: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

export default function LiveSessionPanel({ mode, token = '', campaignId, campaignTitle }: Props) {
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [consented, setConsented] = useState(false);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [selectedSession, setSelectedSession] = useState('');
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const localVideo = useRef<HTMLVideoElement>(null);
  const peer = useRef<RTCPeerConnection | null>(null);
  const channel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const localStream = useRef<MediaStream | null>(null);
  const sessionRef = useRef<{ id: string; roomKey: string } | null>(null);
  const pendingCandidates = useRef<RTCIceCandidateInit[]>([]);
  const helloTimer = useRef<number | null>(null);
  const stopped = useRef(false);

  const invoke = useCallback(async (payload: Record<string, unknown>) => {
    const { data, error: invokeError } = await supabase.functions.invoke('link-lab', { body: payload });
    if (invokeError || data?.error) throw new Error(data?.error ? String(data.error).replaceAll('_', ' ') : invokeError?.message || 'Live session request failed.');
    return data;
  }, []);

  const send = useCallback(async (event: string, payload: Record<string, unknown> = {}) => {
    if (!channel.current) return;
    await channel.current.send({ type: 'broadcast', event, payload });
  }, []);

  const cleanup = useCallback(async (notify = true) => {
    stopped.current = true;
    if (helloTimer.current !== null) window.clearInterval(helloTimer.current);
    helloTimer.current = null;
    if (notify && sessionRef.current) {
      try {
        await invoke(mode === 'visitor'
          ? { action: 'live_end', role: 'visitor', session_id: sessionRef.current.id, room_key: sessionRef.current.roomKey }
          : { action: 'live_end', session_id: sessionRef.current.id });
      } catch { /* local media still stops even if the network is unavailable */ }
    }
    peer.current?.getSenders().forEach(sender => { try { sender.track?.stop(); } catch { /* no-op */ } });
    peer.current?.close();
    peer.current = null;
    localStream.current?.getTracks().forEach(track => track.stop());
    localStream.current = null;
    if (localVideo.current) localVideo.current.srcObject = null;
    if (remoteVideo.current) remoteVideo.current.srcObject = null;
    if (channel.current) await supabase.removeChannel(channel.current);
    channel.current = null;
    sessionRef.current = null;
    pendingCandidates.current = [];
    setActive(false);
    setSelectedSession('');
    setStatus('Live sharing has ended. Your camera and microphone are off.');
  }, [invoke, mode]);

  useEffect(() => {
    if (mode !== 'owner') return;
    let mounted = true;
    const refresh = async () => {
      try {
        const data = await invoke({ action: 'live_list' });
        if (mounted) setSessions((data.sessions || []).filter((s: LiveSession) => !campaignId || s.campaign_id === campaignId));
      } catch { /* dashboard remains usable if the live-session service is temporarily unavailable */ }
    };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 5000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, [campaignId, invoke, mode, active]);

  useEffect(() => () => {
    stopped.current = true;
    if (helloTimer.current !== null) window.clearInterval(helloTimer.current);
    peer.current?.close();
    localStream.current?.getTracks().forEach(track => track.stop());
    if (channel.current) void supabase.removeChannel(channel.current);
  }, []);

  async function startVisitorSession() {
    if (!consented || !token || busy) return;
    setBusy(true); setError(''); setStatus('Waiting for camera and microphone permission…');
    stopped.current = false;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera and microphone sharing requires HTTPS and a supported browser.');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true });
      localStream.current = stream;
      if (localVideo.current) localVideo.current.srcObject = stream;
      const data = await invoke({ action: 'live_request', token, live_consent: true });
      sessionRef.current = { id: data.session_id, roomKey: data.room_key };
      const pc = new RTCPeerConnection(rtcConfig);
      peer.current = pc;
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
      pc.onicecandidate = event => { if (event.candidate) void send('ice', { candidate: event.candidate.toJSON() }); };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') setStatus('Live connection active. The link owner can see and hear you.');
        if (pc.connectionState === 'failed') { setStatus('Connection failed. Camera and microphone are being stopped.'); void cleanup(true); }
        else if (['disconnected','closed'].includes(pc.connectionState)) setStatus('Connection interrupted. You can stop sharing at any time.');
      };
      const room = supabase.channel(`blackglass-live-${data.session_id}-${data.room_key}`, { config: { broadcast: { self: false } } });
      channel.current = room;
      room.on('broadcast', { event: 'ready' }, async () => {
        if (helloTimer.current !== null) window.clearInterval(helloTimer.current);
        helloTimer.current = null;
        if (stopped.current || pc.localDescription) return;
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await send('offer', { sdp: offer.sdp });
      });
      room.on('broadcast', { event: 'answer' }, async ({ payload }) => {
        if (!payload?.sdp || pc.remoteDescription) return;
        await pc.setRemoteDescription({ type: 'answer', sdp: String(payload.sdp) });
        for (const candidate of pendingCandidates.current) await pc.addIceCandidate(candidate);
        pendingCandidates.current = [];
      });
      room.on('broadcast', { event: 'ice' }, async ({ payload }) => {
        if (!payload?.candidate) return;
        const candidate = payload.candidate as RTCIceCandidateInit;
        if (pc.remoteDescription) await pc.addIceCandidate(candidate);
        else pendingCandidates.current.push(candidate);
      });
      room.on('broadcast', { event: 'ended' }, () => { void cleanup(false); });
      await new Promise<void>((resolve, reject) => {
        room.subscribe(result => {
          if (result === 'SUBSCRIBED') resolve();
          if (result === 'CHANNEL_ERROR' || result === 'TIMED_OUT') reject(new Error('Could not establish the secure live session channel.'));
        });
      });
      helloTimer.current = window.setInterval(() => { void send('hello'); }, 1200);
      setActive(true);
      setStatus('Camera and microphone are on. Waiting for the link owner to join…');
    } catch (e) {
      await cleanup(true);
      setError(e instanceof Error ? e.message : 'Could not start live sharing.');
      setStatus('');
    } finally { setBusy(false); }
  }

  async function joinOwnerSession(session: LiveSession) {
    if (busy || !session.id) return;
    setBusy(true); setError(''); setStatus('Joining visitor session…'); stopped.current = false;
    try {
      const data = await invoke({ action: 'live_join', session_id: session.id });
      const live = data.session;
      sessionRef.current = { id: live.id, roomKey: live.room_key };
      const pc = new RTCPeerConnection(rtcConfig);
      peer.current = pc;
      pc.ontrack = event => {
        if (remoteVideo.current) remoteVideo.current.srcObject = event.streams[0];
        setStatus('Live connection active. You are viewing the visitor’s camera and microphone stream.');
      };
      pc.onicecandidate = event => { if (event.candidate) void send('ice', { candidate: event.candidate.toJSON() }); };
      pc.onconnectionstatechange = () => {
        if (['failed','disconnected','closed'].includes(pc.connectionState)) setStatus('Visitor connection interrupted.');
      };
      const room = supabase.channel(`blackglass-live-${live.id}-${live.room_key}`, { config: { broadcast: { self: false } } });
      channel.current = room;
      room.on('broadcast', { event: 'hello' }, () => { void send('ready'); });
      room.on('broadcast', { event: 'offer' }, async ({ payload }) => {
        if (!payload?.sdp || pc.remoteDescription) return;
        await pc.setRemoteDescription({ type: 'offer', sdp: String(payload.sdp) });
        for (const candidate of pendingCandidates.current) await pc.addIceCandidate(candidate);
        pendingCandidates.current = [];
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await send('answer', { sdp: answer.sdp });
      });
      room.on('broadcast', { event: 'ice' }, async ({ payload }) => {
        if (!payload?.candidate) return;
        const candidate = payload.candidate as RTCIceCandidateInit;
        if (pc.remoteDescription) await pc.addIceCandidate(candidate);
        else pendingCandidates.current.push(candidate);
      });
      room.on('broadcast', { event: 'ended' }, () => { void cleanup(false); });
      await new Promise<void>((resolve, reject) => {
        room.subscribe(result => {
          if (result === 'SUBSCRIBED') resolve();
          if (result === 'CHANNEL_ERROR' || result === 'TIMED_OUT') reject(new Error('Could not join the visitor channel.'));
        });
      });
      setSelectedSession(session.id);
      setActive(true);
      setStatus('Connected to the session room. Waiting for the visitor’s stream…');
      await send('ready');
    } catch (e) {
      await cleanup(false);
      setError(e instanceof Error ? e.message : 'Could not join this session.');
      setStatus('');
    } finally { setBusy(false); }
  }

  async function stopSharing() {
    const current = sessionRef.current;
    try { await send('ended'); } catch { /* end locally regardless */ }
    if (mode === 'owner' && current) {
      try { await invoke({ action: 'live_end', session_id: current.id }); } catch { /* best effort */ }
    }
    await cleanup(mode === 'visitor');
    if (mode === 'owner' && current) setSessions(items => items.filter(item => item.id !== current.id));
  }

  if (mode === 'visitor') return <section className="live-session-card">
    <div className="live-session-heading"><Video size={20} /><div><strong>Optional live camera & microphone session</strong><small>Nothing starts unless you choose to share.</small></div></div>
    <div className="live-session-disclosure">
      <ShieldCheck size={18} />
      <p>If you start, the person who shared this link can see your camera and hear your microphone in real time. Media is sent directly between browsers and is not recorded or saved by BLACKGLASS. You can stop sharing at any time. Your browser will also show its camera/microphone permission prompt.</p>
    </div>
    {!active && <label className="consent-check live-session-consent"><input type="checkbox" checked={consented} onChange={e => setConsented(e.target.checked)} /><span><b>I understand and agree to start a live video and audio session with the link owner.</b><small>This is separate from the form submission consent above.</small></span></label>}
    {active && <div className="live-session-video"><video ref={localVideo} autoPlay muted playsInline /><span><Camera size={14} /> Your camera preview</span><span><Mic size={14} /> Microphone active</span></div>}
    {error && <p className="inline-error" role="alert">{error}</p>}
    {status && <p className="live-session-status" role="status">{status}</p>}
    {!active ? <button type="button" className="button-primary" disabled={!consented || busy} onClick={() => void startVisitorSession()}>{busy ? <LoaderCircle size={15} className="spin" /> : <Video size={15} />} Start live sharing</button> : <button type="button" className="button-danger" onClick={() => void stopSharing()}><PhoneOff size={15} /> Stop camera & microphone</button>}
  </section>;

  return <section className="live-session-card">
    <div className="live-session-heading"><Video size={20} /><div><strong>Live visitor sessions</strong><small>Visitors must explicitly start camera and microphone sharing before a session appears here.</small></div></div>
    {active ? <div className="live-session-video"><video ref={remoteVideo} autoPlay playsInline /><span><Camera size={14} /> Visitor camera</span><span><Mic size={14} /> Visitor microphone</span><button type="button" className="button-danger" onClick={() => void stopSharing()}><PhoneOff size={15} /> End session</button></div> : sessions.length === 0 ? <p className="live-session-status">No live requests right now. This panel checks for requests every few seconds.</p> :
      <div className="live-session-list">{sessions.map(session => <article key={session.id}><div><strong>{campaignTitle || 'Visitor request'}</strong><small>Requested {new Date(session.created_at).toLocaleString()} · expires {new Date(session.expires_at).toLocaleTimeString()}</small></div><button className="button-primary" type="button" disabled={busy} onClick={() => void joinOwnerSession(session)}>{busy ? <LoaderCircle size={14} className="spin" /> : <Video size={14} />} Join live session</button></article>)}</div>}
    {error && <p className="inline-error" role="alert">{error}</p>}
    {status && <p className="live-session-status" role="status">{status}</p>}
  </section>;
}
