import { render } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from './hooks/auth.context';

vi.mock('./lib/rayfin-client', () => ({
  getRayfinClient: vi.fn(async () => {
    throw new Error('Not connected in unit test');
  }),
}));

import App from '@/App';

const mockAuth: AuthContextValue = {
  session: null,
  isAuthenticated: true,
  isLoading: false,
  canSignIn: false,
  signIn: async () => {},
  isSigningIn: false,
  signInError: null,
  config: { kind: 'ready' },
  error: null,
};

describe('App', () => {
  it('renders without throwing', () => {
    expect(() =>
      render(
        <AuthContext.Provider value={mockAuth}>
          <App />
        </AuthContext.Provider>
      )
    ).not.toThrow();
  });

  it('mounts content into the document', () => {
    render(
      <AuthContext.Provider value={mockAuth}>
        <App />
      </AuthContext.Provider>
    );
    expect(document.body).not.toBeEmptyDOMElement();
  });
});
