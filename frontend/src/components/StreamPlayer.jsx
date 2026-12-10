import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Radio, TvMinimalPlay } from 'lucide-react';
import { fmtMatchDate, fmtScore, inningsFor } from '../lib/format.js';
import { asArray } from '../lib/safe.js';

// What kind of source is this stream?
export function streamKind(stream) {
  const url = String(stream?.stream_url || '');
  const type = String(stream?.stream_type || '').toLowerCase();
  if (/\.m3u8(\?|#|$)/i.test(url) || type === 'hls') return 'hls';
  if (/\.(mp4|webm|ogv|ogg)(\?|#|$)/i.test(url) || type === 'mp4' || type === 'file') return 'file';
  if (url.startsWith('offline-demo://') || type === 'demo') return 'demo';
  if (/^https?:\/\//i.test(url)) return 'external';
  return 'demo';
}

const parseQualities = (s) =>
  String(s || '')
    .split(',')
    .map((q) => q.trim())
    .filter(Boolean);

function Stage({ stream, children }) {
  return (
    <div className="stage">
      <div className="stage-art" aria-hidden="true" />
      <div className="stage-body">{children}</div>
      <span className="stage-title">{stream.title}</span>
    </div>
  );
}

// Simulated broadcast panel for demo feeds, with a live scoreboard over the outfield.
function DemoStage({ stream, match, quality }) {
  const live = stream.status === 'live';
  const sides = match
    ? [1, 2].map((side) => {
        const id = match[`team${side}_id`];
        const list = inningsFor(match, id);
        return { short: match[`team${side}_short`], score: list.length ? list.map(fmtScore).join(' & ') : '' };
      })
    : [];

  return (
    <Stage stream={stream}>
      <div className="stage-top">
        {live ? (
          <span className="badge badge-live">
            <span className="pulse-dot" aria-hidden="true" />
            Live
          </span>
        ) : (
          <span className="badge">{stream.status === 'upcoming' ? 'Upcoming' : 'Ended'}</span>
        )}
        {quality && <span className="badge">{quality}</span>}
      </div>

      {match && live && (
        <div className="stage-score" aria-label="Live score">
          {sides.map((s) => (
            <div key={s.short}>
              <span>{s.short}</span>
              <b className="num">{s.score || '-'}</b>
            </div>
          ))}
        </div>
      )}

      <div className="stage-msg">
        <Radio size={30} aria-hidden="true" />
        {stream.status === 'upcoming' ? (
          <>
            <b>Stream starts with the match</b>
            {match?.match_date && <span>{fmtMatchDate(match.match_date)}</span>}
          </>
        ) : stream.status === 'live' ? (
          <>
            <b>Demo broadcast</b>
            <span>No video source is attached to this feed. {stream.fallback_message}</span>
          </>
        ) : (
          <>
            <b>This stream has ended</b>
            <span>{stream.fallback_message}</span>
          </>
        )}
      </div>
    </Stage>
  );
}

function HlsVideo({ stream, onLevels, levelRef, fallback }) {
  const videoRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let hls = null;
    let cancelled = false;
    setFailed(false);
    const video = videoRef.current;
    if (!video) return undefined;

    // hls.js is large, so it is only downloaded when an HLS stream is opened
    import('hls.js')
      .then(({ default: Hls }) => {
        if (cancelled) return;
        if (Hls.isSupported()) {
          hls = new Hls({ enableWorker: true });
          levelRef.current = hls;
          hls.loadSource(stream.stream_url);
          hls.attachMedia(video);
          hls.on(Hls.Events.MANIFEST_PARSED, (_e, data) => onLevels(asArray(data?.levels).map((l) => l.height).filter(Boolean)));
          hls.on(Hls.Events.ERROR, (_e, data) => {
            if (data?.fatal) setFailed(true);
          });
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
          video.src = stream.stream_url;
        } else {
          setFailed(true);
        }
      })
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
      levelRef.current = null;
      if (hls) hls.destroy();
    };
  }, [stream.stream_url, levelRef, onLevels]);

  if (failed) return fallback;
  return <video ref={videoRef} className="video" controls playsInline aria-label={stream.title} />;
}

export default function StreamPlayer({ stream, match }) {
  const kind = streamKind(stream);
  const qualities = useMemo(() => parseQualities(stream.quality_options), [stream.quality_options]);
  const [quality, setQuality] = useState('auto');
  const [levels, setLevels] = useState([]);
  const [fileFailed, setFileFailed] = useState(false);
  const hlsRef = useRef(null);

  useEffect(() => {
    setQuality('auto');
    setLevels([]);
    setFileFailed(false);
  }, [stream.id, stream.stream_url]);

  const unavailable = (
    <Stage stream={stream}>
      <div className="stage-msg">
        <TvMinimalPlay size={30} aria-hidden="true" />
        <b>Stream unavailable</b>
        <span>{stream.fallback_message || 'Follow the live commentary below.'}</span>
      </div>
    </Stage>
  );

  const options = kind === 'hls' ? levels.map((h) => `${h}p`) : kind === 'demo' ? qualities : [];

  const onQuality = (value) => {
    setQuality(value);
    if (kind === 'hls' && hlsRef.current) {
      const idx = value === 'auto' ? -1 : hlsRef.current.levels.findIndex((l) => `${l.height}p` === value);
      hlsRef.current.currentLevel = idx;
    }
  };

  let body;
  if (stream.status === 'ended' && kind !== 'demo') body = unavailable;
  else if (kind === 'hls') body = <HlsVideo stream={stream} onLevels={setLevels} levelRef={hlsRef} fallback={unavailable} />;
  else if (kind === 'file')
    body = fileFailed ? (
      unavailable
    ) : (
      <video className="video" controls playsInline src={stream.stream_url} aria-label={stream.title} onError={() => setFileFailed(true)} />
    );
  else if (kind === 'external')
    body = (
      <Stage stream={stream}>
        <div className="stage-msg">
          <ExternalLink size={30} aria-hidden="true" />
          <b>This stream plays on an external site</b>
          <a className="btn btn-primary" href={stream.stream_url} target="_blank" rel="noreferrer">
            Open stream
          </a>
        </div>
      </Stage>
    );
  else body = <DemoStage stream={stream} match={match} quality={quality === 'auto' ? qualities[0] : quality} />;

  return (
    <div className="player">
      {body}
      {options.length > 0 && (
        <div className="player-bar">
          <label className="field">
            <span className="player-bar-label">Quality</span>
            <select value={quality} onChange={(e) => onQuality(e.target.value)} aria-label="Stream quality">
              {kind === 'hls' && <option value="auto">Auto</option>}
              {options.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          </label>
          {kind === 'demo' && <span className="player-note">Simulated feed. Quality changes are for show.</span>}
        </div>
      )}
    </div>
  );
}
