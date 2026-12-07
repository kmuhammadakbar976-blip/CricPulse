import { Link } from 'react-router-dom';
import { BarChart3, BookOpen, Newspaper, Trophy, Users } from 'lucide-react';
import { timeAgo } from '../lib/format.js';

const ICONS = {
  'match-reports': Newspaper,
  'match-intelligence': BarChart3,
  'team-news': Users,
  features: BookOpen
};

export function NewsCover({ article }) {
  const Icon = ICONS[article.category_slug] || Trophy;
  if (article.image_url) {
    return <img className="news-cover" src={article.image_url} alt="" loading="lazy" />;
  }
  return (
    <div className="news-cover news-cover-art" aria-hidden="true">
      <Icon size={34} strokeWidth={1.5} />
    </div>
  );
}

export default function NewsCard({ article, lead = false }) {
  return (
    <Link to={`/news/${article.id}`} className={`news-card${lead ? ' is-lead' : ''}`}>
      <NewsCover article={article} />
      <div className="news-body">
        <span className="badge badge-accent">{article.category_name}</span>
        <h3>{article.title}</h3>
        {lead && <p className="news-summary">{article.summary}</p>}
        <p className="news-meta">
          {article.author}
          <span>{timeAgo(article.published_at)}</span>
        </p>
      </div>
    </Link>
  );
}
