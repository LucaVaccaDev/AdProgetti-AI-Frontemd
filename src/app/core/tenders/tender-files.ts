import { HttpEventType } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { TenderDocumentRequest, TenderDocumentReview } from '../ui/tender.models';
import { TendersService } from './tenders.service';

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

/** Why a document could not be opened, in words (the Hub answers with a status only). */
export function documentFailure(e: unknown): string {
  const status = (e as { status?: number } | null)?.status;
  if (status === 503) return 'Studio non collegato: il documento si apre quando il Mac dello studio è raggiungibile.';
  if (status === 504) return 'Lo studio non ha risposto in tempo: riprova tra poco.';
  if (status === 404) return 'Il documento non è più disponibile sul Mac dello studio.';
  if (status === 413) return 'Il documento supera i 100 MB e non può essere aperto da qui.';
  if (status === 403) return 'Non hai il permesso di aprire i documenti delle gare, oppure la funzione è disattivata.';
  return 'Impossibile aprire il documento: riprova tra poco.';
}

/** Why a document could not be sent, in words. */
export function uploadFailure(e: unknown): string {
  const status = (e as { status?: number } | null)?.status;
  if (status === 415) return 'Il file non è un PDF (o un PDF firmato .p7m): scegli il disciplinare in PDF.';
  if (status === 409) return 'Questo documento è già presente per la gara.';
  if (status === 404) return 'La gara non è più disponibile: aggiorna l’elenco.';
  if (status === 413) return 'Il documento supera i 100 MB.';
  if (status === 503) return 'Studio non collegato: il documento si può caricare quando il Mac dello studio è raggiungibile.';
  if (status === 504) return 'Lo studio non ha risposto in tempo: riprova tra poco.';
  if (status === 403) return 'Non hai il permesso di caricare documenti, oppure la funzione è disattivata.';
  if (status === 400 || status === 411) return 'Il file non è arrivato per intero: riprova.';
  return 'Impossibile caricare il documento: riprova tra poco.';
}

/** Why a judgement on a file could not be recorded, in words. */
export function reviewFailure(e: unknown): string {
  const status = (e as { status?: number } | null)?.status;
  if (status === 503) return 'Studio non collegato: la verifica si salva quando il Mac dello studio è raggiungibile.';
  if (status === 403) return 'Non hai il permesso di verificare i documenti.';
  if (!status && e instanceof Error && e.message) return e.message;
  return 'Impossibile salvare la verifica: riprova tra poco.';
}

/**
 * Open, save and upload the documents of a tender (D-31). Provided by each page that shows them, so every page has its own
 * messages. The file travels through the Hub without being kept there; it is only ever shown by the browser's own viewer.
 */
@Injectable()
export class TenderFiles {
  private readonly service = inject(TendersService);

  readonly error = signal<string | null>(null);
  readonly busy = signal(false);
  readonly upload = signal<{ name: string; percent: number } | null>(null);
  readonly done = signal<string | null>(null);

  private readonly reviewing = new Set<string>();

  /** Records a person's judgement on a doubtful file (D-74); a second click on the same file waits for the first. */
  review(r: TenderDocumentReview): void {
    if (this.reviewing.has(r.documentId)) return;
    this.reviewing.add(r.documentId);
    this.error.set(null);
    this.done.set(`Verifica di ${r.name} in corso…`);
    this.service.reviewDocument(r.tenderId, r.documentId, r.accepted).subscribe({
      next: () => {
        this.reviewing.delete(r.documentId);
        this.done.set(r.accepted ? `Confermato: ${r.name}. La lettura dei requisiti è in corso.` : `Rifiutato: ${r.name}. Il file non conta per la gara.`);
        for (const delay of [2000, 20000, 90000]) setTimeout(() => this.service.load().subscribe(), delay);
      },
      error: (e: unknown) => {
        this.reviewing.delete(r.documentId);
        this.done.set(null);
        this.error.set(reviewFailure(e));
      },
    });
  }

  /**
   * Shows a kept document in a window of its own. The window is opened at once, while the click still counts for the
   * browser, and receives the PDF when the studio has delivered it (a file is fetched with the session, so it cannot be a
   * plain link). No HTML from the file is put in the page.
   */
  view(r: TenderDocumentRequest): void {
    this.error.set(null);
    const popup = window.open('', '_blank');
    if (!popup) {
      this.error.set('Il browser ha bloccato la finestra: consenti i popup per questo sito e riprova.');
      return;
    }
    popup.opener = null;
    popup.document.title = r.name;
    popup.document.body.textContent = 'Apertura del documento in corso…';
    this.busy.set(true);
    this.service.document(r.tenderId, r.documentId, 'inline').subscribe({
      next: (blob) => {
        this.busy.set(false);
        const url = URL.createObjectURL(blob);
        popup.location.href = url;
        setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        popup.close();
        this.error.set(documentFailure(e));
      },
    });
  }

  download(r: TenderDocumentRequest): void {
    this.error.set(null);
    this.busy.set(true);
    this.service.document(r.tenderId, r.documentId, 'attachment').subscribe({
      next: (blob) => {
        this.busy.set(false);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = r.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.error.set(documentFailure(e));
      },
    });
  }

  /** Asks which file to send (the browser's own picker); the content is checked again by the Hub and by the studio. */
  choose(tenderId: string): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.p7m,application/pdf';
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (file) this.send(tenderId, file);
    });
    input.click();
  }

  private send(tenderId: string, file: File): void {
    this.error.set(null);
    this.done.set(null);
    if (file.size < 1 || file.size > MAX_UPLOAD_BYTES) {
      this.error.set(file.size < 1 ? 'Il file è vuoto.' : 'Il documento supera i 100 MB.');
      return;
    }
    this.upload.set({ name: file.name, percent: 0 });
    this.service.uploadDocument(tenderId, file).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.upload.set({ name: file.name, percent: Math.min(99, Math.round((100 * event.loaded) / event.total)) });
        } else if (event.type === HttpEventType.Response) {
          this.upload.set(null);
          this.done.set(`Documento caricato: ${file.name}. La lettura dei requisiti è in corso.`);
          // The studio updates the list when it has kept the file, and again when the requirements are read.
          for (const delay of [3000, 20000, 90000]) setTimeout(() => this.service.load().subscribe(), delay);
        }
      },
      error: (e: unknown) => {
        this.upload.set(null);
        this.error.set(uploadFailure(e));
      },
    });
  }
}
