import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Camera, CameraOff, Mic, MicOff, Video } from 'lucide-react';
import { remember, request, platformPath, storedAuth, parseInvitation } from './client';
import Navbar from '../../components/Navbar/Navbar';
import Workspace from './Workspace';
import { audioConstraints, defaults } from './effects';
import Footer from '../../components/Footer/Footer';
import { useLanguage } from '../../context/LanguageContext';
import './Tadabbur.css';

export default function Platform() {
  const { id, code } = useParams();
  const location = useLocation();
  if (code) {
    const link = parseInvitation(new URL(location.pathname + location.hash, window.location.origin));
    return <Navigate replace to={link ? `${platformPath}/room/${link.id}#invite=${link.invite}` : platformPath} />;
  }
  if (location.pathname.replace(/\/+$/, '') === platformPath + '/public-rooms') return <PublicRooms />;
  return id ? <RoomEntry key={id} id={id} /> : <PlatformHome />;
}

function EntryPage({ children }) {
  return <><Navbar /><main className="td td-platform td-entry-page">{children}</main><Footer /></>;
}

function PlatformHome() {
  const { t } = useLanguage();
  const [mode, setMode] = useState('start');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [joinName, setJoinName] = useState('');
  const navigate = useNavigate();
  const { search } = useLocation();

  async function create(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      const result = await request('/rooms', { method: 'POST', body: fields });
      remember(result);
      navigate({ pathname: `${platformPath}/room/${result.room.id}`, search });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function join(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const url = new URL(String(form.get('invite') || '').trim());
      const link = parseInvitation(url);
      if (!link) {
        throw new Error('Enter the full invitation link from the meeting creator.');
      }
      const guestName = String(form.get('name') || '').trim().slice(0, 60);
      if (!guestName) throw new Error('Enter your name to continue.');
      navigate({ pathname: `${platformPath}/room/${link.id}`, search, hash: `#invite=${link.invite}` }, { state: { guestName } });
    } catch (joinError) {
      setError(joinError.message || 'Enter a valid Mauiza meeting invitation link.');
    }
  }

  return <EntryPage>
    <div className="td-create-shell">
      <header className="td-create-heading">
        <h1>{t('Quran Reflection')}</h1>
        <p>{mode === 'start' ? t('Create a public or private meeting. All guests need your approval to join.') : t('Enter the invitation link and the name you want the meeting creator to see.')}</p>
      </header>
      <div className="td-platform-panel">
        <div className="td-mode-switch" role="group" aria-label={t('Meeting action')}>
          <button type="button" className="td-mode-button" aria-pressed={mode === 'start'} onClick={() => { setMode('start'); setError(''); }}>{t('Start Meeting')}</button>
          <button type="button" className="td-mode-button" aria-pressed={mode === 'join'} onClick={() => { setMode('join'); setError(''); }}>{t('Join Meeting')}</button>
        </div>
        {mode === 'start' ? <form key="start" className="td-form td-create-form" onSubmit={create}>
          <label>{t('Your name')}<input name="name" maxLength="60" autoComplete="name" required /></label>
          <label>{t('Meeting title')}<input name="title" maxLength="100" required /></label>
          <label>{t('Duration (minutes)')}<input name="duration" type="number" min="1" max="180" defaultValue="45" required /></label>
          <label>{t('Room visibility')}<select name="visibility" defaultValue="private">
            <option value="private">{t('Private · invitation only')}</option>
            <option value="public">{t('Public · listed on the platform')}</option>
          </select></label>
          {error && <p className="td-error" role="alert">{t(error)}</p>}
          <button className="td-button" type="submit" disabled={busy}>{busy ? t('Starting…') : t('Start Meeting')}</button>
        </form> : <form key="join" className="td-form td-create-form" onSubmit={join}>
          <label>{t('Invitation link')}<input name="invite" type="url" placeholder={t('Paste the meeting invitation link')} required /></label>
          <label>{t('Your name')}<input name="name" value={joinName} onChange={event => setJoinName(event.target.value)} maxLength="60" autoComplete="name" required /></label>
          {error && <p className="td-error" role="alert">{t(error)}</p>}
          <button className="td-button" type="submit">{t('Continue to Lobby')}</button>
        </form>}
      </div>
      <section className="td-platform-panel td-public-rooms" aria-labelledby="td-public-rooms-title">
        <h2 id="td-public-rooms-title">{t('Live public rooms')}</h2>
        <div><Link className="td-button" to={{ pathname: platformPath + '/public-rooms', search }}>{t('View live public rooms')}</Link></div>
      </section>
    </div>
  </EntryPage>;
}

