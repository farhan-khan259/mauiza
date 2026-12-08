import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, BookOpen, UsersRound, LockKeyhole, Globe, Maximize, Pin, PinOff, X, ZoomIn, ZoomOut } from 'lucide-react';
import { Documents } from './Documents';
import { PrivateNotes, Reader, Research, WebSearch, useVerse } from './Reader';
import { CallControls, MediaTrack, ParticipantTile, RoomAudio, useDeviceSettings, useRoomCall } from './Media';
import './StudyRoom.css';
import { peopleOrder } from './client';
import { NotePreview, printNotes } from './Notes';
import { revealedNoteText } from './meetingNotes';

const DeviceSettings = lazy(() => import('./DeviceSettings'));
const phases = ['Reflection', 'Discuss'];
const defaultStudy = { phase: 'Reflection', selection: { label: 'Al-Fatihah', keys: ['1:5', '1:6', '1:7'] }, index: 0, notes: [] };

function readSetting(name, fallback) {
  try { return localStorage.getItem('mauiza-study-' + name) ?? fallback; }
  catch { return fallback; }
}

function writeSetting(name, value) {
  try { localStorage.setItem('mauiza-study-' + name, value); } catch { /* Private storage may be disabled. */ }
}

function ResizeHandle({ className, label, axis, value, minimum, maximum, reverse = false, onChange }) {
  const drag = useRef(null);
  const point = event => axis === 'x' ? event.clientX : event.clientY;
  const update = next => onChange(Math.min(maximum, Math.max(minimum, Math.round(next))));
  return <div className={'qs-resize-handle ' + className} role="separator" tabIndex={0}
    aria-label={label} aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'}
    aria-valuemin={minimum} aria-valuemax={maximum} aria-valuenow={Math.min(value, maximum)}
    onPointerDown={event => {
      if (event.button !== 0) return;
      event.currentTarget.focus();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { point: point(event), value, size: event.currentTarget.parentElement.clientWidth };
    }}
    onPointerMove={event => {
      if (!drag.current) return;
      const offset = point(event) - drag.current.point;
      const delta = axis === 'x' ? -offset * 100 / drag.current.size : axis === 'up' ? -offset * 100 / window.innerHeight : offset * (reverse ? -1 : 1);
      update(drag.current.value + delta);
    }}
    onLostPointerCapture={() => { drag.current = null; }}
    onKeyDown={event => {
      const increase = axis === 'x' ? 'ArrowLeft' : axis === 'up' || reverse ? 'ArrowUp' : 'ArrowDown';
      const decrease = axis === 'x' ? 'ArrowRight' : axis === 'up' || reverse ? 'ArrowDown' : 'ArrowUp';
      if (![increase, decrease, 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const step = axis === 'y' ? 20 : 2;
      update(event.key === 'Home' ? minimum : event.key === 'End' ? maximum : value + (event.key === increase ? step : -step));
    }} />;
}

function LocalRecitation({ recitation, onProgress, onStop, onError }) {
  const audio = useRef(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const player = audio.current;
    let active = true;
    player.play().catch(() => { if (active) setBlocked(true); });
    return () => { active = false; player.pause(); };
  }, []);
  return <div className="qs-recitation-audio">
    <audio ref={audio} src={recitation.url} preload="auto" onEnded={onStop} onError={() => {
      onError('The selected recitation could not be played.');
      onStop();
    }} onTimeUpdate={event => {
      const { currentTime, duration } = event.currentTarget;
      if (Number.isFinite(duration) && duration > 0) onProgress({ currentTime, duration });
    }} />
    {blocked && <button className="qs-button" type="button" onClick={() => {
      audio.current.play().then(() => setBlocked(false)).catch(() => {});
    }}>Enable recitation audio</button>}
  </div>;
}

export default function Studio({ room, call, noteState, initialAudio, initialVideo, remaining, host, onHand, onLeave, onEnd, onFullscreen, fullscreen, onPeople, onInvite, onExtend, onError, onStudy, onRefresh }) {
  const sharedStudy = room.study || defaultStudy;
  const [selection, setSelection] = useState(() => ({ ...sharedStudy.selection, keys: [sharedStudy.selection.keys[sharedStudy.index]] }));
  const ayah = selection.keys[0];
  const [recitation, setRecitation] = useState(null);
  const recitationRequest = useRef(null);
  const study = { ...sharedStudy, selection, index: 0, recitation };
  useEffect(() => () => recitationRequest.current?.abort(), []);
  const [chapters, setChapters] = useState([]);
  const [revealedOpen, setRevealedOpen] = useState(false);
  const [revealBusy, setRevealBusy] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [peopleView, setPeopleView] = useState('grid');
  const [passageError, setPassageError] = useState('');
  const [chaptersError, setChaptersError] = useState('');
  const [chapterAttempt, setChapterAttempt] = useState(0);
  const privateState = noteState.forAyah('ayah-' + ayah);
  useEffect(() => {
    const controller = new AbortController();
    setChaptersError('');
    call('/study/chapters', { signal: controller.signal }).then(setChapters).catch(error => {
      if (!controller.signal.aborted) setChaptersError(error.message);
    });
    return () => controller.abort();
  }, [call, chapterAttempt]);
  const [language, setLanguage] = useState('en');
  const [tab, setTab] = useState('ayah');
  const [word, setWordState] = useState(null);
  const [records, setRecords] = useState([]);
  const [recordError, setRecordError] = useState('');
  const [layout, setLayout] = useState(() => {
    let saved;
    try { saved = localStorage.getItem('mauiza-study-layout'); } catch {}
    return ['strip', 'rail', 'speaker', 'audio'].includes(saved) ? saved : 'strip';
  });
  const [settings, setSettings] = useDeviceSettings();
  const [mediaOpen, setMediaOpen] = useState(false);
  const [sideView, setSideView] = useState('notes');
  const [shareMenu, setShareMenu] = useState(false);
  const [documentReady, setDocumentReady] = useState(false);
  const documentControls = useRef(null);
  const [researchHeight, setResearchHeight] = useState(() => Number(readSetting('research-height', 65)) || 65);
  const [researchOpen, setResearchOpen] = useState(false);
  const [passageOpen, setPassageOpen] = useState(false);
  const [openShare, setOpenShare] = useState(true);
  const [pinned, setPinned] = useState('');
  const [showAyahPin, setShowAyahPin] = useState(() => readSetting('ayah-pin', 'yes') !== 'no');
  const [paneWidth, setPaneWidth] = useState(() => Number(readSetting('pane-width', 29)) || 29);
  const [researchPanelHeight, setResearchPanelHeight] = useState(() => Number(readSetting('research-panel-height', 0)) || 0);
  const [noteHeight, setNoteHeight] = useState(() => Number(readSetting('note-height', 0)) || 0);
  const [selectedShare, setSelectedShare] = useState('');
  const [shareZoom, setShareZoom] = useState(1);
  const shareViewport = useRef(null);
  const dragShare = useRef(null);
  const [playback, setPlayback] = useState({});
  const shareFrame = useRef(null);
  const researchDialog = useRef(null);
  const reading = useVerse(call, ayah, language);
  const picked = word?.key === ayah && word?.language === language ? word.value : null;
  function selectWord(value) {
    setWordState({ key: ayah, language, value });
    if (window.matchMedia('(max-width: 760px)').matches) setResearchOpen(true);
  }
  const rtc = useRoomCall(call, { initialAudio, initialVideo, settings, layout });
  const share = rtc.shares.find(item => item.id === pinned) || rtc.shares.find(item => item.id === selectedShare) || rtc.shares[0];
  const showShare = Boolean(share && openShare && tab === 'ayah');
  const discussing = study.phase === 'Discuss';
  const people = [...room.members].sort(peopleOrder);
  const queue = people.filter(person => person.raised);
  const myShared = study.notes.some(note => note.owner === room.me.id && note.key === ayah);
  const activeSpeaker = rtc.connection.activeSpeakers[0]?.identity;
  const ordered = share ? [...room.members].sort((a, b) => Number(b.id === share.id) - Number(a.id === share.id)) : room.members;
  const reload = useCallback(async () => {
    try {
      const list = await call('/study/documents');
      setRecords(list); setRecordError('');
      return list;
    } catch (error) { setRecordError(error.message); return []; }
  }, [call]);

  useEffect(() => { void reload(); }, [reload, study.document?.id, room.revision]);
  useEffect(() => { if (share) setOpenShare(true); }, [share?.id]);
  useEffect(() => { setShareZoom(1); }, [share?.id]);
  useEffect(() => {
    const viewport = shareViewport.current;
    if (!viewport) return;
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
    viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) / 2;
  }, [shareZoom, showShare]);
  useEffect(() => {
    if (researchOpen && !researchDialog.current.open) researchDialog.current.showModal();
    if (!researchOpen && researchDialog.current.open) researchDialog.current.close();
  }, [researchOpen]);

  function chooseLayout(nextLayout) {
    setLayout(nextLayout);
    try { localStorage.setItem('mauiza-study-layout', nextLayout); } catch {}
  }
  function stopRecitation() {
    recitationRequest.current?.abort();
    recitationRequest.current = null;
    setRecitation(null);
    setPlayback({});
  }
  async function lead(action, value) {
    onError('');
    if (action === 'stop') {
      stopRecitation();
      return;
    }
    if (action === 'recite') {
      stopRecitation();
      const controller = new AbortController();
      recitationRequest.current = controller;
      try {
        const result = await call('/study/recitation?' + new URLSearchParams({ key: ayah, reciter: value }), { signal: controller.signal });
        if (!controller.signal.aborted) setRecitation(result);
      } catch (error) {
        if (!controller.signal.aborted) onError(error.message);
      }
      return;
    }
    if (action === 'passage') {
      const chapter = chapters.find(item => item.id === Number(value.chapter));
      const verse = Number(value.first);
      if (!chapter || !Number.isInteger(verse) || verse < 1 || verse > chapter.count) {
        setPassageError('Choose a valid surah and ayah number.');
        return;
      }
      stopRecitation();
      setSelection({ label: chapter.name, keys: [chapter.id + ':' + verse] });
      setPassageError('');
      setTab('ayah');
      setPassageOpen(false);
      return;
    }
    if (action === 'ayah-step') {
      const [chapter, verse] = ayah.split(':').map(Number);
      const position = chapters.findIndex(item => item.id === chapter);
      const current = chapters[position];
      if (!current) return;
      const next = verse + value;
      const target = next < 1 || next > current.count ? chapters[position + value] : current;
      if (target) await lead('passage', { chapter: target.id, first: target === current ? next : value > 0 ? 1 : target.count });
      return;
    }
    try { onStudy(await call('/study/lead', { method: 'POST', body: { action, value, key: ayah } })); }
    catch (error) { onError(error.message); void onRefresh().catch(() => {}); }
  }
  async function updateReveal(action, changes) {
    onError('');
    setRevealBusy(true);
    try {
      if (action === 'reveal' && !await noteState.save()) return;
      onStudy(await call('/study/reveal', { method: 'POST', body: { action, ...changes } }));
      setEditingNote(null);
      setRevealedOpen(true);
      setSideView('notes');
      if (window.matchMedia('(max-width: 760px)').matches) setTab('notes');
    } catch (error) {
      onError(error.message);
      void onRefresh().catch(() => {});
    } finally { setRevealBusy(false); }
  }
  function exportRevealed() {
    try { printNotes(room.title + ' · Revealed notes', revealedNoteText(study.notes)); }
    catch (error) { onError(error.message); }
  }
  const tiles = (members, className, audioOnly = false) => <div className={'qs-tiles ' + className}>
    {members.map(person => <ParticipantTile key={person.id} person={person} rtc={rtc} me={room.me.id} audioOnly={audioOnly} sharing={person.id === share?.id} mirror={settings.mirror} />)}
  </div>;
  const researchProps = { call, reading, word: picked };
  const canReveal = noteState.loaded && (study.notes.some(note => note.owner === room.me.id) ||
    Object.entries(noteState.notes).some(([key, note]) => /^(?:ayah-)?\d+:\d+$/.test(key) && note.text.trim()));
  const privateNotes = <PrivateNotes state={privateState} ayah={ayah} word={picked} shared={myShared}
    canReveal={canReveal} busy={revealBusy} reveal={visibility => void updateReveal('reveal', { visibility })} />;
  function toggleAyahPin() {
    setShowAyahPin(!showAyahPin);
    writeSetting('ayah-pin', showAyahPin ? 'no' : 'yes');
  }
  function resize(name, setter, value) {
    setter(value);
    writeSetting(name, value);
  }
  const displayedNotes = study.notes.reduce((groups, note) => {
    if (!groups.has(note.owner)) groups.set(note.owner, []);
    groups.get(note.owner).push(note);
    return groups;
  }, new Map());
  const showDiscussion = discussing || revealedOpen || displayedNotes.size > 0;
  const roomBadge = room.visibility === 'public' ? <><Globe size={13} /> Public room</> : <><LockKeyhole size={13} /> Private room</>;
  return <div className="qs-studio" data-tab={tab} data-layout={layout} data-share={showShare} style={{ "--qs-pane-width": paneWidth + "%", "--qs-note-height": noteHeight ? noteHeight + "px" : undefined, "--qs-research-panel-height": researchPanelHeight ? researchPanelHeight + "px" : undefined }}>
    <header className="qs-room-header">
      <div className="qs-identity"><span className="qs-app-icon"><BookOpen size={17} /></span><div><strong>{room.title}</strong><small>{room.members.length} in room</small></div></div>
      <nav className="qs-phases" aria-label="Study phases">{phases.map(phase => {
        const active = phase === study.phase;
        return <button key={phase} type="button" disabled={!host} aria-current={active ? 'step' : undefined} className={active ? 'is-active' : ''} onClick={() => lead('phase', phase)}>{phase}{active && <span>{remaining}</span>}</button>;
      })}</nav>
      {host && <div className="qs-mobile-phase"><span className="qs-mobile-phase-control"><select aria-label="Study phase" value={study.phase} onChange={event => lead('phase', event.target.value)}>{phases.map(phase => <option value={phase} key={phase}>{phase}</option>)}</select><ChevronDown size={12} aria-hidden="true" /></span><small className="qs-phase-clock">{remaining}</small></div>}
      {!host && <div className="qs-mobile-phase qs-mobile-phase-guest"><span>{study.phase}</span><small className="qs-phase-clock">{remaining}</small></div>}
      <div className="qs-actions qs-header-actions">
        <small>{roomBadge}</small>
        <button type="button" className="qs-icon" aria-label="Participants and join requests" onClick={onPeople}><UsersRound size={15} /></button>
      </div>
    </header>
    <nav className="qs-mobile-tabs" aria-label="Room views">{[['ayah', 'Ayah'], ['notes', 'Notes'], ['docs', 'Docs'], ['people', 'People']].map(([id, name]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{name}</button>)}</nav>
    {(rtc.error || rtc.ready && !rtc.connection.canPlaybackAudio) && <div className="qs-room-status" role="status">
      {rtc.error && <span>{rtc.error} {!rtc.ready && <button className="qs-link" type="button" onClick={rtc.retry}>Retry call</button>}</span>}
      {rtc.ready && !rtc.connection.canPlaybackAudio && <button className="qs-link" type="button" onClick={() => rtc.perform(() => rtc.connection.startAudio())}>Enable call sound</button>}
    </div>}
    <main className="qs-room-body">
      {showShare && <div className="qs-left qs-share">
        {showAyahPin && <section className="qs-line qs-ayah is-current qs-pinned"><strong>{selection.label} · {ayah.replace(':', ' · ')}</strong><div className="qs-arabic" dir="rtl" lang="ar" translate="no">{reading.data?.arabic || <small dir="ltr">{reading.error ? 'Ayah unavailable' : 'Loading ayah…'}</small>}</div><button className="qs-button" type="button" onClick={toggleAyahPin}>Hide pinned ayah</button></section>}
        <section className="qs-panel qs-share-frame" ref={shareFrame}>
          <div className="qs-share-title"><span /><span /><span /> {share.name || 'Participant'}’s screen</div>
          <div className="qs-share-video"><div className="qs-share-viewport" ref={shareViewport} tabIndex={0} aria-label="Shared screen viewport. Scroll or drag to move the zoomed view." data-zoomed={shareZoom > 1}
            onPointerDown={event => {
              if (event.pointerType === 'touch' || event.button !== 0 || shareZoom <= 1) return;
              const view = event.currentTarget;
              view.setPointerCapture(event.pointerId);
              dragShare.current = { x: event.clientX + view.scrollLeft, y: event.clientY + view.scrollTop };
            }}
            onPointerMove={event => {
              if (dragShare.current) event.currentTarget.scrollTo(dragShare.current.x - event.clientX, dragShare.current.y - event.clientY);
            }}
            onLostPointerCapture={() => { dragShare.current = null; }}>
            <div className="qs-share-content" style={{ '--qs-share-zoom': shareZoom }}><MediaTrack track={share.track} /></div>
          </div>
            <div className="qs-line qs-share-overlay"><div className="qs-actions">
              {!showAyahPin && <button className="qs-button" type="button" onClick={toggleAyahPin}>Show pinned ayah</button>}
              <button className="qs-button" type="button" onClick={() => setOpenShare(false)}>Back to full ayah</button>
              {rtc.shares.length > 1 && <select aria-label="Shared screen" value={share.id} onChange={event => { setPinned(''); setSelectedShare(event.target.value); }}>{rtc.shares.map(item => <option key={item.id} value={item.id}>{item.name || 'Participant'}</option>)}</select>}
              <button className="qs-button" type="button" aria-pressed={pinned === share.id} onClick={() => setPinned(pinned === share.id ? '' : share.id)}>{pinned === share.id ? <PinOff size={15} /> : <Pin size={15} />}{pinned === share.id ? 'Unpin' : 'Pin'}</button>
              <button className="qs-icon" type="button" aria-label="Zoom out shared screen" title="Zoom out" disabled={shareZoom <= .5} onClick={() => setShareZoom(value => Math.max(.5, value - .25))}><ZoomOut size={15} /></button>
              <span className="qs-share-zoom-level" aria-live="polite">{Math.round(shareZoom * 100)}%</span>
              <button className="qs-icon" type="button" aria-label="Zoom in shared screen" title="Zoom in" disabled={shareZoom >= 3} onClick={() => setShareZoom(value => Math.min(3, value + .25))}><ZoomIn size={15} /></button>
              <button className="qs-button" type="button" onClick={async () => { try { if (document.fullscreenElement === shareFrame.current) await document.exitFullscreen(); else if (shareFrame.current?.requestFullscreen) await shareFrame.current.requestFullscreen(); else onFullscreen(); } catch (error) { onError(error.message); } }}><Maximize size={15} /> Full screen</button>
            </div></div>
          </div>
        </section>
      </div>}
      <div className="qs-left" hidden={showShare}>
        <div className="qs-view qs-view-reader" hidden={tab === 'docs'}>
          {chaptersError && <p role="alert" className="qs-error">{chaptersError} <button type="button" className="qs-link" onClick={() => setChapterAttempt(attempt => attempt + 1)}>Retry chapter list</button></p>}
          <Reader call={call} study={study} reading={reading} language={language} setLanguage={setLanguage} word={picked}
            setWord={selectWord} lead={lead} chapters={chapters} onPassage={() => { setPassageError(''); setPassageOpen(true); }}
            documentCount={records.length} openDocs={() => setTab('docs')}
            onReturnToShare={share && !openShare ? () => setOpenShare(true) : undefined} playback={recitation ? playback : null} />
          {layout === 'speaker' && activeSpeaker && tiles(room.members.filter(person => person.id === activeSpeaker), 'qs-speaker')}
          {layout === 'rail' && tiles(room.members, 'qs-side-tiles')}
        </div>
        <div className="qs-view qs-view-documents" hidden={tab !== 'docs'}>
          {recordError && <p className="qs-error" role="alert">{recordError} <button className="qs-link" type="button" onClick={reload}>Retry</button></p>}
          <Documents call={call} records={records} reload={reload} presenter={study.document} controlsRef={documentControls} onDocumentReady={setDocumentReady} active={tab === 'docs'} me={room.me} host={host} openQuran={() => setTab('ayah')} onError={onError} />
          {layout === 'speaker' && activeSpeaker && tiles(room.members.filter(person => person.id === activeSpeaker), 'qs-speaker')}
          {layout === 'rail' && tiles(room.members, 'qs-side-tiles')}
        </div>
      </div>
      <ResizeHandle className="qs-width-handle" label="Sidebar width" axis="x" value={paneWidth} minimum={24} maximum={54}
        onChange={value => resize('pane-width', setPaneWidth, value)} />
      <aside className="qs-right" data-side-view={sideView} aria-label="Notes, web and research">
        <div className="qs-actions qs-sidebar-tabs" role="group" aria-label="Notes and Web">
          <button className="qs-button" type="button" aria-pressed={sideView === 'notes'} onClick={() => setSideView('notes')}>Notes</button>
          <button className="qs-button" type="button" aria-pressed={sideView === 'web'} onClick={() => setSideView('web')}>Web</button>
        </div>
        <div className="qs-private-wrap" hidden={sideView !== 'notes'}>{privateNotes}
          {noteState.note.text.trim() && <details className="qs-panel"><summary>Previous meeting notes</summary><p className="qs-previous-note" dir="auto">{noteState.note.text}</p></details>}
        </div>
        <div className="qs-web-wrap" hidden={sideView !== 'web'}><WebSearch call={call} /></div>
        {sideView === 'notes' && <ResizeHandle className="qs-height-handle" label="Notes height" axis="y" value={noteHeight || 220} minimum={120} maximum={Math.min(580, Math.max(180, window.innerHeight - 220))}
          onChange={value => resize('note-height', setNoteHeight, value)} />}
        {sideView === 'web' && !showDiscussion && <ResizeHandle className="qs-height-handle qs-web-research-handle" label="Resize Web and Research panels" axis="y" reverse value={researchPanelHeight || 240} minimum={130} maximum={650}
          onChange={value => resize('research-panel-height', setResearchPanelHeight, value)} />}
        <div className="qs-research-desktop" hidden={showDiscussion && !showShare}>
          {showShare ? <section className="qs-share-participants-panel" aria-label="Participants">
            <h3>Participants</h3>
            {tiles(ordered, 'qs-share-research-participants', layout === 'audio')}
          </section> : <Research {...researchProps} />}
          {sideView === 'notes' && <ResizeHandle className="qs-height-handle" label="Research panel height" axis="y" value={researchPanelHeight || 240} minimum={130} maximum={650}
            onChange={value => resize('research-panel-height', setResearchPanelHeight, value)} />}
        </div>
        {showDiscussion && <section className="qs-panel qs-discussion" aria-label="Revealed notes">
          <div className="qs-line">
            <h2>Revealed notes</h2>
            {study.notes.length > 0 && <button type="button" className="qs-button" disabled={revealBusy} onClick={exportRevealed}>Export PDF</button>}
          </div>
          {displayedNotes.size ? [...displayedNotes].map(([owner, sections]) =>
            <article className="qs-shared-note" key={owner}>
              <strong>{sections[0].name}</strong>
              {sections.map(note => <div className="qs-revealed-entry" key={note.key}>
                <div className="qs-actions"><span className="qs-note-ayah">{note.key}</span><small>{note.visibility === 'private' ? 'Private' : 'Public'}</small></div>
                {owner === room.me.id && editingNote?.key === note.key ? <>
                  <textarea aria-label={`Edit revealed note for ayah ${note.key}`} dir="auto" value={editingNote.text} maxLength={18000}
                    onChange={event => setEditingNote({ ...editingNote, text: event.target.value })} />
                  <div className="qs-actions">
                    <button type="button" className="qs-button" disabled={revealBusy || !editingNote.text.trim()} onClick={() => void updateReveal('edit', editingNote)}>Save</button>
                    <button type="button" className="qs-link" onClick={() => setEditingNote(null)}>Cancel</button>
                  </div>
                </> : <>
                  <NotePreview text={note.text} />
                  {owner === room.me.id && <div className="qs-actions">
                    <button type="button" className="qs-link" disabled={revealBusy} onClick={() => setEditingNote({ key: note.key, text: note.text })}>Edit</button>
                    <button type="button" className="qs-link" disabled={revealBusy} onClick={() => void updateReveal('delete', { key: note.key })}>Delete</button>
                  </div>}
                </>}
              </div>)}
            </article>) : <small>No notes have been revealed.</small>}
        </section>}
        {(paneWidth !== 29 || noteHeight !== 0 || researchPanelHeight !== 0) && <button className="qs-link qs-reset-pane" type="button" onClick={() => {
          resize('pane-width', setPaneWidth, 29); resize('note-height', setNoteHeight, 0); resize('research-panel-height', setResearchPanelHeight, 0);
        }}>Reset panel sizes</button>}
        {tab === 'people' && <section className="qs-panel qs-mobile-people">
          <div className="qs-line"><h2>People · {room.members.length}</h2><button type="button" className="qs-button" onClick={onPeople}>Manage / view</button></div>
          <div className="qs-actions" role="group" aria-label="People view">
            {['grid', 'list'].map(view => <button key={view} className="qs-button" type="button" aria-pressed={peopleView === view} onClick={() => setPeopleView(view)}>{view === 'grid' ? 'Grid' : 'List'}</button>)}
          </div>
          {tiles(people, peopleView === 'grid' ? 'qs-people-grid' : 'qs-people-list', layout === 'audio' || peopleView === 'list')}
          <h3>Speaking queue</h3>{queue.length ? <ol>{queue.map(person => <li key={person.id}>{person.name}</li>)}</ol> : <small>No hands raised.</small>}
        </section>}
      </aside>
      {tab !== 'docs' && tab !== 'people' && <button type="button" className="qs-mobile-research" onClick={() => setResearchOpen(true)}><span />Research <small>Word, root, tafsir or topic</small></button>}
    </main>
    <footer className="qs-bottom">
      {showShare ? <span className="qs-share-footer-spacer" aria-hidden="true" /> : layout === 'strip' || layout === 'audio' ? tiles(room.members, 'qs-strip', layout === 'audio') : <span />}
      <CallControls rtc={rtc} settings={settings} shareMenu={shareMenu} onShareMenu={() => setShareMenu(open => !open)} documentReady={documentReady}
        onDocumentShare={() => { setShareMenu(false); setTab('docs'); void documentControls.current?.present(); }}
        onDocumentStop={study.document && (host || study.document.presenter === room.me.id) ? () => {
          setShareMenu(false); void documentControls.current?.stop();
        } : undefined} onSettings={() => setMediaOpen(true)} onHand={onHand}
        raised={room.members.some(person => person.id === room.me.id && person.raised)} onPeople={onPeople} onInvite={onInvite}
        inviteCount={room.pending?.length || 0} onExtend={onExtend} onLeave={onLeave} onEnd={onEnd} host={host}
        onFullscreen={onFullscreen} fullscreen={fullscreen} layout={layout} setLayout={chooseLayout} />
    </footer>
    {mediaOpen && <Suspense fallback={<p role="status">Loading device settings…</p>}><DeviceSettings settings={settings} close={() => setMediaOpen(false)} apply={values => { setSettings(values); setMediaOpen(false); }} /></Suspense>}
    <dialog className="qs-modal qs-research-sheet" style={{ "--qs-research-height": researchHeight + "dvh" }} ref={researchDialog} onCancel={event => { event.preventDefault(); setResearchOpen(false); }}>
      <ResizeHandle className="qs-height-handle" label="Research sheet height" axis="up" value={researchHeight} minimum={35} maximum={88}
        onChange={value => resize('research-height', setResearchHeight, value)} />
      <header className="qs-line"><h2>Research</h2><button className="qs-icon" type="button" aria-label="Close research" onClick={() => setResearchOpen(false)}><X size={17} /></button></header><Research {...researchProps} />
    </dialog>
    {passageOpen && <Passage ayah={ayah} chapters={chapters} error={passageError} clearError={() => setPassageError('')} close={() => setPassageOpen(false)} save={data => lead('passage', data)} />}
    <RoomAudio rtc={rtc} />
    {recitation && <LocalRecitation recitation={recitation} onProgress={setPlayback} onStop={stopRecitation} onError={onError} />}
  </div>;
}

function Passage({ ayah, chapters, error, clearError, close, save }) {
  const [chapter, verse] = ayah.split(':');
  const [surahSearch, setSurahSearch] = useState(chapter);
  const [verseInput, setVerseInput] = useState(verse);
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);

  const normalize = value => String(value || '')
    .toLocaleLowerCase()
    .replace(/^(surah|sura)\s*/i, '')
    .replace(/[^a-z0-9\u0600-\u06ff]+/gi, ' ')
    .replace(/^al\s+/, '')
    .trim();

  const resolveChapter = () => {
    const query = String(surahSearch || '').trim();
    const colonMatch = query.match(/(\d{1,3})\s*[:.]\s*(\d{1,3})/);
    if (colonMatch) {
      return chapters.find(item => item.id === Number(colonMatch[1]));
    }

    const exactNumber = query.match(/^\s*(?:surah|sura)?\s*(\d{1,3})\s*$/i);
    if (exactNumber) return chapters.find(item => item.id === Number(exactNumber[1]));

    const normalizedQuery = normalize(query);
    return chapters.find(item => {
      const simpleName = normalize(item.name);
      const arabicName = normalize(item.name_arabic);
      return simpleName === normalizedQuery || arabicName === normalizedQuery ||
        simpleName.replace(/\s/g, '').includes(normalizedQuery.replace(/\s/g, '')) ||
        normalizedQuery.replace(/\s/g, '').includes(simpleName.replace(/\s/g, ''));
    });
  };

  return <dialog className="qs-modal qs-passage" ref={dialog} onCancel={event => { event.preventDefault(); close(); }}>
    <header className="qs-line"><h2>Change ayah · {ayah}</h2><button className="qs-icon" type="button" aria-label="Close passage settings" onClick={close}><X size={17} /></button></header>
    <form className="qs-translation-fields" onChange={clearError} onSubmit={event => {
      event.preventDefault();
      const selectedChapter = resolveChapter();
      const colonMatch = String(surahSearch || '').match(/(\d{1,3})\s*[:.]\s*(\d{1,3})/);
      const selectedVerse = colonMatch ? colonMatch[2] : verseInput;
      if (!selectedChapter) {
        clearError();
        save({ chapter: '', first: selectedVerse });
        return;
      }
      save({ chapter: String(selectedChapter.id), first: selectedVerse });
    }}>
      <label>Surah name or number
        <input
          name="chapter"
          type="text"
          list="mauiza-surah-options"
          value={surahSearch}
          onChange={event => setSurahSearch(event.target.value)}
          placeholder="e.g. Al-Baqarah or 2"
          required
        />
        <datalist id="mauiza-surah-options">
          {chapters.map(item => <option key={item.id} value={`${item.name} · ${item.id}`} />)}
        </datalist>
      </label>
      <label>Verse / ayah number
        <input
          name="first"
          type="number"
          min="1"
          max="286"
          value={verseInput}
          onChange={event => setVerseInput(event.target.value)}
          placeholder="e.g. 16"
          required
        />
      </label>
      <button className="qs-button qs-primary" type="submit">Open ayah</button>
      {error && <p className="qs-error" role="alert">{error}</p>}
    </form>
  </dialog>;
}
