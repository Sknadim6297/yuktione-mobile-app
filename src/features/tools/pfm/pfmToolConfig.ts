import type { PfmWebsiteSlug } from '@/services/api/pfm';

export type PfmFieldKind = 'numeric' | 'text' | 'select';

export type PfmFieldDef = {
  key: string;
  label: string;
  section: string;
  kind: PfmFieldKind;
  required?: boolean;
  selectSource?: 'goal_types' | 'investment_frequency';
  placeholder?: string;
};

export type PfmMetricFormat = 'inr' | 'percent' | 'number' | 'text' | 'months';

export type PfmResultMetric = {
  key: string;
  label: string;
  format: PfmMetricFormat;
};

/** Fallback select labels when options API is unavailable. */
export const GOAL_TYPE_OPTIONS: Record<string, string> = {
  home: 'Home',
  education: 'Education',
  car: 'Car',
  marriage: 'Marriage',
  vacation: 'Vacation',
  child: 'Child',
  custom: 'Custom',
};

export const INVESTMENT_FREQUENCY_OPTIONS: Record<string, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  half_yearly: 'Half-yearly',
  yearly: 'Yearly',
};

const FIELDS: Record<PfmWebsiteSlug, PfmFieldDef[]> = {
  'monthly-money-planner': [
    { key: 'monthly_income', label: 'Monthly income (₹)', section: 'Income', kind: 'numeric', required: true },
    {
      key: 'essential_expenses',
      label: 'Essential expenses (₹)',
      section: 'Monthly outflows',
      kind: 'numeric',
    },
    {
      key: 'lifestyle_expenses',
      label: 'Lifestyle expenses (₹)',
      section: 'Monthly outflows',
      kind: 'numeric',
    },
    { key: 'emis', label: 'Loan EMIs (₹)', section: 'Monthly outflows', kind: 'numeric' },
    {
      key: 'other_recurring',
      label: 'Other recurring costs (₹)',
      section: 'Monthly outflows',
      kind: 'numeric',
    },
    {
      key: 'investments',
      label: 'Monthly investments / SIPs (₹)',
      section: 'Monthly outflows',
      kind: 'numeric',
    },
  ],
  'net-worth-calculator': [
    { key: 'cash', label: 'Cash on hand (₹)', section: 'Assets', kind: 'numeric' },
    { key: 'bank', label: 'Bank balances (₹)', section: 'Assets', kind: 'numeric' },
    { key: 'fd', label: 'Fixed deposits (₹)', section: 'Assets', kind: 'numeric' },
    { key: 'mf', label: 'Mutual funds (₹)', section: 'Assets', kind: 'numeric' },
    { key: 'stocks', label: 'Stocks / equities (₹)', section: 'Assets', kind: 'numeric' },
    { key: 'gold', label: 'Gold / jewellery (₹)', section: 'Assets', kind: 'numeric' },
    { key: 'property', label: 'Property value (₹)', section: 'Assets', kind: 'numeric' },
    { key: 'epf_nps', label: 'EPF / NPS (₹)', section: 'Assets', kind: 'numeric' },
    { key: 'loans', label: 'Outstanding loans (₹)', section: 'Liabilities', kind: 'numeric' },
    { key: 'credit_cards', label: 'Credit card dues (₹)', section: 'Liabilities', kind: 'numeric' },
    { key: 'other_debt', label: 'Other liabilities (₹)', section: 'Liabilities', kind: 'numeric' },
  ],
  'emergency-fund-calculator': [
    {
      key: 'monthly_expenses',
      label: 'Typical monthly expenses (₹)',
      section: 'Basics',
      kind: 'numeric',
      required: true,
    },
    {
      key: 'coverage_months',
      label: 'Target coverage (months)',
      section: 'Basics',
      kind: 'numeric',
      required: true,
      placeholder: '1–36',
    },
    {
      key: 'current_savings',
      label: 'Emergency savings already set aside (₹)',
      section: 'Your position',
      kind: 'numeric',
    },
    {
      key: 'monthly_saving_capacity',
      label: 'Monthly saving capacity (₹)',
      section: 'Your position',
      kind: 'numeric',
    },
  ],
  'financial-goal-calculator': [
    {
      key: 'goal_type',
      label: 'Goal type',
      section: 'Goal',
      kind: 'select',
      selectSource: 'goal_types',
    },
    {
      key: 'goal_name',
      label: 'Goal name (optional)',
      section: 'Goal',
      kind: 'text',
      placeholder: 'e.g. Dream home',
    },
    {
      key: 'current_cost',
      label: 'Today’s cost (₹)',
      section: 'Numbers',
      kind: 'numeric',
      required: true,
    },
    { key: 'years', label: 'Years until goal', section: 'Numbers', kind: 'numeric', required: true },
    {
      key: 'inflation_percent',
      label: 'Expected inflation (%)',
      section: 'Assumptions',
      kind: 'numeric',
    },
    {
      key: 'expected_return_percent',
      label: 'Expected annual return (%)',
      section: 'Assumptions',
      kind: 'numeric',
    },
    {
      key: 'existing_savings',
      label: 'Already saved toward goal (₹)',
      section: 'Assumptions',
      kind: 'numeric',
    },
  ],
  'debt-emi-calculator': [
    {
      key: 'principal',
      label: 'Total purchase amount (₹)',
      section: 'Loan',
      kind: 'numeric',
      required: true,
    },
    {
      key: 'down_payment',
      label: 'Down payment (₹, optional)',
      section: 'Loan',
      kind: 'numeric',
    },
    {
      key: 'annual_rate_percent',
      label: 'Annual interest rate (%)',
      section: 'Loan',
      kind: 'numeric',
      required: true,
    },
    {
      key: 'tenure_years',
      label: 'Loan tenure (years)',
      section: 'Loan',
      kind: 'numeric',
      required: true,
    },
    {
      key: 'extra_payment',
      label: 'Extra monthly payment (₹, optional)',
      section: 'Acceleration',
      kind: 'numeric',
    },
  ],
  'retirement-calculator': [
    { key: 'current_age', label: 'Current age', section: 'Timeline', kind: 'numeric', required: true },
    {
      key: 'retirement_age',
      label: 'Planned retirement age',
      section: 'Timeline',
      kind: 'numeric',
      required: true,
    },
    {
      key: 'life_expectancy',
      label: 'Planning horizon age',
      section: 'Timeline',
      kind: 'numeric',
      required: true,
    },
    {
      key: 'current_monthly_expenses',
      label: 'Current monthly expenses (₹)',
      section: 'Expenses',
      kind: 'numeric',
      required: true,
    },
    {
      key: 'current_assets',
      label: 'Retirement-earmarked assets (₹)',
      section: 'Portfolio',
      kind: 'numeric',
    },
    {
      key: 'planned_monthly_investment',
      label: 'Planned monthly investment (₹)',
      section: 'Portfolio',
      kind: 'numeric',
    },
    {
      key: 'inflation_percent',
      label: 'Expected inflation (%)',
      section: 'Assumptions',
      kind: 'numeric',
    },
    {
      key: 'pre_retirement_return_percent',
      label: 'Pre-retirement return (%)',
      section: 'Assumptions',
      kind: 'numeric',
    },
    {
      key: 'post_retirement_return_percent',
      label: 'Post-retirement return (%)',
      section: 'Assumptions',
      kind: 'numeric',
    },
  ],
  'inflation-calculator': [
    {
      key: 'current_amount',
      label: 'Amount in today’s rupees (₹)',
      section: 'Inputs',
      kind: 'numeric',
    },
    {
      key: 'inflation_percent',
      label: 'Annual inflation (%)',
      section: 'Inputs',
      kind: 'numeric',
      required: true,
    },
    { key: 'years', label: 'Number of years', section: 'Inputs', kind: 'numeric', required: true },
  ],
  'savings-investment-calculator': [
    {
      key: 'initial_amount',
      label: 'Starting corpus (₹)',
      section: 'Contributions',
      kind: 'numeric',
    },
    {
      key: 'contribution_amount',
      label: 'Contribution per period (₹)',
      section: 'Contributions',
      kind: 'numeric',
    },
    {
      key: 'investment_frequency',
      label: 'Contribution frequency',
      section: 'Contributions',
      kind: 'select',
      selectSource: 'investment_frequency',
    },
    {
      key: 'expected_return_percent',
      label: 'Expected annual return (%)',
      section: 'Horizon',
      kind: 'numeric',
      required: true,
    },
    { key: 'years', label: 'Investment horizon (years)', section: 'Horizon', kind: 'numeric', required: true },
  ],
};

