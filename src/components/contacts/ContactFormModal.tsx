import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Plus, Trash2 } from 'lucide-react';
import {
  getContactPhones,
  hasValidationErrors,
  PHONE_LABELS,
  validateContactForm,
  type ContactValidationErrors,
} from '../../lib/contactUtils';
import type { Contact, ContactFormValues, PhoneEntry } from '../../types/database';
import { ModalDialog } from '../ui/ModalDialog';

interface ContactFormModalProps {
  open: boolean;
  initialContact: Contact | null;
  onClose: () => void;
  onSubmit: (values: ContactFormValues) => Promise<void>;
}

function createEmptyValues(): ContactFormValues {
  return {
    name: '',
    phones: [{ label: 'Mobile', number: '' }],
    email: '',
    address: '',
  };
}

export function ContactFormModal({
  open,
  initialContact,
  onClose,
  onSubmit,
}: ContactFormModalProps) {
  const [values, setValues] = useState<ContactFormValues>(createEmptyValues);
  const [touched, setTouched] = useState<{
    name: boolean;
    phones: Record<number, boolean>;
    email: boolean;
    address: boolean;
  }>({
    name: false,
    phones: {},
    email: false,
    address: false,
  });
  const [errors, setErrors] = useState<ContactValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const emailInputRef = useRef<HTMLInputElement>(null);
  const addressInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) {
      if (initialContact) {
        const existingPhones = getContactPhones(initialContact);
        setValues({
          name: initialContact.name,
          phones:
            existingPhones.length > 0 ? existingPhones : [{ label: 'Mobile', number: '' }],
          email: initialContact.email,
          address: initialContact.address,
        });
      } else {
        setValues(createEmptyValues());
      }
      setTouched({ name: false, phones: {}, email: false, address: false });
      setErrors({});
      setSubmitError(null);
      setIsSubmitting(false);
    }
  }, [open, initialContact]);

  const handleTextFieldChange = (
    field: 'name' | 'email' | 'address',
    nextValue: string
  ) => {
    const nextValues = { ...values, [field]: nextValue };
    setValues(nextValues);

    if (touched[field]) {
      const nextErrors = validateContactForm(nextValues);
      setErrors((prev) => ({ ...prev, [field]: nextErrors[field] }));
    }
  };

  const handleTextFieldBlur = (field: 'name' | 'email' | 'address') => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const nextErrors = validateContactForm(values);
    setErrors((prev) => ({ ...prev, [field]: nextErrors[field] }));
  };

  const handlePhoneChange = (index: number, patch: Partial<PhoneEntry>) => {
    const nextPhones = values.phones.map((item, i) =>
      i === index ? { ...item, ...patch } : item
    );
    const nextValues = { ...values, phones: nextPhones };
    setValues(nextValues);

    if (touched.phones[index]) {
      const nextErrors = validateContactForm(nextValues);
      setErrors((prev) => ({ ...prev, phoneErrors: nextErrors.phoneErrors }));
    }
  };

  const handlePhoneBlur = (index: number) => {
    setTouched((prev) => ({
      ...prev,
      phones: { ...prev.phones, [index]: true },
    }));
    const nextErrors = validateContactForm(values);
    setErrors((prev) => ({ ...prev, phoneErrors: nextErrors.phoneErrors }));
  };

  const handleAddPhone = () => {
    const nextIndex = values.phones.length;
    const defaultLabel = PHONE_LABELS[nextIndex % PHONE_LABELS.length] ?? 'Other';
    setValues((prev) => ({
      ...prev,
      phones: [...prev.phones, { label: defaultLabel, number: '' }],
    }));
    setTimeout(() => {
      phoneInputRefs.current[nextIndex]?.focus();
    }, 0);
  };

  const handleRemovePhone = (index: number) => {
    if (values.phones.length <= 1) return;
    const nextPhones = values.phones.filter((_, i) => i !== index);
    const nextValues = { ...values, phones: nextPhones };
    setValues(nextValues);

    const remappedTouched: Record<number, boolean> = {};
    Object.entries(touched.phones).forEach(([k, val]) => {
      const idx = Number(k);
      if (idx < index) remappedTouched[idx] = val;
      else if (idx > index) remappedTouched[idx - 1] = val;
    });
    setTouched((prev) => ({ ...prev, phones: remappedTouched }));

    const nextErrors = validateContactForm(nextValues);
    setErrors((prev) => ({ ...prev, phoneErrors: nextErrors.phoneErrors }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validateContactForm(values);
    const allPhonesTouched: Record<number, boolean> = {};
    values.phones.forEach((_, idx) => {
      allPhonesTouched[idx] = true;
    });

    setTouched({ name: true, phones: allPhonesTouched, email: true, address: true });
    setErrors(validationErrors);

    if (hasValidationErrors(validationErrors)) {
      if (validationErrors.name) {
        nameInputRef.current?.focus();
      } else if (validationErrors.phoneErrors) {
        const firstIdx = Math.min(...Object.keys(validationErrors.phoneErrors).map(Number));
        phoneInputRefs.current[firstIdx]?.focus();
      } else if (validationErrors.email) {
        emailInputRef.current?.focus();
      } else if (validationErrors.address) {
        addressInputRef.current?.focus();
      }
      return;
    }

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const cleanedPhones = values.phones.map((entry) => ({
        label: entry.label.trim() || 'Mobile',
        number: entry.number.trim(),
      }));

      await onSubmit({
        name: values.name.trim(),
        phones: cleanedPhones,
        email: values.email.trim(),
        address: values.address.trim(),
      });
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save contact. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const isEditing = Boolean(initialContact);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Contact' : 'Add Contact'}
      description={
        isEditing
          ? 'Update contact details for everyone in your family directory.'
          : 'Save a new contact to your shared family directory.'
      }
      lightDismiss={!isSubmitting}
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <div>
          <label htmlFor="contact-name" className="mb-1.5 block text-sm font-medium text-slate-700">
            Name <span aria-hidden="true" className="text-red-600">*</span>
          </label>
          <input
            ref={nameInputRef}
            id="contact-name"
            name="name"
            type="text"
            required
            autoFocus
            maxLength={150}
            autoComplete="name"
            enterKeyHint="next"
            value={values.name}
            onChange={(e) => handleTextFieldChange('name', e.target.value)}
            onBlur={() => handleTextFieldBlur('name')}
            aria-invalid={touched.name && Boolean(errors.name) ? 'true' : 'false'}
            aria-describedby={touched.name && errors.name ? 'contact-name-error' : undefined}
            placeholder="e.g. Grandma Meera"
            className={`min-h-12 w-full rounded-xl border bg-white px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-3 ${
              touched.name && errors.name
                ? 'border-red-500 bg-red-50/40 focus:border-red-600 focus:ring-red-600/15'
                : 'border-brand-steel/60 focus:border-brand-primary focus:ring-brand-primary/15'
            }`}
          />
          {touched.name && errors.name && (
            <p
              id="contact-name-error"
              className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-600"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {errors.name}
            </p>
          )}
        </div>

        <fieldset className="space-y-2.5">
          <legend className="mb-1 block text-sm font-medium text-slate-700">
            Phone numbers <span aria-hidden="true" className="text-red-600">*</span>
          </legend>
          <p id="contact-phone-hint" className="text-xs text-slate-500">
            Include country code for international dialing (e.g. +91 98765 43210).
          </p>

          <div className="space-y-2.5">
            {values.phones.map((entry, index) => {
              const rowError = touched.phones[index] ? errors.phoneErrors?.[index] : undefined;
              const phoneId = `contact-phone-${index}`;
              const labelId = `contact-phone-label-${index}`;
              const errorId = `contact-phone-error-${index}`;

              return (
                <div key={index}>
                  <div className="flex items-stretch gap-2">
                    <div className="w-28 shrink-0">
                      <label htmlFor={labelId} className="sr-only">
                        Phone {index + 1} label
                      </label>
                      <select
                        id={labelId}
                        value={entry.label}
                        onChange={(e) => handlePhoneChange(index, { label: e.target.value })}
                        className="min-h-12 w-full rounded-xl border border-brand-steel/60 bg-brand-mint/15 px-2.5 py-2 text-sm font-medium text-slate-700 focus:border-brand-primary focus:bg-white focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
                      >
                        {PHONE_LABELS.map((lbl) => (
                          <option key={lbl} value={lbl}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="min-w-0 flex-1">
                      <label htmlFor={phoneId} className="sr-only">
                        Phone number {index + 1}
                      </label>
                      <input
                        ref={(el) => {
                          phoneInputRefs.current[index] = el;
                        }}
                        id={phoneId}
                        name={`phone_${index}`}
                        type="tel"
                        required={index === 0}
                        maxLength={40}
                        autoComplete={index === 0 ? 'tel' : 'off'}
                        enterKeyHint="next"
                        value={entry.number}
                        onChange={(e) => handlePhoneChange(index, { number: e.target.value })}
                        onBlur={() => handlePhoneBlur(index)}
                        aria-invalid={rowError ? 'true' : 'false'}
                        aria-describedby={
                          rowError ? `contact-phone-hint ${errorId}` : 'contact-phone-hint'
                        }
                        placeholder="+91 98765 43210"
                        className={`min-h-12 w-full rounded-xl border bg-white px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-3 ${
                          rowError
                            ? 'border-red-500 bg-red-50/40 focus:border-red-600 focus:ring-red-600/15'
                            : 'border-brand-steel/60 focus:border-brand-primary focus:ring-brand-primary/15'
                        }`}
                      />
                    </div>

                    {values.phones.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemovePhone(index)}
                        aria-label={`Remove phone number ${index + 1}`}
                        title="Remove phone number"
                        className="inline-flex min-h-12 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-red-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {rowError && (
                    <p
                      id={errorId}
                      className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-600"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {rowError}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleAddPhone}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-dashed border-brand-steel/70 bg-brand-cream/40 px-3.5 py-2 text-xs font-semibold text-brand-primary-deep transition-colors hover:border-brand-primary hover:bg-brand-mint/30 focus-visible:outline-2 focus-visible:outline-brand-primary"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add another phone number
          </button>
        </fieldset>

        <div>
          <label htmlFor="contact-email" className="mb-1 block text-sm font-medium text-slate-700">
            Email ID
          </label>
          <p id="contact-email-hint" className="mb-1.5 text-xs text-slate-500">
            Optional — format: name@example.com
          </p>
          <input
            ref={emailInputRef}
            id="contact-email"
            name="email"
            type="email"
            maxLength={254}
            autoComplete="email"
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            enterKeyHint="next"
            value={values.email}
            onChange={(e) => handleTextFieldChange('email', e.target.value)}
            onBlur={() => handleTextFieldBlur('email')}
            aria-invalid={touched.email && Boolean(errors.email) ? 'true' : 'false'}
            aria-describedby={
              touched.email && errors.email
                ? 'contact-email-hint contact-email-error'
                : 'contact-email-hint'
            }
            placeholder="meera@example.com"
            className={`min-h-12 w-full rounded-xl border bg-white px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-3 ${
              touched.email && errors.email
                ? 'border-red-500 bg-red-50/40 focus:border-red-600 focus:ring-red-600/15'
                : 'border-brand-steel/60 focus:border-brand-primary focus:ring-brand-primary/15'
            }`}
          />
          {touched.email && errors.email && (
            <p
              id="contact-email-error"
              className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-600"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="contact-address" className="mb-1 block text-sm font-medium text-slate-700">
            Address / Location
          </label>
          <p id="contact-address-hint" className="mb-1.5 text-xs text-slate-500">
            Enter a street address or paste a Google Maps share link for directions.
          </p>
          <textarea
            ref={addressInputRef}
            id="contact-address"
            name="address"
            rows={3}
            maxLength={500}
            autoComplete="street-address"
            enterKeyHint="done"
            value={values.address}
            onChange={(e) => handleTextFieldChange('address', e.target.value)}
            onBlur={() => handleTextFieldBlur('address')}
            aria-invalid={touched.address && Boolean(errors.address) ? 'true' : 'false'}
            aria-describedby={
              touched.address && errors.address
                ? 'contact-address-hint contact-address-error'
                : 'contact-address-hint'
            }
            placeholder="42 MG Road, Indiranagar, Bengaluru 560038"
            className={`w-full resize-y rounded-xl border bg-white px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-3 ${
              touched.address && errors.address
                ? 'border-red-500 bg-red-50/40 focus:border-red-600 focus:ring-red-600/15'
                : 'border-brand-steel/60 focus:border-brand-primary focus:ring-brand-primary/15'
            }`}
          />
          {touched.address && errors.address && (
            <p
              id="contact-address-error"
              className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-600"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {errors.address}
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-brand-steel/50 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-brand-cream/60 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-primary px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isEditing ? 'Save Changes' : 'Save Contact'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
