import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import { UiButtonComponent, UiCardComponent, UiTabsComponent } from '../../core/ui/ui';

/** Static description of a section page, supplied through the route `data`. */
export interface SectionData {
  category: string;
  title: string;
  subtitle?: string;
  /** Secondary tabs from docs/MENU_E_PAGINE.md (e.g. "Da verificare", "Quarantena"). */
  tabs?: readonly string[];
  /** Header actions. Shown disabled until the feature exists. */
  actions?: readonly string[];
  /** One line telling what the section will contain. */
  summary: string;
  /** Release in which the section becomes operational, when the capitolato states it. */
  release?: number;
}

/**
 * Structure of a section whose data does not exist yet. It shows the real layout (header, tabs, actions) and an
 * honest empty state: no invented figures are ever presented as real (capitolato sez. 39).
 */
@Component({
  selector: 'app-section-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, UiButtonComponent, UiCardComponent, UiTabsComponent],
  template: `
    <app-page-header [category]="data().category" [title]="data().title" [subtitle]="data().subtitle ?? ''">
      @for (a of data().actions ?? []; track a; let last = $last) {
        <button uiButton [variant]="last ? 'primary' : 'secondary'" type="button" disabled>{{ a }}</button>
      }
    </app-page-header>

    @if (tabs().length) {
      <ui-tabs [label]="data().title" [tabs]="tabs()" [selected]="current() ?? ''" (selectedChange)="tab.set($event)" />
    }

    <ui-card class="body" [title]="current() ?? data().title" aria-live="polite">
      <p class="empty">{{ data().summary }}</p>
      <p class="muted">
        Nessun dato disponibile.
        @if (data().release) {
          Questa sezione sarà attiva nella Release {{ data().release }}.
        } @else {
          Questa sezione non è ancora collegata ai dati dello studio.
        }
      </p>
    </ui-card>
  `,
  styles: `
    ui-tabs { display: block; margin-bottom: var(--s2); }
    .body { min-height: 240px; }
  `,
})
export class SectionPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly data = toSignal(this.route.data.pipe(map((d) => d as SectionData)), {
    initialValue: this.route.snapshot.data as SectionData,
  });
  protected readonly tab = signal<string | null>(null);
  protected readonly current = computed(() => this.tab() ?? this.data().tabs?.[0] ?? null);
  protected readonly tabs = computed(() => (this.data().tabs ?? []).map((t) => ({ id: t, label: t })));
}
