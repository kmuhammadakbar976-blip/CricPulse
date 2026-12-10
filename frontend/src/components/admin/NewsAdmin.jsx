import { useMemo } from 'react';
import { Star } from 'lucide-react';
import { api } from '../../api/endpoints.js';
import { useAsync } from '../../hooks/useAsync.js';
import { useRefData } from '../../hooks/useRefData.js';
import { asArray } from '../../lib/safe.js';
import { timeAgo } from '../../lib/format.js';
import CrudSection from './CrudSection.jsx';

export default function NewsAdmin() {
  const refs = useRefData();
  const matchesQ = useAsync(() => api.matches.list().catch(() => []), []);

  const fields = useMemo(
    () => [
      { name: 'category_id', label: 'Category', type: 'select', required: true, options: refs.categories.map((c) => ({ value: c.id, label: c.name })) },
      { name: 'author', label: 'Author', type: 'text', default: 'CricPulse Editorial' },
      { name: 'title', label: 'Headline', type: 'text', required: true, wide: true },
      { name: 'summary', label: 'Summary', type: 'textarea', rows: 2, hint: 'Blank uses the first 180 characters of the article.' },
      { name: 'content', label: 'Article', type: 'textarea', rows: 10, required: true, hint: 'Start a new line for each paragraph.' },
      {
        name: 'match_id',
        label: 'Related match',
        type: 'select',
        nullable: true,
        options: asArray(matchesQ.data).map((m) => ({ value: m.id, label: m.title }))
      },
      { name: 'image_url', label: 'Image link', type: 'url', nullable: true, placeholder: 'Optional', hint: 'Needs internet access. Leave blank to use the default cover.' },
      { name: 'is_featured', label: 'Featured', type: 'checkbox', checkLabel: 'Pin this story to the top', wide: true }
    ],
    [refs.categories, matchesQ.data]
  );

  const columns = [
    {
      key: 'title',
      label: 'Headline',
      render: (a) => (
        <span className="admin-title">
          {Number(a.is_featured) === 1 && <Star size={13} aria-label="Featured" className="featured-star" />}
          <span>
            {a.title}
            <span className="admin-sub">{a.author}</span>
          </span>
        </span>
      )
    },
    { key: 'cat', label: 'Category', render: (a) => a.category_name },
    { key: 'when', label: 'Published', render: (a) => timeAgo(a.published_at) }
  ];

  return (
    <CrudSection
      title="News"
      blurb="Write match reports and features. New stories appear on the home page and the news page straight away."
      singular="Article"
      load={() => api.news.list().then(asArray)}
      columns={columns}
      fields={fields}
      create={api.news.create}
      update={api.news.update}
      remove={api.news.remove}
      rowTitle={(a) => a.title}
      searchText={(a) => [a.title, a.author, a.category_name].filter(Boolean).join(' ')}
    />
  );
}
