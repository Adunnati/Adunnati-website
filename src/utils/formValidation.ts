import type { TalkFormData } from '../types';

export interface FormValidationError {
  field: keyof TalkFormData;
  message: string;
}

const NAME_ALLOWED_RE = /^[\p{L}\s.'-]+$/u;
const AT_LEAST_TWO_LETTERS_RE = /\p{L}.*\p{L}/u;
const HAS_ALPHANUMERIC_RE = /[\p{L}\p{N}]/u;
const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/;
const PHONE_ALLOWED_RE = /^\+?[\d\s().-]+$/;
const REPEATED_DIGITS_RE = /^(\d)\1+$/;

/**
 * Validates all fields of the Let's Talk enquiry form and returns the first failing field error, if any.
 */
export function validateTalkForm(data: TalkFormData): FormValidationError | null {
  const fullName = data.fullName.trim();
  if (!fullName) {
    return { field: 'fullName', message: 'Please enter your full name.' };
  }
  if (fullName.length < 2 || fullName.length > 100) {
    return { field: 'fullName', message: 'Full name must be between 2 and 100 characters.' };
  }
  if (!NAME_ALLOWED_RE.test(fullName) || !AT_LEAST_TWO_LETTERS_RE.test(fullName)) {
    return { field: 'fullName', message: 'Please enter a valid full name using letters only.' };
  }

  const workEmail = data.workEmail.trim();
  if (!workEmail) {
    return { field: 'workEmail', message: 'Please enter your work email.' };
  }
  if (workEmail.length > 254 || /\.\./.test(workEmail) || !EMAIL_RE.test(workEmail)) {
    return { field: 'workEmail', message: 'Please enter a valid work email address.' };
  }

  const whatsappNumber = data.whatsappNumber.trim();
  if (!whatsappNumber) {
    return { field: 'whatsappNumber', message: 'Please enter your WhatsApp number.' };
  }
  if (!PHONE_ALLOWED_RE.test(whatsappNumber)) {
    return {
      field: 'whatsappNumber',
      message: 'WhatsApp number can only contain digits, +, spaces, dashes, or parentheses.',
    };
  }
  const phoneDigits = whatsappNumber.replace(/\D/g, '');
  if (phoneDigits.length < 8 || phoneDigits.length > 15 || REPEATED_DIGITS_RE.test(phoneDigits)) {
    return {
      field: 'whatsappNumber',
      message: 'Please enter a valid WhatsApp number (8 to 15 digits).',
    };
  }

  const companyName = data.companyName.trim();
  if (companyName) {
    if (companyName.length < 2 || companyName.length > 120) {
      return {
        field: 'companyName',
        message: 'Company / brand name must be between 2 and 120 characters.',
      };
    }
    if (!HAS_ALPHANUMERIC_RE.test(companyName)) {
      return { field: 'companyName', message: 'Please enter a valid company or brand name.' };
    }
  }

  const message = data.message.trim();
  if (message) {
    if (message.length < 5 || message.length > 1000) {
      return {
        field: 'message',
        message: 'Requirements must be between 5 and 1000 characters.',
      };
    }
    if (!HAS_ALPHANUMERIC_RE.test(message)) {
      return { field: 'message', message: 'Please enter meaningful requirement details.' };
    }
  }

  return null;
}
