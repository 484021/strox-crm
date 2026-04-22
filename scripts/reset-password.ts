import * as dotenv from 'dotenv'
import * as path from 'path'
import * as fs from 'fs'
import { createClient } from '@supabase/supabase-js'

// Load env
const envLocal = path.resolve(process.cwd(), '.env.local')
if (fs.existsSync(envLocal)) {
  dotenv.config({ path: envLocal })
} else {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') })
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!url || !serviceKey) {
  console.error('❌  NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env')
  process.exit(1)
}

const email = process.argv[2]
const newPassword = process.argv[3]

if (!email || !newPassword) {
  console.error('❌  Usage: npx tsx scripts/reset-password.ts <email> <newpassword>')
  process.exit(1)
}

if (newPassword.length < 6) {
  console.error('❌  Password must be at least 6 characters')
  process.exit(1)
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

async function main() {
  const { data: { users }, error: listError } = await supabase.auth.admin.listUsers()
  if (listError) {
    console.error('❌  Failed to list users:', listError.message)
    process.exit(1)
  }

  const user = users.find((u) => u.email === email)
  if (!user) {
    console.error(`❌  No user found with email: ${email}`)
    process.exit(1)
  }

  const { error } = await supabase.auth.admin.updateUserById(user.id, { password: newPassword })
  if (error) {
    console.error('❌  Failed to update password:', error.message)
    process.exit(1)
  }

  console.log(`✅  Password updated for ${email}`)
  console.log(`    Log in at http://localhost:3000`)
}

main()
