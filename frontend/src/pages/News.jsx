import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { api } from '../api/endpoints.js';
import { useAsync } from '../hooks/useAsync.js';
import { asArray } from '../lib/safe.js';
import PageHeader from '../components/PageHeader.jsx';
import NewsCard from '../components/NewsCard.jsx';
import { CardSkeletons, EmptyState, ErrorState } from '../components/StateViews.jsx';
import '../styles/news.css';

export default function News() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || 'all';
  const q = params.get('q') || '';

  const setParam = (key, value) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (!value || value === 'all') next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true }
    );

  // Typing updates the box straight away; the URL (and the request) follow after a short pause
  const [input, setInput] = useState(q);
  useEffect(() => {
    if (input === q) return undefined;
    const timer = setTimeout(() => setParam('q', input.trim()), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);
  useEffect(() => setInput(q), [q]);

  const categoriesQ = useAsync(() => api.news.categories().catch(() => []), []);
  const newsQ = useAsync(
    () => api.news.list({ categoryId: category === 'all' ? undefined : category, search: q || undefined }),
    [category, q]
  );

  const categories = asArray(categoriesQ.data);
  const articles = asArray(newsQ.data);
  const filtered = category !== 'all' || q !== '';
  const [lead, ...rest] = articles;

  return (
    <div className="container page-pad">
      <PageHeader title="News" subtitle="Match reports, team news and data-driven analysis." />

      <div className="filters">
        <label className="field field-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={input}
            placeholder="Search articles"
            aria-label="Search articles"
            onChange={(e) => setInput(e.target.value)}
          />
        </label>
      </div>

      <div className="chip-row" role="tablist" aria-label="Category">
        <button type="button" role="tab" aria-selected={category === 'all'} className={`chip${category === 'all' ? ' is-on' : ''}`} onClick={() => setParam('category', 'all')}>
          All stories
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={category === String(c.id)}
            className={`chip${category === String(c.id) ? ' is-on' : ''}`}
            title={c.description}
            onClick={() => setParam('category', String(c.id))}
          >
            {c.name}
          </button>
        ))}
        {filtered && (
          <button type="button" className="chip chip-clear" onClick={() => setParams({}, { replace: true })}>
            <X size={14} aria-hidden="true" />
            Clear filters
          </button>
        )}
      </div>

      {newsQ.loading && !newsQ.data && <CardSkeletons count={4} height={200} />}
      {newsQ.error && <ErrorState error={newsQ.error} onRetry={newsQ.reload} title="Couldn’t load news" />}
      {!newsQ.loading && !newsQ.error && articles.length === 0 && (
        <EmptyState title="No articles found">
          {filtered ? 'Nothing matches those filters. Try a different search or category.' : 'Articles published in the admin console appear here.'}
        </EmptyState>
      )}

      {articles.length > 0 && (
        <div className="news-page-grid">
          {lead && !filtered ? <NewsCard article={lead} lead /> : lead && <NewsCard article={lead} />}
          {rest.map((a) => (
            <NewsCard key={a.id} article={a} />
          ))}
        </div>
      )}
    </div>
  );
}
