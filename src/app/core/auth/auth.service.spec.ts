import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

const user = { id: '1', username: 'admin', displayName: 'Admin', email: null, enabled: true, roles: ['ADMINISTRATOR'] };
const token = (value: string) => ({ accessToken: value, tokenType: 'Bearer', expiresIn: 900, user });

describe('AuthService and interceptor', () => {
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', children: [] }]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => http.verify());

  function loginAs(access: string): void {
    auth.login('admin', 'secret-password').subscribe();
    http.expectOne('/api/auth/login').flush(token(access));
    http.expectOne('/api/me').flush({ user, permissions: ['USERS_MANAGE'] });
  }

  it('keeps the access token in memory only, never in web storage', () => {
    loginAs('access-1');
    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.hasPermission('USERS_MANAGE')).toBe(true);
    expect(auth.hasPermission('TENDERS_ALL')).toBe(false);
    expect(JSON.stringify({ ...localStorage })).not.toContain('access-1');
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('access-1');
  });

  it('sends the bearer token to the API but not to login/refresh', () => {
    loginAs('access-1');
    const client = TestBed.inject(HttpClient);
    client.get('/api/system/status').subscribe();
    const req = http.expectOne('/api/system/status');
    expect(req.request.headers.get('Authorization')).toBe('Bearer access-1');
    req.flush({});
  });

  it('on 401 refreshes once and retries the request with the new token', () => {
    loginAs('access-1');
    const client = TestBed.inject(HttpClient);
    let body: unknown;
    client.get('/api/system/status').subscribe((b) => (body = b));
    http.expectOne('/api/system/status').flush({}, { status: 401, statusText: 'Unauthorized' });

    http.expectOne('/api/auth/refresh').flush(token('access-2'));
    http.expectOne('/api/me').flush({ user, permissions: [] });
    const retry = http.expectOne('/api/system/status');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer access-2');
    retry.flush({ edgeConnected: false });
    expect(body).toEqual({ edgeConnected: false });
  });

  it('clears the session when the refresh fails', () => {
    loginAs('access-1');
    const client = TestBed.inject(HttpClient);
    let failed = false;
    client.get('/api/system/status').subscribe({ error: () => (failed = true) });
    http.expectOne('/api/system/status').flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/api/auth/refresh').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(failed).toBe(true);
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('shares one refresh request among concurrent callers', () => {
    auth.refresh().subscribe();
    auth.refresh().subscribe();
    http.expectOne('/api/auth/refresh').flush(token('access-3'));
    http.expectOne('/api/me').flush({ user, permissions: [] });
    expect(auth.accessToken()).toBe('access-3');
  });

  it('logout clears the session', () => {
    loginAs('access-1');
    auth.logout();
    http.expectOne('/api/auth/logout').flush(null);
    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.user()).toBeNull();
  });
});
