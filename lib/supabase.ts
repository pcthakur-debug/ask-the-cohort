import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type Question = {
  id: string
  name: string
  question_text: string
  upvotes: number
  created_at: string
}

export type Answer = {
  id: string
  question_id: string
  name: string
  answer_text: string
  created_at: string
}
