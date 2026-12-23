-- ============================================================================
-- Shivam Wood Works — Phase 2 Atomic RPCs (Single Round-Trip Performance)
-- Run after 0001_init.sql in Supabase SQL Editor
-- ============================================================================

-- 1. Atomic Stock Adjustment (Stock In / Out / Manual Set)
create or replace function public.adjust_stock_atomic(
  p_product_id uuid,
  p_change_qty numeric,
  p_reason text,
  p_note text default null
)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_qty numeric(12, 2);
begin
  if not public.is_owner() then
    raise exception 'Unauthorized';
  end if;

  if p_reason not in ('purchase', 'adjustment', 'sale', 'cancel') then
    raise exception 'Invalid stock movement reason';
  end if;

  update public.products
  set stock_qty = stock_qty + p_change_qty
  where id = p_product_id
  returning stock_qty into v_new_qty;

  if not found then
    raise exception 'Product not found';
  end if;

  insert into public.stock_movements (product_id, change_qty, reason, note, created_by)
  values (p_product_id, p_change_qty, p_reason, p_note, auth.uid());

  return v_new_qty;
end;
$$;

grant execute on function public.adjust_stock_atomic(uuid, numeric, text, text) to authenticated;

-- 2. Atomic Party Payment In / Out (Updates party balance + optional bill paid_amount)
create or replace function public.record_payment_atomic(
  p_party_id uuid,
  p_direction text,
  p_mode text,
  p_amount numeric,
  p_payment_date date default current_date,
  p_bill_id uuid default null,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment_id uuid;
  v_new_paid numeric(12, 2);
  v_total numeric(12, 2);
begin
  if not public.is_owner() then
    raise exception 'Unauthorized';
  end if;

  if p_amount <= 0 then
    raise exception 'Payment amount must be positive';
  end if;

  if p_direction not in ('in', 'out') then
    raise exception 'Invalid payment direction';
  end if;

  if p_mode not in ('cash', 'upi', 'bank') then
    raise exception 'Invalid payment mode';
  end if;

  insert into public.payments (party_id, bill_id, direction, mode, amount, payment_date, note, created_by)
  values (p_party_id, p_bill_id, p_direction, p_mode, p_amount, coalesce(p_payment_date, current_date), p_note, auth.uid())
  returning id into v_payment_id;

  -- Both customer Payment In and supplier Payment Out reduce current_balance
  if p_party_id is not null then
    update public.parties
    set current_balance = current_balance - p_amount
    where id = p_party_id;
  end if;

  if p_bill_id is not null and p_direction = 'in' then
    update public.bills
    set paid_amount = paid_amount + p_amount
    where id = p_bill_id
    returning paid_amount, total_amount into v_new_paid, v_total;

    if found then
      update public.bills
      set payment_status = case
        when v_new_paid >= v_total then 'paid'
        when v_new_paid > 0 then 'partial'
        else 'unpaid'
      end
      where id = p_bill_id;
    end if;
  end if;

  return v_payment_id;
end;
$$;

grant execute on function public.record_payment_atomic(uuid, text, text, numeric, date, uuid, text) to authenticated;

-- 3. Atomic Bill Cancellation (Reverses stock + reverses unpaid party balance cleanly)
create or replace function public.cancel_bill_atomic(p_bill_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bill record;
  v_item record;
  v_unpaid numeric(12, 2);
begin
  if not public.is_owner() then
    raise exception 'Unauthorized';
  end if;

  select * into v_bill from public.bills where id = p_bill_id for update;
  if not found then
    raise exception 'Bill not found';
  end if;

  if v_bill.status = 'cancelled' then
    return true;
  end if;

  update public.bills
  set status = 'cancelled'
  where id = p_bill_id;

  for v_item in select * from public.bill_items where bill_id = p_bill_id
  loop
    if v_item.product_id is not null then
      update public.products
      set stock_qty = stock_qty + v_item.qty
      where id = v_item.product_id;

      insert into public.stock_movements (product_id, change_qty, reason, ref_id, note, created_by)
      values (v_item.product_id, v_item.qty, 'cancel', p_bill_id, 'Bill cancelled: ' || v_bill.bill_number, auth.uid());
    end if;
  end loop;

  v_unpaid := v_bill.total_amount - v_bill.paid_amount;
  if v_bill.party_id is not null and v_unpaid <> 0 then
    update public.parties
    set current_balance = current_balance - v_unpaid
    where id = v_bill.party_id;
  end if;

  return true;
end;
$$;

grant execute on function public.cancel_bill_atomic(uuid) to authenticated;

-- 4. Fast Customer-Specific Last-Rate Lookup RPC
create or replace function public.get_customer_last_rates(p_party_id uuid)
returns table (
  product_id uuid,
  last_rate numeric,
  last_date date
)
language sql
stable
security definer
set search_path = public
as $$
  select distinct on (bi.product_id)
    bi.product_id,
    bi.rate as last_rate,
    bi.bill_date as last_date
  from public.bill_items bi
  join public.bills b on b.id = bi.bill_id
  where public.is_owner()
    and b.status = 'active'
    and bi.party_id = p_party_id
    and bi.product_id is not null
  order by bi.product_id, bi.bill_date desc, bi.created_at desc;
$$;

grant execute on function public.get_customer_last_rates(uuid) to authenticated;