const RESULT_METRICS: Record<PfmWebsiteSlug, PfmResultMetric[]> = {
  'monthly-money-planner': [
    { key: 'monthly_income', label: 'Income', format: 'inr' },
    { key: 'total_outflow', label: 'Cash outflow', format: 'inr' },
    { key: 'savings_rate_percent', label: 'Savings rate', format: 'percent' },
    { key: 'free_cash', label: 'Free cash', format: 'inr' },
    { key: 'health_label', label: 'Money health', format: 'text' },
  ],
  'net-worth-calculator': [
    { key: 'net_worth', label: 'Net worth', format: 'inr' },
    { key: 'total_assets', label: 'Total assets', format: 'inr' },
    { key: 'total_liabilities', label: 'Total liabilities', format: 'inr' },
  ],
  'emergency-fund-calculator': [
    { key: 'target_amount', label: 'Target fund', format: 'inr' },
    { key: 'shortfall', label: 'Shortfall', format: 'inr' },
    { key: 'coverage_months_actual', label: 'Current coverage', format: 'months' },
    { key: 'months_to_target', label: 'Months to target', format: 'months' },
  ],
  'financial-goal-calculator': [
    { key: 'required_corpus', label: 'Required corpus', format: 'inr' },
    { key: 'funding_gap', label: 'Funding gap', format: 'inr' },
    { key: 'monthly_investment', label: 'Monthly investment', format: 'inr' },
  ],
  'debt-emi-calculator': [
    { key: 'emi', label: 'Monthly EMI', format: 'inr' },
    { key: 'financed_principal', label: 'Financed amount', format: 'inr' },
    { key: 'standard_interest', label: 'Total interest', format: 'inr' },
    { key: 'interest_saved', label: 'Interest saved (extra pay)', format: 'inr' },
    { key: 'months_saved', label: 'Months saved', format: 'number' },
  ],
  'retirement-calculator': [
    { key: 'required_corpus', label: 'Required corpus', format: 'inr' },
    { key: 'funding_gap', label: 'Funding gap', format: 'inr' },
    { key: 'monthly_investment', label: 'Required monthly', format: 'inr' },
    { key: 'readiness_score', label: 'Readiness', format: 'percent' },
  ],
  'inflation-calculator': [
    { key: 'future_cost', label: 'Future cost', format: 'inr' },
    { key: 'increase', label: 'Increase', format: 'inr' },
    { key: 'purchasing_power', label: 'Purchasing power', format: 'inr' },
  ],
  'savings-investment-calculator': [
    { key: 'corpus', label: 'Future corpus', format: 'inr' },
    { key: 'invested', label: 'Total invested', format: 'inr' },
    { key: 'gains', label: 'Gains', format: 'inr' },
  ],
};

