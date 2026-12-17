import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

export function PairingCode({ value }: { value: string }) {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value); qr.make();
    const size = qr.getModuleCount();
    let path = '';
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
      if (qr.isDark(y, x)) path += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { size: size + 8, path };
  }, [value]);
  return <svg role="img" aria-label="Scan to pair with Ciel on Android" className="size-40 rounded-[8px] bg-white"
    viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges"><path d={path} fill="black" /></svg>;
}
