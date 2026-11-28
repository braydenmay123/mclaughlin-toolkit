/**
 * Financial calculations for the First-Time Homebuyer Calculator
 */

// Calculate down payment amount
export const calculateDownPayment = (homePrice: number, downPaymentPercent: number): number => {
  return homePrice * (downPaymentPercent / 100);
};

// Calculate bi-weekly savings needed to reach down payment
export const calculateBiWeeklySavings = (
  downPaymentAmount: number,
  yearsToSave: number
): number => {
  const numberOfPayments = yearsToSave * 26; // 26 bi-weekly payments per year
  if (!(numberOfPayments > 0)) return 0;
  return Math.max(0, downPaymentAmount) / numberOfPayments;
};

/**
 * Per-payment interest rate for a Canadian fixed-rate mortgage.
 * The Interest Act requires rates compounded semi-annually, not in advance:
 * periodic rate = (1 + annual/2)^(2/periodsPerYear) - 1.
 */
export const canadianPeriodicRate = (annualInterestRate: number, periodsPerYear: number): number =>
  Math.pow(1 + annualInterestRate / 100 / 2, 2 / periodsPerYear) - 1;

// Calculate mortgage payment (bi-weekly or monthly) with Canadian semi-annual compounding
export const calculateMortgagePayment = (
  principal: number,
  annualInterestRate: number,
  amortizationYears: number,
  paymentFrequency: "biweekly" | "monthly" = "biweekly"
): number => {
  if (!(principal > 0) || !(amortizationYears > 0)) return 0;
  const periodsPerYear = paymentFrequency === "biweekly" ? 26 : 12;
  const totalPeriods = amortizationYears * periodsPerYear;
  if (!(annualInterestRate > 0)) return principal / totalPeriods;
  const r = canadianPeriodicRate(annualInterestRate, periodsPerYear);
  const growth = Math.pow(1 + r, totalPeriods);
  return (principal * r * growth) / (growth - 1);
};

// Loan amount a given payment supports (inverse of calculateMortgagePayment)
export const mortgageFromPayment = (
  payment: number,
  annualInterestRate: number,
  amortizationYears: number,
  periodsPerYear = 12
): number => {
  if (!(payment > 0) || !(amortizationYears > 0)) return 0;
  const n = amortizationYears * periodsPerYear;
  if (!(annualInterestRate > 0)) return payment * n;
  const r = canadianPeriodicRate(annualInterestRate, periodsPerYear);
  return (payment * (1 - Math.pow(1 + r, -n))) / r;
};

// Balance left after a number of years of regular payments
export const remainingMortgageBalance = (
  principal: number,
  annualInterestRate: number,
  amortizationYears: number,
  afterYears: number,
  paymentFrequency: "biweekly" | "monthly" = "biweekly"
): number => {
  if (!(principal > 0)) return 0;
  if (afterYears >= amortizationYears) return 0;
  const periodsPerYear = paymentFrequency === "biweekly" ? 26 : 12;
  const payment = calculateMortgagePayment(principal, annualInterestRate, amortizationYears, paymentFrequency);
  const k = afterYears * periodsPerYear;
  if (!(annualInterestRate > 0)) return Math.max(0, principal - payment * k);
  const r = canadianPeriodicRate(annualInterestRate, periodsPerYear);
  const g = Math.pow(1 + r, k);
  return Math.max(0, principal * g - (payment * (g - 1)) / r);
};

/** Minimum down payment in Canada (rules in effect since Dec 15, 2024). */
export const INSURED_PRICE_CAP = 1_500_000;
export const calculateMinimumDownPayment = (homePrice: number): number => {
  if (!(homePrice > 0)) return 0;
  if (homePrice >= INSURED_PRICE_CAP) return homePrice * 0.2;
  if (homePrice <= 500_000) return homePrice * 0.05;
  return 25_000 + (homePrice - 500_000) * 0.1;
};

/**
 * CMHC mortgage default insurance premium rate (as % of the loan) by loan-to-value.
 * Adds 0.20% for amortizations over 25 years (30-year insured terms for first-time buyers / new builds).
 * Returns 0 when 20%+ down (uninsured) or price at/above the insured cap.
 */
export const calculateCmhcPremiumRate = (
  homePrice: number,
  mortgageBeforeInsurance: number,
  amortizationYears: number
): number => {
  if (!(homePrice > 0) || homePrice >= INSURED_PRICE_CAP) return 0;
  const ltv = (mortgageBeforeInsurance / homePrice) * 100;
  if (ltv <= 80) return 0;
  let rate = 0;
  if (ltv <= 85) rate = 2.8;
  else if (ltv <= 90) rate = 3.1;
  else rate = 4.0;
  if (amortizationYears > 25) rate += 0.2;
  return rate;
};

/** Federal mortgage stress test (B-20 / insured): greater of contract rate + 2% or 5.25%. */
export const calculateStressTestRate = (contractRate: number): number => Math.max(contractRate + 2, 5.25);

// Calculate annual mortgage payments
export const calculateAnnualMortgagePayment = (biWeeklyPayment: number): number => {
  return biWeeklyPayment * 26; // 26 bi-weekly payments per year
};

// Calculate total cost of ownership (mortgage + utilities + taxes)
export const calculateTotalCostOfOwnership = (
  biWeeklyMortgage: number,
  biWeeklyUtilitiesAndTaxes: number
): number => {
  return biWeeklyMortgage + biWeeklyUtilitiesAndTaxes;
};

// Calculate affordability (comparing current rent to future homeownership costs)
export const calculateAffordability = (
  biWeeklyRent: number,
  biWeeklyTotalCostOfOwnership: number
): number => {
  return biWeeklyTotalCostOfOwnership - biWeeklyRent;
};

// Calculate retirement savings impact
export const calculateRetirementImpact = (
  biWeeklySavings: number,
  downPaymentAmount: number
): number => {
  // Simplified calculation - assumes investing the down payment amount for 30 years
  // at 7% annual return instead of buying a house
  const annualSavings = biWeeklySavings * 26;
  const years = 30;
  const annualReturnRate = 0.07;
  
  // Future value of investment formula: FV = P(1+r)^n
  // Where: FV = future value, P = principal, r = rate, n = number of periods
  const futureValue = downPaymentAmount * Math.pow(1 + annualReturnRate, years);
  
  // This is the opportunity cost of using the down payment for a house instead of investing
  return Math.round(futureValue - downPaymentAmount);
};

/**
 * Maximum mortgage under Canadian GDS (39%) and TDS (44%) limits at the stress-test rate.
 * monthlyHousingCosts = property tax + heating (and 50% of condo fees) per month.
 */
export const calculateMortgagePreQualification = (
  annualIncome: number,
  contractRate: number,
  amortizationYears: number,
  monthlyHousingCosts = 0,
  monthlyDebtPayments = 0
): number => {
  if (!(annualIncome > 0)) return 0;
  const monthlyIncome = annualIncome / 12;
  const maxByGds = monthlyIncome * 0.39 - monthlyHousingCosts;
  const maxByTds = monthlyIncome * 0.44 - monthlyHousingCosts - monthlyDebtPayments;
  const maxPayment = Math.max(0, Math.min(maxByGds, maxByTds));
  const amortization = Math.min(Math.max(amortizationYears || 25, 1), 30);
  return Math.round(mortgageFromPayment(maxPayment, calculateStressTestRate(contractRate), amortization, 12));
};

// Format currency (Canadian dollars)
export const formatCurrency = (amount: number): string => {
  const safe = Number.isFinite(amount) ? amount : 0;
  return safe.toLocaleString("en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};