export function pfmFieldsFor(websiteSlug: PfmWebsiteSlug): PfmFieldDef[] {
  return FIELDS[websiteSlug];
}

export function pfmResultMetricsFor(websiteSlug: PfmWebsiteSlug): PfmResultMetric[] {
  return RESULT_METRICS[websiteSlug];
}

export function groupedFields(websiteSlug: PfmWebsiteSlug): { section: string; fields: PfmFieldDef[] }[] {
  const fields = pfmFieldsFor(websiteSlug);
  const order: string[] = [];
  const map = new Map<string, PfmFieldDef[]>();
  for (const field of fields) {
    if (!map.has(field.section)) {
      map.set(field.section, []);
      order.push(field.section);
    }
    map.get(field.section)!.push(field);
  }
  return order.map((section) => ({ section, fields: map.get(section)! }));
}

export function emptyFormState(websiteSlug: PfmWebsiteSlug): Record<string, string> {
  const state: Record<string, string> = {};
  for (const field of pfmFieldsFor(websiteSlug)) {
    if (field.kind === 'select' && field.selectSource === 'investment_frequency') {
      state[field.key] = 'monthly';
    } else if (field.kind === 'select' && field.selectSource === 'goal_types') {
      state[field.key] = 'custom';
    } else {
      state[field.key] = '';
    }
  }
  return state;
}