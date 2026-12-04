import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async () => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  const now = new Date();
  const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const { data: upcomingAppointments } = await supabase
    .from('appointments')
    .select('id, title, scheduled_start, patient_id, staff_profile_id, reminder_24h_sent')
    .eq('reminder_24h_sent', false)
    .in('status', ['scheduled', 'confirmed'])
    .gte('scheduled_start', now.toISOString())
    .lte('scheduled_start', next24h.toISOString());

  let processedCount = 0;

  for (const appt of upcomingAppointments ?? []) {
    await supabase
      .from('appointments')
      .update({ reminder_24h_sent: true })
      .eq('id', appt.id);
    processedCount += 1;
  }

  return new Response(
    JSON.stringify({ processed_reminders: processedCount, checked_at: now.toISOString() }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
});
