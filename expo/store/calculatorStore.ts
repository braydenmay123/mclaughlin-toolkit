import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  calculateDownPayment,
  calculateBiWeeklySavings,
  calculateMortgagePayment,
  calculateAnnualMortgagePayment,
  calculateTotalCostOfOwnership,
  calculateAffordability,
  calculateRetirementImpact,
  calculateMortgagePreQualification,
  calculateMinimumDownPayment,
  calculateCmhcPremiumRate,
  calculateStressTestRate,
  remainingMortgageBalance,
} from "@/utils/calculations";
import { computeIncomeTax } from "@/store/taxStore";

interface CalculatorState {
  // Input values
  homePrice: number;
  interestRate: number;
  downPaymentPercent: number;
  mortgageTermYears: number;
  biWeeklyUtilitiesAndTaxes: number;
  currentBiWeeklyRent: number;
  monthlyInsurance: number;
  annualIncome: number;
  currentSavings: number;
  monthlyExpenses: number;
  monthlyDebtPayments: number;
  
  // User info
  userInfo: { name: string; email: string } | null;
  
  // Calculated values
  downPaymentAmount: number;
  biWeeklySavings3Years: number;
  biWeeklySavings5Years: number;
  mortgageAmount: number;
  biWeeklyMortgagePayment: number;
  annualMortgagePayment: number;
  biWeeklyTotalCostOfOwnership: number;
  biWeeklyAffordabilityGap: number;
  annualTaxSavings: number;
  minimumDownPayment: number;
  cmhcPremiumRate: number;
  cmhcPremium: number;
  stressTestRate: number;
  equity5Years: number;
  equity10Years: number;
  monthlySavingsCapacity: number;
  retirementImpact: number;
  mortgagePreQualification: number;
  timeToReachDownPayment: number;
  practicePaymentAmount: number;
  
  // Actions
  setHomePrice: (value: number) => void;
  setInterestRate: (value: number) => void;
  setDownPaymentPercent: (value: number) => void;
  setMortgageTermYears: (value: number) => void;
  setBiWeeklyUtilitiesAndTaxes: (value: number) => void;
  setCurrentBiWeeklyRent: (value: number) => void;
  setMonthlyInsurance: (value: number) => void;
  setAnnualIncome: (value: number) => void;
  setCurrentSavings: (value: number) => void;
  setMonthlyExpenses: (value: number) => void;
  setMonthlyDebtPayments: (value: number) => void;
  setUserInfo: (info: { name: string; email: string }) => void;
  calculateResults: () => void;
  resetCalculator: () => void;
}

const initialState = {
  // Input values
  homePrice: 600000,
  interestRate: 3.99,
  downPaymentPercent: 10,
  mortgageTermYears: 30,
  biWeeklyUtilitiesAndTaxes: 353,
  currentBiWeeklyRent: 1000,
  monthlyInsurance: 150,
  annualIncome: 90000,
  currentSavings: 10000,
  monthlyExpenses: 2500,
  monthlyDebtPayments: 500,
  
  // User info
  userInfo: null,
  
  // Calculated values
  downPaymentAmount: 0,
  biWeeklySavings3Years: 0,
  biWeeklySavings5Years: 0,
  mortgageAmount: 0,
  biWeeklyMortgagePayment: 0,
  annualMortgagePayment: 0,
  biWeeklyTotalCostOfOwnership: 0,
  biWeeklyAffordabilityGap: 0,
  annualTaxSavings: 0,
  minimumDownPayment: 0,
  cmhcPremiumRate: 0,
  cmhcPremium: 0,
  stressTestRate: 0,
  equity5Years: 0,
  equity10Years: 0,
  monthlySavingsCapacity: 0,
  retirementImpact: 0,
  mortgagePreQualification: 0,
  timeToReachDownPayment: 0,
  practicePaymentAmount: 0,
};

