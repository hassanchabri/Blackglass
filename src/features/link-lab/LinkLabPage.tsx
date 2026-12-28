import { useEffect, useRef, useState } from 'react';
import { Camera, Copy, MapPin, Mic, MonitorSmartphone, Radio, ShieldCheck, Square, Video, Wifi } from 'lucide-react';

type LocationResult = { latitude: number; longitude: number; accuracy: number; capturedAt: string };

export default function LinkLabPage() {
  const [location, setLocation] = useState<LocationResult | null>(null);
  const [locationError, setLocationError] = useState('');
  const [watchingLocation, setWatchingLocation] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [level, setLevel] = useState(0);
  const [notice, setNotice] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const micStream = useRef<MediaStream | null>(null);
  const cameraStream = useRef<MediaStream | null>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const animationFrame = useRef<number | null>(null);
  const watchId = useRef<number | null>(null);

  function stopMicrophone() {
    if (animationFrame.current !== null) cancelAnimationFrame(animationFrame.current);
    micStream.current?.getTracks().forEach(track => track.stop());
    micStream.current = null;
    void audioContext.current?.close();
    audioContext.current = null;
    setMicActive(false);
    setLevel(0);
  }

  function stopCamera() {
    cameraStream.current?.getTracks().forEach(track => track.stop());
    cameraStream.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  }

  function stopLocationSharing() {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    setWatchingLocation(false);
  }

  useEffect(() => () => {
    stopMicrophone();
    stopCamera();
    stopLocationSharing();
  }, []);

  function requestLocation(live: boolean) {
    setLocationError('');
    setNotice('');
    if (!('geolocation' in navigator)) {
      setLocationError('This browser does not support location permission.');
      return;
    }
    const success = (position: GeolocationPosition) => setLocation({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy,
      capturedAt: new Date(position.timestamp).toLocaleString(),
    });
    const failure = (error: GeolocationPositionError) => {
      setLocationError(error.message || 'Location permission was denied or unavailable.');
      stopLocationSharing();
    };
    if (live) {
      stopLocationSharing();
      watchId.current = navigator.geolocation.watchPosition(success, failure, { enableHighAccuracy: true, maximumAge: 0 });
      setWatchingLocation(true);
    } else {
      navigator.geolocation.getCurrentPosition(success, failure, { enableHighAccuracy: true, timeout: 15000 });
    }
  }

  async function startMicrophone() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      micStream.current = stream;
      const context = new AudioContext();
      audioContext.current = context;
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const samples = new Uint8Array(analyser.frequencyBinCount);
      const update = () => {
        analyser.getByteTimeDomainData(samples);
        const peak = Math.max(...Array.from(samples, value => Math.abs(value - 128)));
        setLevel(Math.min(100, Math.round((peak / 64) * 100)));
        animationFrame.current = requestAnimationFrame(update);
      };
      update();
      setMicActive(true);
      setNotice('Microphone test is running locally. Audio is not recorded or uploaded.');
    } catch {
      setNotice('Microphone permission was denied or unavailable. Check your browser permissions.');
    }
  }

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      cameraStream.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraActive(true);
      setNotice('Camera preview is running on this device only. Video is not recorded or uploaded.');
    } catch {
      setNotice('Camera permission was denied or unavailable. Check your browser permissions.');
    }
  }

  const deviceInfo = [
    ['Browser language', navigator.language || 'Not available'],
    ['Time zone', Intl.DateTimeFormat().resolvedOptions().timeZone || 'Not available'],
    ['Screen size', typeof screen !== 'undefined' ? screen.width + ' × ' + screen.height : 'Not available'],
    ['Platform', navigator.platform || 'Not provided by browser'],
    ['Online status', navigator.onLine ? 'Online' : 'Offline'],
  ];

  return (
    <section className="page-stack">
      <div className="page-heading">
        <div><span className="eyebrow">MOBILE SECURITY AWARENESS</span><h2>Link Lab</h2><p>Browser permission demonstrations and device-awareness tools. No laptop or command line required.</p></div>
        <span className="status-pill"><ShieldCheck size={14} /> Consent-first tools</span>
      </div>

      <div className="notice-card" role="note">
        <ShieldCheck size={18} />
        <div><strong>Privacy by default</strong><p>These demonstrations run locally in your browser. Location, camera and microphone are accessed only after you press their buttons. Nothing is sent to BLACKGLASS or another person from this page.</p></div>
      </div>

      <div className="feature-grid">
        <article className="panel-card">
          <div className="panel-card-heading"><MapPin size={19} /><div><h3>Location permission</h3><p>Request a one-time GPS reading or start a visible live session.</p></div></div>
          <div className="button-row"><button className="button-primary" onClick={() => requestLocation(false)}>Get my location</button><button className="button-secondary" disabled={watchingLocation} onClick={() => requestLocation(true)}>Start live sharing</button></div>
          {location && <div className="result-box"><strong>Latest location</strong><p>Latitude: {location.latitude.toFixed(6)}</p><p>Longitude: {location.longitude.toFixed(6)}</p><p>Accuracy: ±{Math.round(location.accuracy)} metres</p><small>Captured: {location.capturedAt}</small></div>}
          {watchingLocation && <div className="inline-warning"><Radio size={15} /> Live location is active on this page. <button onClick={stopLocationSharing}>Stop sharing</button></div>}
          {locationError && <p className="inline-error">{locationError}</p>}
          <small className="muted-copy">Browser permission is required. Live sharing stops when you press Stop or leave this page.</small>
        </article>

        <article className="panel-card">
          <div className="panel-card-heading"><Mic size={19} /><div><h3>Microphone test</h3><p>Check microphone permission and input level without recording.</p></div></div>
          <div className="meter-track"><span style={{ width: level + '%' }} /></div>
          <div className="button-row">{micActive ? <button className="button-danger" onClick={stopMicrophone}><Square size={14} /> Stop microphone</button> : <button className="button-primary" onClick={startMicrophone}>Allow & test microphone</button>}</div>
          <small className="muted-copy">{micActive ? 'Microphone is active. Audio remains local and is not recorded.' : 'Microphone remains off until you start the test.'}</small>
        </article>

        <article className="panel-card">
          <div className="panel-card-heading"><Camera size={19} /><div><h3>Camera preview</h3><p>Test camera permission with a local preview.</p></div></div>
          <video ref={videoRef} autoPlay muted playsInline className="camera-preview" aria-label="Local camera preview" />
          <div className="button-row">{cameraActive ? <button className="button-danger" onClick={stopCamera}><Square size={14} /> Stop camera</button> : <button className="button-primary" onClick={startCamera}><Video size={14} /> Start camera preview</button>}</div>
          <small className="muted-copy">Preview stays on this device. No recording or upload.</small>
        </article>

        <article className="panel-card">
          <div className="panel-card-heading"><MonitorSmartphone size={19} /><div><h3>Device & browser summary</h3><p>Basic browser properties available to this page.</p></div></div>
          <dl className="device-list">{deviceInfo.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <small className="muted-copy">This summary is displayed locally and is not transmitted.</small>
        </article>
      </div>
      {notice && <div className="notice-card" role="status">{notice}</div>}
      <div className="panel-card future-card"><div className="panel-card-heading"><Wifi size={19} /><div><h3>Shareable training links & reports</h3><p>Next integration stage: secure server-created links, recipient consent pages, owner-only results, revocation, expiry and Word report export.</p></div></div><p className="muted-copy">These server-backed features are not active yet. This page does not create fake links or claim to save results.</p></div>
    </section>
  );
}
