import { supabase } from './supabaseClient.js'

export const emptyProfile = {
  budget_rent: 0,
  budget_groceries: 0,
  budget_transport: 0,
  budget_entertainment: 0,
  visa_type: 'tourist',
  visa_entry_date: '',
}

/** @param {Record<string, unknown> | null} row */
export function mapProfileRow(row) {
  if (!row) return { ...emptyProfile }
  return {
    budget_rent: Math.max(0, Number(row.budget_rent) || 0),
    budget_groceries: Math.max(0, Number(row.budget_groceries) || 0),
    budget_transport: Math.max(0, Number(row.budget_transport) || 0),
    budget_entertainment: Math.max(0, Number(row.budget_entertainment) || 0),
    visa_type:
      row.visa_type === 'dtv' ? 'dtv' : 'tourist',
    visa_entry_date:
      typeof row.visa_entry_date === 'string' ? row.visa_entry_date : '',
  }
}

/** @param {string} userId */
export async function fetchProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    console.error('fetchProfile', error)
    return null
  }
  return data
}

/**
 * Сохраняет бюджет и визу в таблице profiles (upsert по id).
 * @param {{ budget_rent: number, budget_groceries: number, budget_transport: number, budget_entertainment: number, visa_type: string, visa_entry_date: string }} payload
 */
export async function saveProfileToSupabase(userId, payload) {
  const row = {
    id: userId,
    updated_at: new Date().toISOString(),
    budget_rent: payload.budget_rent,
    budget_groceries: payload.budget_groceries,
    budget_transport: payload.budget_transport,
    budget_entertainment: payload.budget_entertainment,
    visa_type: payload.visa_type,
    visa_entry_date: payload.visa_entry_date || null,
  }

  const { error } = await supabase.from('profiles').upsert(row, {
    onConflict: 'id',
  })

  if (error) throw error
}
