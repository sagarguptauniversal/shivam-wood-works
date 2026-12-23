export type UserRole = "owner" | "worker";
export type ProductCategory = "household" | "industrial";
export type AvailabilityStatus = "in_stock" | "out_of_stock" | "made_to_order" | "hidden";
export type AttendanceStatus = "present" | "half_day" | "absent";
export type PayType = "monthly" | "daily";
export type PartyType = "customer" | "supplier";
export type PaymentMode = "cash" | "upi" | "bank";
export type BillPaymentStatus = "paid" | "partial" | "unpaid";
export type BillDocType = "sale" | "estimate" | "challan" | "return";
export type StockReason = "sale" | "purchase" | "adjustment" | "cancel";

export interface PublicBusinessSettings {
  company_name: string;
  tagline: string;
  established_year: number;
  address: string;
  primary_phone: string;
  secondary_phone: string;
  whatsapp_phone: string;
  show_stock_status: boolean;
  show_trending: boolean;
  show_specs: boolean;
  last_synced_at: string;
}

/**
 * Strictly price-free & quantity-free product model for visitor-facing routes.
 */
export interface PublicProduct {
  id: string;
  slug: string;
  sku: string | null;
  name: string;
  category: ProductCategory;
  short_description: string;
  description: string;
  variant_label: string | null;
  specs: Record<string, string>;
  images: string[];
  unit: string;
  availability: AvailabilityStatus;
  is_trending: boolean;
  updated_at: string;
}

/**
 * Full ERP product record (Owner-only — includes stock_qty & default_rate).
 */
export interface ErpProduct {
  id: string;
  slug: string;
  sku: string | null;
  name: string;
  category: ProductCategory;
  short_description: string;
  description: string;
  variant_label: string | null;
  specs: Record<string, string>;
  images: string[];
  unit: string;
  stock_qty: number;
  low_stock_alert: number;
  purchase_rate?: number;
  default_rate: number;
  is_published: boolean;
  public_stock_override: "auto" | "made_to_order";
  sort_order: number;
  updated_at: string;
}

export interface StockMovement {
  id: string;
  product_id: string;
  product_name?: string;
  change_qty: number;
  reason: StockReason;
  ref_id: string | null;
  note: string | null;
  created_at: string;
}

export interface Party {
  id: string;
  type: PartyType;
  name: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  current_balance: number;
  is_active: boolean;
  created_at: string;
}

export interface PaymentRecord {
  id: string;
  party_id: string | null;
  party_name?: string;
  bill_id: string | null;
  direction: "in" | "out";
  mode: PaymentMode;
  amount: number;
  payment_date: string;
  note: string | null;
  created_at: string;
}

export interface BillItem {
  id?: string;
  product_id: string | null;
  product_name: string;
  qty: number;
  unit: string;
  rate: number;
  discount_pct?: number;
  line_total: number;
}

export interface BillRecord {
  id: string;
  bill_number: string;
  doc_type?: BillDocType;
  party_id: string | null;
  customer_name: string;
  customer_phone?: string | null;
  customer_address?: string | null;
  bill_date: string;
  subtotal: number;
  tempo_charge: number;
  gst_enabled: boolean;
  gst_amount: number;
  discount_amount: number;
  round_off?: number;
  prev_balance?: number;
  total_amount: number;
  paid_amount: number;
  payment_status: BillPaymentStatus;
  status: "active" | "cancelled";
  source_doc_id?: string | null;
  notes: string | null;
  items: BillItem[];
  created_at: string;
}

export interface PurchaseItem {
  id?: string;
  product_id: string | null;
  item_name: string;
  qty: number;
  unit: string;
  rate: number;
  line_total: number;
}

export interface PurchaseRecord {
  id: string;
  purchase_number: string;
  supplier_bill_no: string | null;
  party_id: string | null;
  supplier_name: string;
  purchase_date: string;
  subtotal: number;
  transport_charge: number;
  total_amount: number;
  paid_amount: number;
  payment_status: BillPaymentStatus;
  add_to_stock: boolean;
  notes: string | null;
  items: PurchaseItem[];
  created_at: string;
}

