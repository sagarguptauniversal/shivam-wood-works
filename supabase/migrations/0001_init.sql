-- ============================================================================
-- Shivam Wood Works — Initial Database Schema (Phase 1 Foundation)
-- Target Region: Supabase Mumbai (ap-south-1)
-- ============================================================================

-- Extensions
create extension if not exists "pgcrypto";

-- Sequence for human-friendly Employee IDs: SWW-001, SWW-002, ...
create sequence if not exists public.employee_code_seq start 1;

-- Utility trigger to keep updated_at fresh
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. PROFILES (Owner / Admin + Workers)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'worker' check (role in ('owner', 'worker')),
  employee_code text unique default ('SWW-' || lpad(nextval('public.employee_code_seq')::text, 3, '0')),
  full_name text not null,
  phone text,
  pay_type text not null default 'monthly' check (pay_type in ('monthly', 'daily')),
  base_rate numeric(12, 2) not null default 0 check (base_rate >= 0),
  ot_rate numeric(12, 2) not null default 0 check (ot_rate >= 0),
  -- AES-256-GCM encrypted temporary password (server-only; wiped on worker password change)
  temp_password_enc text,
  must_change_password boolean not null default false,
  is_active boolean not null default true,
  joined_at date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Fast helper to check owner role inside RLS policies
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'owner'
      and is_active = true
  );
$$;

