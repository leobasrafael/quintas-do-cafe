export interface Posicao { lat: number; lng: number; precisao: number }

export function pegarPosicao(): Promise<Posicao> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('Este aparelho não oferece localização'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, precisao: p.coords.accuracy }),
      (e) => reject(new Error(e.code === 1
        ? 'Permita o acesso à localização nas configurações do navegador para fazer o check-in'
        : 'Não foi possível obter a localização. Tente novamente em local aberto.')),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  });
}

export const linkMapa = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;
