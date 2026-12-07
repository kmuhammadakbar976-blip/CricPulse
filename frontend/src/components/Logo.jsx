import { Link } from 'react-router-dom';

export function BallMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="var(--ball)" />
      <path d="M7 7.5c5.5 3.2 5.5 13.8 0 17" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.9" />
      <path d="M25 7.5c-5.5 3.2-5.5 13.8 0 17" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.9" />
      <path d="M9.2 9.2l1.7 1M9.9 12.4l1.9.4M10.2 15.8h2M9.9 19.2l1.9-.4M9.2 22.6l1.7-1" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" opacity="0.8" />
      <path d="M22.8 9.2l-1.7 1M22.1 12.4l-1.9.4M21.8 15.8h-2M22.1 19.2l-1.9-.4M22.8 22.6l-1.7-1" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}

export default function Logo() {
  return (
    <Link to="/" className="logo" aria-label="CricPulse home">
      <BallMark />
      <span className="logo-word">CricPulse</span>
    </Link>
  );
}
