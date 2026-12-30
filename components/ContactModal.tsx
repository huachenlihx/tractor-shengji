'use client';

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { Eraser, Paperclip, Send, X } from 'lucide-react';

import AntiBotVerification, { AntiBotHandle } from './AntiBotVerification';
import {
  getContactCategories,
  sendContactMessage,
  type ContactCategory,
} from '@/lib/contact-api';

type ContactForm = {
  sender_name: string;
  sender_email: string;
  category: string;
  subject: string;
  message: string;
};

const INITIAL_FORM: ContactForm = {
  sender_name: '',
  sender_email: '',
  category: '',
  subject: '',
  message: '',
};

const MAX_FILES = 5;
const MAX_TOTAL_BYTES = 5 * 1024 * 1024;
const ACCEPTED_EXTENSIONS =
  '.jpg,.jpeg,.png,.gif,.webp,.bmp,.tiff,.heic,.pdf,.txt,.doc,.docx,.xls,.xlsx,.zip';

const fieldClass =
  'w-full rounded-lg border border-white/20 bg-jade-deep px-3 py-2.5 text-sm text-ivory outline-none transition placeholder:text-ivory/45 focus:border-gold focus:ring-2 focus:ring-gold/20 disabled:cursor-not-allowed disabled:opacity-55';
const secondaryButton =
  'inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/25 bg-transparent px-3.5 py-2 text-sm text-ivory transition hover:border-gold/70 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-45';

