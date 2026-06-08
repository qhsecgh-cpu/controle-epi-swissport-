import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase não configurado. Confira o arquivo .env.');
}

export const supabase = createClient(supabaseUrl || '', supabaseAnonKey || '');

export const MOTIVOS_ENTREGA = [
  'Admissão',
  'Desgaste',
  'Perda',
  'Dano',
  'Troca de tamanho',
  'Substituição preventiva',
  'Outro'
];

export const LOCAIS = {
  SALA_306: 'Sala 306',
  ALMOXARIFADO: 'Almoxarifado'
};

export function formatDateTime(value) {
  if (!value) return '-';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short'
  }).format(new Date(value));
}

export function formatDate(value) {
  if (!value) return '-';
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(new Date(value));
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
