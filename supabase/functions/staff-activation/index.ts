import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function sha256Hex(input: string): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { token, password, email } = await req.json();
    if (!token || !password || password.length < 8) {
      return new Response(
        JSON.stringify({ error: 'Valid activation token and a password of at least 8 characters are required.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const tokenHash = await sha256Hex(token);
    const { data: invite } = await supabase
      .from('staff_invitations')
      .select('*, staff_profiles(*)')
      .eq('token_hash', tokenHash)
      .is('used_at', null)
      .maybeSingle();

    if (!invite || new Date(invite.expires_at) < new Date()) {
      return new Response(
        JSON.stringify({ error: 'Activation link is invalid or has expired.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const staff = invite.staff_profiles;
    if (!staff || staff.activation_status === 'activated') {
      return new Response(
        JSON.stringify({ error: 'This staff account is already activated.' }),
        { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userEmail = email || staff.email || `${staff.staff_code.toLowerCase()}@staff.elismccorniel.local`;

    const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
      email: userEmail,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: staff.full_name,
        role: 'healthcare_professional',
      },
    });

    if (authErr || !authData.user) {
      return new Response(
        JSON.stringify({ error: authErr?.message || 'Unable to provision auth account.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    await supabase.from('profiles').insert({
      id: authData.user.id,
      email: userEmail,
      phone: staff.phone,
      full_name: staff.full_name,
      role: 'healthcare_professional',
      account_status: 'active',
    });

    await supabase
      .from('staff_profiles')
      .update({
        profile_id: authData.user.id,
        email: userEmail,
        activation_status: 'activated',
        activated_at: new Date().toISOString(),
      })
      .eq('id', staff.id);

    await supabase
      .from('staff_invitations')
      .update({ used_at: new Date().toISOString() })
      .eq('id', invite.id);

    return new Response(
      JSON.stringify({ status: 'activated', email: userEmail }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Activation error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
