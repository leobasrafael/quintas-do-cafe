/** Logotipo da Quintas do Café (public/logo.png). */
export function LogoMark() {
  return <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Quintas do Café" width={44} height={44} style={{ display: 'block', height: 44, width: 'auto' }} />;
}

export function Logo() {
  return (
    <span className="brand" style={{ justifyContent: 'center' }}>
      <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Quintas do Café" width={120} height={120} style={{ display: 'block', height: 120, width: 'auto' }} />
    </span>
  );
}
