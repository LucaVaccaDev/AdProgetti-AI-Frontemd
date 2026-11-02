import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { authGuard, guestGuard, permissionGuard } from './auth.guard';
import { AuthService } from './auth.service';

class FakeAuth {
  authenticated = false;
  permissions: string[] = [];
  isAuthenticated = () => this.authenticated;
  hasPermission = (p: string) => this.permissions.includes(p);
}

describe('route guards', () => {
  let auth: FakeAuth;
  const run = (guard: ReturnType<typeof permissionGuard>) =>
    TestBed.runInInjectionContext(() => guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));

  beforeEach(() => {
    auth = new FakeAuth();
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthService, useValue: auth }] });
  });

  const target = (result: unknown) => TestBed.inject(Router).serializeUrl(result as UrlTree);

  it('authGuard sends anonymous users to login', () => {
    expect(target(run(authGuard))).toBe('/login');
    auth.authenticated = true;
    expect(run(authGuard)).toBe(true);
  });

  it('guestGuard keeps authenticated users out of login', () => {
    expect(run(guestGuard)).toBe(true);
    auth.authenticated = true;
    expect(target(run(guestGuard))).toBe('/');
  });

  it('permissionGuard requires the permission', () => {
    auth.authenticated = true;
    expect(target(run(permissionGuard('USERS_MANAGE')))).toBe('/');
    auth.permissions = ['USERS_MANAGE'];
    expect(run(permissionGuard('USERS_MANAGE'))).toBe(true);
  });
});
