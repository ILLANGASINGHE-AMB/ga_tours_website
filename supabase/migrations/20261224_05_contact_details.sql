-- =============================================================================
-- Migration 05: Update Live Contact Details Across Site Settings & Services
-- WhatsApp: +39 393 499 1100
-- Phone:    +94 77 607 8753
-- Facebook: https://www.facebook.com/share/1By83REjZe/?mibextid=wwXIfr
-- Gmail:    gatours77@gmail.com
-- Address:  Ambalangoda, Galle, Sri Lanka
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run.
-- =============================================================================

update public.site_data
set
  value = jsonb_set(
    value,
    '{settings}',
    coalesce(value -> 'settings', '{}'::jsonb) || jsonb_build_object(
      'whatsappDefault',  '+39 393 499 1100',
      'whatsappRentACar', '+39 393 499 1100',
      'whatsappTourism',  '+39 393 499 1100',
      'whatsappEvents',   '+39 393 499 1100',
      'phone',            '+94 77 607 8753',
      'email',            'gatours77@gmail.com',
      'facebookUrl',      'https://www.facebook.com/share/1By83REjZe/?mibextid=wwXIfr',
      'address',          'Ambalangoda, Galle, Sri Lanka'
    ),
    true
  ),
  updated_at = now()
where key = 'main';

do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'services'
  ) then
    update public.services
    set whatsapp_number = '+39 393 499 1100',
        updated_at = now();
  end if;
end $$;
