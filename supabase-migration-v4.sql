-- Migration v4: extra general categories (reference-style structure).
-- Additive, safe to re-run.
insert into public.categories (country_id, name, slug, sort_order) values
  (null, 'Bank', 'bank', 210),
  (null, 'Courier Companies', 'courier-companies', 220),
  (null, 'Laboratory', 'laboratory', 230),
  (null, 'Bus Companies', 'bus-companies', 240),
  (null, 'Travel & Tourism', 'travel-tourism', 250),
  (null, 'Beauty & Spa', 'beauty-spa', 260),
  (null, 'Security & Surveillance', 'security-surveillance', 270),
  (null, 'Telecom Companies', 'telecom-companies', 280),
  (null, 'Printing & Packaging', 'printing-packaging', 290),
  (null, 'Transport & Cargo', 'transport-cargo', 300),
  (null, 'Kiryana & Wholesale', 'kiryana-wholesale', 310),
  (null, 'Local Shops & Traders', 'local-shops-traders', 320),
  (null, 'Apparel & Textiles', 'apparel-textiles', 330),
  (null, 'Electronics & Solar', 'electronics-solar', 340)
on conflict (country_id, slug) do nothing;
-- Pakistan-only category
insert into public.categories (country_id, name, slug, sort_order)
select id, 'NADRA Offices', 'nadra-offices', 350 from public.countries where code='pk'
on conflict (country_id, slug) do nothing;
