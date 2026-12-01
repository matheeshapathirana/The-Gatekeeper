// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it } from 'vitest';
import { urlParts } from './urlParts';

describe('urlParts', () => {
  it('splits scheme, host and path', () => {
    expect(urlParts('http://payfiow.com/secure')).toEqual({ scheme: 'http://', host: 'payfiow.com', rest: '/secure' });
  });

  it('keeps the whole lookalike host', () => {
    expect(urlParts('https://ravenmoor.com.login-portal.net/staff').host).toBe('ravenmoor.com.login-portal.net');
  });

  it('keeps a port with the host and the query and hash in the rest', () => {
    expect(urlParts('https://cloudbox.com:8443/login?next=%2Ffiles#top')).toEqual({
      scheme: 'https://',
      host: 'cloudbox.com:8443',
      rest: '/login?next=%2Ffiles#top',
    });
  });

  it('does not invent a trailing slash', () => {
    expect(urlParts('https://payflow.com')).toEqual({ scheme: 'https://', host: 'payflow.com', rest: '' });
  });

  it('shows an unparseable address whole, as the host', () => {
    expect(urlParts('not a url')).toEqual({ scheme: '', host: 'not a url', rest: '' });
  });
});
