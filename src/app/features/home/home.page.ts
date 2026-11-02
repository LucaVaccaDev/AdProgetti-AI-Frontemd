import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { IconComponent } from '../../core/ui/icon.component';

interface Assistant {
  name: string;
  brief: string;
  icon: string;
  color: string;
  release: number;
}

// The six accesses of section 1.1. None is operational yet: each shows the release in which it arrives.
const ASSISTANTS: Assistant[] = [
  { name: 'Chat Studio', brief: 'Analisi, scrittura, ricerca nei documenti', icon: 'bot', color: 'green', release: 3 },
  { name: 'Claude', brief: 'Connessione a Revit e AutoCAD con MCP', icon: 'spark', color: 'coral', release: 7 },
  { name: 'Genera Immagini', brief: 'Render, concept, fotoinserimenti', icon: 'palette', color: 'purple', release: 6 },
  { name: 'Analisi Gare', brief: 'Bandi, requisiti, offerte tecniche', icon: 'trophy', color: 'amber', release: 5 },
  { name: 'Assistente Documenti', brief: 'Riassumi, confronta, estrai dati', icon: 'file', color: 'cyan', release: 3 },
  { name: 'Assistente BIM/CAD', brief: 'Supporto modellazione e disegno', icon: 'cube', color: 'turquoise', release: 7 },
];

type EdgeState = 'unknown' | 'connected' | 'disconnected';

@Component({
  selector: 'app-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <header class="hero">
      <div>
        <span class="overline">AD Progetti AI Hub</span>
        <h1>Buongiorno, {{ firstName() }}</h1>
      </div>
      <span class="status" [class.ok]="edge() === 'connected'" [class.ko]="edge() === 'disconnected'">
        <app-icon name="plug" [size]="15" />
        @switch (edge()) {
          @case ('connected') { Studio collegato }
          @case ('disconnected') { Studio non collegato }
          @default { Stato dello studio non disponibile }
        }
      </span>
    </header>

    <section class="panel">
      <div class="panel-head"><h2>Assistenti</h2><span class="muted">Non ancora attivi</span></div>
      <ul class="assistants">
        @for (a of assistants; track a.name) {
          <li class="assistant" aria-disabled="true">
            <span class="badge-icon" [attr.data-color]="a.color"><app-icon [name]="a.icon" /></span>
            <div>
              <strong>{{ a.name }}</strong>
              <small>{{ a.brief }}</small>
            </div>
            <span class="tag">Release {{ a.release }}</span>
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    .hero { display: flex; align-items: flex-end; justify-content: space-between; gap: 15px; margin-bottom: 21px; }
    .hero h1 { font-size: 27px; margin: 4px 0 0; }
    .status { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700;
      padding: 8px 12px; border-radius: 999px; background: #fff; border: 1px solid var(--border); color: var(--muted); }
    .status.ok { color: #0d7a4a; border-color: #bfe6d2; background: #effaf4; }
    .status.ko { color: #a4521a; border-color: #f1d4bb; background: #fff6ee; }
    .panel-head h2 { font-size: 15px; margin: 0; }
    .muted { color: var(--muted); font-size: 11px; }
    .assistants { list-style: none; margin: 0; padding: 0 13px 13px; display: grid; gap: 10px;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
    .assistant { display: flex; align-items: center; gap: 12px; padding: 13px; border: 1px solid var(--border-soft);
      border-radius: 10px; opacity: .72; }
    .assistant strong { display: block; font-size: 13px; }
    .assistant small { color: var(--muted); font-size: 11px; }
    .assistant .tag { margin-left: auto; }
    .badge-icon { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 10px; color: #fff; flex: none; }
    [data-color='green'] { background: #2e9e6b; } [data-color='coral'] { background: #e5785a; }
    [data-color='purple'] { background: #7d68d8; } [data-color='amber'] { background: #d99a1c; }
    [data-color='cyan'] { background: #1d9bc2; } [data-color='turquoise'] { background: #19a39a; }
    @media (max-width: 720px) { .hero { flex-direction: column; align-items: flex-start; } .hero h1 { font-size: 22px; } }
  `,
})
export class HomePage {
  private readonly auth = inject(AuthService);
  protected readonly assistants = ASSISTANTS;
  protected readonly firstName = () => (this.auth.user()?.displayName ?? '').split(/\s+/)[0] ?? '';

  protected readonly edge = toSignal(
    inject(HttpClient).get<{ edgeConnected: boolean }>('/api/system/status').pipe(
      map((s): EdgeState => (s.edgeConnected ? 'connected' : 'disconnected')),
      catchError(() => of<EdgeState>('unknown')),
    ),
    { initialValue: 'unknown' as EdgeState },
  );
}
