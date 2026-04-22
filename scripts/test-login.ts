import * as dotenv from 'dotenv'
import * as path from 'path'
import * as fs from 'fs'
import { createClient } from '@supabase/supabase-js'

const envLocal = path.resolve(process.cwd(), '.env.local')
if (fs.existsSync(envLocal)) {
  dotenv.config({ path: envLocal })
} else {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') })
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const email = process.argv[2]
const password = process.argv[3]

if (!email || !password) {
  console.error('Usage: npx tsx scripts/test-login.ts <email> <password>')
  process.exit(1)
}

console.log('URL:', url ? url.replace(/https:\/\/([^.]+).*/, 'https://$1...') : '❌ MISSING')
console.log('ANON KEY:', anon ? anon.substring(0, 15) + '...' : '❌ MISSING')
console.log()

if (!url || !anon) {
  console.error('❌ Missing env vars — check your .env file has NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY with values')
  process.exit(1)
}

const supabase = createClient(url, anon)

async function main() {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    console.error('❌ Login failed:', error.message)
    console.error('   Status:', error.status)
  } else {
    console.log('✅ Login successful!')
    console.log('   User ID:', data.user?.id)
    console.log('   Email:', data.user?.email)
    console.log('   Metadata:', JSON.stringify(data.user?.user_metadata))
  }
}

main()
