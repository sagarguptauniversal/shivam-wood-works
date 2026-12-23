-- ============================================================================
-- Shivam Wood Works — Vyapar Feature Upgrade Migration (0004)
-- Adds:
--   • Multi-document billing (Sale Bill, Estimate, Delivery Challan, Return)
--   • Round-off, previous balance snapshot & item-level discounts
--   • Purchase price on products (for stock value & margin)
--   • Bank details, UPI ID & default invoice terms in business_settings
--   • Purchase Bills module (supplier bills + items)
-- ============================================================================

-- 1. Extend business_settings for rich Vyapar-style invoices
alter table public.business_settings
  add column if not exists upi_id text,
  add column if not exists bank_name text,
  add column if not exists bank_account_no text,
  add column if not exists bank_ifsc text,
  add column if not exists bank_branch text,
  add column if not exists invoice_terms text not null default 'Goods once sold will not be taken back. Subject to Bhiwandi jurisdiction.',
  add column if not exists show_prev_balance_on_bill boolean not null default true,
  add column if not exists invoice_size text not null default 'a4' check (invoice_size in ('a4', 'a5'));

-- 2. Extend products with purchase_rate for stock valuation & item profit
alter table public.products
  add column if not exists purchase_rate numeric(12, 2) not null default 0 check (purchase_rate >= 0);

-- 3. Extend bills to support Estimate, Delivery Challan, Sale Return & Round-Off
alter table public.bills
  add column if not exists doc_type text not null default 'sale' check (doc_type in ('sale', 'estimate', 'challan', 'return')),
  add column if not exists round_off numeric(10, 2) not null default 0,
  add column if not exists prev_balance numeric(12, 2) not null default 0,
  add column if not exists source_doc_id uuid references public.bills(id) on delete set null;

create index if not exists idx_bills_doc_type_date on public.bills (doc_type, bill_date desc);

-- Item-level discount support
alter table public.bill_items
  add column if not exists discount_pct numeric(5, 2) not null default 0 check (discount_pct >= 0 and discount_pct <= 100);

-- 4. Purchase Bills & Items (Vyapar-style supplier billing)
create sequence if not exists public.purchase_number_seq start 2001;

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  purchase_number text unique not null default ('PUR-' || nextval('public.purchase_number_seq')::text),
  supplier_bill_no text,
  party_id uuid references public.parties(id) on delete set null,
  supplier_name text not null,
  purchase_date date not null default current_date,
  subtotal numeric(12, 2) not null default 0,
  transport_charge numeric(12, 2) not null default 0,
  total_amount numeric(12, 2) not null default 0,
  paid_amount numeric(12, 2) not null default 0,
  payment_status text not null default 'unpaid' check (payment_status in ('paid', 'partial', 'unpaid')),
  add_to_stock boolean not null default false,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_purchases_date on public.purchases (purchase_date desc);
create index if not exists idx_purchases_party on public.purchases (party_id, purchase_date desc);

create table if not exists public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  item_name text not null,
  qty numeric(12, 2) not null check (qty > 0),
  unit text not null default 'pcs',
  rate numeric(12, 2) not null check (rate >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0)
);

alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;

create policy "owner_only_purchases" on public.purchases
  for all using (public.is_owner()) with check (public.is_owner());
create policy "owner_only_purchase_items" on public.purchase_items
  for all using (public.is_owner()) with check (public.is_owner());

