-- ============================================================================
-- Shivam Wood Works — Phase 3 Atomic RPCs
-- Order -> Bill conversion & Server-side Monthly Salary Calculation
-- Run after 0001_init.sql and 0002_phase2_rpcs.sql in Supabase SQL Editor
-- ============================================================================

-- 1. Convert an Industrial / Bulk Order into an active Bill (1 round-trip)
create or replace function public.convert_order_to_bill_atomic(
  p_order_id uuid,
  p_tempo_charge numeric default 0,
  p_payment_mode text default 'cash'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order record;
  v_items jsonb;
  v_bill_id uuid;
begin
  if not public.is_owner() then
    raise exception 'Unauthorized';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.status = 'billed' and v_order.linked_bill_id is not null then
    return v_order.linked_bill_id;
  end if;

  if v_order.status = 'cancelled' then
    raise exception 'Cannot bill a cancelled order';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'product_id', oi.product_id,
        'product_name', oi.product_name,
        'qty', oi.qty,
        'unit', oi.unit,
        'rate', oi.rate
      )
    ),
    '[]'::jsonb
  )
  into v_items
  from public.order_items oi
  where oi.order_id = p_order_id;

  if jsonb_array_length(v_items) = 0 then
    raise exception 'Order has no line items';
  end if;

  v_bill_id := public.create_bill_atomic(
    v_order.party_id,
    v_order.customer_name,
    current_date,
    coalesce(p_tempo_charge, 0),
    0,
    coalesce(v_order.advance_paid, 0),
    coalesce(nullif(p_payment_mode, ''), 'cash'),
    coalesce(v_order.notes, 'Converted from order'),
    v_items
  );

  update public.orders
  set status = 'billed',
      linked_bill_id = v_bill_id
  where id = p_order_id;

  return v_bill_id;
end;
$$;

grant execute on function public.convert_order_to_bill_atomic(uuid, numeric, text) to authenticated;

-- 2. Compute & Upsert Monthly Salary Slip inside PostgreSQL (exact math!)
create or replace function public.upsert_salary_slip_atomic(
  p_worker_id uuid,
  p_month text,
  p_adjustment numeric default 0,
  p_note text default null,
  p_mark_paid boolean default false
)
returns public.salary_slips
language plpgsql
security definer
set search_path = public
as $$
declare
  v_worker record;
  v_month_start date;
  v_month_end date;
  v_days_in_month integer;
  v_full_days numeric(5, 2) := 0;
  v_half_days numeric(5, 2) := 0;
  v_absent_days numeric(5, 2) := 0;
  v_ot_hours numeric(6, 2) := 0;
  v_advances numeric(12, 2) := 0;
  v_per_day numeric(12, 4) := 0;
  v_earned numeric(12, 2) := 0;
  v_ot_amt numeric(12, 2) := 0;
  v_net numeric(12, 2) := 0;
  v_slip public.salary_slips;
begin
  if not public.is_owner() then
    raise exception 'Unauthorized';
  end if;

  if p_month !~ '^\d{4}-\d{2}$' then
    raise exception 'Month must be in YYYY-MM format';
  end if;

  select * into v_worker from public.profiles where id = p_worker_id and role = 'worker';
  if not found then
    raise exception 'Worker not found';
  end if;

  v_month_start := to_date(p_month || '-01', 'YYYY-MM-DD');
  v_month_end := (v_month_start + interval '1 month - 1 day')::date;
  v_days_in_month := extract(day from v_month_end)::integer;

  select
    coalesce(sum(case when status = 'present' then 1 else 0 end), 0),
    coalesce(sum(case when status = 'half_day' then 1 else 0 end), 0),
    coalesce(sum(case when status = 'absent' then 1 else 0 end), 0),
    coalesce(sum(ot_hours), 0)
  into v_full_days, v_half_days, v_absent_days, v_ot_hours
  from public.attendance
  where worker_id = p_worker_id
    and work_date between v_month_start and v_month_end;

  select coalesce(sum(amount), 0)
  into v_advances
  from public.salary_advances
  where worker_id = p_worker_id
    and advance_date between v_month_start and v_month_end;

  if v_worker.pay_type = 'monthly' then
    v_per_day := v_worker.base_rate / greatest(v_days_in_month, 1);
    v_earned := round(greatest(0, v_worker.base_rate - (v_absent_days * v_per_day) - (v_half_days * 0.5 * v_per_day)), 2);
  else
    v_earned := round((v_full_days * v_worker.base_rate) + (v_half_days * 0.5 * v_worker.base_rate), 2);
  end if;

  v_ot_amt := round(v_ot_hours * v_worker.ot_rate, 2);
  v_net := round(v_earned + v_ot_amt - v_advances + coalesce(p_adjustment, 0), 2);

  insert into public.salary_slips (
    worker_id, month, full_days, half_days, absent_days, ot_hours,
    earned_amount, ot_amount, advances_total, adjustment, net_payable,
    paid_status, paid_at, note
  ) values (
    p_worker_id, p_month, v_full_days, v_half_days, v_absent_days, v_ot_hours,
    v_earned, v_ot_amt, v_advances, coalesce(p_adjustment, 0), v_net,
    case when p_mark_paid then 'paid' else 'pending' end,
    case when p_mark_paid then now() else null end,
    p_note
  )
  on conflict (worker_id, month) do update set
    full_days = excluded.full_days,
    half_days = excluded.half_days,
    absent_days = excluded.absent_days,
    ot_hours = excluded.ot_hours,
    earned_amount = excluded.earned_amount,
    ot_amount = excluded.ot_amount,
    advances_total = excluded.advances_total,
    adjustment = excluded.adjustment,
    net_payable = excluded.net_payable,
    paid_status = case when p_mark_paid then 'paid' else public.salary_slips.paid_status end,
    paid_at = case when p_mark_paid then coalesce(public.salary_slips.paid_at, now()) else public.salary_slips.paid_at end,
    note = coalesce(excluded.note, public.salary_slips.note)
  returning * into v_slip;

  return v_slip;
end;
$$;

grant execute on function public.upsert_salary_slip_atomic(uuid, text, numeric, text, boolean) to authenticated;
