-- 還原 2026-12-04 第一部優化前的章節設定（只覆寫備份裡的 11 列與 book 設定）
insert into chapter_content (chapter_id, overrides, is_custom, published, updated_at) values
  ('0100', '{"videoUrl":"https://youtu.be/8nsbVeDhpc4"}', false, true, now()),
  ('0102', '{"videoUrl":"https://youtu.be/5GLCgh9TRPs"}', false, true, now()),
  ('0104', '{"videoUrl":"https://youtu.be/WZW-ijvl79E"}', false, true, now()),
  ('0105', '{"videoUrl":"https://youtu.be/ab79WCpiAj4"}', false, true, now()),
  ('0106', '{"videoUrl":"https://youtu.be/J9UbN47D4-0"}', false, true, now()),
  ('0200', '{"videoUrl":"https://youtube.com/shorts/IF6ZxnEkLOA"}', false, true, now()),
  ('0203', '{"videoUrl":"https://youtu.be/rzO034BGZa0"}', false, true, now()),
  ('0205', '{"videoUrl":"https://youtu.be/1J8a2Svy53w"}', false, true, now()),
  ('0206', '{"videoUrl":"https://youtu.be/cxlZE8gmNow"}', false, true, now()),
  ('0207', '{"videoUrl":"https://youtu.be/MI4sQr51UOA"}', false, true, now()),
  ('0211', '{"videoUrl":"https://youtu.be/w0UUyseQ-KM"}', false, true, now())
on conflict (chapter_id) do update set overrides = excluded.overrides, is_custom = excluded.is_custom, published = excluded.published, updated_at = now();

insert into app_settings (key, value) values ('book', '{"moreContent":"collapsed","videoDisplay":"always"}')
on conflict (key) do update set value = excluded.value;