-- ============================================================================
-- 2. BUSINESS SETTINGS (Single Row)
-- ============================================================================
create table if not exists public.business_settings (
  id smallint primary key default 1 check (id = 1),
  company_name text not null default 'Shivam Wood Works',
  owner_name text not null default 'Ajay Gupta',
  tagline text not null default 'Quality Traditional & Industrial Wooden Products Since 2000',
  established_year integer not null default 2000,
  address text not null default 'Apna Nagar, Shelar, Bhiwandi, Maharashtra, India',
  primary_phone text not null default '9762227392',
  secondary_phone text not null default '7798133350',
  whatsapp_phone text not null default '919762227392',
  gst_enabled boolean not null default false,
  gstin text,
  -- Visitor Catalogue Sync & Visibility Controls
  show_stock_status boolean not null default true,
  show_trending boolean not null default true,
  trending_mode text not null default 'top_n' check (trending_mode in ('top_n', 'threshold')),
  trending_top_n integer not null default 3 check (trending_top_n >= 1 and trending_top_n <= 20),
  trending_min_qty numeric(12, 2) not null default 20 check (trending_min_qty >= 1),
  show_specs boolean not null default true,
  last_synced_at timestamptz not null default now(),
  -- AI Settings (Phase 4)
  ai_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

create trigger trg_business_settings_updated_at
before update on public.business_settings
for each row execute function public.set_updated_at();

insert into public.business_settings (id)
values (1)
on conflict (id) do nothing;

-- ============================================================================
-- 3. PRODUCTS & SIMPLE INVENTORY (Vyapar-style finished goods)
-- ============================================================================
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  sku text unique,
  name text not null,
  category text not null check (category in ('household', 'industrial')),
  short_description text not null default '',
  description text not null default '',
  variant_label text,
  specs jsonb not null default '{}'::jsonb,
  images text[] not null default '{}',
  unit text not null default 'pcs',
  stock_qty numeric(12, 2) not null default 0,
  low_stock_alert numeric(12, 2) not null default 10,
  default_rate numeric(12, 2) not null default 0 check (default_rate >= 0),
  is_published boolean not null default true,
  public_stock_override text not null default 'auto' check (public_stock_override in ('auto', 'made_to_order')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_published_sort on public.products (is_published, sort_order, name);
create index if not exists idx_products_category on public.products (category);

create trigger trg_products_updated_at
before update on public.products
for each row execute function public.set_updated_at();

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  change_qty numeric(12, 2) not null,
  reason text not null check (reason in ('sale', 'purchase', 'adjustment', 'cancel')),
  ref_id uuid,
  note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_stock_movements_product_date on public.stock_movements (product_id, created_at desc);

-- ============================================================================
-- 4. PARTIES (Customers & Suppliers)
-- ============================================================================
create table if not exists public.parties (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('customer', 'supplier')),
  name text not null,
  phone text,
  address text,
  notes text,
  -- Positive = customer owes us / we owe supplier
  current_balance numeric(12, 2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_parties_type_name on public.parties (type, is_active, name);

create trigger trg_parties_updated_at
before update on public.parties
for each row execute function public.set_updated_at();

-- ============================================================================
-- 5. BILLS & BILL ITEMS (Non-GST today, GST-ready later)
-- ============================================================================
create sequence if not exists public.bill_number_seq start 1001;

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  bill_number text unique not null default ('SWW-' || nextval('public.bill_number_seq')::text),
  party_id uuid references public.parties(id) on delete set null,
  customer_name text not null,
  bill_date date not null default current_date,
  subtotal numeric(12, 2) not null default 0,
  tempo_charge numeric(12, 2) not null default 0 check (tempo_charge >= 0),
  gst_enabled boolean not null default false,
  gst_amount numeric(12, 2) not null default 0,
  discount_amount numeric(12, 2) not null default 0,
  total_amount numeric(12, 2) not null default 0,
  paid_amount numeric(12, 2) not null default 0,
  payment_status text not null default 'unpaid' check (payment_status in ('paid', 'partial', 'unpaid')),
  status text not null default 'active' check (status in ('active', 'cancelled')),
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_bills_date_status on public.bills (bill_date desc, status);
create index if not exists idx_bills_party_date on public.bills (party_id, bill_date desc);

create trigger trg_bills_updated_at
before update on public.bills
for each row execute function public.set_updated_at();

create table if not exists public.bill_items (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  party_id uuid references public.parties(id) on delete set null,
  product_name text not null,
  qty numeric(12, 2) not null check (qty > 0),
  unit text not null default 'pcs',
  rate numeric(12, 2) not null check (rate >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  bill_date date not null default current_date,
  created_at timestamptz not null default now()
);

-- Instant customer-specific last-rate lookup
create index if not exists idx_bill_items_last_rate on public.bill_items (party_id, product_id, bill_date desc, created_at desc);
-- Instant monthly trending badge calculation
create index if not exists idx_bill_items_monthly_sales on public.bill_items (bill_date desc, product_id);

-- ============================================================================
-- 6. PAYMENTS, ORDERS & EXPENSES
-- ============================================================================
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  party_id uuid references public.parties(id) on delete set null,
  bill_id uuid references public.bills(id) on delete set null,
  direction text not null check (direction in ('in', 'out')),
  mode text not null default 'cash' check (mode in ('cash', 'upi', 'bank')),
  amount numeric(12, 2) not null check (amount > 0),
  payment_date date not null default current_date,
  note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_payments_date on public.payments (payment_date desc);
create index if not exists idx_payments_party on public.payments (party_id, payment_date desc);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  party_id uuid references public.parties(id) on delete set null,
  customer_name text not null,
  status text not null default 'pending' check (status in ('pending', 'ready', 'delivered', 'billed', 'cancelled')),
  due_date date,
  advance_paid numeric(12, 2) not null default 0,
  estimated_total numeric(12, 2) not null default 0,
  linked_bill_id uuid references public.bills(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_status_due on public.orders (status, due_date);

create trigger trg_orders_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  qty numeric(12, 2) not null check (qty > 0),
  unit text not null default 'pcs',
  rate numeric(12, 2) not null default 0,
  notes text
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  amount numeric(12, 2) not null check (amount > 0),
  mode text not null default 'cash' check (mode in ('cash', 'upi', 'bank')),
  expense_date date not null default current_date,
  note text,
  receipt_url text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_expenses_date on public.expenses (expense_date desc);

-- ============================================================================
-- 7. ATTENDANCE (Independent Check-In/Out + Half-Day/OT + Owner Overrides)
-- ============================================================================
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.profiles(id) on delete cascade,
  work_date date not null default current_date,
  check_in timestamptz,
  check_out timestamptz,
  status text not null default 'present' check (status in ('present', 'half_day', 'absent')),
  ot_hours numeric(5, 2) not null default 0 check (ot_hours >= 0 and ot_hours <= 24),
  edited_by uuid references public.profiles(id) on delete set null,
  edited_at timestamptz,
  edit_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (worker_id, work_date)
);

create index if not exists idx_attendance_worker_date on public.attendance (worker_id, work_date desc);
create index if not exists idx_attendance_work_date on public.attendance (work_date desc);

create trigger trg_attendance_updated_at
before update on public.attendance
for each row execute function public.set_updated_at();

-- ============================================================================
-- 8. SALARY ADVANCES & MONTHLY SALARY SLIPS
-- ============================================================================
create table if not exists public.salary_advances (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  mode text not null default 'cash' check (mode in ('cash', 'upi', 'bank')),
  advance_date date not null default current_date,
  note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_salary_advances_worker_date on public.salary_advances (worker_id, advance_date desc);

create table if not exists public.salary_slips (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.profiles(id) on delete cascade,
  month text not null, -- Format: YYYY-MM
  full_days numeric(5, 2) not null default 0,
  half_days numeric(5, 2) not null default 0,
  absent_days numeric(5, 2) not null default 0,
  ot_hours numeric(6, 2) not null default 0,
  earned_amount numeric(12, 2) not null default 0,
  ot_amount numeric(12, 2) not null default 0,
  advances_total numeric(12, 2) not null default 0,
  adjustment numeric(12, 2) not null default 0,
  net_payable numeric(12, 2) not null default 0,
  paid_status text not null default 'pending' check (paid_status in ('pending', 'paid')),
  paid_at timestamptz,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (worker_id, month)
);

create trigger trg_salary_slips_updated_at
before update on public.salary_slips
for each row execute function public.set_updated_at();

-- ============================================================================
-- 9. AI RESPONSE CACHE (Phase 4)
-- ============================================================================
create table if not exists public.ai_cache (
  cache_key text primary key,
  provider text not null,
  payload jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 10. ROW-LEVEL SECURITY (Enforced at DB level)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.business_settings enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;
alter table public.parties enable row level security;
alter table public.bills enable row level security;
alter table public.bill_items enable row level security;
alter table public.payments enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.expenses enable row level security;
alter table public.attendance enable row level security;
alter table public.salary_advances enable row level security;
alter table public.salary_slips enable row level security;
alter table public.ai_cache enable row level security;

-- Profiles: Owner sees/manages all; Worker reads only own row (no temp_password_enc via API projection)
create policy "owner_manage_profiles" on public.profiles
  for all using (public.is_owner()) with check (public.is_owner());
create policy "worker_read_own_profile" on public.profiles
  for select using (id = auth.uid());

-- Owner-only tables
create policy "owner_only_business_settings" on public.business_settings
  for all using (public.is_owner()) with check (public.is_owner());
create policy "owner_only_products" on public.products
  for all using (public.is_owner()) with check (public.is_owner());
create policy "owner_only_stock_movements" on public.stock_movements
  for all using (public.is_owner()) with check (public.is_owner());
create policy "owner_only_parties" on public.parties
  for all using (public.is_owner()) with check (public.is_owner());
create policy "owner_only_bills" on public.bills
  for all using (public.is_owner()) with check (public.is_owner());
create policy "owner_only_bill_items" on public.bill_items
  for all using (public.is_owner()) with check (public.is_owner());
create policy "owner_only_payments" on public.payments
  for all using (public.is_owner()) with check (public.is_owner());
create policy "owner_only_orders" on public.orders
  for all using (public.is_owner()) with check (public.is_owner());
create policy "owner_only_order_items" on public.order_items
  for all using (public.is_owner()) with check (public.is_owner());
create policy "owner_only_expenses" on public.expenses
  for all using (public.is_owner()) with check (public.is_owner());
create policy "owner_only_ai_cache" on public.ai_cache
  for all using (public.is_owner()) with check (public.is_owner());

-- Attendance: Owner full control; Worker independent self check-in/out for TODAY only
create policy "owner_manage_attendance" on public.attendance
  for all using (public.is_owner()) with check (public.is_owner());
create policy "worker_read_own_attendance" on public.attendance
  for select using (worker_id = auth.uid());
create policy "worker_checkin_today" on public.attendance
  for insert with check (
    worker_id = auth.uid()
    and work_date = (now() at time zone 'Asia/Kolkata')::date
    and status = 'present'
    and edited_by is null
  );
create policy "worker_checkout_today" on public.attendance
  for update
  using (
    worker_id = auth.uid()
    and work_date = (now() at time zone 'Asia/Kolkata')::date
    and edited_by is null
  )
  with check (
    worker_id = auth.uid()
    and work_date = (now() at time zone 'Asia/Kolkata')::date
    and edited_by is null
  );

-- Salary Advances & Slips: Owner manages all; Worker reads own only
create policy "owner_manage_advances" on public.salary_advances
  for all using (public.is_owner()) with check (public.is_owner());
create policy "worker_read_own_advances" on public.salary_advances
  for select using (worker_id = auth.uid());

create policy "owner_manage_slips" on public.salary_slips
  for all using (public.is_owner()) with check (public.is_owner());
create policy "worker_read_own_slips" on public.salary_slips
  for select using (worker_id = auth.uid());

-- ============================================================================
-- 11. PRICE-FREE PUBLIC CATALOGUE RPC (Zero Price & Zero Qty Leakage!)
--     Anonymous visitors can ONLY call these two functions — never raw tables.
-- ============================================================================
create or replace function public.get_public_settings()
returns table (
  company_name text,
  tagline text,
  established_year integer,
  address text,
  primary_phone text,
  secondary_phone text,
  whatsapp_phone text,
  show_stock_status boolean,
  show_trending boolean,
  show_specs boolean,
  last_synced_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    company_name,
    tagline,
    established_year,
    address,
    primary_phone,
    secondary_phone,
    whatsapp_phone,
    show_stock_status,
    show_trending,
    show_specs,
    last_synced_at
  from public.business_settings
  where id = 1;
$$;

create or replace function public.get_public_catalog()
returns table (
  id uuid,
  slug text,
  sku text,
  name text,
  category text,
  short_description text,
  description text,
  variant_label text,
  specs jsonb,
  images text[],
  unit text,
  availability text,
  is_trending boolean,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  with cfg as (
    select * from public.business_settings where id = 1
  ),
  month_sales as (
    select
      bi.product_id,
      sum(bi.qty) as total_qty,
      row_number() over (order by sum(bi.qty) desc) as sales_rank
    from public.bill_items bi
    join public.bills b on b.id = bi.bill_id
    where b.status = 'active'
      and bi.product_id is not null
      and bi.bill_date >= date_trunc('month', (now() at time zone 'Asia/Kolkata'))::date
    group by bi.product_id
  )
  select
    p.id,
    p.slug,
    p.sku,
    p.name,
    p.category,
    p.short_description,
    p.description,
    p.variant_label,
    case when cfg.show_specs then p.specs else '{}'::jsonb end as specs,
    p.images,
    p.unit,
    case
      when not cfg.show_stock_status then 'hidden'
      when p.public_stock_override = 'made_to_order' then 'made_to_order'
      when p.stock_qty > 0 then 'in_stock'
      else 'out_of_stock'
    end as availability,
    case
      when not cfg.show_trending then false
      when ms.product_id is null then false
      when cfg.trending_mode = 'top_n' then ms.sales_rank <= cfg.trending_top_n
      else ms.total_qty >= cfg.trending_min_qty
    end as is_trending,
    p.updated_at
  from public.products p
  cross join cfg
  left join month_sales ms on ms.product_id = p.id
  where p.is_published = true
  order by p.sort_order asc, p.name asc;
$$;

grant execute on function public.get_public_settings() to anon, authenticated;
grant execute on function public.get_public_catalog() to anon, authenticated;

-- ============================================================================
-- 12. ATOMIC BILL CREATION RPC (Single DB Round-Trip for Phase 2)
-- ============================================================================
create or replace function public.create_bill_atomic(
  p_party_id uuid,
  p_customer_name text,
  p_bill_date date,
  p_tempo_charge numeric,
  p_discount_amount numeric,
  p_paid_amount numeric,
  p_payment_mode text,
  p_notes text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bill_id uuid;
  v_subtotal numeric(12, 2) := 0;
  v_total numeric(12, 2) := 0;
  v_due numeric(12, 2) := 0;
  v_status text;
  v_item jsonb;
  v_qty numeric(12, 2);
  v_rate numeric(12, 2);
  v_line_total numeric(12, 2);
  v_product_id uuid;
  v_gst_enabled boolean;
begin
  if not public.is_owner() then
    raise exception 'Unauthorized';
  end if;

  select gst_enabled into v_gst_enabled from public.business_settings where id = 1;

  -- Compute subtotal server-side for integrity
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item->>'qty')::numeric;
    v_rate := (v_item->>'rate')::numeric;
    v_subtotal := v_subtotal + round(v_qty * v_rate, 2);
  end loop;

  v_total := greatest(0, v_subtotal + coalesce(p_tempo_charge, 0) - coalesce(p_discount_amount, 0));
  v_due := v_total - coalesce(p_paid_amount, 0);

  if coalesce(p_paid_amount, 0) >= v_total then
    v_status := 'paid';
  elsif coalesce(p_paid_amount, 0) > 0 then
    v_status := 'partial';
  else
    v_status := 'unpaid';
  end if;

  insert into public.bills (
    party_id, customer_name, bill_date, subtotal, tempo_charge,
    gst_enabled, discount_amount, total_amount, paid_amount,
    payment_status, notes, created_by
  ) values (
    p_party_id, p_customer_name, coalesce(p_bill_date, current_date),
    v_subtotal, coalesce(p_tempo_charge, 0), coalesce(v_gst_enabled, false),
    coalesce(p_discount_amount, 0), v_total, coalesce(p_paid_amount, 0),
    v_status, p_notes, auth.uid()
  ) returning id into v_bill_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item->>'qty')::numeric;
    v_rate := (v_item->>'rate')::numeric;
    v_line_total := round(v_qty * v_rate, 2);
    v_product_id := nullif(v_item->>'product_id', '')::uuid;

    insert into public.bill_items (
      bill_id, product_id, party_id, product_name, qty, unit, rate, line_total, bill_date
    ) values (
      v_bill_id, v_product_id, p_party_id, v_item->>'product_name',
      v_qty, coalesce(nullif(v_item->>'unit', ''), 'pcs'), v_rate, v_line_total,
      coalesce(p_bill_date, current_date)
    );

    if v_product_id is not null then
      update public.products
      set stock_qty = stock_qty - v_qty
      where id = v_product_id;

      insert into public.stock_movements (product_id, change_qty, reason, ref_id, created_by)
      values (v_product_id, -v_qty, 'sale', v_bill_id, auth.uid());
    end if;
  end loop;

  if p_party_id is not null and v_due <> 0 then
    update public.parties
    set current_balance = current_balance + v_due
    where id = p_party_id;
  end if;

  if coalesce(p_paid_amount, 0) > 0 then
    insert into public.payments (party_id, bill_id, direction, mode, amount, payment_date, note, created_by)
    values (p_party_id, v_bill_id, 'in', coalesce(nullif(p_payment_mode, ''), 'cash'),
      p_paid_amount, coalesce(p_bill_date, current_date), 'Received with bill', auth.uid());
  end if;

  return v_bill_id;
end;
$$;

grant execute on function public.create_bill_atomic(uuid, text, date, numeric, numeric, numeric, text, text, jsonb) to authenticated;
