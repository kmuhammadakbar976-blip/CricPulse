import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <section className="container page-pad">
      <div className="state-box">
        <h3>Page not found</h3>
        <p>That address doesn’t match anything in CricPulse. Check the link, or head back to the home page.</p>
        <Link to="/" className="btn btn-primary">
          Back to home
        </Link>
      </div>
    </section>
  );
}