function PublicRooms() {
  const { t, language } = useLanguage();
  const { search } = useLocation();
  const [publicRooms, setPublicRooms] = useState(null);
  const [listError, setListError] = useState('');
  const [titleFilter, setTitleFilter] = useState('');
  const [endFilter, setEndFilter] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function loadPublicRooms() {
      try {
        const rooms = await request('/rooms/public', { signal: controller.signal });
        if (controller.signal.aborted) return;
        setPublicRooms(rooms);
        setListError('');
      } catch (error) {
        if (controller.signal.aborted) return;
        setListError(error.message);
        setPublicRooms(null);
      }
      timer = window.setTimeout(loadPublicRooms, 4000);
    }
    void loadPublicRooms();
    return () => { controller.abort(); clearTimeout(timer); };
  }, []);

  const now = Date.now();
  const matchingRooms = publicRooms?.filter(room => room.endAt > now &&
    (!endFilter || room.endAt - now <= Number(endFilter) * 60000) &&
    room.title.toLocaleLowerCase().includes(titleFilter.trim().toLocaleLowerCase()));
  const localTime = new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' });

  return <EntryPage>
    <div className="td-create-shell">
      <header className="td-create-heading">
        <h1>{t('Live public rooms')}</h1>
        <p><Link to={{ pathname: platformPath, search }}>{t('Back to Quran Reflection')}</Link></p>
      </header>
      <section className="td-platform-panel td-public-rooms" aria-label={t('Live public rooms')}>
        <div className="td-form td-public-room-filters">
          <label>{t('Meeting title')}<input type="search" value={titleFilter} onChange={event => setTitleFilter(event.target.value)} /></label>
          <label>{t('Ending within')}<select value={endFilter} onChange={event => setEndFilter(event.target.value)}>
            <option value="">{t('Any time')}</option>
            <option value="15">{t('15 minutes')}</option>
            <option value="30">{t('30 minutes')}</option>
            <option value="60">{t('60 minutes')}</option>
          </select></label>
        </div>
        {listError ? <p role="status">{t('Public rooms are temporarily unavailable.')}</p>
          : !matchingRooms ? <p role="status">{t('Loading public rooms…')}</p>
          : matchingRooms.length === 0 ? <p>{t(publicRooms.length ? 'No live rooms match your filters.' : 'No public rooms are live right now.')}</p>
          : <ul className="td-list">{matchingRooms.map(room => <li key={room.id}>
            <div><strong dir="auto">{room.title}</strong><br /><small>{t('Ends at')} <time dateTime={new Date(room.endAt).toISOString()}>{localTime.format(room.endAt)}</time></small></div>
            <Link className="td-quiet" to={{ pathname: platformPath + '/room/' + room.id, search }}>{t('Request to join')}</Link>
          </li>)}</ul>}
      </section>
    </div>
  </EntryPage>;
}

