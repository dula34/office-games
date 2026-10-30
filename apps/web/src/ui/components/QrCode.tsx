import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeProps {
  value: string;
  size: number;
}

/** Always dark-on-white with a quiet zone, so phones scan it in both themes. */
export function QrCode({ value, size }: QrCodeProps) {
  const [source, setSource] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(value, { width: size * 2, margin: 2, errorCorrectionLevel: 'M' }).then(
      (url) => {
        if (!cancelled) setSource(url);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!source) return <div style={{ width: size, height: size }} />;
  return (
    <img
      src={source}
      width={size}
      height={size}
      alt="QR kód na pripojenie"
      style={{ borderRadius: 12, background: '#fff' }}
    />
  );
}
