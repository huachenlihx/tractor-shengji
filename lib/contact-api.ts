import { api } from './api';

export type ContactCategory = {
  value: string;
  label: string;
};

export async function getContactCategories() {
  const { data } = await api.get<ContactCategory[]>('/api/mail/categories/');
  return data;
}

export async function sendContactMessage(body: FormData) {
  const { data } = await api.post<{ message?: string }>('/api/mail/contact/', body, {
    timeout: 120000,
  });
  return data;
}
