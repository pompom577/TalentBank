// Person D route-guard tests (TC-X-01/02/03). These encode the access-control
// *intent*: the wrong role must be turned away AND redirected to its own home,
// not just "return false" (CLAUDE.md Rule 9).
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { authGuard, roleGuard } from './guards';
import { AuthStore } from '../stores/auth.store';
import { UserRole } from '../../shared/models/models';

type AuthStub = Partial<{
  isLoading: () => boolean;
  isAuthenticated: () => boolean;
  role: () => UserRole | null;
}>;

function setup(auth: AuthStub) {
  const navigate = jest.fn();
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthStore, useValue: { isLoading: () => false, ...auth } },
      { provide: Router, useValue: { navigate } },
    ],
  });
  return navigate;
}

const route = {} as any;
const state = {} as any;

describe('roleGuard', () => {
  it('TC-X-02: candidate is blocked from /admin and sent to onboarding', async () => {
    const navigate = setup({ role: () => 'candidate' });
    const allowed = await TestBed.runInInjectionContext(() =>
      roleGuard('admin')(route, state),
    );
    expect(allowed).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/student/onboarding']);
  });

  it('TC-X-03: recruiter is blocked from /admin and sent to /employer', async () => {
    const navigate = setup({ role: () => 'recruiter' });
    const allowed = await TestBed.runInInjectionContext(() =>
      roleGuard('admin')(route, state),
    );
    expect(allowed).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/employer']);
  });

  it('admin is allowed into /admin without redirect', async () => {
    const navigate = setup({ role: () => 'admin' });
    const allowed = await TestBed.runInInjectionContext(() =>
      roleGuard('admin')(route, state),
    );
    expect(allowed).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('authGuard', () => {
  it('TC-X-01: unauthenticated user is redirected to /login', async () => {
    const navigate = setup({ isAuthenticated: () => false });
    const allowed = await TestBed.runInInjectionContext(() =>
      authGuard(route, state),
    );
    expect(allowed).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('authenticated user is allowed through', async () => {
    const navigate = setup({ isAuthenticated: () => true });
    const allowed = await TestBed.runInInjectionContext(() =>
      authGuard(route, state),
    );
    expect(allowed).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });
});
