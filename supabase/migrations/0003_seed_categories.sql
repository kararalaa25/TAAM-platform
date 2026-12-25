-- 0003_seed_categories.sql
-- Seed platform launch configuration, singleton platform wallet, and 10 Arabic categories.

insert into platform_settings (
  id,
  platform_fee_percent,
  min_transfer_iqd,
  iqd_per_usd,
  auto_release_hours,
  payout_hold_days
) values (
  1,
  15,
  10000,
  1550,
  72,
  0
)
on conflict (id) do nothing;

insert into wallets (is_platform, user_id, available_iqd, held_iqd)
values (true, null, 0, 0)
on conflict do nothing;

insert into categories (slug, name_ar, icon, sort_order) values
  ('design', 'تصميم', 'Palette', 1),
  ('video-audio', 'فيديو وأنيميشن وصوتيات', 'Clapperboard', 2),
  ('programming', 'برمجة وتطوير', 'Code2', 3),
  ('marketing', 'تسويق رقمي', 'Megaphone', 4),
  ('writing-translation', 'كتابة وترجمة', 'PenTool', 5),
  ('ai-ml', 'ذكاء اصطناعي', 'Sparkles', 6),
  ('business', 'أعمال', 'Briefcase', 7),
  ('engineering', 'هندسة وعمارة', 'Compass', 8),
  ('education', 'تعليم عن بُعد', 'GraduationCap', 9),
  ('lifestyle', 'أسلوب حياة', 'HeartHandshake', 10)
on conflict (slug) do update set
  name_ar = excluded.name_ar,
  icon = excluded.icon,
  sort_order = excluded.sort_order;
