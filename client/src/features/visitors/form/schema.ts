import { z } from 'zod';
import type { OrgSettings } from '@/types';

const phone = z
  .string()
  .trim()
  .min(1, 'Mobile number is required')
  .regex(/^\+?\d[\d\s-]{7,15}\d$/, 'Enter a valid mobile number, e.g. +91 98220 41873');

export function buildVisitorSchema(settings: OrgSettings, opts: { requirePhoto: boolean }) {
  return z
    .object({
      firstName: z.string().trim().min(1, 'First name is required').max(60),
      lastName: z.string().trim().min(1, 'Last name is required').max(60),
      gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNDISCLOSED'], { errorMap: () => ({ message: 'Select a gender option' }) }),
      phone,
      email: settings.visitor.emailRequired ? z.string().trim().email('Enter a valid email') : z.string().trim().email('Enter a valid email').or(z.literal('')),
      company: z.string().trim().max(80).optional().or(z.literal('')),
      designation: z.string().trim().max(80).optional().or(z.literal('')),
      visitorType: z.enum(['GUEST', 'VENDOR', 'CLIENT', 'CONTRACTOR', 'INTERVIEW', 'DELIVERY', 'EMPLOYEE_GUEST', 'OTHER']),
      address: z.string().trim().max(160).optional().or(z.literal('')),
      city: z.string().trim().max(60).optional().or(z.literal('')),
      state: z.string().trim().max(60).optional().or(z.literal('')),
      country: z.string().trim().max(60).optional().or(z.literal('')),
      groupSize: z.coerce.number().int().min(1, 'At least 1').max(25, 'Max 25 per registration'),
      idDocType: z.enum(['NONE', 'AADHAAR', 'PAN', 'PASSPORT', 'DRIVING_LICENCE', 'VOTER_ID', 'COMPANY_ID']),
      idDocNumber: z.string().trim().max(24).optional().or(z.literal('')),
      vehicleNumber: z.string().trim().max(16).optional().or(z.literal('')),
      emergencyContact: z.string().trim().max(20).optional().or(z.literal('')),
      date: z.string().min(1, 'Choose a visit date'),
      time: z.string().min(1, 'Choose an arrival time'),
      durationHours: z.coerce.number().min(0.5).max(settings.visitor.maxVisitHours, `Visits are limited to ${settings.visitor.maxVisitHours} hours`),
      purpose: z.enum(['MEETING', 'INTERVIEW', 'BUSINESS', 'DELIVERY', 'MAINTENANCE', 'TRAINING', 'PERSONAL', 'OTHER']),
      hostUserId: z.string().min(1, 'Select the host employee'),
      departmentId: z.string().min(1, 'Select a department'),
      notes: z.string().trim().max(500).optional().or(z.literal('')),
      photoUrl: opts.requirePhoto ? z.string({ required_error: 'A visitor photograph is required' }).min(1, 'A visitor photograph is required') : z.string().optional().or(z.literal('')),
      consent: z.literal(true, { errorMap: () => ({ message: 'The visitor must accept the privacy notice' }) }),
    })
    .superRefine((d, ctx) => {
      const start = new Date(`${d.date}T${d.time}`);
      if (Number.isNaN(start.getTime())) ctx.addIssue({ code: 'custom', path: ['time'], message: 'Invalid date or time' });
      else if (start.getTime() < Date.now() - 30 * 60_000) ctx.addIssue({ code: 'custom', path: ['time'], message: 'The visit cannot start in the past' });
      if (settings.visitor.idDocumentCollection === 'REQUIRED') {
        if (d.idDocType === 'NONE') ctx.addIssue({ code: 'custom', path: ['idDocType'], message: 'An identity document is required by policy' });
        if (!d.idDocNumber) ctx.addIssue({ code: 'custom', path: ['idDocNumber'], message: 'Enter the document number' });
      }
    });
}

export type VisitorFormValues = z.infer<ReturnType<typeof buildVisitorSchema>>;

export const STEP_FIELDS: (keyof VisitorFormValues)[][] = [
  ['firstName', 'lastName', 'gender', 'phone', 'email'],
  ['visitorType', 'company', 'designation', 'address', 'city', 'state', 'country', 'groupSize', 'idDocType', 'idDocNumber', 'vehicleNumber', 'emergencyContact'],
  ['date', 'time', 'durationHours', 'purpose', 'hostUserId', 'departmentId', 'notes'],
  ['photoUrl'],
  ['consent'],
];
