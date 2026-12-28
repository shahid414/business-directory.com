-- Business Directory migration v3: General Business Directory.
-- Additive only. Run in Supabase SQL Editor after approval.
-- Safe to re-run: columns use IF NOT EXISTS, category seed uses
-- ON CONFLICT DO NOTHING.

-- Category hierarchy + admin controls
alter table public.categories
  add column if not exists parent_id bigint references public.categories(id),
  add column if not exists sort_order int not null default 0,
  add column if not exists is_active boolean not null default true,
  add column if not exists icon text default '';

-- General business profile fields
alter table public.businesses
  add column if not exists business_type text default '',
  add column if not exists logo_url text default '',
  add column if not exists products text default '',
  add column if not exists photos jsonb not null default '[]'::jsonb,
  add column if not exists social_links jsonb not null default '{}'::jsonb,
  add column if not exists attributes jsonb not null default '{}'::jsonb;

-- Top-level general categories (country_id null = USA + Pakistan)
insert into public.categories (country_id, name, slug, sort_order) values
  (null, 'Retail & Shopping', 'retail-shopping', 10),
  (null, 'Clothing & Fashion', 'clothing-fashion', 20),
  (null, 'Electronics & Mobile', 'electronics-mobile', 30),
  (null, 'Grocery & Supermarkets', 'grocery-supermarkets', 40),
  (null, 'Restaurants & Cafes', 'restaurants-cafes', 50),
  (null, 'Hotels & Hospitality', 'hotels-hospitality', 60),
  (null, 'IT & Digital', 'it-digital', 70),
  (null, 'Manufacturing & Factories', 'manufacturing-factories', 80),
  (null, 'Wholesale & Distribution', 'wholesale-distribution', 90),
  (null, 'Import & Export', 'import-export', 100),
  (null, 'Automotive', 'automotive', 110),
  (null, 'Real Estate', 'real-estate', 120),
  (null, 'Education', 'education', 130),
  (null, 'Healthcare', 'healthcare', 140),
  (null, 'Finance & Professional', 'finance-professional', 150),
  (null, 'Construction', 'construction', 160),
  (null, 'Agriculture', 'agriculture', 170),
  (null, 'Entertainment', 'entertainment', 180),
  (null, 'Home Services', 'home-services', 190),
  (null, 'Companies & Corporate', 'companies-corporate', 200)
on conflict (country_id, slug) do nothing;

-- Subcategories: existing service categories move under Home Services,
-- plus starter subcategories for the general categories.
insert into public.categories (country_id, name, slug, parent_id, sort_order)
select null, v.name, v.slug, p.id, v.sort_order
from (values
  ('Plumber', 'plumber', 'home-services', 10),
  ('Drain Cleaning', 'drain-cleaning', 'home-services', 20),
  ('Electrician', 'electrician', 'home-services', 30),
  ('Refrigerator Repair', 'refrigerator-repair', 'home-services', 40),
  ('Appliance Repair', 'appliance-repair', 'home-services', 50),
  ('HVAC', 'hvac', 'home-services', 60),
  ('Roofing', 'roofing', 'home-services', 70),
  ('House Cleaning', 'house-cleaning', 'home-services', 80),
  ('Landscaping', 'landscaping', 'home-services', 90),
  ('Pest Control', 'pest-control', 'home-services', 100),
  ('Locksmith', 'locksmith', 'home-services', 110),
  ('Moving Company', 'moving-company', 'home-services', 120),
  ('Painting', 'painting', 'home-services', 130),
  ('Handyman', 'handyman', 'home-services', 140),
  ('Garage Door Repair', 'garage-door-repair', 'home-services', 150),
  ('Water Heater Repair', 'water-heater-repair', 'home-services', 160),
  ('Carpet Cleaning', 'carpet-cleaning', 'home-services', 170),
  ('Tree Service', 'tree-service', 'home-services', 180),
  ('Concrete & Masonry', 'concrete-masonry', 'home-services', 190),
  ('Restaurant', 'restaurant', 'restaurants-cafes', 10),
  ('Cafe', 'cafe', 'restaurants-cafes', 20),
  ('Bakery', 'bakery', 'restaurants-cafes', 30),
  ('Clothing Store', 'clothing-store', 'clothing-fashion', 10),
  ('Mobile Shop', 'mobile-shop', 'electronics-mobile', 10),
  ('Computer Store', 'computer-store', 'electronics-mobile', 20),
  ('Supermarket', 'supermarket', 'grocery-supermarkets', 10),
  ('Hotel', 'hotel', 'hotels-hospitality', 10),
  ('Software Company', 'software-company', 'it-digital', 10),
  ('Digital Agency', 'digital-agency', 'it-digital', 20),
  ('Factory', 'factory', 'manufacturing-factories', 10),
  ('Wholesaler', 'wholesaler', 'wholesale-distribution', 10),
  ('Car Dealer', 'car-dealer', 'automotive', 10),
  ('Auto Repair', 'auto-repair', 'automotive', 20),
  ('School', 'school', 'education', 10),
  ('College & University', 'college-university', 'education', 20),
  ('Hospital', 'hospital', 'healthcare', 10),
  ('Clinic', 'clinic', 'healthcare', 20),
  ('Pharmacy', 'pharmacy', 'healthcare', 30),
  ('Bank & Finance', 'bank-finance', 'finance-professional', 10),
  ('Law Firm', 'law-firm', 'finance-professional', 20),
  ('Construction Company', 'construction-company', 'construction', 10)
) as v(name, slug, parent_slug, sort_order)
join public.categories p
  on p.slug = v.parent_slug and p.country_id is null
on conflict (country_id, slug) do nothing;