-- 5. Atomic Purchase Bill Creation RPC
create or replace function public.create_purchase_atomic(
  p_party_id uuid,
  p_supplier_name text,
  p_supplier_bill_no text,
  p_purchase_date date,
  p_transport_charge numeric,
  p_paid_amount numeric,
  p_payment_mode text,
  p_add_to_stock boolean,
  p_notes text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_purchase_id uuid;
  v_subtotal numeric(12, 2) := 0;
  v_total numeric(12, 2) := 0;
  v_due numeric(12, 2) := 0;
  v_status text;
  v_item jsonb;
  v_qty numeric(12, 2);
  v_rate numeric(12, 2);
  v_product_id uuid;
begin
  if not public.is_owner() then
    raise exception 'Unauthorized';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_subtotal := v_subtotal + round(((v_item->>'qty')::numeric) * ((v_item->>'rate')::numeric), 2);
  end loop;

  v_total := greatest(0, v_subtotal + coalesce(p_transport_charge, 0));
  v_due := v_total - coalesce(p_paid_amount, 0);

  if coalesce(p_paid_amount, 0) >= v_total then
    v_status := 'paid';
  elsif coalesce(p_paid_amount, 0) > 0 then
    v_status := 'partial';
  else
    v_status := 'unpaid';
  end if;

  insert into public.purchases (
    party_id, supplier_name, supplier_bill_no, purchase_date,
    subtotal, transport_charge, total_amount, paid_amount,
    payment_status, add_to_stock, notes, created_by
  ) values (
    p_party_id, p_supplier_name, p_supplier_bill_no, coalesce(p_purchase_date, current_date),
    v_subtotal, coalesce(p_transport_charge, 0), v_total, coalesce(p_paid_amount, 0),
    v_status, coalesce(p_add_to_stock, false), p_notes, auth.uid()
  ) returning id into v_purchase_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item->>'qty')::numeric;
    v_rate := (v_item->>'rate')::numeric;
    v_product_id := nullif(v_item->>'product_id', '')::uuid;

    insert into public.purchase_items (purchase_id, product_id, item_name, qty, unit, rate, line_total)
    values (v_purchase_id, v_product_id, v_item->>'item_name', v_qty, coalesce(nullif(v_item->>'unit', ''), 'pcs'), v_rate, round(v_qty * v_rate, 2));

    if p_add_to_stock and v_product_id is not null then
      update public.products set stock_qty = stock_qty + v_qty where id = v_product_id;
      insert into public.stock_movements (product_id, change_qty, reason, ref_id, note, created_by)
      values (v_product_id, v_qty, 'purchase', v_purchase_id, 'Purchase bill', auth.uid());
    end if;
  end loop;

  if p_party_id is not null and v_due <> 0 then
    update public.parties set current_balance = current_balance + v_due where id = p_party_id;
  end if;

  if coalesce(p_paid_amount, 0) > 0 then
    insert into public.payments (party_id, direction, mode, amount, payment_date, note, created_by)
    values (p_party_id, 'out', coalesce(nullif(p_payment_mode, ''), 'cash'), p_paid_amount, coalesce(p_purchase_date, current_date), 'Paid with purchase bill', auth.uid());
  end if;

  return v_purchase_id;
end;
$$;

grant execute on function public.create_purchase_atomic(uuid, text, text, date, numeric, numeric, text, boolean, text, jsonb) to authenticated;

