import { Link } from 'react-router-dom';
import { BallMark } from './Logo.jsx';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-turf" aria-hidden="true" />
      <div className="container footer-inner">
        <div className="footer-brand">
          <div className="footer-logo">
            <BallMark size={26} />
            <span className="logo-word">CricPulse</span>
          </div>
          <p>Live scores, scorecards, streaming and match intelligence. Works offline on your desktop.</p>
        </div>

        <nav className="footer-col" aria-label="Explore">
          <h4>Follow the game</h4>
          <Link to="/live">Live scores</Link>
          <Link to="/matches">Fixtures and results</Link>
          <Link to="/streams">Streams</Link>
        </nav>

        <nav className="footer-col" aria-label="Know the teams">
          <h4>Know the teams</h4>
          <Link to="/teams">Teams</Link>
          <Link to="/players">Players and stats</Link>
          <Link to="/news">News</Link>
        </nav>
      </div>
      <div className="container footer-base">
        <span>CricPulse is a Software Engineering course project.</span>
        <span>Ctrl K searches anywhere.</span>
      </div>
    </footer>
  );
}
