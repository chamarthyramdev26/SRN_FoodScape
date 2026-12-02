import argon2 from 'argon2';
import { assertServerEnv } from '../src/config/env.js';
import { getSupabaseAdmin } from '../src/config/supabase.js';

function parseArgs(argv) {
  const args = {};
  for (const part of argv.slice(2)) {
    if (part.startsWith('--')) {
      const [key, ...rest] = part.slice(2).split('=');
      args[key] = rest.join('=');
    }
  }
  return args;
}

async function main() {
  assertServerEnv();
  const args = parseArgs(process.argv);
  const email = (args.email || process.env.ADMIN_PROVISION_EMAIL || '').trim().toLowerCase();
  const fullName = (args.name || process.env.ADMIN_PROVISION_NAME || 'SRN Administrator').trim();
  const role = (args.role || process.env.ADMIN_PROVISION_ROLE || 'owner').trim();
  const password = args.password || process.env.ADMIN_PROVISION_PASSWORD || '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Usage: node server/scripts/provision-admin.js --email=admin@domain.com --name="Admin Name" --role=owner --password="StrongPassword123!"');
    process.exit(1);
  }
  if (!['owner', 'manager', 'staff'].includes(role)) {
    console.error('Role must be one of: owner, manager, staff');
    process.exit(1);
  }
  if (password.length < 10) {
    console.error('Password must be at least 10 characters.');
    process.exit(1);
  }

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });

  const supabaseAdmin = getSupabaseAdmin();
  const { data, error } = await supabaseAdmin
    .from('admin_users')
    .upsert(
      {
        email,
        full_name: fullName,
        role,
        password_hash: passwordHash,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'email' }
    )
    .select('id, email, full_name, role, is_active')
    .single();

  if (error || !data) {
    console.error('Failed to provision admin:', error?.message || 'Unknown error');
    process.exit(1);
  }

  console.log('Admin provisioned successfully:', data);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