export interface LedgerEntry {
  id: string;
  date: string;
  type: "sale" | "return" | "payment_in" | "payment_out" | "purchase";
  ref: string;
  note: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface DaybookEntry {
  id: string;
  date: string;
  kind: "sale" | "return" | "payment_in" | "payment_out" | "purchase" | "expense" | "advance";
  title: string;
  subtitle: string;
  mode: string;
  moneyIn: number;
  moneyOut: number;
}

export interface Profile {
  id: string;
  role: UserRole;
  employee_code: string | null;
  full_name: string;
  phone: string | null;
  pay_type: PayType;
  base_rate: number;
  ot_rate: number;
  must_change_password: boolean;
  is_active: boolean;
  joined_at: string;
  created_at: string;
}

export interface BusinessSettingsFull extends PublicBusinessSettings {
  id: number;
  owner_name: string;
  gst_enabled: boolean;
  gstin: string | null;
  upi_id?: string | null;
  bank_name?: string | null;
  bank_account_no?: string | null;
  bank_ifsc?: string | null;
  bank_branch?: string | null;
  invoice_terms?: string;
  show_prev_balance_on_bill?: boolean;
  invoice_size?: "a4" | "a5";
  shift_start_time?: string;
  shift_end_time?: string;
  late_grace_minutes?: number;
  weekly_off_day?: number;
  auto_ot_enabled?: boolean;
  geofence_enabled?: boolean;
  workshop_lat?: number | null;
  workshop_lng?: number | null;
  geofence_radius_m?: number;
  trending_mode: "top_n" | "threshold";
  trending_top_n: number;
  trending_min_qty: number;
  ai_enabled: boolean;
  updated_at: string;
}

export interface AttendanceRecord {
  id: string;
  worker_id: string;
  work_date: string;
  check_in: string | null;
  check_out: string | null;
  status: AttendanceStatus;
  ot_hours: number;
  is_late?: boolean;
  check_in_lat?: number | null;
  check_in_lng?: number | null;
  check_in_distance_m?: number | null;
  check_in_inside_fence?: boolean | null;
  check_out_lat?: number | null;
  check_out_lng?: number | null;
  check_out_distance_m?: number | null;
  check_out_inside_fence?: boolean | null;
  edited_by: string | null;
  edited_at: string | null;
  edit_note: string | null;
}

export interface RateHistoryEntry {
  id: string;
  worker_id: string;
  pay_type: PayType;
  old_rate: number;
  new_rate: number;
  old_ot_rate: number;
  new_ot_rate: number;
  effective_date: string;
  note: string | null;
  created_at: string;
}

export interface EmployeeProfileFull extends Profile {
  emergency_contact?: string | null;
  address?: string | null;
  id_doc_label?: string | null;
  id_doc_url?: string | null;
  notes?: string | null;
  temp_password?: string | null;
}

export interface SalaryAdvance {
  id: string;
  worker_id: string;
  worker_name?: string;
  amount: number;
  mode: PaymentMode;
  advance_date: string;
  note: string | null;
  created_at: string;
}

export type OrderStatus = "pending" | "ready" | "delivered" | "billed" | "cancelled";

export interface OrderItem {
  id?: string;
  product_id: string | null;
  product_name: string;
  qty: number;
  unit: string;
  rate: number;
  notes?: string | null;
}

export interface OrderRecord {
  id: string;
  party_id: string | null;
  customer_name: string;
  customer_phone?: string | null;
  status: OrderStatus;
  due_date: string | null;
  advance_paid: number;
  estimated_total: number;
  linked_bill_id: string | null;
  notes: string | null;
  items: OrderItem[];
  created_at: string;
}

export interface ExpenseRecord {
  id: string;
  category: string;
  amount: number;
  mode: PaymentMode;
  expense_date: string;
  note: string | null;
  receipt_url: string | null;
  created_at: string;
}

export interface SalarySlip {
  id: string;
  worker_id: string;
  worker_name?: string;
  employee_code?: string | null;
  pay_type?: PayType;
  base_rate?: number;
  ot_rate?: number;
  month: string; // YYYY-MM
  full_days: number;
  half_days: number;
  absent_days: number;
  ot_hours: number;
  earned_amount: number;
  ot_amount: number;
  advances_total: number;
  adjustment: number;
  bonus_amount?: number;
  deduction_amount?: number;
  carry_forward_in?: number;
  carry_forward_out?: number;
  paid_amount?: number;
  payment_mode?: PaymentMode | null;
  workflow_status?: "draft" | "approved" | "paid";
  net_payable: number;
  paid_status: "pending" | "paid";
  paid_at: string | null;
  note: string | null;
}
