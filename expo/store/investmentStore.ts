import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { persist, createJSONStorage } from "zustand/middleware";

interface YearlyProjection {
  year: number;
  investmentValue: number;
  taxableValue: number;
  contributions: number;
  cumulativeContributions: number;
}

type RiskProfile = "conservative" | "balanced" | "growth";

interface InvestmentState {
  // Investment details
  initialInvestment: number;
  monthlyContribution: number;
  yearsToInvest: number;
  riskProfile: RiskProfile;
  
  // Calculated values
  projectedValue: number;
  yearlyProjections: YearlyProjection[];
  
  // Actions
  setInitialInvestment: (value: number) => void;
  setMonthlyContribution: (value: number) => void;
  setYearsToInvest: (value: number) => void;
  setRiskProfile: (value: RiskProfile) => void;
  calculateResults: () => void;
  resetCalculator: () => void;
}

const initialState = {
  // Investment details
  initialInvestment: 5000,
  monthlyContribution: 500,
  yearsToInvest: 20,
  riskProfile: "balanced" as RiskProfile,
  
  // Calculated values
  projectedValue: 0,
  yearlyProjections: [] as YearlyProjection[],
};

// Return rates based on risk profile
export const getReturnRate = (riskProfile: RiskProfile) => {
  switch (riskProfile) {
    case "conservative":
      return 0.025; // 2.5%
    case "balanced":
      return 0.05; // 5%
    case "growth":
      return 0.075; // 7.5%
    default:
      return 0.05;
  }
};


/** Year-by-year projection: contributions at the end of each month, returns compounded monthly. */
export const projectInvestment = (
  initialInvestment: number,
  monthlyContribution: number,
  yearsToInvest: number,
  annualReturn: number,
  startYear = new Date().getFullYear()
): YearlyProjection[] => {
  const initial = Number.isFinite(initialInvestment) ? Math.max(0, initialInvestment) : 0;
  const monthly = Number.isFinite(monthlyContribution) ? Math.max(0, monthlyContribution) : 0;
  const years = Number.isFinite(yearsToInvest) ? Math.min(Math.max(0, Math.floor(yearsToInvest)), 100) : 0;
  const r = Math.pow(1 + annualReturn, 1 / 12) - 1; // effective monthly rate
  let value = initial;
  const out: YearlyProjection[] = [];
  for (let year = 1; year <= years; year++) {
    for (let m = 0; m < 12; m++) value = value * (1 + r) + monthly;
    out.push({
      year: startYear + year,
      investmentValue: value,
      taxableValue: 0,
      contributions: monthly * 12,
      cumulativeContributions: initial + monthly * 12 * year,
    });
  }
  return out;
};

export const useInvestmentStore = create<InvestmentState>()(
  persist(
    (set, get) => ({
      ...initialState,
      
      setInitialInvestment: (value: number) => set({ initialInvestment: value }),
      
      setMonthlyContribution: (value: number) => set({ monthlyContribution: value }),
      
      setYearsToInvest: (value: number) => set({ yearsToInvest: value }),
      
      setRiskProfile: (value: RiskProfile) => set({ riskProfile: value }),
      
      calculateResults: () => {
        const {
          initialInvestment,
          monthlyContribution,
          yearsToInvest,
          riskProfile,
        } = get();
        
        const yearlyProjections = projectInvestment(
          initialInvestment,
          monthlyContribution,
          yearsToInvest,
          getReturnRate(riskProfile)
        );
        const investmentValue = yearlyProjections.length
          ? yearlyProjections[yearlyProjections.length - 1].investmentValue
          : Math.max(0, initialInvestment || 0);

        set({
          projectedValue: investmentValue,
          yearlyProjections,
        });
      },
      
      resetCalculator: () => set(initialState),
    }),
    {
      name: "investment-storage",
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);