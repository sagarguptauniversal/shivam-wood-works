"use client";

import type {
  BillItem,
  BillRecord,
  ErpProduct,
  Party,
  PaymentMode,
  PaymentRecord,
  StockMovement,
  StockReason,
} from "./types";
import { getTodayIST } from "./utils";

const STORAGE_KEY = "sww_preview_erp_v2";

interface PreviewState {
  products: ErpProduct[];
  parties: Party[];
  bills: BillRecord[];
  payments: PaymentRecord[];
  movements: StockMovement[];
  nextBillSeq: number;
}

function getInitialState(): PreviewState {
  const now = new Date().toISOString();
  return {
    nextBillSeq: 1003,
    products: [
      {
        id: "prod-belan",
        slug: "wooden-belan",
        sku: "SWW-HH-001",
        name: "Wooden Belan (Rolling Pin)",
        category: "household",
        short_description: "Smoothly turned hardwood rolling pin.",
        description: "Crafted from seasoned hardwood.",
        variant_label: "10\", 12\", 14\"",
        specs: { Material: "Seasoned Hardwood" },
        images: [],
        unit: "pcs",
        stock_qty: 120,
        low_stock_alert: 25,
        default_rate: 45,
        is_published: true,
        public_stock_override: "auto",
        sort_order: 1,
        updated_at: now,
      },
      {
        id: "prod-polpat",
        slug: "wooden-polpat",
        sku: "SWW-HH-002",
        name: "Wooden Polpat (Chakla)",
        category: "household",
        short_description: "Sturdy round wooden rolling board.",
        description: "Dense seasoned wood.",
        variant_label: "9\", 10\", 11\"",
        specs: { Material: "Hardwood / Teak" },
        images: [],
        unit: "pcs",
        stock_qty: 65,
        low_stock_alert: 15,
        default_rate: 160,
        is_published: true,
        public_stock_override: "auto",
        sort_order: 2,
        updated_at: now,
      },
      {
        id: "prod-chaurang",
        slug: "chaurang-chowki",
        sku: "SWW-HH-003",
        name: "Chaurang / Chowki",
        category: "household",
        short_description: "Traditional wooden platform stool.",
        description: "Strong joinery.",
        variant_label: "12×12, 15×15",
        specs: { Material: "Solid Hardwood" },
        images: [],
        unit: "pcs",
        stock_qty: 8,
        low_stock_alert: 10,
        default_rate: 320,
        is_published: true,
        public_stock_override: "auto",
        sort_order: 3,
        updated_at: now,
      },
      {
        id: "prod-patla",
        slug: "patla-lalpat",
        sku: "SWW-HH-004",
        name: "Patla / Lalpat",
        category: "household",
        short_description: "Low wooden seating patla.",
        description: "Thick solid hardwood.",
        variant_label: "Standard",
        specs: { Material: "Hardwood" },
        images: [],
        unit: "pcs",
        stock_qty: 40,
        low_stock_alert: 10,
        default_rate: 190,
        is_published: true,
        public_stock_override: "auto",
        sort_order: 4,
        updated_at: now,
      },
      {
        id: "prod-vili",
        slug: "wooden-vili",
        sku: "SWW-HH-005",
        name: "Vili (Vegetable Cutter)",
        category: "household",
        short_description: "Wooden-base vegetable cutter.",
        description: "Stable flat base.",
        variant_label: "Standard",
        specs: { Base: "Seasoned Hardwood" },
        images: [],
        unit: "pcs",
        stock_qty: 18,
        low_stock_alert: 10,
        default_rate: 140,
        is_published: true,
        public_stock_override: "auto",
        sort_order: 5,
        updated_at: now,
      },
      {
        id: "prod-knife",
        slug: "wooden-knife-handles",
        sku: "SWW-IN-001",
        name: "Wooden Knife Handles",
        category: "industrial",
        short_description: "Bulk custom knife handles.",
        description: "Made to order industrial run.",
        variant_label: "Custom Specs",
        specs: { Order: "Bulk" },
        images: [],
        unit: "pcs",
        stock_qty: 0,
        low_stock_alert: 100,
        default_rate: 18,
        is_published: true,
        public_stock_override: "made_to_order",
        sort_order: 6,
        updated_at: now,
      },
      {
        id: "prod-bobbin",
        slug: "power-loom-bobbins",
        sku: "SWW-IN-002",
        name: "Power Loom Bobbins",
        category: "industrial",
        short_description: "Textile power loom wooden bobbins.",
        description: "Balanced high-density hardwood.",
        variant_label: "Standard Loom",
        specs: { Industry: "Power Loom" },
        images: [],
        unit: "pcs",
        stock_qty: 0,
        low_stock_alert: 200,
        default_rate: 28,
        is_published: true,
        public_stock_override: "made_to_order",
        sort_order: 7,
        updated_at: now,
      },
    ],
    parties: [
      {
        id: "party-1",
        type: "customer",
        name: "Ganesh Kitchenware Stores",
        phone: "9820001122",
        address: "Bhiwandi Market",
        notes: "Regular wholesale dealer",
        current_balance: 4850,
        is_active: true,
        created_at: now,
      },
      {
        id: "party-2",
        type: "customer",
        name: "Om Sai Loom Textiles",
        phone: "9820003344",
        address: "Kalyan Road, Bhiwandi",
        notes: "Industrial buyer — bobbins",
        current_balance: 7200,
        is_active: true,
        created_at: now,
      },
      {
        id: "party-3",
        type: "supplier",
        name: "Shree Saw Mill & Timber",
        phone: "9820005566",
        address: "Shelar Road, Bhiwandi",
        notes: "Hardwood planks supplier",
        current_balance: 6000,
        is_active: true,
        created_at: now,
      },
    ],
    bills: [
      {
        id: "bill-1",
        bill_number: "SWW-1001",
        party_id: "party-1",
        customer_name: "Ganesh Kitchenware Stores",
        customer_phone: "9820001122",
        bill_date: getTodayIST(),
        subtotal: 4650,
        tempo_charge: 200,
        gst_enabled: false,
        gst_amount: 0,
        discount_amount: 0,
        total_amount: 4850,
        paid_amount: 0,
        payment_status: "unpaid",
        status: "active",
        notes: "Delivered via tempo",
        items: [
          { product_id: "prod-belan", product_name: "Wooden Belan (Rolling Pin)", qty: 50, unit: "pcs", rate: 39, line_total: 1950 },
          { product_id: "prod-polpat", product_name: "Wooden Polpat (Chakla)", qty: 18, unit: "pcs", rate: 150, line_total: 2700 },
        ],
        created_at: now,
      },
      {
        id: "bill-2",
        bill_number: "SWW-1002",
        party_id: "party-2",
        customer_name: "Om Sai Loom Textiles",
        customer_phone: "9820003344",
        bill_date: getTodayIST(),
        subtotal: 7000,
        tempo_charge: 200,
        gst_enabled: false,
        gst_amount: 0,
        discount_amount: 0,
        total_amount: 7200,
        paid_amount: 0,
        payment_status: "unpaid",
        status: "active",
        notes: "Monthly loom bobbin batch",
        items: [
          { product_id: "prod-bobbin", product_name: "Power Loom Bobbins", qty: 280, unit: "pcs", rate: 25, line_total: 7000 },
        ],
        created_at: now,
      },
    ],
    payments: [],
    movements: [
      {
        id: "mov-1",
        product_id: "prod-belan",
        product_name: "Wooden Belan (Rolling Pin)",
        change_qty: -50,
        reason: "sale",
        ref_id: "bill-1",
        note: "SWW-1001",
        created_at: now,
      },
    ],
  };
}

