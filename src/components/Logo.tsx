export function LogoMark() {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true">
      <rect width="512" height="512" rx="112" fill="#5b3a29" />
      <g fill="none" stroke="#f6f1eb" strokeWidth="28" strokeLinecap="round" strokeLinejoin="round">
        <path d="M136 220h200v70a90 90 0 0 1-90 90h-20a90 90 0 0 1-90-90z" />
        <path d="M336 240h22a42 42 0 0 1 0 84h-30" />
        <path d="M190 110c-14 20 14 38 0 58M246 110c-14 20 14 38 0 58M302 110c-14 20 14 38 0 58" />
      </g>
    </svg>
  );
}

export function Logo() {
  return (
    <span className="brand"><LogoMark /> <span>Quintas do Café</span></span>
  );
}