function RoomEntry({ id }) {
  const [auth, setAuth] = useState(() => storedAuth(id));
  const [invite] = useState(() => new URLSearchParams(location.hash.slice(1)).get('invite') || '');
  const routeLocation = useLocation();
  const [meeting, setMeeting] = useState(null);
  const [name, setName] = useState(() => routeLocation.state?.guestName || '');
  const [camera, setCamera] = useState(false);
  const [microphone, setMicrophone] = useState(false);
  const [stream, setStream] = useState(null);
  const [requestInfo, setRequestInfo] = useState(null);
  const [requestBusy, setRequestBusy] = useState(false);
  const [error, setError] = useState('');
  const video = useRef(null);
  const previewTracks = useRef([]);

  useEffect(() => {
    const controller = new AbortController();
    if (auth) return () => controller.abort();
    request(`/rooms/${id}/lobby?invite=${encodeURIComponent(invite)}`, { signal: controller.signal })
      .then(setMeeting)
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [auth, id, invite]);

  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);

  useEffect(() => () => previewTracks.current.forEach(track => track.stop()), []);

  useEffect(() => {
    if (!requestInfo) return;
    let active = true;
    async function poll() {
      try {
        const status = await request(`/rooms/${id}/requests/${requestInfo.id}`, { auth: requestInfo.auth });
        if (!active) return;
        if (status.status === 'admitted') {
          const result = { auth: requestInfo.auth, room: { id, title: status.title } };
          remember(result);
          history.replaceState(history.state, '', location.pathname + location.search);
          previewTracks.current.forEach(track => track.stop());
          previewTracks.current = [];
          setStream(null);
          setAuth(requestInfo.auth);
          return;
        }
        if (status.status === 'denied') {
          setRequestInfo(current => ({ ...current, status: 'denied' }));
          return;
        }
        if (status.phase === 'ended') {
          setRequestInfo(current => ({ ...current, status: 'ended' }));
          return;
        }
      } catch (pollError) {
        if (active) setError(pollError.message);
      }
      if (active) window.setTimeout(poll, 1800);
    }
    void poll();
    return () => { active = false; };
  }, [id, requestInfo?.id, requestInfo?.auth]);

  async function setDevice(kind, enabled) {
    setError('');
    try {
      if (!enabled) {
        previewTracks.current.filter(track => track.kind === kind).forEach(track => track.stop());
        previewTracks.current = previewTracks.current.filter(track => track.kind !== kind);
        setStream(new MediaStream(previewTracks.current));
        if (kind === 'video') setCamera(false);
        else setMicrophone(false);
        return;
      }
      const permissionStream = await navigator.mediaDevices.getUserMedia({
        audio: kind === 'audio' ? audioConstraints(defaults) : false,
        video: kind === 'video'
      });
      previewTracks.current = [...previewTracks.current, ...permissionStream.getTracks()];
      setStream(new MediaStream(previewTracks.current));
      if (kind === 'video') setCamera(true);
      else setMicrophone(true);
    } catch {
      setError('Device access was denied. You can still ask to join with your camera and microphone off.');
      if (kind === 'video') setCamera(false);
      else setMicrophone(false);
    }
  }

  async function ask(event) {
    event.preventDefault();
    const guestName = String(new FormData(event.currentTarget).get('name') || '').trim();
    if (requestBusy) return;
    setRequestBusy(true);
    setError('');
    try {
      const result = await request(`/rooms/${id}/requests`, {
        method: 'POST', body: { invite, name: guestName }
      });
      setName(guestName);
      setRequestInfo(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setRequestBusy(false);
    }
  }

  if (auth) return <main className="td td-platform" lang="en" dir="ltr" data-translation-owned><Workspace id={id} auth={auth} initialAudio={microphone} initialVideo={camera} /></main>;
  if (requestInfo?.status === 'denied') {
    return <EntryPage><LobbyMessage title="The creator didn’t admit you" message="You can contact the meeting creator and ask them to send a new invitation." /></EntryPage>;
  }
  if (requestInfo?.status === 'ended') {
    return <EntryPage><LobbyMessage title="This meeting has ended" message="The meeting is closed to new participants." /></EntryPage>;
  }
  if (requestInfo) {
    return <EntryPage><LobbyMessage title="Waiting for approval" message={`The meeting creator has been notified. Keep this page open, ${name}.`} /></EntryPage>;
  }

  return <EntryPage><div className="td-lobby-shell">
    <header className="td-lobby-heading">
      <h1>{meeting?.title || 'Meeting lobby'}</h1>
      <p>Ask the creator to admit you. Your microphone and camera will stay off unless you turn them on.</p>
    </header>
    <section className="td-lobby-card">
      <div className="td-camera-preview">
        <video ref={video} autoPlay playsInline muted />
        {!camera && <div className="td-camera-placeholder"><Video size={38} /><span>Camera preview</span></div>}
      </div>
      <div className="td-actions td-device-actions">
        <button className="td-call-btn" type="button" aria-pressed={microphone} onClick={() => setDevice('audio', !microphone)} aria-label={microphone ? 'Turn microphone off' : 'Turn microphone on'}>{microphone ? <Mic /> : <MicOff />}</button>
        <button className="td-call-btn" type="button" aria-pressed={camera} onClick={() => setDevice('video', !camera)} aria-label={camera ? 'Turn camera off' : 'Turn camera on'}>{camera ? <Camera /> : <CameraOff />}</button>
        <span>{microphone ? 'Microphone on' : 'Microphone off'} · {camera ? 'Camera on' : 'Camera off'}</span>
      </div>
      <form className="td-form" onSubmit={ask}>
        <label>Your name<input name="name" defaultValue={name} maxLength="60" autoComplete="name" required /></label>
        {error && <p className="td-error" role="alert">{error}</p>}
        <button className="td-button" type="submit" disabled={requestBusy || !meeting || meeting.phase !== 'live'}>Ask to Join</button>
      </form>
      <small>Entry requires approval from the meeting creator.</small>
    </section>
  </div></EntryPage>;
}

function LobbyMessage({ title, message }) {
  return <div className="td-lobby-shell td-lobby-state-shell">
    <section className="td-lobby-card td-lobby-message">
      <h1>{title}</h1><p>{message}</p>
  </section></div>;
}
