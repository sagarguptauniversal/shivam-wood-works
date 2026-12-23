-- ============================================================================
-- Shivam Wood Works — Advanced Employee Management System (Migration 0005)
-- Adds:
--   • Dedicated employee profile fields (emergency contact, address, ID doc)
--   • Salary / pay-rate revision history table
--   • Shift rules, late grace period, weekly off & workshop GPS geofence
--   • Attendance late flag, geofence GPS coordinates & distance tracking
--   • Payroll workflow (draft -> approved -> paid), bonus/deduction,
--     partial payout, carry-forward excess advances, & Daybook auto-logging
-- ============================================================================

-- 1. Extend profiles with rich employee HR fields
alter table public.profiles
  add column if not exists emergency_contact text,
  add column if not exists address text,
  add column if not exists id_doc_label text,
  add column if not exists id_doc_url text,
  add column if not exists notes text;

-- 2. Salary / Rate Revision History
create table if not exists public.employee_rate_history (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.profiles(id) on delete cascade,
  pay_type text not null check (pay_type in ('monthly', 'daily')),
  old_rate numeric(12, 2) not null default 0,
  new_rate numeric(12, 2) not null,
  old_ot_rate numeric(12, 2) not null default 0,
  new_ot_rate numeric(12, 2) not null default 0,
  effective_date date not null default current_date,
  note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_rate_history_worker on public.employee_rate_history (worker_id, effective_date desc);

alter table public.employee_rate_history enable row level security;
create policy "owner_only_rate_history" on public.employee_rate_history
  for all using (public.is_owner()) with check (public.is_owner());
create policy "worker_read_own_rate_history" on public.employee_rate_history
  for select using (worker_id = auth.uid());

-- 3. Shift Rules & Workshop Geofence in business_settings
alter table public.business_settings
  add column if not exists shift_start_time text not null default '09:00',
  add column if not exists shift_end_time text not null default '18:00',
  add column if not exists late_grace_minutes integer not null default 15 check (late_grace_minutes >= 0 and late_grace_minutes <= 120),
  add column if not exists weekly_off_day integer not null default 0 check (weekly_off_day >= 0 and weekly_off_day <= 6),
  add column if not exists auto_ot_enabled boolean not null default true,
  add column if not exists geofence_enabled boolean not null default false,
  add column if not exists workshop_lat double precision,
  add column if not exists workshop_lng double precision,
  add column if not exists geofence_radius_m integer not null default 200 check (geofence_radius_m >= 30 and geofence_radius_m <= 5000);

-- 4. Attendance: Late mark & Geofence GPS fields
alter table public.attendance
  add column if not exists is_late boolean not null default false,
  add column if not exists check_in_lat double precision,
  add column if not exists check_in_lng double precision,
  add column if not exists check_in_distance_m integer,
  add column if not exists check_in_inside_fence boolean,
  add column if not exists check_out_lat double precision,
  add column if not exists check_out_lng double precision,
  add column if not exists check_out_distance_m integer,
  add column if not exists check_out_inside_fence boolean;

-- 5. Salary Slips: Complete Workflow (draft -> approved -> paid), Bonus, Deductions,
--    Carry-Forward Excess Advance & Partial Payouts
alter table public.salary_slips
  add column if not exists workflow_status text not null default 'draft' check (workflow_status in ('draft', 'approved', 'paid')),
  add column if not exists bonus_amount numeric(12, 2) not null default 0,
  add column if not exists deduction_amount numeric(12, 2) not null default 0,
  add column if not exists carry_forward_in numeric(12, 2) not null default 0,
  add column if not exists carry_forward_out numeric(12, 2) not null default 0,
  add column if not exists paid_amount numeric(12, 2) not null default 0,
  add column if not exists payment_mode text check (payment_mode in ('cash', 'upi', 'bank'));

-- 6. Private Storage Bucket for Employee ID Documents (Owner-only!)
-- Note: Run in Supabase SQL editor if storage schema is enabled
insert into storage.buckets (id, name, public)
values ('employee-docs', 'employee-docs', false)
on conflict (id) do nothing;

-- 7. Upgraded Atomic Monthly Salary Slip RPC with Carry-Forward & Bonus/Deduction
create or replace function public.upsert_salary_slip_v2(
  p_worker_id uuid,
  p_month text,
  p_bonus numeric default 0,
  p_deduction numeric default 0,
  p_workflow_status text default 'draft',
  p_paid_amount numeric default 0,
  p_payment_mode text default 'cash',
  p_note text default null,
  p_log_to_daybook boolean default false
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
  v_prev_month text;
  v_days_in_month integer;
  v_full_days numeric(5, 2) := 0;
  v_half_days numeric(5, 2) := 0;
  v_absent_days numeric(5, 2) := 0;
  v_ot_hours numeric(6, 2) := 0;
  v_advances numeric(12, 2) := 0;
  v_carry_in numeric(12, 2) := 0;
  v_carry_out numeric(12, 2) := 0;
  v_per_day numeric(12, 4) := 0;
  v_earned numeric(12, 2) := 0;
  v_ot_amt numeric(12, 2) := 0;
  v_gross_minus_adv numeric(12, 2) := 0;
  v_net numeric(12, 2) := 0;
  v_existing public.salary_slips;
  v_slip public.salary_slips;
  v_delta_paid numeric(12, 2) := 0;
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
  v_prev_month := to_char(v_month_start - interval '1 month', 'YYYY-MM');
  v_days_in_month := extract(day from v_month_end)::integer;

  -- Check previous month's carry_forward_out (excess upad balance)
  select coalesce(carry_forward_out, 0) into v_carry_in
  from public.salary_slips
  where worker_id = p_worker_id and month = v_prev_month;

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
  v_gross_minus_adv := round(v_earned + v_ot_amt + coalesce(p_bonus, 0) - coalesce(p_deduction, 0) - v_advances - v_carry_in, 2);

  if v_gross_minus_adv < 0 then
    v_net := 0;
    v_carry_out := abs(v_gross_minus_adv);
  else
    v_net := v_gross_minus_adv;
    v_carry_out := 0;
  end if;

  select * into v_existing from public.salary_slips where worker_id = p_worker_id and month = p_month;
  if found then
    v_delta_paid := greatest(0, coalesce(p_paid_amount, 0) - coalesce(v_existing.paid_amount, 0));
  else
    v_delta_paid := greatest(0, coalesce(p_paid_amount, 0));
  end if;

  insert into public.salary_slips (
    worker_id, month, full_days, half_days, absent_days, ot_hours,
    earned_amount, ot_amount, advances_total, adjustment, bonus_amount, deduction_amount,
    carry_forward_in, carry_forward_out, net_payable, paid_amount, payment_mode,
    workflow_status, paid_status, paid_at, note
  ) values (
    p_worker_id, p_month, v_full_days, v_half_days, v_absent_days, v_ot_hours,
    v_earned, v_ot_amt, v_advances, coalesce(p_bonus, 0) - coalesce(p_deduction, 0),
    coalesce(p_bonus, 0), coalesce(p_deduction, 0),
    v_carry_in, v_carry_out, v_net, coalesce(p_paid_amount, 0), nullif(p_payment_mode, ''),
    p_workflow_status,
    case when p_workflow_status = 'paid' or (v_net > 0 and coalesce(p_paid_amount, 0) >= v_net) then 'paid' else 'pending' end,
    case when p_workflow_status = 'paid' then now() else null end,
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
    bonus_amount = excluded.bonus_amount,
    deduction_amount = excluded.deduction_amount,
    carry_forward_in = excluded.carry_forward_in,
    carry_forward_out = excluded.carry_forward_out,
    net_payable = excluded.net_payable,
    paid_amount = excluded.paid_amount,
    payment_mode = coalesce(excluded.payment_mode, public.salary_slips.payment_mode),
    workflow_status = excluded.workflow_status,
    paid_status = excluded.paid_status,
    paid_at = case when excluded.paid_status = 'paid' then coalesce(public.salary_slips.paid_at, now()) else public.salary_slips.paid_at end,
    note = coalesce(excluded.note, public.salary_slips.note)
  returning * into v_slip;

  -- Auto-log newly paid salary amount straight into Daybook / Expenses (no double entry!)
  if p_log_to_daybook and v_delta_paid > 0 then
    insert into public.expenses (category, amount, mode, expense_date, note, created_by)
    values (
      'Staff Salary',
      v_delta_paid,
      coalesce(nullif(p_payment_mode, ''), 'cash'),
      current_date,
      'Salary payout: ' || v_worker.full_name || ' (' || p_month || ')',
      auth.uid()
    );
  end if;

  return v_slip;
end;
$$;

grant execute on function public.upsert_salary_slip_v2(uuid, text, numeric, numeric, text, numeric, text, text, boolean) to authenticated;
