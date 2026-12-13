jest.mock('expo-secure-store', () => ({}));
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

import { parsePending, PENDING_TTL_MS } from '../src/lib/pendingVerification';

const NOW = Date.UTC(2026, 11, 13, 12, 0, 0);
const saved = (email: unknown, savedAt: unknown) => JSON.stringify({ email, savedAt });

describe('parsePending', () => {
  it('devuelve el email si se guardó hace poco', () => {
    expect(parsePending(saved('ana@example.com', NOW - 60_000), NOW)).toBe('ana@example.com');
  });

  it('lo descarta después de 30 minutos', () => {
    expect(parsePending(saved('ana@example.com', NOW - PENDING_TTL_MS), NOW)).toBe('ana@example.com');
    expect(parsePending(saved('ana@example.com', NOW - PENDING_TTL_MS - 1), NOW)).toBeNull();
  });

  it('ignora datos vacíos, rotos, con otra forma o del futuro', () => {
    expect(parsePending(null, NOW)).toBeNull();
    expect(parsePending('no es json', NOW)).toBeNull();
    expect(parsePending(saved(123, NOW), NOW)).toBeNull();
    expect(parsePending(saved('ana@example.com', 'ayer'), NOW)).toBeNull();
    expect(parsePending(saved('ana@example.com', NOW + 60_000), NOW)).toBeNull();
  });
});