-- 6. Upgrade create_bill_atomic to support doc_type (sale / estimate / challan / return), round_off & item discount
create or replace function public.create_bill_atomic_v2(
  p_party_id uuid,
  p_customer_name text,
  p_bill_date date,
  p_doc_type text,
  p_tempo_charge numeric,
  p_discount_amount numeric,
  p_round_off numeric,
  p_paid_amount numeric,
  p_payment_mode text,
  p_notes text,
  p_items jsonb,
  p_source_doc_id uuid default null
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
  v_prev_bal numeric(12, 2) := 0;
  v_status text;
  v_item jsonb;
  v_qty numeric(12, 2);
  v_rate numeric(12, 2);
  v_disc_pct numeric(5, 2);
  v_line_total numeric(12, 2);
  v_product_id uuid;
  v_gst_enabled boolean;
  v_affects_ledger boolean;
  v_stock_sign numeric(4, 0);
  v_balance_sign numeric(4, 0);
begin
  if not public.is_owner() then
    raise exception 'Unauthorized';
  end if;

  if p_doc_type not in ('sale', 'estimate', 'challan', 'return') then
    raise exception 'Invalid document type';
  end if;

  select gst_enabled into v_gst_enabled from public.business_settings where id = 1;
  if p_party_id is not null then
    select coalesce(current_balance, 0) into v_prev_bal from public.parties where id = p_party_id;
  end if;

  -- Estimates and Delivery Challans do NOT affect stock or Udhaar balance!
  v_affects_ledger := (p_doc_type in ('sale', 'return'));
  v_stock_sign := case when p_doc_type = 'return' then 1 else -1 end;
  v_balance_sign := case when p_doc_type = 'return' then -1 else 1 end;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item->>'qty')::numeric;
    v_rate := (v_item->>'rate')::numeric;
    v_disc_pct := coalesce((v_item->>'discount_pct')::numeric, 0);
    v_line_total := round(v_qty * v_rate * (1 - v_disc_pct / 100), 2);
    v_subtotal := v_subtotal + v_line_total;
  end loop;

  v_total := greatest(0, v_subtotal + coalesce(p_tempo_charge, 0) - coalesce(p_discount_amount, 0) + coalesce(p_round_off, 0));
  v_due := v_total - coalesce(p_paid_amount, 0);

  if coalesce(p_paid_amount, 0) >= v_total then
    v_status := 'paid';
  elsif coalesce(p_paid_amount, 0) > 0 then
    v_status := 'partial';
  else
    v_status := 'unpaid';
  end if;

  insert into public.bills (
    party_id, customer_name, bill_date, doc_type, subtotal, tempo_charge,
    gst_enabled, discount_amount, round_off, total_amount, paid_amount,
    payment_status, prev_balance, source_doc_id, notes, created_by
  ) values (
    p_party_id, p_customer_name, coalesce(p_bill_date, current_date), p_doc_type,
    v_subtotal, coalesce(p_tempo_charge, 0), coalesce(v_gst_enabled, false),
    coalesce(p_discount_amount, 0), coalesce(p_round_off, 0), v_total, coalesce(p_paid_amount, 0),
    v_status, v_prev_bal, p_source_doc_id, p_notes, auth.uid()
  ) returning id into v_bill_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item->>'qty')::numeric;
    v_rate := (v_item->>'rate')::numeric;
    v_disc_pct := coalesce((v_item->>'discount_pct')::numeric, 0);
    v_line_total := round(v_qty * v_rate * (1 - v_disc_pct / 100), 2);
    v_product_id := nullif(v_item->>'product_id', '')::uuid;

    insert into public.bill_items (
      bill_id, product_id, party_id, product_name, qty, unit, rate, discount_pct, line_total, bill_date
    ) values (
      v_bill_id, v_product_id, p_party_id, v_item->>'product_name',
      v_qty, coalesce(nullif(v_item->>'unit', ''), 'pcs'), v_rate, v_disc_pct, v_line_total,
      coalesce(p_bill_date, current_date)
    );

    if v_affects_ledger and v_product_id is not null then
      update public.products
      set stock_qty = stock_qty + (v_stock_sign * v_qty)
      where id = v_product_id;

      insert into public.stock_movements (product_id, change_qty, reason, ref_id, note, created_by)
      values (
        v_product_id,
        v_stock_sign * v_qty,
        case when p_doc_type = 'return' then 'cancel' else 'sale' end,
        v_bill_id,
        case when p_doc_type = 'return' then 'Sale return' else 'Sale bill' end,
        auth.uid()
      );
    end if;
  end loop;

  if v_affects_ledger and p_party_id is not null and v_due <> 0 then
    update public.parties
    set current_balance = current_balance + (v_balance_sign * v_due)
    where id = p_party_id;
  end if;

  if v_affects_ledger and coalesce(p_paid_amount, 0) > 0 then
    insert into public.payments (party_id, bill_id, direction, mode, amount, payment_date, note, created_by)
    values (
      p_party_id, v_bill_id,
      case when p_doc_type = 'return' then 'out' else 'in' end,
      coalesce(nullif(p_payment_mode, ''), 'cash'),
      p_paid_amount, coalesce(p_bill_date, current_date),
      case when p_doc_type = 'return' then 'Refund with return' else 'Received with bill' end,
      auth.uid()
    );
  end if;

  return v_bill_id;
end;
$$;

grant execute on function public.create_bill_atomic_v2(uuid, text, date, text, numeric, numeric, numeric, numeric, text, text, jsonb, uuid) to authenticated;
