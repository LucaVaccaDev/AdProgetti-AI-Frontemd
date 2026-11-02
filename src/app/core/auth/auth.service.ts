import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, switchMap, tap } from 'rxjs';
import { MeResponse, TokenResponse, User } from './auth.models';

/**
 * Session state. The access token lives only in memory (never localStorage/sessionStorage, CLAUDE.md 9.10);
 * the refresh token is an HttpOnly cookie that JavaScript cannot read.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly tokenState = signal<string | null>(null);
  private readonly userState = signal<User | null>(null);
  private readonly permissionsState = signal<readonly string[]>([]);
  private refreshInFlight$: Observable<boolean> | null = null;

  readonly user = this.userState.asReadonly();
  readonly permissions = this.permissionsState.asReadonly();
  readonly isAuthenticated = computed(() => this.tokenState() !== null);

  accessToken(): string | null {
    return this.tokenState();
  }

  hasPermission(permission: string): boolean {
    return this.permissionsState().includes(permission);
  }

  login(username: string, password: string): Observable<void> {
    return this.http.post<TokenResponse>('/api/auth/login', { username, password }).pipe(
      tap((response) => this.tokenState.set(response.accessToken)),
      switchMap(() => this.loadProfile()),
    );
  }

  /** Tries to get a new access token from the refresh cookie. Concurrent calls share one request. */
  refresh(): Observable<boolean> {
    if (!this.refreshInFlight$) {
      this.refreshInFlight$ = this.http.post<TokenResponse>('/api/auth/refresh', {}).pipe(
        tap((response) => this.tokenState.set(response.accessToken)),
        switchMap(() => this.loadProfile()),
        map(() => true),
        catchError(() => {
          this.clear();
          return of(false);
        }),
        finalize(() => (this.refreshInFlight$ = null)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }
    return this.refreshInFlight$;
  }

  logout(): void {
    const done = () => {
      this.clear();
      void this.router.navigate(['/login']);
    };
    if (!this.tokenState()) {
      done();
      return;
    }
    this.http.post<void>('/api/auth/logout', {}).pipe(catchError(() => of(undefined))).subscribe(done);
  }

  /** Drops the session in memory (used when refresh fails). */
  clear(): void {
    this.tokenState.set(null);
    this.userState.set(null);
    this.permissionsState.set([]);
  }

  private loadProfile(): Observable<void> {
    return this.http.get<MeResponse>('/api/me').pipe(
      tap((me) => {
        this.userState.set(me.user);
        this.permissionsState.set(me.permissions);
      }),
      map(() => undefined),
    );
  }
}