export const useCalculatorStore = create<CalculatorState>()(
  persist(
    (set, get) => ({
      ...initialState,
      
      setHomePrice: (value: number) => set({ homePrice: value }),
      setInterestRate: (value: number) => set({ interestRate: value }),
      setDownPaymentPercent: (value: number) => set({ downPaymentPercent: value }),
      setMortgageTermYears: (value: number) => set({ mortgageTermYears: value }),
      setBiWeeklyUtilitiesAndTaxes: (value: number) => set({ biWeeklyUtilitiesAndTaxes: value }),
      setCurrentBiWeeklyRent: (value: number) => set({ currentBiWeeklyRent: value }),
      setMonthlyInsurance: (value: number) => set({ monthlyInsurance: value }),
      setAnnualIncome: (value: number) => set({ annualIncome: value }),
      setCurrentSavings: (value: number) => set({ currentSavings: value }),
      setMonthlyExpenses: (value: number) => set({ monthlyExpenses: value }),
      setMonthlyDebtPayments: (value: number) => set({ monthlyDebtPayments: value }),
      setUserInfo: (info: { name: string; email: string }) => set({ userInfo: info }),
      
      calculateResults: () => {
        const {
          homePrice,
          interestRate,
          downPaymentPercent,
          mortgageTermYears,
          biWeeklyUtilitiesAndTaxes,
          currentBiWeeklyRent,
          monthlyInsurance,
          annualIncome,
          currentSavings,
          monthlyExpenses,
          monthlyDebtPayments,
        } = get();
        const n = (v: number) => (Number.isFinite(v) ? v : 0);
        const price = Math.max(0, n(homePrice));
        const amortization = Math.max(0, n(mortgageTermYears));
        const rate = Math.max(0, n(interestRate));
        const income = Math.max(0, n(annualIncome));
        const biWeeklyInsurance = (n(monthlyInsurance) * 12) / 26;

        // Down payment and Canadian minimum
        const downPaymentAmount = calculateDownPayment(price, Math.min(100, Math.max(0, n(downPaymentPercent))));
        const minimumDownPayment = calculateMinimumDownPayment(price);

        const biWeeklySavings3Years = calculateBiWeeklySavings(downPaymentAmount, 3);
        const biWeeklySavings5Years = calculateBiWeeklySavings(downPaymentAmount, 5);

        // Mortgage including CMHC default insurance when less than 20% down
        const baseMortgage = Math.max(0, price - downPaymentAmount);
        const cmhcPremiumRate = calculateCmhcPremiumRate(price, baseMortgage, amortization);
        const cmhcPremium = baseMortgage * (cmhcPremiumRate / 100);
        const mortgageAmount = baseMortgage + cmhcPremium;

        const biWeeklyMortgagePayment = calculateMortgagePayment(mortgageAmount, rate, amortization, "biweekly");
        const annualMortgagePayment = calculateAnnualMortgagePayment(biWeeklyMortgagePayment);

        // Mortgage + utilities & taxes (insurance added separately on screen)
        const biWeeklyTotalCostOfOwnership = calculateTotalCostOfOwnership(
          biWeeklyMortgagePayment,
          n(biWeeklyUtilitiesAndTaxes)
        );
        const biWeeklyAffordabilityGap = calculateAffordability(
          n(currentBiWeeklyRent),
          biWeeklyTotalCostOfOwnership + biWeeklyInsurance
        );

        // Federal First-Time Home Buyers' Tax Credit ($10,000 x 15%)
        const annualTaxSavings = 1500;

        const retirementImpact = calculateRetirementImpact(biWeeklySavings3Years, downPaymentAmount);

        // Qualification: GDS 39% / TDS 44% at the stress-test rate
        const stressTestRate = calculateStressTestRate(rate);
        const monthlyHousingCosts = (n(biWeeklyUtilitiesAndTaxes) * 26) / 12;
        const mortgagePreQualification = calculateMortgagePreQualification(
          income,
          rate,
          amortization || 25,
          monthlyHousingCosts,
          Math.max(0, n(monthlyDebtPayments))
        );

        // Time to save: what's left after estimated tax (Ontario), expenses, debts and rent
        const afterTaxMonthly = income > 0 ? (income - computeIncomeTax(income, "ON").total) / 12 : 0;
        const monthlySavingsCapacity =
          afterTaxMonthly -
          Math.max(0, n(monthlyExpenses)) -
          Math.max(0, n(monthlyDebtPayments)) -
          (Math.max(0, n(currentBiWeeklyRent)) * 26) / 12;
        const remainingDownPayment = Math.max(0, downPaymentAmount - Math.max(0, n(currentSavings)));
        const timeToReachDownPayment =
          remainingDownPayment <= 0
            ? 0
            : monthlySavingsCapacity > 0
              ? remainingDownPayment / monthlySavingsCapacity
              : -1; // -1 = not reachable on the current budget

        // Equity = home value (no appreciation assumed) minus remaining balance
        const equity5Years = Math.max(0, price - remainingMortgageBalance(mortgageAmount, rate, amortization, 5));
        const equity10Years = Math.max(0, price - remainingMortgageBalance(mortgageAmount, rate, amortization, 10));

        const practicePaymentAmount = biWeeklyTotalCostOfOwnership + biWeeklyInsurance - n(currentBiWeeklyRent);

        set({
          downPaymentAmount,
          biWeeklySavings3Years,
          biWeeklySavings5Years,
          mortgageAmount,
          biWeeklyMortgagePayment,
          annualMortgagePayment,
          biWeeklyTotalCostOfOwnership,
          biWeeklyAffordabilityGap,
          annualTaxSavings,
          minimumDownPayment,
          cmhcPremiumRate,
          cmhcPremium,
          stressTestRate,
          equity5Years,
          equity10Years,
          monthlySavingsCapacity,
          retirementImpact,
          mortgagePreQualification,
          timeToReachDownPayment,
          practicePaymentAmount,
        });
      },
      
      resetCalculator: () => set(initialState),
    }),
    {
      name: "calculator-storage",
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);