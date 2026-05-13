import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ntcfyfzhkkzzzyerkzfhzi.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im50Y2Z5Znpha3p6eWVya3pmaHppIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU1NDEzNjgsImV4cCI6MjA5MTExNzM2OH0.if79D3g187DeW2vRqr8Mz1VFRaEe9FW12pqVSwjLDjE';
export const supabasePublishableKey = 'sb_publishable_DALJLDlYqwQLO9bLJ8GaUQ_69QSWVCj';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
