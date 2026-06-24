import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: './app/.env' });

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.log('Missing env vars');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
  // Login as a user
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: 'test3@test.com',
    password: 'password123'
  });

  if (authError) {
    console.log('Login failed:', authError.message);
    process.exit(1);
  }

  console.log('Logged in as:', authData.user.id);

  // Try to insert a session
  const { data, error } = await supabase.from('sessions').insert({
    user_id: authData.user.id,
    name: 'Test Session',
    started_at: new Date().toISOString(),
    ended_at: new Date().toISOString(),
    duration_sec: 100,
    stride_count: 50,
  }).select().single();

  if (error) {
    console.log('Insert failed:', error.message);
  } else {
    console.log('Insert success:', data.id);
  }
}

test();
