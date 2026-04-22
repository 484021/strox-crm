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
if (!email) {
  console.error('❌  Usage: npx tsx scripts/set-admin.ts <email>')
  process.exit(1)
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

async function main() {
  // Find user by email
  const { data: { users }, error: listError } = await supabase.auth.admin.listUsers()
  if (listError) {
    console.error('❌  Failed to list users:', listError.message)
    process.exit(1)
  }

  const user = users.find((u) => u.email === email)
  if (!user) {
    console.error(`❌  No user found with email: ${email}`)
    console.log('    Create the user first in Supabase Dashboard → Authentication → Users → Add user')
    process.exit(1)
  }

  // Update raw_user_meta_data
  const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
    user_metadata: { role: 'admin' },
  })

  if (updateError) {
    console.error('❌  Failed to update user:', updateError.message)
    process.exit(1)
  }

  console.log(`✅  ${email} is now an admin.`)
  console.log(`    They can log in at http://localhost:3000`)
}

main()
