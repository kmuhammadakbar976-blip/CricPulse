import { useMemo } from 'react';
import { api } from '../../api/endpoints.js';
import { useAsync } from '../../hooks/useAsync.js';
import { asArray } from '../../lib/safe.js';
import CrudSection from './CrudSection.jsx';

// The database only accepts these stream types and statuses
const TYPES = [
  { value: 'demo', label: 'Demo (simulated broadcast)' },
  { value: 'hls', label: 'HLS (.m3u8 link)' },
  { value: 'mp4', label: 'MP4 (direct video link)' }
];
const STATUSES = [
  { value: 'live', label: 'Live' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'offline', label: 'Offline' }
];

const typeLabel = (v) => TYPES.find((t) => t.value === v)?.label.split(' (')[0] || v;

export default function StreamsAdmin() {
  const matchesQ = useAsync(() => api.matches.list().catch(() => []), []);

  const fields = useMemo(
    () => [
      {
        name: 'match_id',
        label: 'Match',
        type: 'select',
        required: true,
        createOnly: true,
        wide: true,
        options: asArray(matchesQ.data).map((m) => ({ value: m.id, label: m.title })),
        hint: 'A stream is tied to its match when it is created.'
      },
      { name: 'title', label: 'Stream title', type: 'text', required: true, wide: true },
      { name: 'stream_type', label: 'Type', type: 'select', required: true, default: 'demo', options: TYPES },
      { name: 'status', label: 'Status', type: 'select', required: true, default: 'live', options: STATUSES },
      {
        name: 'stream_url',
        label: 'Stream link',
        type: 'url',
        required: true,
        wide: true,
        placeholder: 'https://example.com/live/index.m3u8',
        hint: 'Demo streams can use offline-demo://match/1. HLS needs a .m3u8 link and internet access.'
      },
      { name: 'quality_options', label: 'Quality options', type: 'text', default: '1080p,720p,480p,360p', hint: 'Comma separated.' },
      {
        name: 'fallback_message',
        label: 'Message when the feed fails',
        type: 'text',
        wide: true,
        default: 'Stream currently unavailable. Follow live ball-by-ball updates below.'
      }
    ],
    [matchesQ.data]
  );

  const columns = [
    {
      key: 'title',
      label: 'Stream',
      render: (s) => (
        <span>
          {s.title}
          <span className="admin-sub">{s.match_title}</span>
        </span>
      )
    },
    { key: 'type', label: 'Type', render: (s) => typeLabel(s.stream_type) },
    {
      key: 'status',
      label: 'Status',
      render: (s) => <span className={`badge ${s.status === 'live' ? 'badge-live' : s.status === 'upcoming' ? 'badge-accent' : 'badge-muted'}`}>{s.status}</span>
    },
    { key: 'url', label: 'Link', render: (s) => <span className="admin-url">{s.stream_url}</span> }
  ];

  return (
    <CrudSection
      title="Streams"
      blurb="Attach a video feed to a match. Only demo, HLS and MP4 sources are supported."
      singular="Stream"
      load={() => api.streams.list().then(asArray)}
      columns={columns}
      fields={fields}
      create={api.streams.create}
      update={api.streams.update}
      remove={api.streams.remove}
      rowTitle={(s) => s.title}
      searchText={(s) => [s.title, s.match_title].filter(Boolean).join(' ')}
    />
  );
}
