import { Injectable, signal } from '@angular/core';

/** Title and subtitle the current page shows in the shell header (docs/MENU_E_PAGINE.md §1). Set by `app-page-header`. */
@Injectable({ providedIn: 'root' })
export class PageContext {
  readonly title = signal<string | null>(null);
  readonly subtitle = signal<string | null>(null);
  private owner: object | null = null;

  set(owner: object, title: string, subtitle: string | null): void {
    this.owner = owner;
    this.title.set(title);
    this.subtitle.set(subtitle);
  }

  /** Only the page that set the title may clear it: the next page may already have replaced it. */
  release(owner: object): void {
    if (this.owner !== owner) return;
    this.owner = null;
    this.title.set(null);
    this.subtitle.set(null);
  }
}
