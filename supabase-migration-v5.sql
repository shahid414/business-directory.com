-- Migration v5: remaining BizBranches-style categories (additive, safe to re-run)
insert into categories (name, slug, parent_id, sort_order, is_active)
select v.name, v.slug, null, v.ord, true
from (values
  ('Hospital','hospitals',101),
  ('Shopping & Retail Chains','shopping-retail-chains',102),
  ('Technology','technology',103),
  ('Courier & Cargo Companies','courier-cargo-companies',104),
  ('Industrial & Manufacturing','industrial-manufacturing',105),
  ('Financial Services','financial-services',106)
) as v(name, slug, ord)
where not exists (select 1 from categories c where c.slug = v.slug);
