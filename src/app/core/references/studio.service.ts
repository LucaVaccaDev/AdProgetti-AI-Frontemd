import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, switchMap } from 'rxjs';
import { SystemService, describeFailure } from '../system/system.service';

export type TurnoverStatus = 'DICHIARATO' | 'PROVVISORIO';

export interface TurnoverYear {
  year: number;
  amount: number;
  status: TurnoverStatus;
  source: string;
}

export interface Qualification {
  code: string;
  note: string | null;
  expiresOn: string | null;
}

export interface Professional {
  id: number | null;
  name: string;
  siteRole: string | null;
  relation: string;
  professions: string[];
  register: string | null;
  registerNumber: string | null;
  registeredOn: string | null;
  qualifications: Qualification[];
  startedOn: string | null;
  endedOn: string | null;
  confirmed: boolean;
}

export interface StudioProfile {
  turnover: TurnoverYear[];
  staff: Professional[];
}

export const RELATIONS: Readonly<Record<string, string>> = {
  TITOLARE: 'Titolare',
  SOCIO: 'Socio',
  DIPENDENTE: 'Dipendente',
  COLLABORATORE: 'Collaboratore',
  NON_INDICATO: 'Rapporto non indicato',
};

export const PROFESSIONS: Readonly<Record<string, string>> = {
  ARCHITETTO: 'Architetto',
  INGEGNERE: 'Ingegnere',
  GEOLOGO: 'Geologo',
  GEOMETRA: 'Geometra',
};

export const QUALIFICATIONS: Readonly<Record<string, string>> = {
  STRUTTURE: 'Strutture',
  IMPIANTI: 'Impianti',
  ANTINCENDIO: 'Antincendio',
  ACUSTICA: 'Tecnico acustico',
  EGE: 'Esperto in gestione dell’energia (EGE)',
  CAM: 'Criteri minimi ambientali (CAM)',
  SICUREZZA: 'Coordinatore della sicurezza',
  BIM_SPECIALIST: 'BIM specialist',
  BIM_COORDINATOR: 'BIM coordinator',
  BIM_MANAGER: 'BIM manager',
  CDE_MANAGER: 'CDE manager',
};

const STUDIO_ERRORS: Readonly<Record<string, string>> = {
  NOT_FOUND: 'Persona non trovata.',
  DUPLICATE_NAME: 'Esiste già una persona con questo nome.',
  FUTURE_YEAR: 'L’anno non può essere nel futuro.',
};

/**
 * Turnover and professionals of the studio (D-67) are kept by the Edge: every call is a command through the Hub, which
 * erases what it carried. Nothing is stored in the browser.
 */
@Injectable({ providedIn: 'root' })
export class StudioService {
  private readonly http = inject(HttpClient);
  private readonly system = inject(SystemService);

  profile(): Observable<StudioProfile> {
    return this.run(this.http.get<{ commandId: string }>('/api/studio'));
  }

  saveTurnover(t: TurnoverYear): Observable<StudioProfile> {
    const body = { amount: t.amount, status: t.status, source: t.source };
    return this.run(this.http.put<{ commandId: string }>(`/api/studio/turnover/${t.year}`, body));
  }

  saveProfessional(p: Professional): Observable<StudioProfile> {
    const { id, ...body } = p;
    return this.run(
      id === null
        ? this.http.post<{ commandId: string }>('/api/studio/staff', body)
        : this.http.put<{ commandId: string }>(`/api/studio/staff/${id}`, body),
    );
  }

  removeProfessional(id: number): Observable<StudioProfile> {
    return this.run(this.http.delete<{ commandId: string }>(`/api/studio/staff/${id}`));
  }

  private run(request: Observable<{ commandId: string }>): Observable<StudioProfile> {
    return request.pipe(
      switchMap((r) => this.system.await<StudioProfile>(r.commandId)),
      map((c) => {
        if (c.status === 'SUCCEEDED' && c.result) {
          return c.result;
        }
        throw new Error((c.errorCode && STUDIO_ERRORS[c.errorCode]) || describeFailure(c));
      }),
    );
  }
}
