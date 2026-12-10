import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, UserRound } from 'lucide-react';
import { api } from '../api/endpoints.js';
import { useAsync } from '../hooks/useAsync.js';
import { asArray } from '../lib/safe.js';
import { fmtDay, timeAgo } from '../lib/format.js';
import NewsCard, { NewsCover } from '../components/NewsCard.jsx';
import { ErrorState } from '../components/StateViews.jsx';
import '../styles/news.css';

export default function NewsArticle() {
  const { id } = useParams();
  const { data: article, loading, error, reload } = useAsync(() => api.news.get(id), [id]);
  const categoryId = article?.category_id;
  const moreQ = useAsync(
    () => (categoryId ? api.news.list({ categoryId }) : Promise.resolve([])),
    [categoryId]
  );

  const back = (
    <Link to="/news" className="back-link">
      <ArrowLeft size={15} aria-hidden="true" />
      All news
    </Link>
  );

  if (loading) {
    return (
      <div className="container page-pad">
        {back}
        <div className="skeleton" style={{ height: 380, borderRadius: 16 }} aria-hidden="true" />
      </div>
    );
  }
  if (error || !article) {
    const missing = error?.status === 404;
    return (
      <div className="container page-pad">
        {back}
        <ErrorState error={error} onRetry={missing ? undefined : reload} title={missing ? 'Article not found' : 'Couldn’t load this article'} />
      </div>
    );
  }

  const paragraphs = String(article.content || '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const more = asArray(moreQ.data)
    .filter((a) => a.id !== article.id)
    .slice(0, 3);

  return (
    <div className="container page-pad">
      {back}

      <article className="article">
        <header className="article-head">
          <Link to={`/news?category=${article.category_id}`} className="badge badge-accent">
            {article.category_name}
          </Link>
          <h1>{article.title}</h1>
          {article.summary && <p className="article-lede">{article.summary}</p>}
          <div className="article-meta">
            {article.author && (
              <span>
                <UserRound size={14} aria-hidden="true" /> {article.author}
              </span>
            )}
            <span>
              <CalendarDays size={14} aria-hidden="true" /> {fmtDay(article.published_at, true)}
              <small>{timeAgo(article.published_at)}</small>
            </span>
          </div>
          {article.match_id && (
            <Link to={`/match/${article.match_id}`} className="article-match">
              Related match: <b>{article.match_title}</b>
            </Link>
          )}
        </header>

        <NewsCover article={article} />

        <div className="article-body">
          {paragraphs.length === 0 ? <p>This article has no body text yet.</p> : paragraphs.map((p, i) => <p key={i}>{p}</p>)}
        </div>
      </article>

      {more.length > 0 && (
        <section className="block" aria-labelledby="more-h">
          <div className="section-head">
            <h2 id="more-h">More in {article.category_name}</h2>
            <Link to={`/news?category=${article.category_id}`} className="section-link">
              See all
            </Link>
          </div>
          <div className="news-page-grid">
            {more.map((a) => (
              <NewsCard key={a.id} article={a} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