export default function ContactModal() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ContactForm>(INITIAL_FORM);
  const [categories, setCategories] = useState<ContactCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [antiReady, setAntiReady] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const antiRef = useRef<AntiBotHandle>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) setOpen(false);
    };

    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, busy]);

  useEffect(() => {
    if (!status || busy) return;
    const timer = window.setTimeout(() => setStatus(''), 5000);
    return () => window.clearTimeout(timer);
  }, [status, busy]);

  useEffect(() => {
    if (!open || categories.length) return;

    setCategoriesLoading(true);
    getContactCategories()
      .then((data) => {
        setCategories(data);
        setForm((current) => ({
          ...current,
          category: current.category || data[0]?.value || '',
        }));
      })
      .catch(() => setError('Could not load contact categories. Please try again later.'))
      .finally(() => setCategoriesLoading(false));
  }, [open, categories.length]);

  function update(name: keyof ContactForm, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
    setError('');
    setStatus('');
  }

  function clearForm() {
    setForm({ ...INITIAL_FORM, category: categories[0]?.value || '' });
    setFiles([]);
    if (fileRef.current) fileRef.current.value = '';
    setError('');
    setStatus('');
    void antiRef.current?.reset();
  }

  function applyFiles(selected: File[]) {
    if (selected.length > MAX_FILES) {
      setFiles([]);
      if (fileRef.current) fileRef.current.value = '';
      setError(`Please select no more than ${MAX_FILES} files.`);
      return;
    }

    const total = selected.reduce((sum, file) => sum + file.size, 0);
    if (total > MAX_TOTAL_BYTES) {
      setFiles([]);
      if (fileRef.current) fileRef.current.value = '';
      setError('The total attachment size must be 5 MB or less.');
      return;
    }

    setFiles(selected);
    setError('');
    setStatus('');
  }

  function onFilesChange(event: ChangeEvent<HTMLInputElement>) {
    applyFiles(Array.from(event.target.files || []));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();

    const antiBot = antiRef.current?.getPayload();
    if (!antiBot) {
      setError('Please complete human verification.');
      return;
    }

    setBusy(true);
    setError('');
    setStatus('Sending your message…');

    const body = new FormData();
    body.append('sender_name', form.sender_name.trim());
    body.append('sender_email', form.sender_email.trim());
    body.append('category', form.category);
    body.append('subject', form.subject.trim());
    body.append('message', form.message.trim());
    body.append('anti_bot', JSON.stringify(antiBot));
    files.forEach((file) => body.append('attachments', file));

    try {
      const data = await sendContactMessage(body);
      setStatus(data.message || 'Your message has been sent.');
      setForm({ ...INITIAL_FORM, category: categories[0]?.value || '' });
      setFiles([]);
      if (fileRef.current) fileRef.current.value = '';
      await antiRef.current?.reset();
    } catch (err) {
      let message = 'Your message could not be sent. Please review the form and try again.';

      if (axios.isAxiosError(err) && err.response?.data) {
        const data = err.response.data as Record<string, unknown>;
        const candidate = data.error ?? data.detail ?? data.anti_bot ?? data.attachments;
        if (typeof candidate === 'string') message = candidate;
        else if (Array.isArray(candidate)) message = candidate.join(' ');
        else if (candidate) message = JSON.stringify(candidate);
      }

      setError(message);
      setStatus('');
      await antiRef.current?.reset();
    } finally {
      setBusy(false);
    }
  }

  const canSubmit = Boolean(
    !busy &&
      antiReady &&
      form.sender_name.trim() &&
      form.sender_email.trim() &&
      form.category &&
      form.subject.trim() &&
      form.message.trim(),
  );

  return (
    <>
      <button
        type="button"
        className="cursor-pointer border-0 bg-transparent p-0 font-bold text-gold underline decoration-gold/60 underline-offset-4 transition hover:text-ivory"
        onClick={() => {
          setError('');
          setStatus('');
          setOpen(true);
        }}
      >
        Hua Chen
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[140] flex items-center justify-center bg-black/75 p-3 sm:p-6"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !busy) {
                setError('');
                setStatus('');
                setOpen(false);
              }
            }}
          >
            <section
              className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-gold/45 bg-jade text-ivory shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-labelledby="contact-title"
            >
              <header className="flex items-start justify-between gap-4 border-b border-white/15 bg-jade-deep px-4 py-4 sm:px-6">
                <div>
                  <span className="text-[0.7rem] font-bold tracking-[0.14em] text-gold uppercase">
                    Game development
                  </span>
                  <h2 id="contact-title" className="mt-1 text-2xl text-gold">
                    Contact
                  </h2>
                  <p className="mt-1 max-w-xl text-sm leading-6 text-ivory/70">
                    Send a message about the game, feedback, or development work.
                  </p>
                </div>
                <button
                  type="button"
                  className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-white/25 text-ivory transition hover:border-gold hover:text-gold disabled:cursor-not-allowed disabled:opacity-45"
                  onClick={() => {
                    setError('');
                    setStatus('');
                    setOpen(false);
                  }}
                  disabled={busy}
                  aria-label="Close contact window"
                >
                  <X size={20} />
                </button>
              </header>

              <form className="overflow-y-auto p-4 sm:p-6" onSubmit={submit}>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5 text-sm">
                    <span>
                      Your name <b className="text-gold">*</b>
                    </span>
                    <input
                      className={fieldClass}
                      value={form.sender_name}
                      onChange={(event) => update('sender_name', event.target.value)}
                      placeholder="Full name"
                      maxLength={200}
                      required
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-sm">
                    <span>
                      Your email address <b className="text-gold">*</b>
                    </span>
                    <input
                      className={fieldClass}
                      type="email"
                      value={form.sender_email}
                      onChange={(event) => update('sender_email', event.target.value)}
                      placeholder="you@example.com"
                      required
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
                    <span>
                      Category <b className="text-gold">*</b>
                    </span>
                    <select
                      className={fieldClass}
                      value={form.category}
                      onChange={(event) => update('category', event.target.value)}
                      required
                      disabled={categoriesLoading || !categories.length}
                    >
                      {categoriesLoading && <option value="">Loading categories…</option>}
                      {!categoriesLoading && !categories.length && (
                        <option value="">No categories configured</option>
                      )}
                      {categories.map((category) => (
                        <option key={category.value} value={category.value}>
                          {category.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
                    <span>
                      Subject <b className="text-gold">*</b>
                    </span>
                    <input
                      className={fieldClass}
                      value={form.subject}
                      onChange={(event) => update('subject', event.target.value)}
                      placeholder="Brief description of your enquiry"
                      maxLength={300}
                      required
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
                    <span>
                      Message <b className="text-gold">*</b>
                    </span>
                    <textarea
                      className={`${fieldClass} min-h-36 resize-y`}
                      value={form.message}
                      onChange={(event) => update('message', event.target.value)}
                      placeholder="Please describe your enquiry in detail…"
                      maxLength={20000}
                      rows={7}
                      required
                    />
                  </label>
                </div>

                <div className="mt-5">
                  <div className="mb-2 flex flex-col gap-0.5 text-sm sm:flex-row sm:items-end sm:justify-between">
                    <strong className="text-gold">Attachments (optional)</strong>
                    <span className="text-xs text-ivory/70">
                      Up to 5 files · images, PDF, TXT, DOCX, XLSX, ZIP · total ≤ 5 MB
                    </span>
                  </div>
                  <label
                    className="relative flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gold/45 bg-jade-deep/70 px-4 py-5 text-center text-sm text-ivory/70 transition hover:border-gold hover:bg-jade-deep"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      applyFiles(Array.from(event.dataTransfer.files || []));
                    }}
                  >
                    <Paperclip size={23} className="text-gold" />
                    <span>
                      {files.length
                        ? `${files.length} file${files.length === 1 ? '' : 's'} selected`
                        : 'Click to browse or drop files here'}
                    </span>
                    <input
                      ref={fileRef}
                      className="absolute h-px w-px opacity-0"
                      type="file"
                      multiple
                      accept={ACCEPTED_EXTENSIONS}
                      onChange={onFilesChange}
                    />
                  </label>
                  {files.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {files.map((file) => (
                        <span
                          key={`${file.name}-${file.size}`}
                          className="max-w-full truncate rounded-full border border-white/15 bg-jade-deep px-2.5 py-1 text-xs text-ivory/75"
                        >
                          {file.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5">
                  <AntiBotVerification
                    ref={antiRef}
                    idPrefix="contact"
                    description="Required for anonymous contact messages."
                    onReadyChange={setAntiReady}
                  />
                </div>

                {error && (
                  <div className="mt-4 rounded-lg border border-lacquer/70 bg-lacquer/15 px-3 py-2.5 text-sm text-red-200" role="alert">
                    {error}
                  </div>
                )}
                {status && (
                  <div className="mt-4 rounded-lg border border-gold/45 bg-gold/10 px-3 py-2.5 text-sm text-gold" role="status">
                    {status}
                  </div>
                )}

                <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    className={secondaryButton}
                    onClick={() => {
                      setError('');
                      setStatus('');
                      setOpen(false);
                    }}
                    disabled={busy}
                  >
                    Close
                  </button>
                  <button type="button" className={secondaryButton} onClick={clearForm} disabled={busy}>
                    <Eraser size={17} />
                    Clear
                  </button>
                  <button
                    type="submit"
                    className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-gold bg-gold px-4 py-2 text-sm font-bold text-ink transition hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-45"
                    disabled={!canSubmit}
                  >
                    <Send size={17} />
                    {busy ? 'Sending…' : 'Send Message'}
                  </button>
                </div>
              </form>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