function loadState(): PreviewState {
  if (typeof window === "undefined") return getInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const init = getInitialState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
      return init;
    }
    return JSON.parse(raw) as PreviewState;
  } catch {
    return getInitialState();
  }
}

function saveState(state: PreviewState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export const demoStore = {
  getState: loadState,

  saveProduct(input: Omit<ErpProduct, "id" | "updated_at"> & { id?: string }): ErpProduct {
    const state = loadState();
    const now = new Date().toISOString();
    let product: ErpProduct;

    if (input.id) {
      const idx = state.products.findIndex((p) => p.id === input.id);
      product = { ...state.products[idx], ...input, id: input.id, updated_at: now };
      state.products[idx] = product;
    } else {
      product = {
        ...input,
        id: `prod-${Date.now()}`,
        updated_at: now,
      };
      state.products.unshift(product);
    }
    saveState(state);
    return product;
  },

  adjustStock(productId: string, changeQty: number, reason: StockReason, note?: string): ErpProduct | null {
    const state = loadState();
    const product = state.products.find((p) => p.id === productId);
    if (!product) return null;
    product.stock_qty = Math.round((product.stock_qty + changeQty) * 100) / 100;
    product.updated_at = new Date().toISOString();
    state.movements.unshift({
      id: `mov-${Date.now()}`,
      product_id: productId,
      product_name: product.name,
      change_qty: changeQty,
      reason,
      ref_id: null,
      note: note ?? null,
      created_at: new Date().toISOString(),
    });
    saveState(state);
    return product;
  },

  saveParty(input: Omit<Party, "id" | "created_at" | "is_active"> & { id?: string }): Party {
    const state = loadState();
    let party: Party;
    if (input.id) {
      const idx = state.parties.findIndex((p) => p.id === input.id);
      party = { ...state.parties[idx], ...input, id: input.id };
      state.parties[idx] = party;
    } else {
      party = {
        ...input,
        id: `party-${Date.now()}`,
        is_active: true,
        created_at: new Date().toISOString(),
      };
      state.parties.unshift(party);
    }
    saveState(state);
    return party;
  },

  recordPayment(input: {
    party_id: string;
    direction: "in" | "out";
    mode: PaymentMode;
    amount: number;
    note?: string;
    payment_date?: string;
  }): PaymentRecord {
    const state = loadState();
    const party = state.parties.find((p) => p.id === input.party_id);
    if (party) {
      party.current_balance = Math.round((party.current_balance - input.amount) * 100) / 100;
    }
    const payment: PaymentRecord = {
      id: `pay-${Date.now()}`,
      party_id: input.party_id,
      party_name: party?.name,
      bill_id: null,
      direction: input.direction,
      mode: input.mode,
      amount: input.amount,
      payment_date: input.payment_date || getTodayIST(),
      note: input.note || null,
      created_at: new Date().toISOString(),
    };
    state.payments.unshift(payment);
    saveState(state);
    return payment;
  },

  getCustomerLastRates(partyId: string): Record<string, number> {
    const state = loadState();
    const map: Record<string, number> = {};
    const partyBills = state.bills
      .filter((b) => b.status === "active" && b.party_id === partyId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    for (const bill of partyBills) {
      for (const item of bill.items) {
        if (item.product_id && !(item.product_id in map)) {
          map[item.product_id] = item.rate;
        }
      }
    }
    return map;
  },

  createBill(input: {
    party_id: string | null;
    customer_name: string;
    bill_date: string;
    tempo_charge: number;
    discount_amount: number;
    paid_amount: number;
    payment_mode: PaymentMode;
    notes: string;
    items: BillItem[];
  }): BillRecord {
    const state = loadState();
    const subtotal = input.items.reduce((sum, i) => sum + i.line_total, 0);
    const total = Math.max(0, subtotal + input.tempo_charge - input.discount_amount);
    const due = total - input.paid_amount;
    const party = input.party_id ? state.parties.find((p) => p.id === input.party_id) : undefined;

    const bill: BillRecord = {
      id: `bill-${Date.now()}`,
      bill_number: `SWW-${state.nextBillSeq++}`,
      party_id: input.party_id,
      customer_name: input.customer_name,
      customer_phone: party?.phone ?? null,
      customer_address: party?.address ?? null,
      bill_date: input.bill_date,
      subtotal,
      tempo_charge: input.tempo_charge,
      gst_enabled: false,
      gst_amount: 0,
      discount_amount: input.discount_amount,
      total_amount: total,
      paid_amount: input.paid_amount,
      payment_status: input.paid_amount >= total ? "paid" : input.paid_amount > 0 ? "partial" : "unpaid",
      status: "active",
      notes: input.notes || null,
      items: input.items,
      created_at: new Date().toISOString(),
    };
    state.bills.unshift(bill);

    // Deduct stock
    for (const item of input.items) {
      if (item.product_id) {
        const prod = state.products.find((p) => p.id === item.product_id);
        if (prod) {
          prod.stock_qty = Math.round((prod.stock_qty - item.qty) * 100) / 100;
          state.movements.unshift({
            id: `mov-${Date.now()}-${item.product_id}`,
            product_id: prod.id,
            product_name: prod.name,
            change_qty: -item.qty,
            reason: "sale",
            ref_id: bill.id,
            note: bill.bill_number,
            created_at: new Date().toISOString(),
          });
        }
      }
    }

    if (party && due !== 0) {
      party.current_balance = Math.round((party.current_balance + due) * 100) / 100;
    }

    if (input.paid_amount > 0) {
      state.payments.unshift({
        id: `pay-${Date.now()}`,
        party_id: input.party_id,
        party_name: input.customer_name,
        bill_id: bill.id,
        direction: "in",
        mode: input.payment_mode,
        amount: input.paid_amount,
        payment_date: input.bill_date,
        note: `Received with ${bill.bill_number}`,
        created_at: new Date().toISOString(),
      });
    }

    saveState(state);
    return bill;
  },

  cancelBill(billId: string) {
    const state = loadState();
    const bill = state.bills.find((b) => b.id === billId);
    if (!bill || bill.status === "cancelled") return;
    bill.status = "cancelled";
    for (const item of bill.items) {
      if (item.product_id) {
        const prod = state.products.find((p) => p.id === item.product_id);
        if (prod) {
          prod.stock_qty = Math.round((prod.stock_qty + item.qty) * 100) / 100;
          state.movements.unshift({
            id: `mov-${Date.now()}-${item.product_id}`,
            product_id: prod.id,
            product_name: prod.name,
            change_qty: item.qty,
            reason: "cancel",
            ref_id: bill.id,
            note: `Cancelled ${bill.bill_number}`,
            created_at: new Date().toISOString(),
          });
        }
      }
    }
    const unpaid = bill.total_amount - bill.paid_amount;
    if (bill.party_id && unpaid !== 0) {
      const party = state.parties.find((p) => p.id === bill.party_id);
      if (party) party.current_balance = Math.round((party.current_balance - unpaid) * 100) / 100;
    }
    saveState(state);
  },
};
