import { Link } from 'react-router-dom';
import { Hammer } from 'lucide-react';

// Placeholder for sections that are built in later steps.
export default function ComingSoon({ title }) {
  return (
    <section className="container page-pad">
      <div className="state-box">
        <Hammer size={28} aria-hidden="true" />
        <h3>{title} is being built</h3>
        <p>This section isn’t available yet. Head back to the home page in the meantime.</p>
        <Link to="/" className="btn btn-primary">
          Back to home
        </Link>
      </div>
    </section>
  );
}
