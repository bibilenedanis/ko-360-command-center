/** Çift tıklama koruması: aynı anahtar 1,5 sn içinde ikinci kez çağrılırsa false döner.
 * Buton "disabled" olana kadar geçen ilk render arasında gelen ikinci tıklamayı yakalar. */
const last = new Map<string, number>();
export function firstClick(key: string, windowMs = 1500): boolean {
  const now = Date.now();
  const t = last.get(key) ?? 0;
  if (now - t < windowMs) return false;
  last.set(key, now);
  return true;
}
