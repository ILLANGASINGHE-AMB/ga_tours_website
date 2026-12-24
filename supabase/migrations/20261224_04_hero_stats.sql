-- =============================================================================
-- Migration 04: Update Homepage Hero Status Bar Numbers
-- Sets: 5+ Vehicles in Our Fleet, 4.9/5 Customer Rating, 500+ Happy Customers,
--       10+ Years of Experience
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run.
-- =============================================================================

update public.site_data
set
  value = jsonb_set(
    value,
    '{siteContent,published,hero,stats}',
    '[
      {"target": 5, "decimals": 0, "useGrouping": false, "suffix": "+", "caption": "Vehicles in Our Fleet"},
      {"target": 4.9, "decimals": 1, "useGrouping": false, "suffix": "/5", "caption": "Customer Rating"},
      {"target": 500, "decimals": 0, "useGrouping": false, "suffix": "+", "caption": "Happy Customers"},
      {"target": 10, "decimals": 0, "useGrouping": false, "suffix": "+", "caption": "Years of Experience"}
    ]'::jsonb,
    true
  ),
  updated_at = now()
where key = 'main'
  and value ? 'siteContent';
