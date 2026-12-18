import { describe, expect, it } from 'vitest';
import { DEFAULT_SIGNATURE_API_URL, effectiveSignatureBaseUrl, isValidSignatureApiUrl, normalizeSignatureApiUrl,
  parseArtistSignature, signatureApiUrlOrDefault, useArtistSignatureSettings } from './artistSignature';

describe('artistSignature helpers', () => {
  it('restores the official default for empty saved settings and preserves custom servers', () => {
    expect(DEFAULT_SIGNATURE_API_URL).toBe('https://signature.ciel.party');
    expect(signatureApiUrlOrDefault('  ')).toBe(DEFAULT_SIGNATURE_API_URL);
    expect(signatureApiUrlOrDefault(' https://custom.example/ ')).toBe('https://custom.example');
    const settings = useArtistSignatureSettings.getState();
    settings.hydrate({ enabled: false, apiUrl: '' });
    expect(useArtistSignatureSettings.getState()).toMatchObject({ enabled: false, apiUrl: DEFAULT_SIGNATURE_API_URL });
    settings.hydrate({ enabled: true, apiUrl: 'https://custom.example/' });
    expect(useArtistSignatureSettings.getState()).toMatchObject({ enabled: true, apiUrl: 'https://custom.example' });
    settings.hydrate({ enabled: true, apiUrl: DEFAULT_SIGNATURE_API_URL });
  });
  it('normalizes and validates signature API URLs like Android AppSettings', () => {
    expect(normalizeSignatureApiUrl('  https://sigs.example.com///  ')).toBe('https://sigs.example.com');
    expect(isValidSignatureApiUrl('https://sigs.example.com')).toBe(true);
    expect(isValidSignatureApiUrl('http://localhost:8080/')).toBe(true);
    expect(isValidSignatureApiUrl('ftp://sigs.example.com')).toBe(false);
    expect(effectiveSignatureBaseUrl(false, 'https://sigs.example.com')).toBeNull();
    expect(effectiveSignatureBaseUrl(true, 'https://sigs.example.com/')).toBe('https://sigs.example.com');
  });

  it('returns null when ambiguous matches[] exist without signatures[]', () => {
    expect(parseArtistSignature(JSON.stringify({ matches: [{ name: 'A' }, { name: 'B' }] }))).toBeNull();
  });

  it('ranks license, SVG format, verification, panoramic bonus, then resolution area', () => {
    const body = JSON.stringify({
      signatures: [
        {
          url: 'https://img.example.com/raster-unverified.png',
          format: 'png',
          width: 800,
          height: 300,
          verification: 'unverified',
          license: { status: 'known' },
        },
        {
          asset: {
            url: 'https://img.example.com/vector-verified.svg',
            format: 'svg',
            width: 500,
            height: 200,
          },
          verification: 'artist_verified',
          license: { status: 'known' },
        },
      ],
    });
    expect(parseArtistSignature(body)).toEqual({
      imageUrl: 'https://img.example.com/vector-verified.svg',
      aspect: 2.5,
      format: 'svg',
    });
  });

  it('supports legacy original_url and plain-string asset shapes', () => {
    expect(
      parseArtistSignature(
        JSON.stringify({
          signatures: [{ asset: 'https://upload.wikimedia.org/sig.png?v=1' }],
        }),
      ),
    ).toEqual({
      imageUrl: 'https://upload.wikimedia.org/sig.png?v=1',
      aspect: 2.5,
      format: 'png',
    });

    expect(
      parseArtistSignature(
        JSON.stringify({
          signatures: [{ original_url: 'https://upload.wikimedia.org/sig.svg' }],
        }),
      ),
    ).toEqual({
      imageUrl: 'https://upload.wikimedia.org/sig.svg',
      aspect: 2.5,
      format: 'svg',
    });
  });
});
